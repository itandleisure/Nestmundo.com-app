-- Foto's ter controle.
-- De ouder zet zelf smileys op gezichten. Daarna kijkt de app (op het toestel) of er nog een gezicht
-- zonder smiley op staat. Zo ja, dan komt de foto niet online maar krijgt hij de status 'controle':
-- alleen een beheerder ziet hem. De beheerder zet er zo nodig smileys bij (dan komt er een nieuwe
-- versie en wordt de oude meteen gewist) en keurt hem goed, of verwijdert hem.
-- Een foto die 14 dagen niet bekeken is, verdwijnt vanzelf.
-- Er wordt nooit een origineel zonder smileys opgeslagen: het bestand is de foto zoals de ouder hem afdekte,
-- verkleind en zonder locatie- en toestelgegevens.

alter table public.plek_fotos drop constraint if exists plek_fotos_status_check;
alter table public.plek_fotos add constraint plek_fotos_status_check
  check (status in ('zichtbaar', 'verborgen', 'controle'));
alter table public.plek_fotos add column if not exists open_gezichten int not null default 0 check (open_gezichten >= 0);

-- Bij de controle mag de app de foto (bestandsnaam en grootte) nog vervangen door een beter afgedekte versie.

-- 1. Plaatsen: met het aantal gezichten dat de app zonder smiley zag.
drop function if exists public.plaats_plek_foto(uuid, text, text, int, int, int, boolean);
create or replace function public.plaats_plek_foto(
  p_family_id uuid,
  p_plek_ref text,
  p_bestand text,
  p_breedte int,
  p_hoogte int,
  p_gezichten_vervaagd int,
  p_niemand_herkenbaar boolean,
  p_open_gezichten int default 0,
  p_ter_controle boolean default false
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_controle boolean := coalesce(p_ter_controle, false) or coalesce(p_open_gezichten, 0) > 0;
begin
  if not public.is_family_adult(p_family_id) then
    raise exception 'Alleen ouders en opa/oma kunnen foto''s plaatsen';
  end if;
  if p_niemand_herkenbaar is distinct from true then
    raise exception 'Vink eerst aan dat er niemand herkenbaar op de foto staat';
  end if;
  if p_bestand !~ ('^' || p_family_id::text || '/[0-9a-f-]{36}\.jpg$') then
    raise exception 'Ongeldig bestand';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'plek-fotos' and name = p_bestand) then
    raise exception 'Foto niet gevonden';
  end if;
  if (select count(*) from public.plek_fotos
      where family_id = p_family_id and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Je hebt vandaag al veel foto''s geplaatst. Probeer het morgen opnieuw.';
  end if;

  insert into public.plek_fotos (plek_ref, family_id, geplaatst_door, bestand, breedte, hoogte,
                                 gezichten_vervaagd, niemand_herkenbaar_bevestigd, status, open_gezichten)
  values (trim(p_plek_ref), p_family_id, auth.uid(), p_bestand, p_breedte, p_hoogte,
          greatest(coalesce(p_gezichten_vervaagd, 0), 0), true,
          case when v_controle then 'controle' else 'zichtbaar' end,
          greatest(coalesce(p_open_gezichten, 0), 0))
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.plaats_plek_foto(uuid, text, text, int, int, int, boolean, int, boolean) from public, anon;
grant execute on function public.plaats_plek_foto(uuid, text, text, int, int, int, boolean, int, boolean) to authenticated;

-- 2. Terugzetten: een foto ter controle mag alleen een beheerder vrijgeven.
create or replace function public.zet_plek_foto_terug(p_foto_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  f public.plek_fotos%rowtype;
begin
  select * into f from public.plek_fotos where id = p_foto_id;
  if not found then
    raise exception 'Foto niet gevonden';
  end if;
  if public.is_platform_admin() then
    null;
  elsif public.is_family_adult(f.family_id) then
    if f.status = 'controle' then
      raise exception 'Deze foto wordt eerst door Nestmundo bekeken.';
    end if;
    if f.door_gezin_teruggezet then
      raise exception 'Deze foto is opnieuw gemeld. Een beheerder van Nestmundo bekijkt hem.';
    end if;
  else
    raise exception 'Geen toegang';
  end if;

  update public.plek_fotos
     set status = 'zichtbaar', verborgen_at = null,
         door_gezin_teruggezet = door_gezin_teruggezet or not public.is_platform_admin()
   where id = p_foto_id;
  update public.plek_foto_meldingen set afgehandeld_at = now()
   where foto_id = p_foto_id and afgehandeld_at is null;
end;
$$;

-- 3. Beheer: foto's ter controle (oudste eerst).
create or replace function public.admin_plek_fotos_controle()
returns table (id uuid, plek_ref text, plek_naam text, bestand text, breedte int, hoogte int,
               created_at timestamptz, gezichten_vervaagd int, open_gezichten int, nummer bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Alleen voor beheerders';
  end if;
  return query
  select f.id, f.plek_ref,
         (select p.naam from public.plekken p where 'plek:' || p.id::text = f.plek_ref),
         f.bestand, f.breedte, f.hoogte, f.created_at, f.gezichten_vervaagd, f.open_gezichten, f.nummer
  from public.plek_fotos f
  where f.status = 'controle'
  order by f.created_at;
end;
$$;
revoke execute on function public.admin_plek_fotos_controle() from public, anon;
grant execute on function public.admin_plek_fotos_controle() to authenticated;

-- 4. Beheer: goedkeuren, eventueel met een nieuwe (beter afgedekte) versie.
-- Geeft het oude bestandspad terug als dat vervangen is, zodat de beheeromgeving het meteen wist.
create or replace function public.admin_keur_plek_foto(p_foto_id uuid, p_nieuw_bestand text default null)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  f public.plek_fotos%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'Alleen voor beheerders';
  end if;
  select * into f from public.plek_fotos where id = p_foto_id;
  if not found then
    raise exception 'Foto niet gevonden';
  end if;
  if p_nieuw_bestand is not null then
    if p_nieuw_bestand !~ ('^' || f.family_id::text || '/[0-9a-f-]{36}\.jpg$') then
      raise exception 'Ongeldig bestand';
    end if;
    if not exists (select 1 from storage.objects where bucket_id = 'plek-fotos' and name = p_nieuw_bestand) then
      raise exception 'Foto niet gevonden';
    end if;
  end if;
  update public.plek_fotos
     set status = 'zichtbaar', verborgen_at = null, open_gezichten = 0,
         bestand = coalesce(p_nieuw_bestand, bestand)
   where id = p_foto_id;
  return case when p_nieuw_bestand is not null and p_nieuw_bestand <> f.bestand then f.bestand end;
end;
$$;
revoke execute on function public.admin_keur_plek_foto(uuid, text) from public, anon;
grant execute on function public.admin_keur_plek_foto(uuid, text) to authenticated;

-- Beheerders mogen een nieuwe versie in de map van het gezin zetten.
drop policy if exists "plekfoto uploaden door beheerder" on storage.objects;
create policy "plekfoto uploaden door beheerder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'plek-fotos' and public.is_platform_admin());

-- 5. Opruimen: foto's die 14 dagen ter controle staan verdwijnen.
-- De rij gaat meteen weg (dan kan niemand het bestand meer opvragen). Het bestand zelf wist de
-- beheeromgeving via de opslag-API (direct wissen in storage.objects mag niet); tot die tijd staat het
-- in plek_fotos_te_wissen.
create table if not exists public.plek_fotos_te_wissen (
  bestand text primary key,
  created_at timestamptz not null default now()
);
alter table public.plek_fotos_te_wissen enable row level security;

create or replace function public.ruim_plek_fotos_controle_op()
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  n int;
begin
  with weg as (
    delete from public.plek_fotos
     where status = 'controle' and created_at < now() - interval '14 days'
    returning bestand
  )
  insert into public.plek_fotos_te_wissen (bestand) select bestand from weg on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.ruim_plek_fotos_controle_op() from public, anon, authenticated;

-- Beheer: eerst opruimen, dan de te wissen bestanden teruggeven (en van de lijst halen).
create or replace function public.admin_plek_fotos_opruimen()
returns text[]
language plpgsql security definer set search_path = ''
as $$
declare
  v text[];
begin
  if not public.is_platform_admin() then
    raise exception 'Alleen voor beheerders';
  end if;
  perform public.ruim_plek_fotos_controle_op();
  with weg as (delete from public.plek_fotos_te_wissen returning bestand)
  select coalesce(array_agg(bestand), '{}') into v from weg;
  return v;
end;
$$;
revoke execute on function public.admin_plek_fotos_opruimen() from public, anon;
grant execute on function public.admin_plek_fotos_opruimen() to authenticated;

-- Elke nacht opruimen, als pg_cron aan staat. Anders gebeurt het bij het openen van Beheer.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('plek-fotos-controle-opruimen', '17 3 * * *', 'select public.ruim_plek_fotos_controle_op()');
  end if;
end;
$$;
