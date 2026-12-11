-- Aanbevolen bedrijven: een gids met gestorías, artsen, makelaars en andere bedrijven, aanbevolen door gezinnen.
--
-- Aanbevelingen zijn nooit te koop:
-- * Er bestaat geen bedrijfsaccount, geen betaalde vermelding en geen kolom om iets "uit te lichten".
-- * Een bedrijf staat alleen in de gids zolang minstens één gezin het aanraadt.
-- * De volgorde is alleen het aantal gezinnen dat het aanraadt (daarna de naam). Niemand kan hoger komen door te betalen.
-- * Elk gezin kan een bedrijf maar één keer aanraden, en alleen met twee vinkjes: "wij waren hier zelf klant" en
--   "ik krijg hier niets voor en werk er niet".
--
-- Privacy:
-- * Andere gezinnen zien niet wie iets aanraadt ("Een gezin" / "Jullie").
-- * In de aanbeveling haalt de database telefoonnummers, e-mailadressen, links en de namen uit het eigen gezin weg
--   (gids_tekst_opschonen). Telefoon en website van het bedrijf zelf staan in aparte velden.
-- * Alleen bedrijven en praktijken, geen privépersonen (vinkje bij toevoegen, en een meldreden).
--
-- Melden:
-- * Een aanbeveling verdwijnt na één melding; het gezin mag één keer terugzetten, daarna beslist de beheerder.
-- * Een bedrijf verdwijnt meteen bij de meldreden "reclame" of "privépersoon". Bij "bestaat niet meer" of
--   "gegevens kloppen niet" blijft het staan en kijkt de beheerder ernaar.

create table public.gids_bedrijven (
  id uuid primary key default gen_random_uuid(),
  naam text not null check (char_length(trim(naam)) between 2 and 120),
  soort text not null check (soort in ('gestoria', 'belasting', 'juridisch', 'vertaler', 'huisarts', 'kinderarts', 'tandarts',
                                       'zorg', 'makelaar', 'verhuizer', 'verzekering', 'garage', 'vakman', 'overig')),
  land text not null check (land ~ '^[A-Z]{2}$'),
  plaats text not null check (char_length(trim(plaats)) between 2 and 80),
  adres text check (char_length(adres) <= 200),
  telefoon text check (telefoon ~ '^\+?[0-9][0-9 ()./-]{5,24}$'),
  website text check (char_length(website) <= 300 and website ~ '^https://[^\s"''<>]{4,}$'),
  talen text[] not null default '{}' check (talen <@ array['nl', 'es', 'en', 'de', 'fr', 'it', 'pt']::text[]),
  toegevoegd_door_gezin uuid references public.families (id) on delete set null,
  status text not null default 'zichtbaar' check (status in ('zichtbaar', 'verborgen')),
  verborgen_at timestamptz,
  created_at timestamptz not null default now(),
  bijgewerkt_at timestamptz not null default now()
);
-- Hetzelfde bedrijf in dezelfde plaats maar één keer.
create unique index gids_bedrijven_uniek on public.gids_bedrijven (land, lower(trim(plaats)), lower(trim(naam)));
create index gids_bedrijven_land_idx on public.gids_bedrijven (land, status);

create table public.gids_aanbevelingen (
  id uuid primary key default gen_random_uuid(),
  bedrijf_id uuid not null references public.gids_bedrijven (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  geplaatst_door uuid references auth.users (id) on delete set null,
  tekst text not null check (char_length(tekst) between 1 and 800),
  taal text check (taal ~ '^[a-z]{2}$'),
  status text not null default 'zichtbaar' check (status in ('zichtbaar', 'verborgen')),
  door_gezin_teruggezet boolean not null default false,
  verborgen_at timestamptz,
  created_at timestamptz not null default now(),
  bijgewerkt_at timestamptz not null default now(),
  unique (bedrijf_id, family_id)
);
create index gids_aanbevelingen_gezin_idx on public.gids_aanbevelingen (family_id, created_at desc);

create table public.gids_aanbeveling_vertalingen (
  aanbeveling_id uuid not null references public.gids_aanbevelingen (id) on delete cascade,
  taal text not null check (taal ~ '^[a-z]{2}$'),
  tekst text not null check (char_length(tekst) between 1 and 3000),
  created_at timestamptz not null default now(),
  primary key (aanbeveling_id, taal)
);

create table public.gids_aanbeveling_meldingen (
  id uuid primary key default gen_random_uuid(),
  aanbeveling_id uuid not null references public.gids_aanbevelingen (id) on delete cascade,
  gemeld_door uuid not null references auth.users (id) on delete cascade,
  reden text not null check (reden in ('persoonsgegevens', 'ongepast', 'reclame', 'anders')),
  toelichting text check (char_length(toelichting) <= 300),
  afgehandeld_at timestamptz,
  created_at timestamptz not null default now(),
  unique (aanbeveling_id, gemeld_door)
);
create index gids_aanbeveling_meldingen_door_idx on public.gids_aanbeveling_meldingen (gemeld_door, created_at desc);

create table public.gids_bedrijf_meldingen (
  id uuid primary key default gen_random_uuid(),
  bedrijf_id uuid not null references public.gids_bedrijven (id) on delete cascade,
  gemeld_door uuid not null references auth.users (id) on delete cascade,
  reden text not null check (reden in ('bestaat_niet', 'klopt_niet', 'reclame', 'prive', 'anders')),
  toelichting text check (char_length(toelichting) <= 300),
  afgehandeld_at timestamptz,
  created_at timestamptz not null default now(),
  unique (bedrijf_id, gemeld_door)
);
create index gids_bedrijf_meldingen_door_idx on public.gids_bedrijf_meldingen (gemeld_door, created_at desc);

alter table public.gids_bedrijven enable row level security;
alter table public.gids_aanbevelingen enable row level security;
alter table public.gids_aanbeveling_vertalingen enable row level security;
alter table public.gids_aanbeveling_meldingen enable row level security;
alter table public.gids_bedrijf_meldingen enable row level security;
-- Geen policies: alles via de functies hieronder.

-- Alle bedrijven in een land met minstens één zichtbare aanbeveling, meest aanbevolen eerst.
-- Een verborgen bedrijf ziet alleen het gezin dat het toevoegde (met status), zodat het weet wat er gebeurde.
create or replace function public.gids_bedrijven_lijst(p_land text, p_taal text default null)
returns table (
  id uuid, naam text, soort text, plaats text, adres text, telefoon text, website text, talen text[],
  aantal int, door_ons boolean, status text, van_ons boolean, tip text, tip_vertaling text, laatste timestamptz
)
language sql stable security definer set search_path = ''
as $$
  with zichtbaar as (
    select a.* from public.gids_aanbevelingen a where a.status = 'zichtbaar'
  )
  select b.id, b.naam, b.soort, b.plaats, b.adres, b.telefoon, b.website, b.talen,
         (select count(*)::int from zichtbaar z where z.bedrijf_id = b.id),
         exists (select 1 from public.gids_aanbevelingen o where o.bedrijf_id = b.id and public.is_family_adult(o.family_id)),
         b.status,
         b.toegevoegd_door_gezin is not null and public.is_family_adult(b.toegevoegd_door_gezin),
         t.tekst,
         (select v.tekst from public.gids_aanbeveling_vertalingen v where v.aanbeveling_id = t.id and v.taal = p_taal),
         t.created_at
  from public.gids_bedrijven b
  left join lateral (
    select z.id, z.tekst, z.created_at from zichtbaar z where z.bedrijf_id = b.id order by z.created_at desc limit 1
  ) t on true
  where b.land = upper(p_land)
    and public.is_any_family_adult()
    and (
      (b.status = 'zichtbaar' and exists (select 1 from zichtbaar z where z.bedrijf_id = b.id))
      or exists (select 1 from public.gids_aanbevelingen o where o.bedrijf_id = b.id and public.is_family_adult(o.family_id))
      or (b.toegevoegd_door_gezin is not null and public.is_family_adult(b.toegevoegd_door_gezin))
    )
  order by 9 desc, lower(b.naam)
  limit 2000;
$$;

-- Alle aanbevelingen bij één bedrijf, met vertaling in p_taal als die er is. Zonder namen.
create or replace function public.gids_bedrijf_aanbevelingen(p_bedrijf_id uuid, p_taal text default null)
returns table (id uuid, tekst text, created_at timestamptz, bijgewerkt_at timestamptz, van_ons boolean, status text,
               mag_terugzetten boolean, taal text, vertaling text)
language sql stable security definer set search_path = ''
as $$
  select a.id, a.tekst, a.created_at, a.bijgewerkt_at, public.is_family_adult(a.family_id), a.status,
         a.status = 'verborgen' and not a.door_gezin_teruggezet,
         a.taal,
         (select v.tekst from public.gids_aanbeveling_vertalingen v where v.aanbeveling_id = a.id and v.taal = p_taal)
  from public.gids_aanbevelingen a
  where a.bedrijf_id = p_bedrijf_id
    and public.is_any_family_adult()
    and (a.status = 'zichtbaar' or public.is_family_adult(a.family_id))
  order by a.created_at desc
  limit 300;
$$;

-- Controle van de bedrijfsgegevens (gedeeld door toevoegen en aanpassen).
create or replace function public.gids_bedrijf_controle(
  p_naam text, p_soort text, p_land text, p_plaats text, p_telefoon text, p_website text, p_talen text[]
) returns void
language plpgsql immutable set search_path = ''
as $$
begin
  if char_length(trim(coalesce(p_naam, ''))) < 2 then raise exception 'Vul de naam van het bedrijf in'; end if;
  if char_length(trim(p_naam)) > 120 then raise exception 'De naam is te lang'; end if;
  if p_soort is null or p_soort not in ('gestoria', 'belasting', 'juridisch', 'vertaler', 'huisarts', 'kinderarts', 'tandarts',
                                       'zorg', 'makelaar', 'verhuizer', 'verzekering', 'garage', 'vakman', 'overig') then
    raise exception 'Kies wat voor bedrijf het is';
  end if;
  if coalesce(p_land, '') !~ '^[A-Z]{2}$' then raise exception 'Kies het land'; end if;
  if char_length(trim(coalesce(p_plaats, ''))) < 2 then raise exception 'Vul de plaats in'; end if;
  if char_length(trim(p_plaats)) > 80 then raise exception 'De plaats is te lang'; end if;
  if coalesce(trim(p_telefoon), '') <> '' and trim(p_telefoon) !~ '^\+?[0-9][0-9 ()./-]{5,24}$' then
    raise exception 'Dit telefoonnummer klopt niet';
  end if;
  if coalesce(trim(p_website), '') <> '' and (char_length(trim(p_website)) > 300 or trim(p_website) !~ '^https://[^\s"''<>]{4,}$') then
    raise exception 'Een website begint met https://';
  end if;
  if not (coalesce(p_talen, '{}') <@ array['nl', 'es', 'en', 'de', 'fr', 'it', 'pt']::text[]) then
    raise exception 'Onbekende taal';
  end if;
end;
$$;

-- Een bedrijf aanraden. Zonder p_bedrijf_id wordt het bedrijf toegevoegd (of het bestaande bedrijf met dezelfde naam
-- in dezelfde plaats gebruikt). Een tweede keer aanraden door hetzelfde gezin past de eigen aanbeveling aan.
create or replace function public.raad_bedrijf_aan(
  p_family_id uuid, p_bedrijf_id uuid, p_tekst text, p_zelf_klant boolean, p_niets_gekregen boolean,
  p_naam text default null, p_soort text default null, p_land text default null, p_plaats text default null,
  p_adres text default null, p_telefoon text default null, p_website text default null, p_talen text[] default '{}',
  p_is_bedrijf boolean default false
)
returns table (bedrijf_id uuid, tekst text, aangepast boolean, bestond_al boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  v_bedrijf uuid := p_bedrijf_id;
  v_tekst text;
  v_bestond boolean := false;
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen ouders kunnen een bedrijf aanraden'; end if;
  if not coalesce(p_zelf_klant, false) or not coalesce(p_niets_gekregen, false) then
    raise exception 'Je kunt alleen een bedrijf aanraden waar jullie zelf klant waren en waar je niets voor krijgt';
  end if;
  if char_length(trim(coalesce(p_tekst, ''))) < 20 then
    raise exception 'Vertel in een paar zinnen waarom je het aanraadt (minstens 20 tekens)';
  end if;
  if char_length(trim(p_tekst)) > 800 then raise exception 'Een aanbeveling is maximaal 800 tekens'; end if;
  if (select count(*) from public.gids_aanbevelingen g
      where g.family_id = p_family_id and g.created_at > now() - interval '1 day') >= 20 then
    raise exception 'Je hebt vandaag al veel bedrijven aangeraden. Probeer het morgen opnieuw.';
  end if;

  if v_bedrijf is null then
    if not coalesce(p_is_bedrijf, false) then
      raise exception 'Alleen bedrijven en praktijken kunnen in de gids, geen privépersonen';
    end if;
    perform public.gids_bedrijf_controle(p_naam, p_soort, p_land, p_plaats, p_telefoon, p_website, p_talen);
    select b.id into v_bedrijf from public.gids_bedrijven b
     where b.land = p_land and lower(trim(b.plaats)) = lower(trim(p_plaats)) and lower(trim(b.naam)) = lower(trim(p_naam));
    if v_bedrijf is not null then
      v_bestond := true;
    else
      if (select count(*) from public.gids_bedrijven b
          where b.toegevoegd_door_gezin = p_family_id and b.created_at > now() - interval '1 day') >= 10 then
        raise exception 'Je hebt vandaag al veel bedrijven toegevoegd. Probeer het morgen opnieuw.';
      end if;
      insert into public.gids_bedrijven (naam, soort, land, plaats, adres, telefoon, website, talen, toegevoegd_door_gezin)
      values (trim(p_naam), p_soort, p_land, trim(p_plaats), nullif(left(trim(coalesce(p_adres, '')), 200), ''),
              nullif(trim(coalesce(p_telefoon, '')), ''), nullif(trim(coalesce(p_website, '')), ''),
              coalesce((select array_agg(distinct x) from unnest(p_talen) x), '{}'), p_family_id)
      returning gids_bedrijven.id into v_bedrijf;
    end if;
  elsif not exists (select 1 from public.gids_bedrijven b where b.id = v_bedrijf and b.status = 'zichtbaar') then
    raise exception 'Dit bedrijf staat niet meer in de gids';
  end if;

  v_tekst := left(public.gids_tekst_opschonen(p_family_id, p_tekst), 800);
  insert into public.gids_aanbevelingen (bedrijf_id, family_id, geplaatst_door, tekst)
  values (v_bedrijf, p_family_id, auth.uid(), v_tekst)
  on conflict on constraint gids_aanbevelingen_bedrijf_id_family_id_key do update
    set tekst = excluded.tekst, geplaatst_door = excluded.geplaatst_door, taal = null, bijgewerkt_at = now();
  -- Oude vertalingen kloppen niet meer na aanpassen.
  delete from public.gids_aanbeveling_vertalingen v
   using public.gids_aanbevelingen a
   where v.aanbeveling_id = a.id and a.bedrijf_id = v_bedrijf and a.family_id = p_family_id;

  return query select v_bedrijf, v_tekst, v_tekst is distinct from trim(p_tekst), v_bestond;
end;
$$;

-- Gegevens van een bedrijf aanpassen: het gezin dat het toevoegde, of de beheerder.
create or replace function public.pas_gids_bedrijf_aan(
  p_id uuid, p_naam text, p_soort text, p_plaats text, p_adres text, p_telefoon text, p_website text, p_talen text[]
) returns void
language plpgsql security definer set search_path = ''
as $$
declare r public.gids_bedrijven%rowtype;
begin
  select * into r from public.gids_bedrijven where id = p_id;
  if not found then raise exception 'Bedrijf niet gevonden'; end if;
  if not (public.is_platform_admin()
          or (r.toegevoegd_door_gezin is not null and public.is_family_parent(r.toegevoegd_door_gezin))) then
    raise exception 'Alleen het gezin dat dit bedrijf toevoegde kan de gegevens aanpassen. Klopt er iets niet? Meld het.';
  end if;
  perform public.gids_bedrijf_controle(p_naam, p_soort, r.land, p_plaats, p_telefoon, p_website, p_talen);
  if exists (select 1 from public.gids_bedrijven b where b.id <> p_id and b.land = r.land
             and lower(trim(b.plaats)) = lower(trim(p_plaats)) and lower(trim(b.naam)) = lower(trim(p_naam))) then
    raise exception 'Dit bedrijf staat al in de gids';
  end if;
  update public.gids_bedrijven
     set naam = trim(p_naam), soort = p_soort, plaats = trim(p_plaats),
         adres = nullif(left(trim(coalesce(p_adres, '')), 200), ''),
         telefoon = nullif(trim(coalesce(p_telefoon, '')), ''), website = nullif(trim(coalesce(p_website, '')), ''),
         talen = coalesce((select array_agg(distinct x) from unnest(p_talen) x), '{}'), bijgewerkt_at = now()
   where id = p_id;
end;
$$;

create or replace function public.verwijder_gids_aanbeveling(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_family uuid;
begin
  select family_id into v_family from public.gids_aanbevelingen where id = p_id;
  if not found then raise exception 'Aanbeveling niet gevonden'; end if;
  if not (public.is_family_parent(v_family) or public.is_platform_admin()) then raise exception 'Geen toegang'; end if;
  delete from public.gids_aanbevelingen where id = p_id;
end;
$$;

-- Aanbeveling melden: één melding is genoeg, de aanbeveling verdwijnt meteen.
create or replace function public.meld_gids_aanbeveling(p_id uuid, p_reden text, p_toelichting text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_any_family_adult() then raise exception 'Alleen ouders kunnen een aanbeveling melden'; end if;
  if not exists (select 1 from public.gids_aanbevelingen where id = p_id) then raise exception 'Aanbeveling niet gevonden'; end if;
  if (select count(*) from public.gids_aanbeveling_meldingen
      where gemeld_door = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Je hebt vandaag al veel gemeld. Neem contact op via Hulp en vragen.';
  end if;
  insert into public.gids_aanbeveling_meldingen (aanbeveling_id, gemeld_door, reden, toelichting)
  values (p_id, auth.uid(), p_reden, nullif(left(trim(coalesce(p_toelichting, '')), 300), ''))
  on conflict (aanbeveling_id, gemeld_door) do update
    set reden = excluded.reden, toelichting = excluded.toelichting, created_at = now(), afgehandeld_at = null;
  update public.gids_aanbevelingen set status = 'verborgen', verborgen_at = now()
   where id = p_id and status = 'zichtbaar';
end;
$$;

-- Terugzetten: het gezin één keer, daarna alleen de beheerder.
create or replace function public.zet_gids_aanbeveling_terug(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare r public.gids_aanbevelingen%rowtype;
begin
  select * into r from public.gids_aanbevelingen where id = p_id;
  if not found then raise exception 'Aanbeveling niet gevonden'; end if;
  if public.is_platform_admin() then
    null;
  elsif public.is_family_parent(r.family_id) then
    if r.door_gezin_teruggezet then
      raise exception 'Deze aanbeveling is opnieuw gemeld. Een beheerder van Nestmundo bekijkt hem.';
    end if;
  else
    raise exception 'Geen toegang';
  end if;
  update public.gids_aanbevelingen
     set status = 'zichtbaar', verborgen_at = null,
         door_gezin_teruggezet = door_gezin_teruggezet or not public.is_platform_admin()
   where id = p_id;
  update public.gids_aanbeveling_meldingen set afgehandeld_at = now() where aanbeveling_id = p_id and afgehandeld_at is null;
end;
$$;

-- Bedrijf melden. "reclame" en "prive" verbergen het bedrijf meteen; de rest gaat naar de beheerder.
create or replace function public.meld_gids_bedrijf(p_id uuid, p_reden text, p_toelichting text default null)
returns boolean -- true = meteen verborgen
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_any_family_adult() then raise exception 'Alleen ouders kunnen een bedrijf melden'; end if;
  if not exists (select 1 from public.gids_bedrijven where id = p_id) then raise exception 'Bedrijf niet gevonden'; end if;
  if (select count(*) from public.gids_bedrijf_meldingen
      where gemeld_door = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Je hebt vandaag al veel gemeld. Neem contact op via Hulp en vragen.';
  end if;
  insert into public.gids_bedrijf_meldingen (bedrijf_id, gemeld_door, reden, toelichting)
  values (p_id, auth.uid(), p_reden, nullif(left(trim(coalesce(p_toelichting, '')), 300), ''))
  on conflict (bedrijf_id, gemeld_door) do update
    set reden = excluded.reden, toelichting = excluded.toelichting, created_at = now(), afgehandeld_at = null;
  if p_reden in ('reclame', 'prive') then
    update public.gids_bedrijven set status = 'verborgen', verborgen_at = now() where id = p_id and status = 'zichtbaar';
    return true;
  end if;
  return false;
end;
$$;

-- Beheer: bedrijven die verborgen zijn of een open melding hebben.
create or replace function public.admin_gids_bedrijven_gemeld()
returns table (
  id uuid, naam text, soort text, land text, plaats text, adres text, telefoon text, website text, status text,
  aantal int, family_name text, created_at timestamptz, verborgen_at timestamptz, meldingen jsonb
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query
  select b.id, b.naam, b.soort, b.land, b.plaats, b.adres, b.telefoon, b.website, b.status,
         (select count(*)::int from public.gids_aanbevelingen a where a.bedrijf_id = b.id and a.status = 'zichtbaar'),
         fa.name, b.created_at, b.verborgen_at,
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.gids_bedrijf_meldingen m where m.bedrijf_id = b.id and m.afgehandeld_at is null), '[]'::jsonb)
  from public.gids_bedrijven b
  left join public.families fa on fa.id = b.toegevoegd_door_gezin
  where b.status = 'verborgen'
     or exists (select 1 from public.gids_bedrijf_meldingen m where m.bedrijf_id = b.id and m.afgehandeld_at is null)
  order by coalesce(b.verborgen_at, b.created_at);
end;
$$;

-- Beheer: bedrijf terugzetten (meldingen afgehandeld) of definitief verwijderen.
create or replace function public.admin_gids_bedrijf(p_id uuid, p_actie text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  if p_actie = 'terugzetten' then
    update public.gids_bedrijven set status = 'zichtbaar', verborgen_at = null where id = p_id;
    update public.gids_bedrijf_meldingen set afgehandeld_at = now() where bedrijf_id = p_id and afgehandeld_at is null;
  elsif p_actie = 'verwijderen' then
    delete from public.gids_bedrijven where id = p_id;
  else
    raise exception 'Onbekende actie';
  end if;
end;
$$;

-- Beheer: aanbevelingen die na een melding verborgen zijn.
create or replace function public.admin_gids_aanbevelingen_gemeld()
returns table (
  id uuid, bedrijf_naam text, bedrijf_plaats text, tekst text, created_at timestamptz, verborgen_at timestamptz,
  door_gezin_teruggezet boolean, family_name text, meldingen jsonb
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query
  select a.id, b.naam, b.plaats, a.tekst, a.created_at, a.verborgen_at, a.door_gezin_teruggezet, fa.name,
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.gids_aanbeveling_meldingen m where m.aanbeveling_id = a.id and m.afgehandeld_at is null), '[]'::jsonb)
  from public.gids_aanbevelingen a
  join public.gids_bedrijven b on b.id = a.bedrijf_id
  join public.families fa on fa.id = a.family_id
  where a.status = 'verborgen'
  order by a.verborgen_at nulls last;
end;
$$;

-- Vertalen (via de serverfunctie vertaal-tips, namens de lezer).
create or replace function public.aanbevelingen_te_vertalen(p_bedrijf_id uuid, p_taal text)
returns table (id uuid, tekst text)
language sql stable security definer set search_path = ''
as $$
  select a.id, a.tekst from public.gids_aanbevelingen a
  where a.bedrijf_id = p_bedrijf_id
    and a.status = 'zichtbaar'
    and public.is_any_family_adult()
    and p_taal ~ '^[a-z]{2}$'
    and (a.taal is null or a.taal <> p_taal)
    and not exists (select 1 from public.gids_aanbeveling_vertalingen v where v.aanbeveling_id = a.id and v.taal = p_taal)
  order by a.created_at desc
  limit 40;
$$;

-- Vertalingen bewaren (alleen de serverfunctie, met de service-sleutel).
create or replace function public.bewaar_aanbeveling_vertalingen(p_items jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare it jsonb;
begin
  for it in select * from jsonb_array_elements(p_items) loop
    update public.gids_aanbevelingen set taal = lower(it->>'bron')
     where id = (it->>'id')::uuid and taal is null and lower(it->>'bron') ~ '^[a-z]{2}$';
    if lower(it->>'bron') is distinct from lower(it->>'taal') then
      insert into public.gids_aanbeveling_vertalingen (aanbeveling_id, taal, tekst)
      values ((it->>'id')::uuid, lower(it->>'taal'), left(it->>'tekst', 3000))
      on conflict (aanbeveling_id, taal) do nothing;
    end if;
  end loop;
end;
$$;

revoke execute on function public.gids_bedrijven_lijst(text, text) from public, anon;
revoke execute on function public.gids_bedrijf_aanbevelingen(uuid, text) from public, anon;
revoke execute on function public.gids_bedrijf_controle(text, text, text, text, text, text, text[]) from public, anon, authenticated;
revoke execute on function public.raad_bedrijf_aan(uuid, uuid, text, boolean, boolean, text, text, text, text, text, text, text, text[], boolean) from public, anon;
revoke execute on function public.pas_gids_bedrijf_aan(uuid, text, text, text, text, text, text, text[]) from public, anon;
revoke execute on function public.verwijder_gids_aanbeveling(uuid) from public, anon;
revoke execute on function public.meld_gids_aanbeveling(uuid, text, text) from public, anon;
revoke execute on function public.zet_gids_aanbeveling_terug(uuid) from public, anon;
revoke execute on function public.meld_gids_bedrijf(uuid, text, text) from public, anon;
revoke execute on function public.admin_gids_bedrijven_gemeld() from public, anon;
revoke execute on function public.admin_gids_bedrijf(uuid, text) from public, anon;
revoke execute on function public.admin_gids_aanbevelingen_gemeld() from public, anon;
revoke execute on function public.aanbevelingen_te_vertalen(uuid, text) from public, anon;
revoke execute on function public.bewaar_aanbeveling_vertalingen(jsonb) from public, anon, authenticated;
grant execute on function public.gids_bedrijven_lijst(text, text) to authenticated;
grant execute on function public.gids_bedrijf_aanbevelingen(uuid, text) to authenticated;
grant execute on function public.raad_bedrijf_aan(uuid, uuid, text, boolean, boolean, text, text, text, text, text, text, text, text[], boolean) to authenticated;
grant execute on function public.pas_gids_bedrijf_aan(uuid, text, text, text, text, text, text, text[]) to authenticated;
grant execute on function public.verwijder_gids_aanbeveling(uuid) to authenticated;
grant execute on function public.meld_gids_aanbeveling(uuid, text, text) to authenticated;
grant execute on function public.zet_gids_aanbeveling_terug(uuid) to authenticated;
grant execute on function public.meld_gids_bedrijf(uuid, text, text) to authenticated;
grant execute on function public.admin_gids_bedrijven_gemeld() to authenticated;
grant execute on function public.admin_gids_bedrijf(uuid, text) to authenticated;
grant execute on function public.admin_gids_aanbevelingen_gemeld() to authenticated;
grant execute on function public.aanbevelingen_te_vertalen(uuid, text) to authenticated;
grant execute on function public.bewaar_aanbeveling_vertalingen(jsonb) to service_role;
