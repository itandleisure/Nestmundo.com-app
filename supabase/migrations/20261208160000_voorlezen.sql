-- Voorleesboekjes (onder Leren): eigen verhaaltjes met plaatjes. De bladzijden wisselen mee met de stem.
-- Papa, mama, opa of oma kunnen elk boekje zelf inspreken, bladzijde voor bladzijde. Het kind kiest dan
-- wie er voorleest. Zonder opname leest de stem van het toestel voor.
--
-- Privacy: opnames zijn alleen voor het eigen gezin. Privé opslag; bestanden staan in
-- '<gezin-id>/<gezinslid-id>/<boek>-<bladzijde>-<naam>.<webm|m4a|ogg>'. Eén opname per bladzijde per stem;
-- een nieuwe opname vervangt de oude.

create table public.voorlees_opnames (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  member_id uuid not null references public.family_members (id) on delete cascade,
  boek text not null check (boek ~ '^[a-z0-9-]{1,40}$'),
  pagina int not null check (pagina between 0 and 40),
  bestand text not null,
  duur_ms int check (duur_ms between 0 and 600000),
  created_at timestamptz not null default now(),
  unique (member_id, boek, pagina)
);
create index voorlees_opnames_gezin_idx on public.voorlees_opnames (family_id, boek);

alter table public.voorlees_opnames enable row level security;

create policy "voorlees opnames lezen" on public.voorlees_opnames
  for select to authenticated using (public.is_family_member(family_id));
grant select on public.voorlees_opnames to authenticated;

-- Volwassen gezinslid (ouder of opa/oma) dat bij deze map hoort.
create or replace function public.mag_voorlezen_opnemen(p_gezin text, p_lid text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.family_members m
    where m.id::text = p_lid and m.family_id::text = p_gezin
      and m.user_id = auth.uid() and m.role in ('owner', 'parent', 'grandparent')
  );
$$;
revoke execute on function public.mag_voorlezen_opnemen(text, text) from public, anon;
grant execute on function public.mag_voorlezen_opnemen(text, text) to authenticated;

create or replace function public.mag_voorlezen_wissen(p_gezin text, p_lid text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.mag_voorlezen_opnemen(p_gezin, p_lid) or exists (
    select 1 from public.family_members
    where family_id::text = p_gezin and user_id = auth.uid() and role in ('owner', 'parent')
  );
$$;
revoke execute on function public.mag_voorlezen_wissen(text, text) from public, anon;
grant execute on function public.mag_voorlezen_wissen(text, text) to authenticated;

create or replace function public.mag_voorlezen_luisteren(p_gezin text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.family_members where family_id::text = p_gezin and user_id = auth.uid());
$$;
revoke execute on function public.mag_voorlezen_luisteren(text) from public, anon;
grant execute on function public.mag_voorlezen_luisteren(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voorlezen', 'voorlezen', false, 5242880, array['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "voorlezen uploaden in eigen map" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'voorlezen'
              and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[a-z0-9-]{1,90}\.(webm|m4a|ogg|mp3)$'
              and public.mag_voorlezen_opnemen((storage.foldername(name))[1], (storage.foldername(name))[2]));

create policy "voorlezen luisteren" on storage.objects
  for select to authenticated
  using (bucket_id = 'voorlezen' and public.mag_voorlezen_luisteren((storage.foldername(name))[1]));

-- De inspreker zelf, of een ouder van het gezin.
create policy "voorlezen verwijderen" on storage.objects
  for delete to authenticated
  using (bucket_id = 'voorlezen'
         and public.mag_voorlezen_wissen((storage.foldername(name))[1], (storage.foldername(name))[2]));

-- Opname van één bladzijde bewaren. Geeft het oude bestand terug (dat ruimt de app daarna op).
create or replace function public.bewaar_voorlees_opname(p_member_id uuid, p_boek text, p_pagina int, p_bestand text, p_duur_ms int)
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
  insert into public.voorlees_opnames (family_id, member_id, boek, pagina, bestand, duur_ms)
  values (m.family_id, m.id, p_boek, p_pagina, p_bestand, p_duur_ms)
  on conflict (member_id, boek, pagina)
    do update set bestand = excluded.bestand, duur_ms = excluded.duur_ms, created_at = now();
  return v_oud;
end;
$$;
revoke execute on function public.bewaar_voorlees_opname(uuid, text, int, text, int) from public, anon;
grant execute on function public.bewaar_voorlees_opname(uuid, text, int, text, int) to authenticated;

-- Opname van één bladzijde weghalen (inspreker zelf of ouder). Geeft het bestand terug.
create or replace function public.wis_voorlees_opname(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.voorlees_opnames;
begin
  select * into o from public.voorlees_opnames where id = p_id;
  if o.id is null or not public.mag_voorlezen_wissen(o.family_id::text, o.member_id::text) then
    raise exception 'Niet toegestaan';
  end if;
  delete from public.voorlees_opnames where id = p_id;
  return o.bestand;
end;
$$;
revoke execute on function public.wis_voorlees_opname(uuid) from public, anon;
grant execute on function public.wis_voorlees_opname(uuid) to authenticated;
