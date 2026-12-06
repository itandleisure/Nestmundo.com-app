-- Inspiratiekaart: één gedeelde kaart met leuke plekken voor gezinnen
-- (speeltuinen, pretparken, dierentuinen, zwembaden, stranden, restaurants met speelhoek ...).
--
-- Voor ouders en opa/oma (niet voor kinderen). Iedere volwassene zet plekken op de kaart, geeft een
-- duimpje en plaatst foto's (de foto's zitten al in plek_fotos, met plek_ref 'plek:<id>').
--
-- Privacy staat voorop:
-- * Andere gezinnen zien niet wie een plek plaatste of een duimpje gaf, alleen het aantal.
-- * Alleen openbare plekken: bij plaatsen vinkt de ouder aan dat het geen woonhuis of privéadres is.
-- * De app bewaart geen locatie van gezinnen. "Waar ik nu sta" vult alleen de speld van een nieuwe plek.
-- * Eén melding is genoeg: een plek van een gezin verdwijnt meteen tot het gezin of een beheerder hem bekijkt.
--   Het gezin mag één keer terugzetten, daarna beslist de beheerder. Plekken van Nestmundo zelf blijven staan
--   en komen bij de beheerder terecht.

create table public.plekken (
  id uuid primary key default gen_random_uuid(),
  naam text not null check (char_length(naam) between 1 and 120),
  soort text not null default 'Overig' check (soort in (
    'Speeltuin', 'Binnen spelen', 'Pretpark', 'Dieren', 'Zwembad', 'Strand', 'Natuur', 'Wandelen',
    'Museum', 'Cultuur', 'Restaurant met speelhoek', 'Restaurant', 'Overig')),
  plaats text not null default '' check (char_length(plaats) <= 80),
  omschrijving text not null default '' check (char_length(omschrijving) <= 1000),
  leeftijd_min smallint check (leeftijd_min between 0 and 18),
  leeftijd_max smallint check (leeftijd_max between 0 and 18),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  info_link text not null default '' check (info_link = '' or info_link ~ '^https://[^\s"''<>]+$'),
  family_id uuid references public.families (id) on delete cascade,   -- leeg = geplaatst door Nestmundo
  geplaatst_door uuid references auth.users (id) on delete set null,
  status text not null default 'zichtbaar' check (status in ('zichtbaar', 'verborgen')),
  door_gezin_teruggezet boolean not null default false,
  verborgen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (leeftijd_min is null or leeftijd_max is null or leeftijd_min <= leeftijd_max)
);
create index plekken_zichtbaar_idx on public.plekken (status, created_at desc);
create index plekken_gezin_idx on public.plekken (family_id);

create table public.plek_duimpjes (
  plek_id uuid not null references public.plekken (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (plek_id, user_id)
);

create table public.plek_meldingen (
  id uuid primary key default gen_random_uuid(),
  plek_id uuid not null references public.plekken (id) on delete cascade,
  gemeld_door uuid not null references auth.users (id) on delete cascade,
  reden text not null check (reden in ('prive', 'klopt_niet', 'ongepast', 'anders')),
  toelichting text check (char_length(toelichting) <= 300),
  afgehandeld_at timestamptz,
  created_at timestamptz not null default now(),
  unique (plek_id, gemeld_door)
);
create index plek_meldingen_door_idx on public.plek_meldingen (gemeld_door, created_at desc);

-- Alleen via de functies hieronder.
alter table public.plekken enable row level security;
alter table public.plek_duimpjes enable row level security;
alter table public.plek_meldingen enable row level security;

-- Kaart als tegel op het ouderscherm (aan/uit te zetten bij Beheer).
alter table public.family_members drop constraint if exists family_members_home_sections_check;
alter table public.family_members add constraint family_members_home_sections_check
  check (home_sections <@ array['games', 'videos', 'learn', 'stickers', 'kaart']::text[]);

-- ---------------------------------------------------------------
-- Hulpfuncties
-- ---------------------------------------------------------------

-- Volwassene (hoofdouder, ouder of opa/oma) in welk gezin dan ook?
create or replace function public.is_any_family_adult()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.family_members
                 where user_id = auth.uid() and role in ('owner', 'parent', 'grandparent'));
$$;

create or replace function public.check_plek_invoer(
  p_naam text, p_lat double precision, p_lng double precision, p_info_link text
) returns void
language plpgsql immutable set search_path = ''
as $$
begin
  if coalesce(trim(p_naam), '') = '' then raise exception 'Geef de plek een naam'; end if;
  if p_lat is null or p_lng is null then raise exception 'Zet de plek op de kaart'; end if;
  if coalesce(p_info_link, '') <> '' and p_info_link !~ '^https://[^\s"''<>]+$' then
    raise exception 'De link moet beginnen met https://';
  end if;
end;
$$;

-- ---------------------------------------------------------------
-- Functies voor de app
-- ---------------------------------------------------------------

-- Alle plekken op de kaart. Verborgen plekken ziet alleen het eigen gezin (zodat het kan terugzetten).
create or replace function public.kaart_plekken()
returns table (
  id uuid, naam text, soort text, plaats text, omschrijving text,
  leeftijd_min smallint, leeftijd_max smallint, lat double precision, lng double precision, info_link text,
  van_ons boolean, van_nestmundo boolean, status text, mag_terugzetten boolean,
  duimpjes int, mijn_duim boolean, fotos int, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.naam, p.soort, p.plaats, p.omschrijving, p.leeftijd_min, p.leeftijd_max, p.lat, p.lng, p.info_link,
         p.family_id is not null and public.is_family_adult(p.family_id),
         p.family_id is null,
         p.status,
         p.status = 'verborgen' and not p.door_gezin_teruggezet,
         (select count(*)::int from public.plek_duimpjes d where d.plek_id = p.id),
         exists (select 1 from public.plek_duimpjes d where d.plek_id = p.id and d.user_id = auth.uid()),
         (select count(*)::int from public.plek_fotos f where f.plek_ref = 'plek:' || p.id::text and f.status = 'zichtbaar'),
         p.created_at
  from public.plekken p
  where public.is_any_family_adult()
    and (p.status = 'zichtbaar' or (p.family_id is not null and public.is_family_adult(p.family_id)))
  order by p.created_at desc
  limit 5000;
$$;

-- Eén plek (voor de plekpagina).
create or replace function public.kaart_plek(p_id uuid)
returns table (
  id uuid, naam text, soort text, plaats text, omschrijving text,
  leeftijd_min smallint, leeftijd_max smallint, lat double precision, lng double precision, info_link text,
  van_ons boolean, van_nestmundo boolean, status text, mag_terugzetten boolean,
  duimpjes int, mijn_duim boolean, fotos int, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select * from public.kaart_plekken() k where k.id = p_id;
$$;

-- Plek toevoegen.
create or replace function public.plek_toevoegen(
  p_family_id uuid, p_naam text, p_soort text, p_plaats text, p_omschrijving text,
  p_leeftijd_min smallint, p_leeftijd_max smallint, p_lat double precision, p_lng double precision,
  p_info_link text, p_openbaar_bevestigd boolean
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if not public.is_family_adult(p_family_id) then
    raise exception 'Alleen ouders en opa/oma kunnen plekken toevoegen';
  end if;
  if p_openbaar_bevestigd is distinct from true then
    raise exception 'Vink eerst aan dat dit een openbare plek is en geen woonhuis';
  end if;
  perform public.check_plek_invoer(p_naam, p_lat, p_lng, p_info_link);
  if (select count(*) from public.plekken
      where family_id = p_family_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Je hebt vandaag al veel plekken toegevoegd. Probeer het morgen opnieuw.';
  end if;
  insert into public.plekken (naam, soort, plaats, omschrijving, leeftijd_min, leeftijd_max, lat, lng,
                              info_link, family_id, geplaatst_door)
  values (trim(p_naam), coalesce(nullif(p_soort, ''), 'Overig'), trim(coalesce(p_plaats, '')),
          trim(coalesce(p_omschrijving, '')), p_leeftijd_min, p_leeftijd_max, p_lat, p_lng,
          trim(coalesce(p_info_link, '')), p_family_id, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

-- Plek aanpassen: het gezin dat hem plaatste, of een beheerder.
create or replace function public.plek_aanpassen(
  p_id uuid, p_naam text, p_soort text, p_plaats text, p_omschrijving text,
  p_leeftijd_min smallint, p_leeftijd_max smallint, p_lat double precision, p_lng double precision,
  p_info_link text
) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_family uuid;
begin
  select family_id into v_family from public.plekken where id = p_id;
  if not found then raise exception 'Plek niet gevonden'; end if;
  if not (public.is_platform_admin() or (v_family is not null and public.is_family_adult(v_family))) then
    raise exception 'Alleen het gezin dat de plek plaatste kan hem aanpassen';
  end if;
  perform public.check_plek_invoer(p_naam, p_lat, p_lng, p_info_link);
  update public.plekken
     set naam = trim(p_naam), soort = coalesce(nullif(p_soort, ''), 'Overig'), plaats = trim(coalesce(p_plaats, '')),
         omschrijving = trim(coalesce(p_omschrijving, '')), leeftijd_min = p_leeftijd_min, leeftijd_max = p_leeftijd_max,
         lat = p_lat, lng = p_lng, info_link = trim(coalesce(p_info_link, '')), updated_at = now()
   where id = p_id;
end;
$$;

-- Plek verwijderen. Een gezin kan dat alleen als er geen foto's van andere gezinnen bij staan.
-- Geeft de bestanden van de foto's terug, zodat de app ze ook uit de opslag haalt.
create or replace function public.plek_verwijderen(p_id uuid)
returns text[]
language plpgsql security definer set search_path = ''
as $$
declare
  v_family uuid;
  v_ref text := 'plek:' || p_id::text;
  v_bestanden text[];
begin
  select family_id into v_family from public.plekken where id = p_id;
  if not found then raise exception 'Plek niet gevonden'; end if;
  if not public.is_platform_admin() then
    if v_family is null or not public.is_family_adult(v_family) then
      raise exception 'Alleen het gezin dat de plek plaatste kan hem verwijderen';
    end if;
    if exists (select 1 from public.plek_fotos where plek_ref = v_ref and family_id <> v_family) then
      raise exception 'Andere gezinnen hebben hier foto''s bij gezet. Meld de plek als hij weg moet.';
    end if;
  end if;
  select coalesce(array_agg(bestand), '{}') into v_bestanden from public.plek_fotos where plek_ref = v_ref;
  delete from public.plek_fotos where plek_ref = v_ref;
  delete from public.plekken where id = p_id;
  return v_bestanden;
end;
$$;

-- Duimpje geven of weghalen. Geeft terug of je nu een duimpje hebt gegeven.
create or replace function public.plek_duim(p_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_any_family_adult() then raise exception 'Geen toegang'; end if;
  if not exists (select 1 from public.plekken where id = p_id and status = 'zichtbaar') then
    raise exception 'Plek niet gevonden';
  end if;
  delete from public.plek_duimpjes where plek_id = p_id and user_id = auth.uid();
  if found then return false; end if;
  insert into public.plek_duimpjes (plek_id, user_id) values (p_id, auth.uid());
  return true;
end;
$$;

-- Plek melden. Een plek van een gezin verdwijnt meteen; een plek van Nestmundo gaat naar de beheerder.
create or replace function public.meld_plek(p_id uuid, p_reden text, p_toelichting text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_any_family_adult() then
    raise exception 'Alleen ouders en opa/oma kunnen een plek melden';
  end if;
  if not exists (select 1 from public.plekken where id = p_id) then raise exception 'Plek niet gevonden'; end if;
  if (select count(*) from public.plek_meldingen
      where gemeld_door = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Je hebt vandaag al veel plekken gemeld. Neem contact op via Hulp en vragen.';
  end if;

  insert into public.plek_meldingen (plek_id, gemeld_door, reden, toelichting)
  values (p_id, auth.uid(), p_reden, nullif(trim(coalesce(p_toelichting, '')), ''))
  on conflict (plek_id, gemeld_door) do update
    set reden = excluded.reden, toelichting = excluded.toelichting, created_at = now(), afgehandeld_at = null;

  update public.plekken set status = 'verborgen', verborgen_at = now()
   where id = p_id and status = 'zichtbaar' and family_id is not null;
end;
$$;

-- Verborgen plek terugzetten. Het gezin mag dat één keer, daarna alleen een beheerder.
create or replace function public.zet_plek_terug(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare p public.plekken%rowtype;
begin
  select * into p from public.plekken where id = p_id;
  if not found then raise exception 'Plek niet gevonden'; end if;
  if public.is_platform_admin() then
    null;
  elsif p.family_id is not null and public.is_family_adult(p.family_id) then
    if p.door_gezin_teruggezet then
      raise exception 'Deze plek is opnieuw gemeld. Een beheerder van Nestmundo bekijkt hem.';
    end if;
  else
    raise exception 'Geen toegang';
  end if;
  update public.plekken
     set status = 'zichtbaar', verborgen_at = null,
         door_gezin_teruggezet = door_gezin_teruggezet or not public.is_platform_admin()
   where id = p_id;
  update public.plek_meldingen set afgehandeld_at = now() where plek_id = p_id and afgehandeld_at is null;
end;
$$;

-- Beheer: gemelde plekken (verborgen plekken en plekken van Nestmundo met open meldingen).
create or replace function public.admin_plekken_gemeld()
returns table (
  id uuid, naam text, soort text, plaats text, omschrijving text, lat double precision, lng double precision,
  status text, van_nestmundo boolean, family_name text, door_gezin_teruggezet boolean, meldingen jsonb
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query
  select p.id, p.naam, p.soort, p.plaats, p.omschrijving, p.lat, p.lng, p.status, p.family_id is null,
         fa.name, p.door_gezin_teruggezet,
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.plek_meldingen m where m.plek_id = p.id and m.afgehandeld_at is null), '[]'::jsonb)
  from public.plekken p
  left join public.families fa on fa.id = p.family_id
  where p.status = 'verborgen'
     or exists (select 1 from public.plek_meldingen m where m.plek_id = p.id and m.afgehandeld_at is null)
  order by p.verborgen_at nulls last;
end;
$$;

-- Beheer: plek van Nestmundo op de kaart zetten (de app zoekt plekken zonder speld één keer op naam op).
create or replace function public.admin_plek_locatie(p_id uuid, p_lat double precision, p_lng double precision)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.plekken set lat = p_lat, lng = p_lng, updated_at = now() where id = p_id and lat is null;
end;
$$;

revoke execute on function public.is_any_family_adult() from public, anon;
revoke execute on function public.check_plek_invoer(text, double precision, double precision, text) from public, anon;
revoke execute on function public.kaart_plekken() from public, anon;
revoke execute on function public.kaart_plek(uuid) from public, anon;
revoke execute on function public.plek_toevoegen(uuid, text, text, text, text, smallint, smallint, double precision, double precision, text, boolean) from public, anon;
revoke execute on function public.plek_aanpassen(uuid, text, text, text, text, smallint, smallint, double precision, double precision, text) from public, anon;
revoke execute on function public.plek_verwijderen(uuid) from public, anon;
revoke execute on function public.plek_duim(uuid) from public, anon;
revoke execute on function public.meld_plek(uuid, text, text) from public, anon;
revoke execute on function public.zet_plek_terug(uuid) from public, anon;
revoke execute on function public.admin_plekken_gemeld() from public, anon;
revoke execute on function public.admin_plek_locatie(uuid, double precision, double precision) from public, anon;
grant execute on function public.is_any_family_adult() to authenticated;
grant execute on function public.kaart_plekken() to authenticated;
grant execute on function public.kaart_plek(uuid) to authenticated;
grant execute on function public.plek_toevoegen(uuid, text, text, text, text, smallint, smallint, double precision, double precision, text, boolean) to authenticated;
grant execute on function public.plek_aanpassen(uuid, text, text, text, text, smallint, smallint, double precision, double precision, text) to authenticated;
grant execute on function public.plek_verwijderen(uuid) to authenticated;
grant execute on function public.plek_duim(uuid) to authenticated;
grant execute on function public.meld_plek(uuid, text, text) to authenticated;
grant execute on function public.zet_plek_terug(uuid) to authenticated;
grant execute on function public.admin_plekken_gemeld() to authenticated;
grant execute on function public.admin_plek_locatie(uuid, double precision, double precision) to authenticated;

-- ---------------------------------------------------------------
-- Startplekken van Nestmundo rond Málaga (de proefregio): pretparken, dierenparken en restaurants
-- met speelhoek. Zonder speld: de app zoekt ze bij het openen één keer op naam en plaats op.
-- Geen foto's (auteursrecht); gezinnen zetten er zelf foto's bij.
-- ---------------------------------------------------------------
insert into public.plekken (id, naam, soort, plaats, omschrijving, info_link) values
  ('6e570001-0000-4000-8000-000000000001', 'Aquavelis', 'Pretpark', 'Torre del Mar',
   'Waterpark met glijbanen, een golfslagbad en een kinderdeel. Alleen in de zomer open.', 'https://www.aquavelis.com/'),
  ('6e570001-0000-4000-8000-000000000002', 'Tivoli World', 'Pretpark', 'Benalmádena',
   'Klassiek pretpark met attracties voor kleine en grote kinderen, shows en eetgelegenheden.', 'https://www.tivoli.es/'),
  ('6e570001-0000-4000-8000-000000000003', 'Aqualand Torremolinos', 'Pretpark', 'Torremolinos',
   'Waterpark met snelle glijbanen, een kinderzone en een golfslagbad voor het hele gezin. Alleen in de zomer.', 'https://www.aqualand.es/'),
  ('6e570001-0000-4000-8000-000000000004', 'Aquamijas', 'Pretpark', 'Mijas',
   'Rustiger waterpark, fijn voor jonge kinderen: kinderbaden en een kinderdeel, plus een paar wilde glijbanen. Alleen in de zomer.', 'https://www.aquamijas.com/'),
  ('6e570002-0000-4000-8000-000000000001', 'Selwo Marina', 'Dieren', 'Benalmádena',
   'Dolfijnen, zeeleeuwen, pinguïns en shows. Ligt naast de kabelbaan van Benalmádena.', 'https://www.selwomarina.es/'),
  ('6e570002-0000-4000-8000-000000000002', 'Selwo Aventura', 'Dieren', 'Estepona',
   'Safaripark met wilde dieren, een rit door het park en avonturen zoals hangbruggen.', 'https://www.selwo.es/'),
  ('6e570002-0000-4000-8000-000000000003', 'Bioparc Fuengirola', 'Dieren', 'Fuengirola',
   'Dierentuin met tropische natuur, midden in Fuengirola. Ook leuk met warm weer, veel schaduw.', 'https://www.bioparcfuengirola.es/'),
  ('6e570002-0000-4000-8000-000000000004', 'Parque Ornitológico Loro Sexi', 'Dieren', 'Almuñécar',
   'Vogelpark met papegaaien en andere tropische vogels, onder het kasteel van Almuñécar. Klein en goed te doen met jonge kinderen.', ''),
  ('6e570002-0000-4000-8000-000000000005', 'Crocodile Park', 'Dieren', 'Torremolinos',
   'Krokodillenpark met honderden krokodillen, ook hele grote, en uitleg tijdens een rondleiding.', ''),
  ('6e570002-0000-4000-8000-000000000006', 'Sea Life Benalmádena', 'Dieren', 'Benalmádena',
   'Aquarium bij de jachthaven, met haaien, roggen en een tunnel onder water. Fijn als het regent of te heet is.', 'https://www.visitsealife.com/benalmadena/'),
  ('6e570002-0000-4000-8000-000000000007', 'Mariposario de Benalmádena', 'Dieren', 'Benalmádena',
   'Vlindertuin met honderden tropische vlinders die vrij rondvliegen. Kort bezoek, leuk te combineren met de kabelbaan.', ''),
  ('6e570002-0000-4000-8000-000000000008', 'Lobo Park', 'Dieren', 'Antequera',
   'Wolvenpark in de bergen bij Antequera, met rondleidingen langs de wolven en een boerderijtje.', ''),
  ('6e570003-0000-4000-8000-000000000001', 'Parada en la Granja', 'Restaurant met speelhoek', 'Benagalbón',
   'Restaurant met een grote speelplek met toezicht: zandbak, glijbaan, tipi en een boerderijtje.', ''),
  ('6e570003-0000-4000-8000-000000000002', 'Riosol', 'Restaurant met speelhoek', 'Rincón de la Victoria',
   'Restaurant met een groot kinderdeel: springkussens en schommels, in het weekend met spelletjes.', '')
on conflict (id) do nothing;
