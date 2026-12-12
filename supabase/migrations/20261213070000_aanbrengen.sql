-- Aanbrengen (doorverwijzen): gezinnen nodigen andere gezinnen uit, partners (bloggers, makelaars, scholen) brengen
-- gezinnen aan via een eigen code of link (www.nestmundo.com/?ref=CODE of app.nestmundo.com/?ref=CODE).
--
-- Afspraken (aan te passen in beheer, tabel aanbreng_instellingen):
--   - Het nieuwe gezin krijgt korting op het eerste jaar van het jaarabonnement (standaard €10: €69 in plaats van €79).
--   - Een gezin dat aanbrengt krijgt één maand gratis per aangebracht gezin dat betaalt (maximaal 12 per jaar).
--     Op de website: tegoed in Stripe ter waarde van één maand. In de Android-app: de volgende betaling schuift een maand op.
--   - Een partner krijgt commissie (standaard 20%) over wat het gezin in het eerste jaar betaalt, exclusief btw en
--     winkelkosten. Alleen voor partners met een bedrijf (KvK of btw-nummer) die een factuur sturen; geen geld aan
--     particulieren (dan geen opgaaf uitbetaalde bedragen aan derden nodig).
--   - Alles pas na een wachttijd (standaard 30 dagen na de betaling): na de bedenktijd van 14 dagen en terugbetalingen.
--     Wordt een betaling teruggedraaid, dan vervalt de commissie of beloning.
--
-- Fraude: je eigen code werkt niet; een gezin kan alleen een code koppelen zolang het nog nooit een abonnement had;
-- dezelfde betaalkaart als het aanbrengende gezin blokkeert de koppeling (controle in de serverfunctie stripe-webhook);
-- maximaal 12 maanden per jaar voor een gezin; beheer kan codes en koppelingen blokkeren.
--
-- Privacy: een partner ziet alleen aantallen en bedragen, nooit welk gezin. Een gezin ziet alleen aantallen.
-- Codes van gezinnen zijn willekeurig (geen naam erin). Gegevens van partners (naam, e-mail, bedrijf, IBAN) ziet alleen beheer.

-- 1. Instellingen (één rij)
create table if not exists public.aanbreng_instellingen (
  id                    boolean primary key default true check (id),
  korting_centen        integer not null default 1000 check (korting_centen between 0 and 7900),
  commissie_pct         numeric(5,2) not null default 20 check (commissie_pct between 0 and 50),
  wachtdagen            integer not null default 30 check (wachtdagen between 14 and 120),
  commissie_maanden     integer not null default 12 check (commissie_maanden between 1 and 36),
  max_beloningen_jaar   integer not null default 12 check (max_beloningen_jaar between 0 and 60),
  min_uitbetaling_centen integer not null default 5000 check (min_uitbetaling_centen between 0 and 100000),
  bijgewerkt_op         timestamptz not null default now()
);
insert into public.aanbreng_instellingen (id) values (true) on conflict do nothing;
alter table public.aanbreng_instellingen enable row level security;
revoke all on public.aanbreng_instellingen from anon, authenticated;

-- 2. Codes: één per gezin (vanzelf gemaakt) of per partner (door beheer)
create table if not exists public.aanbreng_codes (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique check (code ~ '^[A-Z0-9]{4,20}$'),
  soort          text not null check (soort in ('gezin', 'partner')),
  family_id      uuid unique references public.families (id) on delete cascade,
  partner_naam   text check (partner_naam is null or char_length(partner_naam) <= 120),
  partner_email  text check (partner_email is null or char_length(partner_email) <= 254),
  partner_bedrijf text check (partner_bedrijf is null or char_length(partner_bedrijf) <= 120),
  btw_nummer     text check (btw_nummer is null or char_length(btw_nummer) <= 40),
  iban           text check (iban is null or char_length(iban) <= 40),
  commissie_pct  numeric(5,2) check (commissie_pct is null or commissie_pct between 0 and 50), -- leeg = standaard
  token_hash     text unique,      -- sha256 van de geheime link naar het overzicht van de partner
  actief         boolean not null default true,
  notitie        text,
  aangemaakt_op  timestamptz not null default now(),
  check ((soort = 'gezin') = (family_id is not null))
);
alter table public.aanbreng_codes enable row level security;
revoke all on public.aanbreng_codes from anon, authenticated;

-- 3. Welk gezin is door welke code aangebracht (één code per gezin)
create table if not exists public.aanbreng_koppelingen (
  family_id          uuid primary key references public.families (id) on delete cascade,
  code_id            uuid not null references public.aanbreng_codes (id) on delete cascade,
  gekoppeld_op       timestamptz not null default now(),
  eerste_betaling_op timestamptz,
  geblokkeerd        boolean not null default false,
  reden              text
);
create index if not exists aanbreng_koppelingen_code on public.aanbreng_koppelingen (code_id);
alter table public.aanbreng_koppelingen enable row level security;
revoke all on public.aanbreng_koppelingen from anon, authenticated;

-- 4. Betalingen van aangebrachte gezinnen (alleen het eerste jaar), met de commissie voor partners
create table if not exists public.aanbreng_betalingen (
  id               bigint generated always as identity primary key,
  family_id        uuid references public.families (id) on delete set null,
  code_id          uuid not null references public.aanbreng_codes (id) on delete cascade,
  bron             text not null check (bron in ('stripe', 'play', 'appstore')),
  extern_id        text not null unique,   -- factuur-id van Stripe of transactie-id van de winkel
  betaald_op       timestamptz not null,
  munt             text not null default 'EUR',
  bedrag_centen    integer not null check (bedrag_centen >= 0),   -- exclusief btw en winkelkosten
  commissie_centen integer not null default 0 check (commissie_centen >= 0),
  status           text not null default 'wacht' check (status in ('wacht', 'vrij', 'uitbetaald', 'vervallen')),
  vrij_op          timestamptz not null,
  uitbetaling_id   bigint,
  reden            text
);
create index if not exists aanbreng_betalingen_code on public.aanbreng_betalingen (code_id, status);
alter table public.aanbreng_betalingen enable row level security;
revoke all on public.aanbreng_betalingen from anon, authenticated;

-- 5. Beloningen voor gezinnen die aanbrengen (één maand gratis per betalend aangebracht gezin)
create table if not exists public.aanbreng_beloningen (
  id            bigint generated always as identity primary key,
  code_id       uuid not null references public.aanbreng_codes (id) on delete cascade,
  voor_family   uuid not null references public.families (id) on delete cascade,  -- het gezin dat de maand krijgt
  van_family    uuid references public.families (id) on delete set null,          -- het aangebrachte gezin
  betaling_id   bigint unique references public.aanbreng_betalingen (id) on delete cascade,
  status        text not null default 'wacht'
                check (status in ('wacht', 'te_geven', 'gegeven', 'later', 'handmatig', 'vervallen')),
  vrij_op       timestamptz not null,
  gegeven_op    timestamptz,
  hoe           text,       -- 'stripe_tegoed', 'play_maand', 'handmatig' ...
  reden         text
);
create index if not exists aanbreng_beloningen_voor on public.aanbreng_beloningen (voor_family, status);
alter table public.aanbreng_beloningen enable row level security;
revoke all on public.aanbreng_beloningen from anon, authenticated;

-- 6. Uitbetalingen aan partners (beheer maakt het geld over en legt het hier vast)
create table if not exists public.aanbreng_uitbetalingen (
  id            bigint generated always as identity primary key,
  code_id       uuid not null references public.aanbreng_codes (id) on delete cascade,
  munt          text not null default 'EUR',
  bedrag_centen integer not null check (bedrag_centen > 0),
  betaald_op    timestamptz not null default now(),
  kenmerk       text check (kenmerk is null or char_length(kenmerk) <= 120)   -- factuurnummer van de partner
);
alter table public.aanbreng_uitbetalingen enable row level security;
revoke all on public.aanbreng_uitbetalingen from anon, authenticated;

-- 7. Aanmeldingen van partners via de website (nestmundo.com/partners/). Alleen toevoegen; lezen alleen in beheer.
create table if not exists public.aanbreng_aanmeldingen (
  id             bigint generated always as identity primary key,
  aangevraagd_op timestamptz not null default now(),
  naam           text not null check (char_length(btrim(naam)) between 2 and 80),
  email          text not null check (char_length(email) between 5 and 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  bedrijf        text check (bedrijf is null or char_length(bedrijf) <= 120),
  btw_nummer     text check (btw_nummer is null or char_length(btw_nummer) <= 40),
  kanaal         text not null check (kanaal in ('blog', 'social', 'nieuwsbrief', 'school', 'makelaar', 'relocatie', 'anders')),
  link           text check (link is null or char_length(link) <= 300),
  bereik         text check (bereik is null or char_length(bereik) <= 80),
  gewenste_code  text check (gewenste_code is null or gewenste_code ~ '^[A-Za-z0-9]{4,20}$'),
  bericht        text check (bericht is null or char_length(bericht) <= 1000),
  taal           text not null default 'nl' check (taal in ('nl', 'en', 'es', 'de')),
  toestemming    boolean not null check (toestemming),
  status         text not null default 'nieuw' check (status in ('nieuw', 'goedgekeurd', 'afgewezen')),
  status_at      timestamptz,
  gemeld_at      timestamptz
);
alter table public.aanbreng_aanmeldingen enable row level security;
revoke all on public.aanbreng_aanmeldingen from anon, authenticated;
grant insert (naam, email, bedrijf, btw_nummer, kanaal, link, bereik, gewenste_code, bericht, taal, toestemming)
  on public.aanbreng_aanmeldingen to anon;
drop policy if exists "website mag partner aanmelden" on public.aanbreng_aanmeldingen;
create policy "website mag partner aanmelden" on public.aanbreng_aanmeldingen for insert to anon with check (toestemming);

-- ---------------------------------------------------------------------------------------------------------------
-- Hulpfuncties

create or replace function public.aanbreng_code_netjes(p text)
returns text language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(p, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- Een willekeurige code van 7 tekens zonder tekens die op elkaar lijken (geen 0/O, 1/I/L).
create or replace function public.aanbreng_nieuwe_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..7 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    exit when not exists (select 1 from public.aanbreng_codes where code = c);
  end loop;
  return c;
end;
$$;

-- Heeft dit gezin ooit een abonnement gehad (dan telt het niet meer als nieuw gezin)?
create or replace function public.aanbreng_gezin_al_klant(p_family uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.gezin_abonnement a where a.family_id = p_family and (a.actief or a.product is not null))
      or exists (select 1 from public.aanbreng_koppelingen k where k.family_id = p_family and k.eerste_betaling_op is not null);
$$;
revoke all on function public.aanbreng_gezin_al_klant(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Voor iedereen (ook de website zonder inlog): bestaat deze code en hoeveel korting geeft hij?

create or replace function public.aanbreng_code_controleren(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  c public.aanbreng_codes;
  i public.aanbreng_instellingen;
begin
  select * into c from public.aanbreng_codes where code = public.aanbreng_code_netjes(p_code) and actief;
  select * into i from public.aanbreng_instellingen;
  if c.id is null then return jsonb_build_object('geldig', false); end if;
  return jsonb_build_object('geldig', true, 'code', c.code, 'soort', c.soort, 'korting_centen', i.korting_centen);
end;
$$;
revoke all on function public.aanbreng_code_controleren(text) from public;
grant execute on function public.aanbreng_code_controleren(text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Voor ouders

-- De eigen code van het gezin (wordt de eerste keer gemaakt) met de tellers.
create or replace function public.aanbreng_mijn_code(p_family uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.aanbreng_codes;
  i public.aanbreng_instellingen;
begin
  if not public.is_family_parent(p_family) then raise exception 'geen_toegang'; end if;
  select * into c from public.aanbreng_codes where family_id = p_family;
  if c.id is null then
    insert into public.aanbreng_codes (code, soort, family_id) values (public.aanbreng_nieuwe_code(), 'gezin', p_family)
    on conflict (family_id) do nothing;
    select * into c from public.aanbreng_codes where family_id = p_family;
  end if;
  select * into i from public.aanbreng_instellingen;
  return jsonb_build_object(
    'code', c.code,
    'actief', c.actief,
    'korting_centen', i.korting_centen,
    'max_per_jaar', i.max_beloningen_jaar,
    'aangemeld', (select count(*) from public.aanbreng_koppelingen k where k.code_id = c.id and not k.geblokkeerd),
    'betaald', (select count(*) from public.aanbreng_koppelingen k where k.code_id = c.id and not k.geblokkeerd and k.eerste_betaling_op is not null),
    'maanden_onderweg', (select count(*) from public.aanbreng_beloningen b where b.code_id = c.id and b.status in ('wacht', 'te_geven', 'later', 'handmatig')),
    'maanden_gekregen', (select count(*) from public.aanbreng_beloningen b where b.code_id = c.id and b.status = 'gegeven'));
end;
$$;
revoke all on function public.aanbreng_mijn_code(uuid) from public, anon;
grant execute on function public.aanbreng_mijn_code(uuid) to authenticated;

-- Door welke code is dit gezin aangebracht, en geldt de korting nog?
create or replace function public.aanbreng_mijn_koppeling(p_family uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  k public.aanbreng_koppelingen;
  c public.aanbreng_codes;
  i public.aanbreng_instellingen;
begin
  if not public.is_family_parent(p_family) then raise exception 'geen_toegang'; end if;
  select * into k from public.aanbreng_koppelingen where family_id = p_family;
  select * into i from public.aanbreng_instellingen;
  if k.family_id is null then
    return jsonb_build_object('gekoppeld', false, 'kan_koppelen', not public.aanbreng_gezin_al_klant(p_family),
                              'korting_centen', i.korting_centen);
  end if;
  select * into c from public.aanbreng_codes where id = k.code_id;
  return jsonb_build_object('gekoppeld', true, 'code', c.code, 'soort', c.soort,
    'korting', not k.geblokkeerd and c.actief and not public.aanbreng_gezin_al_klant(p_family),
    'korting_centen', i.korting_centen, 'kan_wijzigen', k.eerste_betaling_op is null and not k.geblokkeerd);
end;
$$;
revoke all on function public.aanbreng_mijn_koppeling(uuid) from public, anon;
grant execute on function public.aanbreng_mijn_koppeling(uuid) to authenticated;

-- Een code koppelen aan het gezin (of wisselen, zolang er nog niet betaald is).
create or replace function public.aanbreng_koppelen(p_family uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.aanbreng_codes;
  k public.aanbreng_koppelingen;
begin
  if not public.is_family_parent(p_family) then raise exception 'geen_toegang'; end if;
  select * into c from public.aanbreng_codes where code = public.aanbreng_code_netjes(p_code) and actief;
  if c.id is null then return jsonb_build_object('ok', false, 'fout', 'onbekend'); end if;
  if c.family_id = p_family then return jsonb_build_object('ok', false, 'fout', 'eigen_code'); end if;
  if public.aanbreng_gezin_al_klant(p_family) then return jsonb_build_object('ok', false, 'fout', 'al_klant'); end if;
  select * into k from public.aanbreng_koppelingen where family_id = p_family;
  if k.family_id is not null and (k.geblokkeerd or k.eerste_betaling_op is not null) then
    return jsonb_build_object('ok', false, 'fout', 'al_gekoppeld');
  end if;
  insert into public.aanbreng_koppelingen (family_id, code_id) values (p_family, c.id)
  on conflict (family_id) do update set code_id = excluded.code_id, gekoppeld_op = now();
  return jsonb_build_object('ok', true, 'code', c.code);
end;
$$;
revoke all on function public.aanbreng_koppelen(uuid, text) from public, anon;
grant execute on function public.aanbreng_koppelen(uuid, text) to authenticated;

create or replace function public.aanbreng_ontkoppelen(p_family uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_family_parent(p_family) then raise exception 'geen_toegang'; end if;
  delete from public.aanbreng_koppelingen where family_id = p_family and eerste_betaling_op is null and not geblokkeerd;
end;
$$;
revoke all on function public.aanbreng_ontkoppelen(uuid) from public, anon;
grant execute on function public.aanbreng_ontkoppelen(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Voor partners zonder account: overzicht via een geheime link (app.nestmundo.com/partner/<token>).
-- In de database staat alleen een hash van de link. Geen gegevens van gezinnen: alleen aantallen en bedragen.

create or replace function public.aanbreng_partner_overzicht(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  c public.aanbreng_codes;
  i public.aanbreng_instellingen;
begin
  if p_token is null or char_length(p_token) < 20 then return null; end if;
  select * into c from public.aanbreng_codes
   where soort = 'partner' and token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if c.id is null then return null; end if;
  select * into i from public.aanbreng_instellingen;
  return jsonb_build_object(
    'code', c.code, 'naam', c.partner_naam, 'actief', c.actief,
    'commissie_pct', coalesce(c.commissie_pct, i.commissie_pct), 'korting_centen', i.korting_centen,
    'wachtdagen', i.wachtdagen, 'commissie_maanden', i.commissie_maanden, 'min_uitbetaling_centen', i.min_uitbetaling_centen,
    'aangemeld', (select count(*) from public.aanbreng_koppelingen k where k.code_id = c.id and not k.geblokkeerd),
    'betaald', (select count(*) from public.aanbreng_koppelingen k where k.code_id = c.id and not k.geblokkeerd and k.eerste_betaling_op is not null),
    'per_munt', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
       select b.munt,
              sum(b.commissie_centen) filter (where b.status = 'wacht') as wacht,
              sum(b.commissie_centen) filter (where b.status = 'vrij') as vrij,
              sum(b.commissie_centen) filter (where b.status = 'uitbetaald') as uitbetaald
         from public.aanbreng_betalingen b where b.code_id = c.id group by b.munt) x),
    'maanden', (select coalesce(jsonb_agg(x order by x.maand desc), '[]'::jsonb) from (
       select to_char(date_trunc('month', b.betaald_op), 'YYYY-MM') as maand, count(*) as betalingen,
              sum(b.commissie_centen) filter (where b.status <> 'vervallen') as commissie
         from public.aanbreng_betalingen b where b.code_id = c.id
        group by 1 order by 1 desc limit 12) x),
    'uitbetalingen', (select coalesce(jsonb_agg(jsonb_build_object('op', u.betaald_op, 'munt', u.munt, 'bedrag', u.bedrag_centen, 'kenmerk', u.kenmerk) order by u.betaald_op desc), '[]'::jsonb)
         from public.aanbreng_uitbetalingen u where u.code_id = c.id));
end;
$$;
revoke all on function public.aanbreng_partner_overzicht(text) from public;
grant execute on function public.aanbreng_partner_overzicht(text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Voor de serverfuncties (service-sleutel)

-- De koppeling van een gezin, voor het afrekenen (korting) en de controle op dezelfde betaalkaart.
create or replace function public.aanbreng_koppeling_service(p_family uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when k.family_id is null then null else jsonb_build_object(
    'code', c.code, 'soort', c.soort, 'aanbrenger_family', c.family_id, 'geblokkeerd', k.geblokkeerd,
    'korting', not k.geblokkeerd and c.actief and not public.aanbreng_gezin_al_klant(p_family),
    'korting_centen', (select i.korting_centen from public.aanbreng_instellingen i)) end
  from public.aanbreng_koppelingen k join public.aanbreng_codes c on c.id = k.code_id
  where k.family_id = p_family;
$$;
revoke all on function public.aanbreng_koppeling_service(uuid) from public, anon, authenticated;
grant execute on function public.aanbreng_koppeling_service(uuid) to service_role;

create or replace function public.aanbreng_blokkeren_service(p_family uuid, p_reden text)
returns void language sql security definer set search_path = '' as $$
  update public.aanbreng_koppelingen set geblokkeerd = true, reden = left(p_reden, 200) where family_id = p_family;
  update public.aanbreng_betalingen set status = 'vervallen', reden = left(p_reden, 200)
   where family_id = p_family and status in ('wacht', 'vrij');
  update public.aanbreng_beloningen set status = 'vervallen', reden = left(p_reden, 200)
   where van_family = p_family and status in ('wacht', 'te_geven', 'later', 'handmatig');
$$;
revoke all on function public.aanbreng_blokkeren_service(uuid, text) from public, anon, authenticated;
grant execute on function public.aanbreng_blokkeren_service(uuid, text) to service_role;

-- Een betaling van een gezin vastleggen. Alleen als het gezin is aangebracht, niet geblokkeerd is, en de betaling
-- binnen de eerste commissie_maanden valt. Dubbele berichten (zelfde extern_id) doen niets. Bedrag excl. btw.
create or replace function public.aanbreng_betaling_service(
  p_family uuid, p_bron text, p_extern_id text, p_bedrag_centen integer, p_munt text, p_betaald_op timestamptz
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  k public.aanbreng_koppelingen;
  c public.aanbreng_codes;
  i public.aanbreng_instellingen;
  eerste boolean;
  pct numeric;
  bid bigint;
begin
  if p_bedrag_centen is null or p_bedrag_centen <= 0 then return jsonb_build_object('ok', false, 'reden', 'geen_bedrag'); end if;
  select * into k from public.aanbreng_koppelingen where family_id = p_family for update;
  if k.family_id is null then return jsonb_build_object('ok', false, 'reden', 'niet_aangebracht'); end if;
  if k.geblokkeerd then return jsonb_build_object('ok', false, 'reden', 'geblokkeerd'); end if;
  if exists (select 1 from public.aanbreng_betalingen where extern_id = p_extern_id) then
    return jsonb_build_object('ok', true, 'reden', 'al_bekend');
  end if;
  select * into c from public.aanbreng_codes where id = k.code_id;
  select * into i from public.aanbreng_instellingen;
  eerste := k.eerste_betaling_op is null;
  if not eerste and p_betaald_op > k.eerste_betaling_op + make_interval(months => i.commissie_maanden) - interval '1 day' then
    return jsonb_build_object('ok', false, 'reden', 'na_eerste_periode');
  end if;
  pct := case when c.soort = 'partner' then coalesce(c.commissie_pct, i.commissie_pct) else 0 end;
  insert into public.aanbreng_betalingen (family_id, code_id, bron, extern_id, betaald_op, munt, bedrag_centen, commissie_centen, vrij_op)
  values (p_family, c.id, p_bron, p_extern_id, p_betaald_op, upper(coalesce(p_munt, 'EUR')), p_bedrag_centen,
          round(p_bedrag_centen * pct / 100), p_betaald_op + make_interval(days => i.wachtdagen))
  returning id into bid;
  if eerste then
    update public.aanbreng_koppelingen set eerste_betaling_op = p_betaald_op where family_id = p_family;
    if c.soort = 'gezin' and c.actief then
      insert into public.aanbreng_beloningen (code_id, voor_family, van_family, betaling_id, vrij_op)
      values (c.id, c.family_id, p_family, bid, p_betaald_op + make_interval(days => i.wachtdagen));
    end if;
  end if;
  return jsonb_build_object('ok', true, 'id', bid);
end;
$$;
revoke all on function public.aanbreng_betaling_service(uuid, text, text, integer, text, timestamptz) from public, anon, authenticated;
grant execute on function public.aanbreng_betaling_service(uuid, text, text, integer, text, timestamptz) to service_role;

-- Een betaling is terugbetaald: commissie en beloning vervallen (als ze nog niet zijn uitbetaald of gegeven).
create or replace function public.aanbreng_terugbetaald_service(p_extern_id text)
returns void language sql security definer set search_path = '' as $$
  update public.aanbreng_betalingen set status = 'vervallen', reden = 'terugbetaald'
   where extern_id = p_extern_id and status in ('wacht', 'vrij');
  update public.aanbreng_beloningen set status = 'vervallen', reden = 'terugbetaald'
   where betaling_id = (select id from public.aanbreng_betalingen where extern_id = p_extern_id)
     and status in ('wacht', 'te_geven', 'later', 'handmatig');
  update public.aanbreng_betalingen set reden = 'terugbetaald na uitbetaling: verrekenen'
   where extern_id = p_extern_id and status = 'uitbetaald';
$$;
revoke all on function public.aanbreng_terugbetaald_service(text) from public, anon, authenticated;
grant execute on function public.aanbreng_terugbetaald_service(text) to service_role;

-- Wachttijd voorbij: commissies worden 'vrij' en beloningen 'te_geven' (of vervallen boven het maximum per jaar).
-- Geeft de beloningen terug die de serverfunctie nu moet geven.
create or replace function public.aanbreng_vrijgeven_service()
returns table (id bigint, voor_family uuid)
language plpgsql security definer set search_path = '' as $$
declare
  i public.aanbreng_instellingen;
  b record;
begin
  select * into i from public.aanbreng_instellingen;
  update public.aanbreng_betalingen set status = 'vrij' where status = 'wacht' and vrij_op <= now();
  for b in select x.id, x.voor_family from public.aanbreng_beloningen x
            where (x.status = 'wacht' and x.vrij_op <= now()) or x.status = 'later'
            order by x.vrij_op for update skip locked loop
    if (select count(*) from public.aanbreng_beloningen y
         where y.voor_family = b.voor_family and y.status = 'gegeven' and y.gegeven_op > now() - interval '365 days')
       >= i.max_beloningen_jaar then
      update public.aanbreng_beloningen set status = 'vervallen', reden = 'maximum per jaar' where aanbreng_beloningen.id = b.id;
    else
      update public.aanbreng_beloningen set status = 'te_geven' where aanbreng_beloningen.id = b.id;
    end if;
  end loop;
  return query select x.id, x.voor_family from public.aanbreng_beloningen x where x.status = 'te_geven' order by x.id limit 50;
end;
$$;
revoke all on function public.aanbreng_vrijgeven_service() from public, anon, authenticated;
grant execute on function public.aanbreng_vrijgeven_service() to service_role;

-- Uitkomst van het geven van een beloning: 'gegeven', 'later' (gezin heeft nu geen abonnement) of 'handmatig'.
create or replace function public.aanbreng_beloning_klaar_service(p_id bigint, p_status text, p_hoe text)
returns void language sql security definer set search_path = '' as $$
  update public.aanbreng_beloningen
     set status = p_status, hoe = left(p_hoe, 200), gegeven_op = case when p_status = 'gegeven' then now() else gegeven_op end
   where id = p_id and p_status in ('gegeven', 'later', 'handmatig');
$$;
revoke all on function public.aanbreng_beloning_klaar_service(bigint, text, text) from public, anon, authenticated;
grant execute on function public.aanbreng_beloning_klaar_service(bigint, text, text) to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- Beheer

create or replace function public.admin_aanbreng_overzicht()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return jsonb_build_object(
    'instellingen', (select to_jsonb(i) from public.aanbreng_instellingen i),
    'aanmeldingen', (select coalesce(jsonb_agg(to_jsonb(a) order by a.aangevraagd_op desc), '[]'::jsonb)
                       from public.aanbreng_aanmeldingen a where a.status = 'nieuw' or a.aangevraagd_op > now() - interval '90 days'),
    'partners', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'code', c.code, 'naam', c.partner_naam, 'email', c.partner_email, 'bedrijf', c.partner_bedrijf,
        'btw_nummer', c.btw_nummer, 'iban', c.iban, 'commissie_pct', c.commissie_pct, 'actief', c.actief, 'notitie', c.notitie,
        'aangemaakt_op', c.aangemaakt_op,
        'aangemeld', (select count(*) from public.aanbreng_koppelingen k where k.code_id = c.id),
        'betaald', (select count(*) from public.aanbreng_koppelingen k where k.code_id = c.id and k.eerste_betaling_op is not null),
        'per_munt', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
            select b.munt, sum(b.commissie_centen) filter (where b.status = 'wacht') as wacht,
                   sum(b.commissie_centen) filter (where b.status = 'vrij') as vrij,
                   sum(b.commissie_centen) filter (where b.status = 'uitbetaald') as uitbetaald
              from public.aanbreng_betalingen b where b.code_id = c.id group by b.munt) x)
      ) order by c.aangemaakt_op desc), '[]'::jsonb) from public.aanbreng_codes c where c.soort = 'partner'),
    'gezinnen', jsonb_build_object(
        'codes', (select count(*) from public.aanbreng_codes where soort = 'gezin'),
        'aangebracht', (select count(*) from public.aanbreng_koppelingen k join public.aanbreng_codes c on c.id = k.code_id where c.soort = 'gezin'),
        'betaald', (select count(*) from public.aanbreng_koppelingen k join public.aanbreng_codes c on c.id = k.code_id where c.soort = 'gezin' and k.eerste_betaling_op is not null),
        'geblokkeerd', (select count(*) from public.aanbreng_koppelingen where geblokkeerd)),
    'beloningen', (select coalesce(jsonb_object_agg(s, n), '{}'::jsonb) from (select status s, count(*) n from public.aanbreng_beloningen group by status) x),
    'handmatig', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'gezin', b.voor_family, 'vrij_op', b.vrij_op, 'hoe', b.hoe) order by b.vrij_op), '[]'::jsonb)
                    from public.aanbreng_beloningen b where b.status = 'handmatig'),
    'top_gezinnen', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
        select c.code, f.name as gezin, count(k.*) as aangebracht, count(k.*) filter (where k.eerste_betaling_op is not null) as betaald
          from public.aanbreng_codes c join public.families f on f.id = c.family_id
          join public.aanbreng_koppelingen k on k.code_id = c.id
         where c.soort = 'gezin' group by c.code, f.name order by 3 desc limit 20) x));
end;
$$;

create or replace function public.admin_aanbreng_instellingen(
  p_korting_centen integer, p_commissie_pct numeric, p_wachtdagen integer, p_commissie_maanden integer,
  p_max_beloningen_jaar integer, p_min_uitbetaling_centen integer
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.aanbreng_instellingen set korting_centen = p_korting_centen, commissie_pct = p_commissie_pct,
    wachtdagen = p_wachtdagen, commissie_maanden = p_commissie_maanden, max_beloningen_jaar = p_max_beloningen_jaar,
    min_uitbetaling_centen = p_min_uitbetaling_centen, bijgewerkt_op = now();
end;
$$;

-- Partner maken (uit een aanmelding of los). Geeft de geheime link-token één keer terug.
create or replace function public.admin_aanbreng_partner_maken(
  p_code text, p_naam text, p_email text, p_bedrijf text, p_btw_nummer text, p_iban text,
  p_commissie_pct numeric, p_aanmelding bigint
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t text := encode(extensions.gen_random_bytes(24), 'hex');
  c text := public.aanbreng_code_netjes(p_code);
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  if c !~ '^[A-Z0-9]{4,20}$' then raise exception 'Code: 4 tot 20 letters of cijfers'; end if;
  if exists (select 1 from public.aanbreng_codes where code = c) then raise exception 'Deze code bestaat al'; end if;
  insert into public.aanbreng_codes (code, soort, partner_naam, partner_email, partner_bedrijf, btw_nummer, iban, commissie_pct, token_hash)
  values (c, 'partner', nullif(btrim(p_naam), ''), nullif(btrim(p_email), ''), nullif(btrim(p_bedrijf), ''),
          nullif(btrim(p_btw_nummer), ''), nullif(upper(replace(p_iban, ' ', '')), ''), p_commissie_pct,
          encode(extensions.digest(t, 'sha256'), 'hex'));
  if p_aanmelding is not null then
    update public.aanbreng_aanmeldingen set status = 'goedgekeurd', status_at = now() where id = p_aanmelding;
  end if;
  return jsonb_build_object('code', c, 'token', t);
end;
$$;

-- Nieuwe geheime link voor een partner (de oude werkt dan niet meer).
create or replace function public.admin_aanbreng_nieuwe_link(p_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare t text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.aanbreng_codes set token_hash = encode(extensions.digest(t, 'sha256'), 'hex') where id = p_id and soort = 'partner';
  return t;
end;
$$;

create or replace function public.admin_aanbreng_partner_bijwerken(
  p_id uuid, p_naam text, p_email text, p_bedrijf text, p_btw_nummer text, p_iban text, p_commissie_pct numeric,
  p_actief boolean, p_notitie text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.aanbreng_codes set partner_naam = nullif(btrim(p_naam), ''), partner_email = nullif(btrim(p_email), ''),
    partner_bedrijf = nullif(btrim(p_bedrijf), ''), btw_nummer = nullif(btrim(p_btw_nummer), ''),
    iban = nullif(upper(replace(p_iban, ' ', '')), ''), commissie_pct = p_commissie_pct, actief = p_actief,
    notitie = nullif(btrim(p_notitie), '')
  where id = p_id and soort = 'partner';
end;
$$;

create or replace function public.admin_aanbreng_aanmelding_status(p_id bigint, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.aanbreng_aanmeldingen set status = p_status, status_at = now() where id = p_id;
end;
$$;

create or replace function public.admin_aanbreng_aanmelding_verwijderen(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  delete from public.aanbreng_aanmeldingen where id = p_id;
end;
$$;

-- Uitbetalen: alle 'vrije' commissie van een partner in één munt wordt 'uitbetaald' en vastgelegd.
create or replace function public.admin_aanbreng_uitbetalen(p_id uuid, p_munt text, p_kenmerk text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  totaal integer;
  uid bigint;
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  select coalesce(sum(commissie_centen), 0) into totaal from public.aanbreng_betalingen
   where code_id = p_id and munt = upper(p_munt) and status = 'vrij';
  if totaal <= 0 then raise exception 'Niets om uit te betalen'; end if;
  insert into public.aanbreng_uitbetalingen (code_id, munt, bedrag_centen, kenmerk)
  values (p_id, upper(p_munt), totaal, nullif(btrim(p_kenmerk), '')) returning id into uid;
  update public.aanbreng_betalingen set status = 'uitbetaald', uitbetaling_id = uid
   where code_id = p_id and munt = upper(p_munt) and status = 'vrij';
  return totaal;
end;
$$;

-- Een beloning die met de hand gegeven moest worden, is gegeven (of vervalt).
create or replace function public.admin_aanbreng_beloning(p_id bigint, p_gegeven boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.aanbreng_beloningen
     set status = case when p_gegeven then 'gegeven' else 'vervallen' end,
         gegeven_op = case when p_gegeven then now() else gegeven_op end,
         hoe = case when p_gegeven then 'handmatig' else hoe end,
         reden = case when p_gegeven then reden else 'door beheer' end
   where id = p_id and status = 'handmatig';
end;
$$;

-- Een code (van een gezin of partner) aan of uit zetten.
create or replace function public.admin_aanbreng_code_actief(p_code text, p_actief boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.aanbreng_codes set actief = p_actief where code = public.aanbreng_code_netjes(p_code);
end;
$$;

-- Voor de functie testgezin-melding (service-sleutel): nieuwe partneraanmeldingen ophalen en als gemeld markeren.
create or replace function public.aanbreng_aanmeldingen_te_melden()
returns table (id bigint, naam text, kanaal text)
language sql security definer set search_path = '' as $$
  update public.aanbreng_aanmeldingen a set gemeld_at = now() where a.gemeld_at is null
  returning a.id, a.naam, a.kanaal;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'admin_aanbreng_overzicht()',
    'admin_aanbreng_instellingen(integer, numeric, integer, integer, integer, integer)',
    'admin_aanbreng_partner_maken(text, text, text, text, text, text, numeric, bigint)',
    'admin_aanbreng_nieuwe_link(uuid)',
    'admin_aanbreng_partner_bijwerken(uuid, text, text, text, text, text, numeric, boolean, text)',
    'admin_aanbreng_aanmelding_status(bigint, text)',
    'admin_aanbreng_aanmelding_verwijderen(bigint)',
    'admin_aanbreng_uitbetalen(uuid, text, text)',
    'admin_aanbreng_beloning(bigint, boolean)',
    'admin_aanbreng_code_actief(text, boolean)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
revoke all on function public.aanbreng_aanmeldingen_te_melden() from public, anon, authenticated;
grant execute on function public.aanbreng_aanmeldingen_te_melden() to service_role;
revoke all on function public.aanbreng_nieuwe_code() from public, anon, authenticated;
