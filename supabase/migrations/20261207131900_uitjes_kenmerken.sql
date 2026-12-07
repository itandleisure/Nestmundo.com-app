-- Uitjes: nieuwe soorten en kenmerken.
-- * "Binnen spelen" heet voortaan "Indoor speelparadijs", "Restaurant met speelhoek" heet "Kindvriendelijk restaurant",
--   en de soort Trampolinepark komt erbij.
-- * Kenmerken (badges) om op te filteren, naast de soort. Zo kun je ook stranden onderverdelen:
--   kinderfeestjes, regen (ook bij regen / binnen), speelplek (speeltuin of speelhoek erbij),
--   ondiep (rustig, ondiep water), schaduw, kinderen (speciaal voor kinderen gemaakt, bv. een kindermuseum).
alter table public.plekken drop constraint if exists plekken_soort_check;
update public.plekken set soort = 'Indoor speelparadijs' where soort = 'Binnen spelen';
update public.plekken set soort = 'Kindvriendelijk restaurant' where soort = 'Restaurant met speelhoek';
alter table public.plekken add constraint plekken_soort_check check (soort in (
  'Speeltuin', 'Indoor speelparadijs', 'Trampolinepark', 'Pretpark', 'Minigolf', 'Bowling', 'Klimbos', 'Dieren',
  'Zwembad', 'Strand', 'Natuur', 'Wandelen', 'Museum', 'Cultuur', 'Kindvriendelijk restaurant', 'Restaurant', 'Overig'));

alter table public.plekken add column if not exists kenmerken text[] not null default '{}'
  check (kenmerken <@ array['kinderfeestjes', 'regen', 'speelplek', 'ondiep', 'schaduw', 'kinderen']::text[]);

-- Alleen bekende kenmerken, elk één keer.
create or replace function public.schone_kenmerken(p text[])
returns text[]
language sql immutable set search_path = ''
as $$
  select coalesce(array_agg(distinct k order by k), '{}')
  from unnest(coalesce(p, '{}')) k
  where k = any (array['kinderfeestjes', 'regen', 'speelplek', 'ondiep', 'schaduw', 'kinderen']);
$$;
revoke execute on function public.schone_kenmerken(text[]) from public, anon;

drop function if exists public.kaart_plek(uuid);
drop function if exists public.kaart_plekken();

create function public.kaart_plekken()
returns table (
  id uuid, naam text, soort text, plaats text, omschrijving text,
  leeftijd_min smallint, leeftijd_max smallint, lat double precision, lng double precision, info_link text,
  van_ons boolean, van_nestmundo boolean, status text, mag_terugzetten boolean,
  duimpjes int, mijn_duim boolean, fotos int, created_at timestamptz, prijs text, kenmerken text[]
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
         p.created_at,
         p.prijs,
         p.kenmerken
  from public.plekken p
  where public.is_any_family_adult()
    and (p.status = 'zichtbaar' or (p.family_id is not null and public.is_family_adult(p.family_id)))
  order by p.created_at desc
  limit 5000;
$$;

create function public.kaart_plek(p_id uuid)
returns table (
  id uuid, naam text, soort text, plaats text, omschrijving text,
  leeftijd_min smallint, leeftijd_max smallint, lat double precision, lng double precision, info_link text,
  van_ons boolean, van_nestmundo boolean, status text, mag_terugzetten boolean,
  duimpjes int, mijn_duim boolean, fotos int, created_at timestamptz, prijs text, kenmerken text[]
)
language sql stable security definer set search_path = ''
as $$
  select * from public.kaart_plekken() k where k.id = p_id;
$$;

drop function if exists public.plek_toevoegen(uuid, text, text, text, text, smallint, smallint, double precision, double precision, text, boolean, text);
drop function if exists public.plek_aanpassen(uuid, text, text, text, text, smallint, smallint, double precision, double precision, text, text);

create function public.plek_toevoegen(
  p_family_id uuid, p_naam text, p_soort text, p_plaats text, p_omschrijving text,
  p_leeftijd_min smallint, p_leeftijd_max smallint, p_lat double precision, p_lng double precision,
  p_info_link text, p_openbaar_bevestigd boolean, p_prijs text default null, p_kenmerken text[] default null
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
                              info_link, family_id, geplaatst_door, prijs, kenmerken)
  values (trim(p_naam), coalesce(nullif(p_soort, ''), 'Overig'), trim(coalesce(p_plaats, '')),
          trim(coalesce(p_omschrijving, '')), p_leeftijd_min, p_leeftijd_max, p_lat, p_lng,
          trim(coalesce(p_info_link, '')), p_family_id, auth.uid(), nullif(p_prijs, ''), public.schone_kenmerken(p_kenmerken))
  returning id into v_id;
  return v_id;
end;
$$;

create function public.plek_aanpassen(
  p_id uuid, p_naam text, p_soort text, p_plaats text, p_omschrijving text,
  p_leeftijd_min smallint, p_leeftijd_max smallint, p_lat double precision, p_lng double precision,
  p_info_link text, p_prijs text default null, p_kenmerken text[] default null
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
         lat = p_lat, lng = p_lng, info_link = trim(coalesce(p_info_link, '')), prijs = nullif(p_prijs, ''), kenmerken = public.schone_kenmerken(p_kenmerken),
         updated_at = now()
   where id = p_id;
end;
$$;

revoke execute on function public.kaart_plekken() from public, anon;
revoke execute on function public.kaart_plek(uuid) from public, anon;
revoke execute on function public.plek_toevoegen(uuid, text, text, text, text, smallint, smallint, double precision, double precision, text, boolean, text, text[]) from public, anon;
revoke execute on function public.plek_aanpassen(uuid, text, text, text, text, smallint, smallint, double precision, double precision, text, text, text[]) from public, anon;
grant execute on function public.kaart_plekken() to authenticated;
grant execute on function public.kaart_plek(uuid) to authenticated;
grant execute on function public.plek_toevoegen(uuid, text, text, text, text, smallint, smallint, double precision, double precision, text, boolean, text, text[]) to authenticated;
grant execute on function public.plek_aanpassen(uuid, text, text, text, text, smallint, smallint, double precision, double precision, text, text, text[]) to authenticated;


-- Kenmerken bij de startplekken waar we het zeker weten.
update public.plekken set kenmerken = array['speelplek'] where id in
  ('6e570003-0000-4000-8000-000000000001', '6e570003-0000-4000-8000-000000000002');
update public.plekken set kenmerken = array['regen'] where id in
  ('6e570002-0000-4000-8000-000000000006', '6e570002-0000-4000-8000-000000000007');
update public.plekken set kenmerken = array['schaduw'] where id in
  ('6e570002-0000-4000-8000-000000000003', '6e570005-0000-4000-8000-000000000001');
update public.plekken set kenmerken = array['kinderfeestjes', 'schaduw'] where id = '6e570005-0000-4000-8000-000000000002';

-- Startplek: trampolinepark in Málaga.
insert into public.plekken (id, naam, soort, plaats, omschrijving, leeftijd_min, prijs, kenmerken) values
  ('6e570006-0000-4000-8000-000000000001', 'Altitude Trampoline Park Málaga', 'Trampolinepark',
   'Carretera de la Azucarera Intelhorce 18, Málaga',
   'Groot trampolinepark met daarnaast een speelparadijs met doolhoven en een hoekje voor de allerkleinsten (0–3 jaar). Onder de 7 jaar springen met een volwassene erbij. Betaald per uur springen; kijk vooraf of het open is.',
   null, 'betaald', array['regen'])
on conflict (id) do nothing;
