-- Notities en reacties bij plekken op de inspiratiekaart.
--
-- * Gezinsnotitie: één notitie per gezin per plek ("hier parkeren", "neem waterschoenen mee").
--   Alleen het eigen gezin (ouders en opa/oma) ziet en bewerkt hem. Niemand anders, ook de beheerder niet via de app.
-- * Reactie: een korte tip voor alle gezinnen. Andere gezinnen zien geen naam, alleen "Een gezin" en de datum.
--   Eén melding is genoeg: de reactie verdwijnt meteen. Het gezin mag één keer terugzetten, daarna beslist de beheerder.
--
-- plek_ref is dezelfde sleutel als bij de foto's: 'plek:<id>' of een OpenStreetMap-plek zoals 'osm:node/123'.

create or replace function public.plek_ref_geldig(p_ref text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when p_ref ~ '^plek:[0-9a-f-]{36}$' then exists (select 1 from public.plekken where id = substr(p_ref, 6)::uuid)
    else p_ref ~ '^osm:(node|way|relation)/[0-9]{1,15}$'
  end;
$$;

create table public.plek_notities (
  plek_ref text not null check (char_length(plek_ref) between 1 and 120),
  family_id uuid not null references public.families (id) on delete cascade,
  tekst text not null check (char_length(tekst) between 1 and 2000),
  bijgewerkt_door uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (family_id, plek_ref)
);

create table public.plek_reacties (
  id uuid primary key default gen_random_uuid(),
  plek_ref text not null check (char_length(plek_ref) between 1 and 120),
  family_id uuid not null references public.families (id) on delete cascade,
  geplaatst_door uuid references auth.users (id) on delete set null,
  tekst text not null check (char_length(tekst) between 1 and 500),
  status text not null default 'zichtbaar' check (status in ('zichtbaar', 'verborgen')),
  door_gezin_teruggezet boolean not null default false,
  verborgen_at timestamptz,
  created_at timestamptz not null default now()
);
create index plek_reacties_plek_idx on public.plek_reacties (plek_ref, created_at desc);
create index plek_reacties_gezin_idx on public.plek_reacties (family_id, created_at desc);

create table public.plek_reactie_meldingen (
  id uuid primary key default gen_random_uuid(),
  reactie_id uuid not null references public.plek_reacties (id) on delete cascade,
  gemeld_door uuid not null references auth.users (id) on delete cascade,
  reden text not null check (reden in ('persoonsgegevens', 'ongepast', 'reclame', 'anders')),
  toelichting text check (char_length(toelichting) <= 300),
  afgehandeld_at timestamptz,
  created_at timestamptz not null default now(),
  unique (reactie_id, gemeld_door)
);
create index plek_reactie_meldingen_door_idx on public.plek_reactie_meldingen (gemeld_door, created_at desc);

alter table public.plek_notities enable row level security;
alter table public.plek_reacties enable row level security;
alter table public.plek_reactie_meldingen enable row level security;

-- ---------------------------------------------------------------
-- Gezinsnotitie
-- ---------------------------------------------------------------
create or replace function public.mijn_plek_notitie(p_family_id uuid, p_plek_ref text)
returns table (tekst text, updated_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select n.tekst, n.updated_at from public.plek_notities n
  where n.family_id = p_family_id and n.plek_ref = p_plek_ref and public.is_family_adult(p_family_id);
$$;

-- Notitie bewaren; lege tekst haalt hem weg.
create or replace function public.bewaar_plek_notitie(p_family_id uuid, p_plek_ref text, p_tekst text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_family_adult(p_family_id) then raise exception 'Geen toegang'; end if;
  if not public.plek_ref_geldig(p_plek_ref) then raise exception 'Plek niet gevonden'; end if;
  if coalesce(trim(p_tekst), '') = '' then
    delete from public.plek_notities where family_id = p_family_id and plek_ref = p_plek_ref;
    return;
  end if;
  insert into public.plek_notities (plek_ref, family_id, tekst, bijgewerkt_door)
  values (p_plek_ref, p_family_id, left(trim(p_tekst), 2000), auth.uid())
  on conflict (family_id, plek_ref) do update
    set tekst = excluded.tekst, bijgewerkt_door = excluded.bijgewerkt_door, updated_at = now();
end;
$$;

-- ---------------------------------------------------------------
-- Reacties voor andere gezinnen
-- ---------------------------------------------------------------

-- Zichtbare reacties, plus verborgen reacties van het eigen gezin (zodat het kan terugzetten). Zonder namen.
create or replace function public.plek_reacties_bij(p_plek_ref text)
returns table (id uuid, tekst text, created_at timestamptz, van_ons boolean, status text, mag_terugzetten boolean)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.tekst, r.created_at, public.is_family_adult(r.family_id), r.status,
         r.status = 'verborgen' and not r.door_gezin_teruggezet
  from public.plek_reacties r
  where r.plek_ref = p_plek_ref
    and public.is_any_family_adult()
    and (r.status = 'zichtbaar' or public.is_family_adult(r.family_id))
  order by r.created_at desc
  limit 100;
$$;

create or replace function public.plaats_plek_reactie(p_family_id uuid, p_plek_ref text, p_tekst text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if not public.is_family_adult(p_family_id) then
    raise exception 'Alleen ouders en opa/oma kunnen reageren';
  end if;
  if not public.plek_ref_geldig(p_plek_ref) then raise exception 'Plek niet gevonden'; end if;
  if coalesce(trim(p_tekst), '') = '' then raise exception 'Schrijf eerst je reactie'; end if;
  if char_length(trim(p_tekst)) > 500 then raise exception 'Een reactie is maximaal 500 tekens'; end if;
  if (select count(*) from public.plek_reacties
      where family_id = p_family_id and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Je hebt vandaag al veel reacties geplaatst. Probeer het morgen opnieuw.';
  end if;
  insert into public.plek_reacties (plek_ref, family_id, geplaatst_door, tekst)
  values (p_plek_ref, p_family_id, auth.uid(), trim(p_tekst))
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.verwijder_plek_reactie(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_family uuid;
begin
  select family_id into v_family from public.plek_reacties where id = p_id;
  if not found then raise exception 'Reactie niet gevonden'; end if;
  if not (public.is_family_adult(v_family) or public.is_platform_admin()) then raise exception 'Geen toegang'; end if;
  delete from public.plek_reacties where id = p_id;
end;
$$;

-- Melden: één melding is genoeg, de reactie verdwijnt meteen.
create or replace function public.meld_plek_reactie(p_id uuid, p_reden text, p_toelichting text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_any_family_adult() then raise exception 'Alleen ouders en opa/oma kunnen een reactie melden'; end if;
  if not exists (select 1 from public.plek_reacties where id = p_id) then raise exception 'Reactie niet gevonden'; end if;
  if (select count(*) from public.plek_reactie_meldingen
      where gemeld_door = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Je hebt vandaag al veel reacties gemeld. Neem contact op via Hulp en vragen.';
  end if;
  insert into public.plek_reactie_meldingen (reactie_id, gemeld_door, reden, toelichting)
  values (p_id, auth.uid(), p_reden, nullif(trim(coalesce(p_toelichting, '')), ''))
  on conflict (reactie_id, gemeld_door) do update
    set reden = excluded.reden, toelichting = excluded.toelichting, created_at = now(), afgehandeld_at = null;
  update public.plek_reacties set status = 'verborgen', verborgen_at = now()
   where id = p_id and status = 'zichtbaar';
end;
$$;

-- Terugzetten: het gezin één keer, daarna alleen de beheerder.
create or replace function public.zet_plek_reactie_terug(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare r public.plek_reacties%rowtype;
begin
  select * into r from public.plek_reacties where id = p_id;
  if not found then raise exception 'Reactie niet gevonden'; end if;
  if public.is_platform_admin() then
    null;
  elsif public.is_family_adult(r.family_id) then
    if r.door_gezin_teruggezet then
      raise exception 'Deze reactie is opnieuw gemeld. Een beheerder van Nestmundo bekijkt hem.';
    end if;
  else
    raise exception 'Geen toegang';
  end if;
  update public.plek_reacties
     set status = 'zichtbaar', verborgen_at = null,
         door_gezin_teruggezet = door_gezin_teruggezet or not public.is_platform_admin()
   where id = p_id;
  update public.plek_reactie_meldingen set afgehandeld_at = now() where reactie_id = p_id and afgehandeld_at is null;
end;
$$;

-- Beheer: verborgen (gemelde) reacties.
create or replace function public.admin_plek_reacties_gemeld()
returns table (
  id uuid, plek_ref text, plek_naam text, tekst text, created_at timestamptz, verborgen_at timestamptz,
  door_gezin_teruggezet boolean, family_name text, meldingen jsonb
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query
  select r.id, r.plek_ref,
         (select p.naam from public.plekken p where r.plek_ref = 'plek:' || p.id::text),
         r.tekst, r.created_at, r.verborgen_at, r.door_gezin_teruggezet, fa.name,
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.plek_reactie_meldingen m where m.reactie_id = r.id and m.afgehandeld_at is null), '[]'::jsonb)
  from public.plek_reacties r
  join public.families fa on fa.id = r.family_id
  where r.status = 'verborgen'
  order by r.verborgen_at nulls last;
end;
$$;

-- Aantal reacties per plek op de kaart.
create or replace function public.plek_reactie_aantallen()
returns table (plek_ref text, aantal int)
language sql stable security definer set search_path = ''
as $$
  select r.plek_ref, count(*)::int from public.plek_reacties r
  where r.status = 'zichtbaar' and public.is_any_family_adult()
  group by r.plek_ref;
$$;

-- Plek verwijderen haalt ook de reacties en notities weg.
create or replace function public.plek_opruimen_na_verwijderen()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.plek_reacties where plek_ref = 'plek:' || old.id::text;
  delete from public.plek_notities where plek_ref = 'plek:' || old.id::text;
  return old;
end;
$$;
create trigger plekken_opruimen after delete on public.plekken
  for each row execute function public.plek_opruimen_na_verwijderen();

revoke execute on function public.plek_ref_geldig(text) from public, anon;
revoke execute on function public.mijn_plek_notitie(uuid, text) from public, anon;
revoke execute on function public.bewaar_plek_notitie(uuid, text, text) from public, anon;
revoke execute on function public.plek_reacties_bij(text) from public, anon;
revoke execute on function public.plaats_plek_reactie(uuid, text, text) from public, anon;
revoke execute on function public.verwijder_plek_reactie(uuid) from public, anon;
revoke execute on function public.meld_plek_reactie(uuid, text, text) from public, anon;
revoke execute on function public.zet_plek_reactie_terug(uuid) from public, anon;
revoke execute on function public.admin_plek_reacties_gemeld() from public, anon;
revoke execute on function public.plek_reactie_aantallen() from public, anon;
revoke execute on function public.plek_opruimen_na_verwijderen() from public, anon, authenticated;
grant execute on function public.mijn_plek_notitie(uuid, text) to authenticated;
grant execute on function public.bewaar_plek_notitie(uuid, text, text) to authenticated;
grant execute on function public.plek_reacties_bij(text) to authenticated;
grant execute on function public.plaats_plek_reactie(uuid, text, text) to authenticated;
grant execute on function public.verwijder_plek_reactie(uuid) to authenticated;
grant execute on function public.meld_plek_reactie(uuid, text, text) to authenticated;
grant execute on function public.zet_plek_reactie_terug(uuid) to authenticated;
grant execute on function public.admin_plek_reacties_gemeld() to authenticated;
grant execute on function public.plek_reactie_aantallen() to authenticated;
