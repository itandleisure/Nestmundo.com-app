-- Foto's bij plekken op de inspiratiekaart (speeltuinen, parken, stranden, ...).
--
-- Privacy staat voorop:
-- * Foto's worden op het toestel zelf verkleind, gezichten worden daar vervaagd en alle
--   EXIF-gegevens (zoals GPS) verdwijnen omdat de app de foto opnieuw tekent. Er gaat
--   niets naar een externe dienst.
-- * Plaatsen kan alleen als de ouder heeft aangevinkt dat er niemand herkenbaar op staat.
-- * Andere gezinnen zien de foto, maar niet wie hem plaatste.
-- * Eén melding is genoeg: de foto verdwijnt meteen tot het eigen gezin of een beheerder
--   hem bekijkt. Het gezin mag een foto één keer terugzetten; wordt hij daarna opnieuw
--   gemeld, dan beslist alleen een beheerder.
--
-- plek_ref is de sleutel van de plek op de kaart, bijvoorbeeld een OpenStreetMap-id
-- ('osm:node/123') of een eigen plek-id. De kaart zelf komt in een latere stap.

create table public.plek_fotos (
  id uuid primary key default gen_random_uuid(),
  plek_ref text not null check (char_length(plek_ref) between 1 and 120),
  family_id uuid not null references public.families (id) on delete cascade,
  geplaatst_door uuid references auth.users (id) on delete set null,
  bestand text not null unique,
  breedte int check (breedte between 1 and 4000),
  hoogte int check (hoogte between 1 and 4000),
  gezichten_vervaagd int not null default 0 check (gezichten_vervaagd >= 0),
  niemand_herkenbaar_bevestigd boolean not null check (niemand_herkenbaar_bevestigd),
  status text not null default 'zichtbaar' check (status in ('zichtbaar', 'verborgen')),
  door_gezin_teruggezet boolean not null default false,
  verborgen_at timestamptz,
  created_at timestamptz not null default now()
);
create index plek_fotos_plek_idx on public.plek_fotos (plek_ref, created_at desc) where status = 'zichtbaar';
create index plek_fotos_gezin_idx on public.plek_fotos (family_id, created_at desc);

create table public.plek_foto_meldingen (
  id uuid primary key default gen_random_uuid(),
  foto_id uuid not null references public.plek_fotos (id) on delete cascade,
  gemeld_door uuid not null references auth.users (id) on delete cascade,
  reden text not null check (reden in ('kind', 'persoon', 'prive', 'anders')),
  toelichting text check (char_length(toelichting) <= 300),
  afgehandeld_at timestamptz,
  created_at timestamptz not null default now(),
  unique (foto_id, gemeld_door)
);
create index plek_foto_meldingen_door_idx on public.plek_foto_meldingen (gemeld_door, created_at desc);

-- Alleen via de functies hieronder; geen directe toegang tot de tabellen.
alter table public.plek_fotos enable row level security;
alter table public.plek_foto_meldingen enable row level security;

-- ---------------------------------------------------------------
-- Hulpfuncties
-- ---------------------------------------------------------------

-- Volwassene (hoofdouder, ouder of opa/oma) in dit gezin?
create or replace function public.is_family_adult(fid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.family_members
    where family_id = fid and user_id = auth.uid() and role in ('owner', 'parent', 'grandparent')
  );
$$;

-- Lid van welk gezin dan ook?
create or replace function public.is_any_family_member()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.family_members where user_id = auth.uid());
$$;

-- Mag de ingelogde gebruiker dit bestand in de opslag zien?
create or replace function public.mag_plekfoto_zien(p_bestand text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.plek_fotos f
    where f.bestand = p_bestand
      and (
        (f.status = 'zichtbaar' and public.is_any_family_member())
        or public.is_family_adult(f.family_id)
        or public.is_platform_admin()
      )
  );
$$;

-- Mag de ingelogde gebruiker in deze map (= gezins-id) uploaden of verwijderen?
create or replace function public.mag_plekfoto_map(p_map text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.family_members
    where family_id::text = p_map and user_id = auth.uid() and role in ('owner', 'parent', 'grandparent')
  );
$$;

-- ---------------------------------------------------------------
-- Opslag: privé bucket, alleen JPEG, maximaal 3 MB.
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plek-fotos', 'plek-fotos', false, 3145728, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "plekfoto uploaden in eigen gezinsmap" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'plek-fotos' and public.mag_plekfoto_map((storage.foldername(name))[1]));

create policy "plekfoto bekijken" on storage.objects
  for select to authenticated
  using (bucket_id = 'plek-fotos' and public.mag_plekfoto_zien(name));

create policy "plekfoto verwijderen door gezin of beheerder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'plek-fotos'
         and (public.mag_plekfoto_map((storage.foldername(name))[1]) or public.is_platform_admin()));

-- ---------------------------------------------------------------
-- Functies voor de app
-- ---------------------------------------------------------------

-- Foto plaatsen nadat het bestand is geüpload naar '<gezins-id>/<naam>.jpg'.
create or replace function public.plaats_plek_foto(
  p_family_id uuid,
  p_plek_ref text,
  p_bestand text,
  p_breedte int,
  p_hoogte int,
  p_gezichten_vervaagd int,
  p_niemand_herkenbaar boolean
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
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
                                 gezichten_vervaagd, niemand_herkenbaar_bevestigd)
  values (trim(p_plek_ref), p_family_id, auth.uid(), p_bestand, p_breedte, p_hoogte,
          greatest(coalesce(p_gezichten_vervaagd, 0), 0), true)
  returning id into v_id;
  return v_id;
end;
$$;

-- Zichtbare foto's bij een plek. Andere gezinnen zien niet wie de foto plaatste.
create or replace function public.plek_fotos_bij(p_plek_ref text)
returns table (id uuid, bestand text, breedte int, hoogte int, created_at timestamptz, van_ons boolean)
language sql stable security definer set search_path = ''
as $$
  select f.id, f.bestand, f.breedte, f.hoogte, f.created_at, public.is_family_adult(f.family_id)
  from public.plek_fotos f
  where f.plek_ref = p_plek_ref
    and f.status = 'zichtbaar'
    and public.is_any_family_member()
  order by f.created_at desc
  limit 60;
$$;

-- Foto melden. Eén melding is genoeg: de foto verdwijnt meteen.
create or replace function public.meld_plek_foto(p_foto_id uuid, p_reden text, p_toelichting text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.family_members
                 where user_id = auth.uid() and role in ('owner', 'parent', 'grandparent')) then
    raise exception 'Alleen ouders en opa/oma kunnen een foto melden';
  end if;
  if not exists (select 1 from public.plek_fotos where id = p_foto_id) then
    raise exception 'Foto niet gevonden';
  end if;
  if (select count(*) from public.plek_foto_meldingen
      where gemeld_door = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Je hebt vandaag al veel foto''s gemeld. Neem contact op via Hulp en vragen.';
  end if;

  insert into public.plek_foto_meldingen (foto_id, gemeld_door, reden, toelichting)
  values (p_foto_id, auth.uid(), p_reden, nullif(trim(coalesce(p_toelichting, '')), ''))
  on conflict (foto_id, gemeld_door) do update
    set reden = excluded.reden, toelichting = excluded.toelichting,
        created_at = now(), afgehandeld_at = null;

  update public.plek_fotos
     set status = 'verborgen', verborgen_at = now()
   where id = p_foto_id and status = 'zichtbaar';
end;
$$;

-- Foto's van het eigen gezin, met status en de redenen van open meldingen.
create or replace function public.mijn_plek_fotos(p_family_id uuid)
returns table (
  id uuid, plek_ref text, bestand text, status text, created_at timestamptz,
  gezichten_vervaagd int, redenen text[], mag_terugzetten boolean
)
language sql stable security definer set search_path = ''
as $$
  select f.id, f.plek_ref, f.bestand, f.status, f.created_at, f.gezichten_vervaagd,
         coalesce((select array_agg(distinct m.reden) from public.plek_foto_meldingen m
                   where m.foto_id = f.id and m.afgehandeld_at is null), '{}'),
         f.status = 'verborgen' and not f.door_gezin_teruggezet
  from public.plek_fotos f
  where f.family_id = p_family_id
    and public.is_family_adult(p_family_id)
  order by f.created_at desc;
$$;

-- Verborgen foto terugzetten. Het gezin mag dat één keer, daarna alleen een beheerder.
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

-- Foto verwijderen (gezin of beheerder). Geeft het bestandspad terug,
-- zodat de app ook het bestand uit de opslag haalt.
create or replace function public.verwijder_plek_foto(p_foto_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_bestand text;
  v_family uuid;
begin
  select bestand, family_id into v_bestand, v_family from public.plek_fotos where id = p_foto_id;
  if not found then
    raise exception 'Foto niet gevonden';
  end if;
  if not (public.is_family_adult(v_family) or public.is_platform_admin()) then
    raise exception 'Geen toegang';
  end if;
  delete from public.plek_fotos where id = p_foto_id;
  return v_bestand;
end;
$$;

-- Beheer: verborgen (gemelde) foto's met hun meldingen.
create or replace function public.admin_plek_fotos_gemeld()
returns table (
  id uuid, plek_ref text, bestand text, created_at timestamptz, verborgen_at timestamptz,
  door_gezin_teruggezet boolean, gezichten_vervaagd int, family_name text, meldingen jsonb
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Alleen voor beheerders';
  end if;
  return query
  select f.id, f.plek_ref, f.bestand, f.created_at, f.verborgen_at, f.door_gezin_teruggezet,
         f.gezichten_vervaagd, fa.name,
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.plek_foto_meldingen m
                   where m.foto_id = f.id and m.afgehandeld_at is null), '[]'::jsonb)
  from public.plek_fotos f
  join public.families fa on fa.id = f.family_id
  where f.status = 'verborgen'
  order by f.verborgen_at nulls last;
end;
$$;

revoke execute on function public.plaats_plek_foto(uuid, text, text, int, int, int, boolean) from public, anon;
revoke execute on function public.plek_fotos_bij(text) from public, anon;
revoke execute on function public.meld_plek_foto(uuid, text, text) from public, anon;
revoke execute on function public.mijn_plek_fotos(uuid) from public, anon;
revoke execute on function public.zet_plek_foto_terug(uuid) from public, anon;
revoke execute on function public.verwijder_plek_foto(uuid) from public, anon;
revoke execute on function public.admin_plek_fotos_gemeld() from public, anon;
grant execute on function public.plaats_plek_foto(uuid, text, text, int, int, int, boolean) to authenticated;
grant execute on function public.plek_fotos_bij(text) to authenticated;
grant execute on function public.meld_plek_foto(uuid, text, text) to authenticated;
grant execute on function public.mijn_plek_fotos(uuid) to authenticated;
grant execute on function public.zet_plek_foto_terug(uuid) to authenticated;
grant execute on function public.verwijder_plek_foto(uuid) to authenticated;
grant execute on function public.admin_plek_fotos_gemeld() to authenticated;
