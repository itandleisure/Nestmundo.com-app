-- Voorlezen: opa en oma laten inspreken met alleen een link, zonder account.
-- Een ouder maakt een link voor bijvoorbeeld "Oma Ria". Daarbij komt oma als gezinslid (opa/oma, zonder inlog)
-- in het gezin, zodat het kind haar naam ziet bij "Wie leest voor?".
-- De link geeft GEEN toegang tot de rest van de app: alleen tot de inspreekpagina, via de serverfunctie
-- voorlees-gast. Daar kan oma alleen haar eigen opnames maken, beluisteren en weghalen.
-- In de database staat alleen een hash van de link. Een link verloopt na 60 dagen en een ouder kan hem intrekken.

create table public.voorlees_gastlinks (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  member_id uuid not null references public.family_members (id) on delete cascade,
  token_hash text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  verloopt_at timestamptz not null default now() + interval '60 days',
  ingetrokken_at timestamptz,
  laatst_gebruikt_at timestamptz,
  created_at timestamptz not null default now()
);
create index voorlees_gastlinks_gezin_idx on public.voorlees_gastlinks (family_id);

alter table public.voorlees_gastlinks enable row level security;
create policy "gastlinks lezen als ouder" on public.voorlees_gastlinks
  for select to authenticated using (public.is_family_parent(family_id));
grant select (id, family_id, member_id, verloopt_at, ingetrokken_at, laatst_gebruikt_at, created_at)
  on public.voorlees_gastlinks to authenticated;

-- Ouder maakt een link (nieuw gezinslid, of een nieuwe link voor een opa/oma die al een link had).
-- Een eerdere link van dezelfde persoon werkt daarna niet meer.
create or replace function public.maak_voorlees_gastlink(p_naam text, p_avatar text default '👵', p_member_id uuid default null)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ouder public.family_members;
  v_lid public.family_members;
  raw text;
begin
  select * into v_ouder from public.family_members
   where user_id = auth.uid() and role in ('owner', 'parent') order by created_at limit 1;
  if v_ouder.id is null then raise exception 'Alleen ouders kunnen een link maken'; end if;

  if p_member_id is not null then
    select * into v_lid from public.family_members
     where id = p_member_id and family_id = v_ouder.family_id and role = 'grandparent' and user_id is null;
    if v_lid.id is null then raise exception 'Onbekend gezinslid'; end if;
  else
    if char_length(coalesce(trim(p_naam), '')) not between 1 and 40 then raise exception 'Vul een naam in'; end if;
    if (select count(*) from public.voorlees_gastlinks where family_id = v_ouder.family_id and created_at > now() - interval '1 day') >= 10 then
      raise exception 'Vandaag al genoeg links gemaakt';
    end if;
    insert into public.family_members (family_id, role, display_name, avatar)
    values (v_ouder.family_id, 'grandparent', trim(p_naam), coalesce(nullif(left(p_avatar, 8), ''), '👵'))
    returning * into v_lid;
  end if;

  update public.voorlees_gastlinks set ingetrokken_at = now()
   where member_id = v_lid.id and ingetrokken_at is null;

  raw := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.voorlees_gastlinks (family_id, member_id, token_hash, created_by)
  values (v_lid.family_id, v_lid.id, encode(extensions.digest(raw, 'sha256'), 'hex'), auth.uid());
  return json_build_object('token', raw, 'member_id', v_lid.id);
end;
$$;
revoke execute on function public.maak_voorlees_gastlink(text, text, uuid) from public, anon;
grant execute on function public.maak_voorlees_gastlink(text, text, uuid) to authenticated;

create or replace function public.trek_voorlees_gastlink_in(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.voorlees_gastlinks set ingetrokken_at = now()
   where id = p_id and ingetrokken_at is null and public.is_family_parent(family_id);
  if not found then raise exception 'Link niet gevonden'; end if;
end;
$$;
revoke execute on function public.trek_voorlees_gastlink_in(uuid) from public, anon;
grant execute on function public.trek_voorlees_gastlink_in(uuid) to authenticated;

-- Alleen voor de serverfunctie voorlees-gast: wie hoort bij deze link?
create or replace function public.gast_voorlezen_lid(p_token text)
returns table (member_id uuid, family_id uuid, naam text, avatar text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.voorlees_gastlinks;
begin
  if p_token !~ '^[0-9a-f]{48}$' then return; end if;
  select * into l from public.voorlees_gastlinks
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
     and ingetrokken_at is null and verloopt_at > now();
  if l.id is null then return; end if;
  update public.voorlees_gastlinks set laatst_gebruikt_at = now() where id = l.id;
  return query select m.id, m.family_id, m.display_name, m.avatar from public.family_members m where m.id = l.member_id;
end;
$$;
revoke execute on function public.gast_voorlezen_lid(text) from public, anon, authenticated;
grant execute on function public.gast_voorlezen_lid(text) to service_role;

-- Eigen variant: wie inspreekt mag een bladzijde ook op zijn eigen manier vertellen.
-- tekst is null: de gewone tekst van het boekje. Leeg: vrij verteld, het kind ziet alleen het plaatje.
-- Anders: de eigen tekst, die het kind bij deze stem ziet.
alter table public.voorlees_opnames add column tekst text check (char_length(tekst) <= 800);

drop function if exists public.bewaar_voorlees_opname(uuid, text, int, text, int);
create or replace function public.bewaar_voorlees_opname(p_member_id uuid, p_boek text, p_pagina int, p_bestand text, p_duur_ms int, p_tekst text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  v_oud text;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.user_id is distinct from auth.uid() or m.role not in ('owner', 'parent', 'grandparent') then
    raise exception 'Alleen ouders en opa/oma kunnen voorlezen opnemen';
  end if;
  if p_bestand not like m.family_id::text || '/' || m.id::text || '/%' then
    raise exception 'Verkeerde map';
  end if;
  select bestand into v_oud from public.voorlees_opnames where member_id = m.id and boek = p_boek and pagina = p_pagina;
  insert into public.voorlees_opnames (family_id, member_id, boek, pagina, bestand, duur_ms, tekst)
  values (m.family_id, m.id, p_boek, p_pagina, p_bestand, p_duur_ms, p_tekst)
  on conflict (member_id, boek, pagina)
    do update set bestand = excluded.bestand, duur_ms = excluded.duur_ms, tekst = excluded.tekst, created_at = now();
  return v_oud;
end;
$$;
revoke execute on function public.bewaar_voorlees_opname(uuid, text, int, text, int, text) from public, anon;
grant execute on function public.bewaar_voorlees_opname(uuid, text, int, text, int, text) to authenticated;
