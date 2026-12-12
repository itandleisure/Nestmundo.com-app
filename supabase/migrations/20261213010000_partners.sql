-- Partners van NestMundo: per land en regio een paar betaalde, door NestMundo zelf gekozen en gecontroleerde bedrijven
-- (gestor, advocaat, accountant). Dit vervangt in de app de open gids met aanbevelingen van gezinnen.
--
-- * Alleen de beheerder voegt partners toe, past ze aan of zet ze uit. Gezinnen kunnen niets toevoegen, aanraden of melden.
-- * Geen ranglijst: per regio en soort meestal één partner.
-- * In de app staat altijd duidelijk dat het een betaalde partner is (reclameregels).
-- * Privacy: partners krijgen geen gegevens van gezinnen. Een gezin neemt zelf contact op (bellen, mail, website).
--   NestMundo houdt niet bij wie een partner bekijkt of belt.
-- * Een partner is zichtbaar zolang "actief" aan staat en "betaald_tot" niet voorbij is (leeg = geen einddatum).
--
-- De oude tabellen van de gids (gids_bedrijven, gids_aanbevelingen) blijven bestaan maar de app gebruikt ze niet meer.

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  land text not null check (land ~ '^[A-Z]{2}$'),
  regio text not null check (char_length(trim(regio)) between 2 and 80),
  soort text not null check (soort in ('gestoria', 'advocaat', 'accountant', 'overig')),
  naam text not null check (char_length(trim(naam)) between 2 and 120),
  plaats text check (char_length(plaats) <= 80),
  adres text check (char_length(adres) <= 200),
  telefoon text check (telefoon ~ '^\+?[0-9][0-9 ()./-]{5,24}$'),
  email text check (char_length(email) <= 200 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  website text check (char_length(website) <= 300 and website ~ '^https://[^\s"''<>]{4,}$'),
  talen text[] not null default '{}' check (talen <@ array['nl', 'es', 'en', 'de', 'fr', 'it', 'pt']::text[]),
  -- Korte tekst over het bedrijf per taal, bijvoorbeeld {"nl": "...", "es": "..."}. Geschreven door de beheerder.
  omschrijving jsonb not null default '{}'::jsonb check (jsonb_typeof(omschrijving) = 'object'),
  actief boolean not null default true,
  betaald_tot date,
  notitie text check (char_length(notitie) <= 2000), -- alleen voor beheer (afspraken, prijs, contactpersoon)
  created_at timestamptz not null default now(),
  bijgewerkt_at timestamptz not null default now()
);
create index partners_land_idx on public.partners (land, regio, soort);

alter table public.partners enable row level security;
-- Geen policies: alles via de functies hieronder.

-- Zichtbare partners in een land, voor ouders. Zonder de notitie van beheer.
create or replace function public.partners_lijst(p_land text)
returns table (
  id uuid, regio text, soort text, naam text, plaats text, adres text, telefoon text, email text, website text,
  talen text[], omschrijving jsonb
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.regio, p.soort, p.naam, p.plaats, p.adres, p.telefoon, p.email, p.website, p.talen, p.omschrijving
  from public.partners p
  where p.land = upper(p_land)
    and p.actief
    and (p.betaald_tot is null or p.betaald_tot >= current_date)
    and public.is_any_family_adult()
  order by lower(p.regio), p.soort, lower(p.naam)
  limit 500;
$$;

-- Beheer: alle partners, ook uitgezette en verlopen.
create or replace function public.admin_partners()
returns setof public.partners
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query select * from public.partners order by land, lower(regio), soort, lower(naam);
end;
$$;

-- Beheer: partner toevoegen (p_id leeg) of aanpassen.
create or replace function public.admin_partner_bewaar(p_id uuid, p jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_talen text[] := coalesce((select array_agg(distinct x) from jsonb_array_elements_text(coalesce(p->'talen', '[]'::jsonb)) x), '{}');
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  if v_id is null then
    insert into public.partners (land, regio, soort, naam, plaats, adres, telefoon, email, website, talen, omschrijving,
                                 actief, betaald_tot, notitie)
    values (upper(trim(p->>'land')), trim(p->>'regio'), p->>'soort', trim(p->>'naam'),
            nullif(trim(coalesce(p->>'plaats', '')), ''), nullif(trim(coalesce(p->>'adres', '')), ''),
            nullif(trim(coalesce(p->>'telefoon', '')), ''), nullif(trim(coalesce(p->>'email', '')), ''),
            nullif(trim(coalesce(p->>'website', '')), ''), v_talen, coalesce(p->'omschrijving', '{}'::jsonb),
            coalesce((p->>'actief')::boolean, true), nullif(p->>'betaald_tot', '')::date,
            nullif(trim(coalesce(p->>'notitie', '')), ''))
    returning id into v_id;
  else
    update public.partners set
      land = upper(trim(p->>'land')), regio = trim(p->>'regio'), soort = p->>'soort', naam = trim(p->>'naam'),
      plaats = nullif(trim(coalesce(p->>'plaats', '')), ''), adres = nullif(trim(coalesce(p->>'adres', '')), ''),
      telefoon = nullif(trim(coalesce(p->>'telefoon', '')), ''), email = nullif(trim(coalesce(p->>'email', '')), ''),
      website = nullif(trim(coalesce(p->>'website', '')), ''), talen = v_talen,
      omschrijving = coalesce(p->'omschrijving', '{}'::jsonb), actief = coalesce((p->>'actief')::boolean, true),
      betaald_tot = nullif(p->>'betaald_tot', '')::date, notitie = nullif(trim(coalesce(p->>'notitie', '')), ''),
      bijgewerkt_at = now()
    where id = v_id;
    if not found then raise exception 'Partner niet gevonden'; end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.admin_partner_verwijder(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  delete from public.partners where id = p_id;
end;
$$;

revoke execute on function public.partners_lijst(text) from public, anon;
revoke execute on function public.admin_partners() from public, anon;
revoke execute on function public.admin_partner_bewaar(uuid, jsonb) from public, anon;
revoke execute on function public.admin_partner_verwijder(uuid) from public, anon;
grant execute on function public.partners_lijst(text) to authenticated;
grant execute on function public.admin_partners() to authenticated;
grant execute on function public.admin_partner_bewaar(uuid, jsonb) to authenticated;
grant execute on function public.admin_partner_verwijder(uuid) to authenticated;
