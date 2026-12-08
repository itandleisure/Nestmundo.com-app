-- Taalcoaches: gezinnen kopen taallessen (Spaans, Nederlands of Engels) bij gescreende coaches.
--
-- * Een coach heeft een eigen account, los van een gezin. Na aanmelding is de coach pas zichtbaar als de beheerder
--   identiteit, bewijs van goed gedrag (VOG of Spaans certificado) en een proefles heeft vastgelegd en de coach heeft
--   goedgekeurd. Het bewijs is een jaar geldig. Zonder geldig bewijs: alleen lessen aan volwassenen.
-- * Alleen ouders boeken en betalen. Een kennismaking (15 minuten) is gratis, één keer per coach per gezin.
--   Losse les of een pakket van 10 lessen (2 euro korting per les). NestMundo houdt 20% commissie in.
-- * Betalen via Stripe (serverfunctie coach-stripe). Het geld blijft bij NestMundo tot de coach het lesverslag
--   heeft geschreven; dan gaat het bedrag min commissie naar de coach. Ouder annuleert kosteloos tot 24 uur vooraf.
-- * De les loopt via video in de app (Whereby, Europees). Een coach ziet alleen voornaam, leeftijdsgroep en het doel,
--   nooit de gezinsnaam of andere gezinsgegevens. Een kind komt pas binnen als een ouder "ik ben in de buurt" heeft
--   bevestigd of meekijkt. Ouders kunnen meekijken als stille kijker (geen microfoon of camera); de coach ziet dat.
-- * Meldknop voor kind en ouder: elke melding zet de coach meteen op pauze, de beheerder beslist.

create table public.coaches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  voornaam text not null check (char_length(trim(voornaam)) between 1 and 40),
  avatar text not null default '🧑‍🏫' check (char_length(avatar) <= 16),
  over_mij text not null default '' check (char_length(over_mij) <= 1500),
  talen text[] not null default '{es}' check (talen <@ array['es', 'nl', 'en'] and cardinality(talen) >= 1),
  groepen text[] not null default '{}' check (groepen <@ array['3-5', '6-7', '8-9', '10-12', 'ouders']),
  land text not null default 'ES' check (land in ('NL', 'ES', 'anders')),
  uurprijs_cent int not null default 4000 check (uurprijs_cent between 2000 and 8000),
  status text not null default 'aangemeld' check (status in ('aangemeld', 'goedgekeurd', 'gepauzeerd', 'afgewezen')),
  -- Screening, alleen door de beheerder in te vullen.
  id_gecontroleerd boolean not null default false,
  bewijs_soort text check (bewijs_soort in ('vog', 'certificado', 'anders')),
  bewijs_datum date,
  proefles_gedaan boolean not null default false,
  beheer_notitie text check (char_length(beheer_notitie) <= 2000),
  pauze_reden text check (char_length(pauze_reden) <= 300),
  -- Uitbetalen via Stripe Connect.
  stripe_account_id text,
  uitbetaling_klaar boolean not null default false,
  goedgekeurd_at timestamptz,
  created_at timestamptz not null default now()
);

-- Vrije tijden die een coach aanbiedt. Eén les per tijd; de les mag korter zijn dan het blok.
create table public.coach_tijden (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete cascade,
  start_at timestamptz not null,
  duur_min int not null default 60 check (duur_min in (15, 30, 45, 60, 90)),
  created_at timestamptz not null default now(),
  unique (coach_id, start_at)
);
create index coach_tijden_start_idx on public.coach_tijden (coach_id, start_at);

-- Lessenpakketten (tegoed) van een gezin bij een coach.
create table public.coach_pakketten (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  coach_id uuid not null references public.coaches (id) on delete cascade,
  lessen_totaal int not null check (lessen_totaal between 1 and 20),
  lessen_over int not null check (lessen_over >= 0),
  prijs_per_les_cent int not null check (prijs_per_les_cent > 0),
  leerling_groep text not null check (leerling_groep in ('3-5', '6-7', '8-9', '10-12', 'ouders')),
  status text not null default 'wacht_op_betaling' check (status in ('wacht_op_betaling', 'betaald')),
  gekocht_door uuid references auth.users (id) on delete set null,
  stripe_checkout_id text,
  stripe_payment_intent text,
  betaald_at timestamptz,
  created_at timestamptz not null default now()
);
create index coach_pakketten_gezin_idx on public.coach_pakketten (family_id, coach_id);

create table public.coach_lessen (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete restrict,
  family_id uuid not null references public.families (id) on delete cascade,
  leerling_id uuid not null references public.family_members (id) on delete cascade,
  tijd_id uuid unique references public.coach_tijden (id) on delete set null,
  start_at timestamptz not null,
  duur_min int not null check (duur_min between 10 and 90),
  soort text not null check (soort in ('kennismaking', 'les')),
  doel text not null default '' check (char_length(doel) <= 300),
  leerling_groep text not null check (leerling_groep in ('3-5', '6-7', '8-9', '10-12', 'ouders')),
  prijs_cent int not null default 0 check (prijs_cent >= 0),
  commissie_cent int not null default 0 check (commissie_cent >= 0),
  betaalwijze text not null check (betaalwijze in ('gratis', 'los', 'pakket')),
  pakket_id uuid references public.coach_pakketten (id) on delete set null,
  status text not null check (status in ('wacht_op_betaling', 'geboekt', 'gegeven', 'geannuleerd')),
  geboekt_door uuid references auth.users (id) on delete set null,
  betaald_at timestamptz,
  stripe_checkout_id text,
  stripe_payment_intent text,
  geannuleerd_door text check (geannuleerd_door in ('ouder', 'coach', 'beheer')),
  geannuleerd_at timestamptz,
  terugbetaald_at timestamptz,
  stripe_refund_id text,
  uitbetaald_at timestamptz,
  stripe_transfer_id text,
  ouder_in_buurt_at timestamptz,
  ouder_kijkt_mee_at timestamptz,
  kamer_id text,
  kamer_url text,
  kamer_host_url text,
  kamer_kijker_url text,
  verslag text check (char_length(verslag) <= 2000),
  huiswerk text[] not null default '{}' check (huiswerk <@ array['sommen', 'woordjes', 'klok', 'kassa', 'tekenen']),
  verslag_at timestamptz,
  created_at timestamptz not null default now()
);
create index coach_lessen_coach_idx on public.coach_lessen (coach_id, start_at);
create index coach_lessen_gezin_idx on public.coach_lessen (family_id, start_at desc);
create index coach_lessen_leerling_idx on public.coach_lessen (leerling_id, start_at desc);

create table public.coach_meldingen (
  id uuid primary key default gen_random_uuid(),
  les_id uuid references public.coach_lessen (id) on delete set null,
  coach_id uuid not null references public.coaches (id) on delete cascade,
  family_id uuid references public.families (id) on delete set null,
  gemeld_door uuid references auth.users (id) on delete set null,
  door_kind boolean not null default false,
  reden text not null check (reden in ('voelde_niet_goed', 'ongepast', 'contact_buiten_app', 'kwaliteit', 'anders')),
  toelichting text check (char_length(toelichting) <= 1000),
  afgehandeld_at timestamptz,
  created_at timestamptz not null default now()
);
create index coach_meldingen_open_idx on public.coach_meldingen (created_at desc) where afgehandeld_at is null;

alter table public.coaches enable row level security;
alter table public.coach_tijden enable row level security;
alter table public.coach_pakketten enable row level security;
alter table public.coach_lessen enable row level security;
alter table public.coach_meldingen enable row level security;
revoke all on public.coaches, public.coach_tijden, public.coach_pakketten, public.coach_lessen, public.coach_meldingen
  from anon, authenticated;
-- Geen policies: alles via de functies hieronder.

-- ---------------------------------------------------------------
-- Hulpfuncties
-- ---------------------------------------------------------------
create or replace function public.coach_commissie_pct() returns int
language sql immutable as $$ select 20 $$;

-- Lesduur per leeftijdsgroep (minuten).
create or replace function public.coach_lesduur(p_groep text) returns int
language sql immutable as $$
  select case p_groep when '3-5' then 20 when '6-7' then 25 when '8-9' then 30 when '10-12' then 45 else 60 end
$$;

create or replace function public.coach_lesprijs(p_uurprijs_cent int, p_duur int) returns int
language sql immutable as $$ select (round(p_uurprijs_cent * p_duur / 60.0 / 50.0) * 50)::int $$; -- op 50 cent afgerond

-- Bewijs van goed gedrag geldig (niet ouder dan een jaar)?
create or replace function public.coach_bewijs_geldig(c public.coaches) returns boolean
language sql stable as $$
  select c.bewijs_soort is not null and c.bewijs_datum is not null and c.bewijs_datum > (now() - interval '1 year')::date
$$;

create or replace function public.coach_zichtbaar(c public.coaches) returns boolean
language sql stable as $$
  select c.status = 'goedgekeurd' and c.id_gecontroleerd and c.proefles_gedaan
     and (public.coach_bewijs_geldig(c) or c.groepen = array['ouders'])
$$;

-- Mag deze coach les geven aan deze groep?
create or replace function public.coach_mag_groep(c public.coaches, p_groep text) returns boolean
language sql stable as $$
  select public.coach_zichtbaar(c) and p_groep = any (c.groepen)
     and (p_groep = 'ouders' or public.coach_bewijs_geldig(c))
$$;

create or replace function public.mijn_coach_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.coaches where user_id = auth.uid()
$$;

create or replace function public.ben_ik_coach() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.coaches where user_id = auth.uid())
$$;

-- Leeftijdsgroep van een leerling: ouders zijn 'ouders', kinderen hun age_band.
create or replace function public.coach_groep_van(p_member_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when m.role in ('owner', 'parent') then 'ouders' when m.role = 'child' then coalesce(m.age_band, '6-7') end
  from public.family_members m where m.id = p_member_id
$$;

-- Vervallen betalingen (langer dan 35 minuten niet betaald) maken de tijd weer vrij.
create or replace function public.coach_ruim_op() returns void
language sql security definer set search_path = '' as $$
  update public.coach_lessen set status = 'geannuleerd', geannuleerd_at = now(), tijd_id = null
   where status = 'wacht_op_betaling' and created_at < now() - interval '35 minutes';
$$;

-- ---------------------------------------------------------------
-- Coach: aanmelden, profiel, tijden, lessen, verslag
-- ---------------------------------------------------------------
create or replace function public.coach_aanmelden(
  p_voornaam text, p_over_mij text, p_talen text[], p_groepen text[], p_land text, p_uurprijs_cent int,
  p_avatar text default '🧑‍🏫'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Log eerst in'; end if;
  if exists (select 1 from public.family_members where user_id = auth.uid()) then
    raise exception 'Dit account hoort bij een gezin. Meld je als coach aan met een ander e-mailadres.';
  end if;
  if coalesce(trim(p_voornaam), '') = '' then raise exception 'Vul je voornaam in'; end if;
  if coalesce(cardinality(p_talen), 0) = 0 then raise exception 'Kies minstens één taal'; end if;
  if coalesce(cardinality(p_groepen), 0) = 0 then raise exception 'Kies minstens één groep'; end if;
  insert into public.coaches (user_id, voornaam, over_mij, talen, groepen, land, uurprijs_cent, avatar)
  values (auth.uid(), trim(p_voornaam), coalesce(trim(p_over_mij), ''), p_talen, p_groepen, p_land, p_uurprijs_cent,
          coalesce(nullif(trim(p_avatar), ''), '🧑‍🏫'))
  on conflict (user_id) do update set
    voornaam = excluded.voornaam, over_mij = excluded.over_mij, talen = excluded.talen, groepen = excluded.groepen,
    land = excluded.land, uurprijs_cent = excluded.uurprijs_cent, avatar = excluded.avatar
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.mijn_coachprofiel()
returns table (id uuid, voornaam text, avatar text, over_mij text, talen text[], groepen text[], land text,
               uurprijs_cent int, status text, zichtbaar boolean, mag_kinderen boolean, bewijs_geldig_tot date,
               pauze_reden text, uitbetaling_klaar boolean, stripe_gekoppeld boolean, commissie_pct int)
language sql stable security definer set search_path = '' as $$
  select c.id, c.voornaam, c.avatar, c.over_mij, c.talen, c.groepen, c.land, c.uurprijs_cent, c.status,
         public.coach_zichtbaar(c), public.coach_zichtbaar(c) and public.coach_bewijs_geldig(c),
         (c.bewijs_datum + interval '1 year')::date, c.pauze_reden, c.uitbetaling_klaar, c.stripe_account_id is not null,
         public.coach_commissie_pct()
  from public.coaches c where c.user_id = auth.uid()
$$;

create or replace function public.mijn_coachtijden()
returns table (id uuid, start_at timestamptz, duur_min int, geboekt boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.start_at, t.duur_min,
         exists (select 1 from public.coach_lessen l where l.tijd_id = t.id and l.status in ('wacht_op_betaling', 'geboekt', 'gegeven'))
  from public.coach_tijden t
  where t.coach_id = public.mijn_coach_id() and t.start_at > now() - interval '1 day'
  order by t.start_at
  limit 300
$$;

create or replace function public.voeg_coachtijd_toe(p_start timestamptz, p_duur int default 60) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_coach uuid := public.mijn_coach_id(); v_id uuid;
begin
  if v_coach is null then raise exception 'Alleen voor coaches'; end if;
  if p_start < now() + interval '1 hour' then raise exception 'Kies een tijd die minstens een uur vanaf nu is'; end if;
  if p_start > now() + interval '90 days' then raise exception 'Je kunt tot 90 dagen vooruit tijden zetten'; end if;
  if exists (select 1 from public.coach_tijden t where t.coach_id = v_coach
             and tstzrange(t.start_at, t.start_at + make_interval(mins => t.duur_min))
                 && tstzrange(p_start, p_start + make_interval(mins => p_duur))) then
    raise exception 'Deze tijd overlapt met een tijd die je al hebt';
  end if;
  insert into public.coach_tijden (coach_id, start_at, duur_min) values (v_coach, p_start, p_duur) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.verwijder_coachtijd(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.coach_ruim_op();
  if exists (select 1 from public.coach_lessen l where l.tijd_id = p_id and l.status in ('wacht_op_betaling', 'geboekt', 'gegeven')) then
    raise exception 'Op deze tijd is een les geboekt. Annuleer eerst de les.';
  end if;
  delete from public.coach_tijden where id = p_id and coach_id = public.mijn_coach_id();
end;
$$;

-- Lessen van de coach: alleen voornaam, leeftijdsgroep en doel van de leerling.
create or replace function public.coach_mijn_lessen()
returns table (id uuid, start_at timestamptz, duur_min int, soort text, status text, leerling_voornaam text,
               leerling_groep text, doel text, ouder_in_buurt boolean, ouder_kijkt_mee boolean, verslag text,
               huiswerk text[], prijs_cent int, commissie_cent int, betaald boolean, uitbetaald boolean)
language sql stable security definer set search_path = '' as $$
  select l.id, l.start_at, l.duur_min, l.soort, l.status, m.display_name, l.leerling_groep, l.doel,
         l.ouder_in_buurt_at is not null, l.ouder_kijkt_mee_at is not null, l.verslag, l.huiswerk,
         l.prijs_cent, l.commissie_cent, l.betaald_at is not null, l.uitbetaald_at is not null
  from public.coach_lessen l join public.family_members m on m.id = l.leerling_id
  where l.coach_id = public.mijn_coach_id() and l.status <> 'wacht_op_betaling'
    and l.start_at > now() - interval '60 days'
  order by l.start_at
  limit 300
$$;

-- Verslag schrijven: de les telt dan als gegeven en het geld kan naar de coach.
create or replace function public.coach_verslag(p_les_id uuid, p_verslag text, p_huiswerk text[] default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare l public.coach_lessen;
begin
  select * into l from public.coach_lessen where id = p_les_id and coach_id = public.mijn_coach_id();
  if not found then raise exception 'Les niet gevonden'; end if;
  if l.status not in ('geboekt', 'gegeven') then raise exception 'Deze les is niet doorgegaan'; end if;
  if l.start_at > now() then raise exception 'Schrijf het verslag na de les'; end if;
  if coalesce(trim(p_verslag), '') = '' then raise exception 'Schrijf een kort verslag voor de ouders'; end if;
  update public.coach_lessen set verslag = left(trim(p_verslag), 2000), huiswerk = coalesce(p_huiswerk, '{}'),
         verslag_at = coalesce(verslag_at, now()), status = 'gegeven'
   where id = p_les_id;
end;
$$;

-- Pakketles teruggeven aan het tegoed (bij annuleren).
create or replace function public.coach_tegoed_terug(p_pakket uuid) returns void
language sql security definer set search_path = '' as $$
  update public.coach_pakketten set lessen_over = least(lessen_over + 1, lessen_totaal) where id = p_pakket;
$$;

-- Coach annuleert: altijd mogelijk tot de les begint; gezin krijgt alles terug.
create or replace function public.coach_annuleer_les(p_les_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare l public.coach_lessen;
begin
  select * into l from public.coach_lessen where id = p_les_id and coach_id = public.mijn_coach_id() for update;
  if not found then raise exception 'Les niet gevonden'; end if;
  if l.status not in ('geboekt', 'wacht_op_betaling') then raise exception 'Deze les kan niet meer geannuleerd worden'; end if;
  if l.start_at < now() then raise exception 'De les is al begonnen'; end if;
  update public.coach_lessen set status = 'geannuleerd', geannuleerd_door = 'coach', geannuleerd_at = now(), tijd_id = null
   where id = p_les_id;
  if l.betaalwijze = 'pakket' and l.pakket_id is not null then perform public.coach_tegoed_terug(l.pakket_id); end if;
  return l.betaalwijze = 'los' and l.betaald_at is not null; -- true: geld moet terug (serverfunctie)
end;
$$;

-- ---------------------------------------------------------------
-- Ouders: coaches zoeken, boeken, lessen, annuleren
-- ---------------------------------------------------------------
create or replace function public.coaches_voor_gezin(p_family_id uuid)
returns table (id uuid, voornaam text, avatar text, over_mij text, talen text[], groepen text[], land text,
               uurprijs_cent int, mag_kinderen boolean, lessen_gegeven int, eerste_vrije_tijd timestamptz,
               kennismaking_gehad boolean, tegoed int, kan_betalen boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen voor ouders'; end if;
  return query
  select c.id, c.voornaam, c.avatar, c.over_mij, c.talen,
         case when public.coach_bewijs_geldig(c) then c.groepen else array['ouders'] end,
         c.land, c.uurprijs_cent, public.coach_bewijs_geldig(c),
         (select count(*)::int from public.coach_lessen l where l.coach_id = c.id and l.status = 'gegeven'),
         (select min(t.start_at) from public.coach_tijden t where t.coach_id = c.id and t.start_at > now() + interval '2 hours'
            and not exists (select 1 from public.coach_lessen l where l.tijd_id = t.id
                            and (l.status in ('geboekt', 'gegeven') or (l.status = 'wacht_op_betaling' and l.created_at > now() - interval '35 minutes')))),
         exists (select 1 from public.coach_lessen l where l.coach_id = c.id and l.family_id = p_family_id
                 and l.soort = 'kennismaking' and l.status in ('geboekt', 'gegeven')),
         (select coalesce(sum(p.lessen_over), 0)::int from public.coach_pakketten p
           where p.coach_id = c.id and p.family_id = p_family_id and p.status = 'betaald'),
         c.uitbetaling_klaar
  from public.coaches c
  where public.coach_zichtbaar(c)
  order by c.voornaam;
end;
$$;

create or replace function public.coach_vrije_tijden(p_coach_id uuid)
returns table (id uuid, start_at timestamptz, duur_min int)
language sql stable security definer set search_path = '' as $$
  select t.id, t.start_at, t.duur_min from public.coach_tijden t
  join public.coaches c on c.id = t.coach_id
  where t.coach_id = p_coach_id and public.coach_zichtbaar(c) and public.is_any_family_adult()
    and t.start_at > now() + interval '2 hours' and t.start_at < now() + interval '60 days'
    and not exists (select 1 from public.coach_lessen l where l.tijd_id = t.id
                    and (l.status in ('geboekt', 'gegeven') or (l.status = 'wacht_op_betaling' and l.created_at > now() - interval '35 minutes')))
  order by t.start_at
  limit 100
$$;

-- Boeken. Kennismaking: gratis. Les: van het tegoed als dat er is, anders wacht hij op betaling (serverfunctie coach-stripe).
create or replace function public.boek_coachles(
  p_family_id uuid, p_coach_id uuid, p_tijd_id uuid, p_leerling_id uuid, p_soort text, p_doel text default ''
) returns table (les_id uuid, status text, prijs_cent int, betaalwijze text)
language plpgsql security definer set search_path = '' as $$
declare
  c public.coaches; t public.coach_tijden; v_groep text; v_duur int; v_prijs int := 0; v_wijze text := 'gratis';
  v_status text := 'geboekt'; v_pakket uuid; v_id uuid;
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen ouders kunnen lessen boeken'; end if;
  if p_soort not in ('kennismaking', 'les') then raise exception 'Onbekende soort les'; end if;
  if not exists (select 1 from public.family_members m where m.id = p_leerling_id and m.family_id = p_family_id
                 and m.role in ('owner', 'parent', 'child')) then
    raise exception 'Kies voor wie de les is';
  end if;
  select * into c from public.coaches where id = p_coach_id;
  if not found or not public.coach_zichtbaar(c) then raise exception 'Deze coach is nu niet beschikbaar'; end if;
  v_groep := public.coach_groep_van(p_leerling_id);
  if not public.coach_mag_groep(c, v_groep) then
    raise exception 'Deze coach geeft geen les aan deze leeftijdsgroep';
  end if;

  perform public.coach_ruim_op();
  select * into t from public.coach_tijden where id = p_tijd_id and coach_id = p_coach_id for update;
  if not found or t.start_at < now() + interval '2 hours' then raise exception 'Deze tijd is niet meer beschikbaar'; end if;
  if exists (select 1 from public.coach_lessen l where l.tijd_id = t.id and l.status in ('wacht_op_betaling', 'geboekt', 'gegeven')) then
    raise exception 'Deze tijd is net door iemand anders geboekt';
  end if;
  -- Vervallen of geannuleerde lessen houden de tijd niet vast.
  update public.coach_lessen set tijd_id = null where tijd_id = t.id;

  if p_soort = 'kennismaking' then
    if exists (select 1 from public.coach_lessen l where l.coach_id = p_coach_id and l.family_id = p_family_id
               and l.soort = 'kennismaking' and l.status in ('geboekt', 'gegeven')) then
      raise exception 'Jullie hebben al kennisgemaakt met deze coach';
    end if;
    v_duur := 15;
  else
    v_duur := public.coach_lesduur(v_groep);
    select p.id, p.prijs_per_les_cent into v_pakket, v_prijs from public.coach_pakketten p
     where p.family_id = p_family_id and p.coach_id = p_coach_id and p.status = 'betaald' and p.lessen_over > 0
       and p.leerling_groep = v_groep
     order by p.created_at limit 1 for update;
    if v_pakket is not null then
      update public.coach_pakketten set lessen_over = lessen_over - 1 where id = v_pakket;
      v_wijze := 'pakket';
    else
      if not c.uitbetaling_klaar then raise exception 'Bij deze coach kun je nog niet betalen. Probeer het later opnieuw.'; end if;
      v_prijs := public.coach_lesprijs(c.uurprijs_cent, v_duur);
      v_wijze := 'los'; v_status := 'wacht_op_betaling';
    end if;
  end if;
  if v_duur > t.duur_min then raise exception 'Dit tijdsblok is te kort voor deze les'; end if;

  insert into public.coach_lessen (coach_id, family_id, leerling_id, tijd_id, start_at, duur_min, soort, doel, leerling_groep,
                                   prijs_cent, commissie_cent, betaalwijze, pakket_id, status, geboekt_door, betaald_at)
  values (p_coach_id, p_family_id, p_leerling_id, t.id, t.start_at, v_duur, p_soort, left(coalesce(trim(p_doel), ''), 300), v_groep,
          v_prijs, (round(v_prijs * public.coach_commissie_pct() / 100.0))::int, v_wijze, v_pakket, v_status, auth.uid(),
          case when v_wijze = 'pakket' then now() end)
  returning id into v_id;
  return query select v_id, v_status, v_prijs, v_wijze;
end;
$$;

create or replace function public.mijn_coachlessen(p_family_id uuid)
returns table (id uuid, coach_id uuid, coach_voornaam text, coach_avatar text, leerling_id uuid, leerling_naam text,
               start_at timestamptz, duur_min int, soort text, status text, prijs_cent int, betaalwijze text,
               doel text, verslag text, huiswerk text[], ouder_in_buurt boolean, mag_annuleren boolean,
               geannuleerd_door text, terugbetaald boolean, gemeld boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen voor ouders'; end if;
  return query
  select l.id, l.coach_id, c.voornaam, c.avatar, l.leerling_id, m.display_name, l.start_at, l.duur_min, l.soort, l.status,
         l.prijs_cent, l.betaalwijze, l.doel, l.verslag, l.huiswerk, l.ouder_in_buurt_at is not null,
         l.status in ('geboekt', 'wacht_op_betaling') and (l.start_at > now() + interval '24 hours' or l.status = 'wacht_op_betaling'),
         l.geannuleerd_door, l.terugbetaald_at is not null,
         exists (select 1 from public.coach_meldingen g where g.les_id = l.id)
  from public.coach_lessen l
  join public.coaches c on c.id = l.coach_id
  join public.family_members m on m.id = l.leerling_id
  where l.family_id = p_family_id
    and not (l.status = 'geannuleerd' and l.geannuleerd_door is null) -- vervallen betalingen niet tonen
  order by l.start_at desc
  limit 200;
end;
$$;

-- Ouder annuleert: kosteloos tot 24 uur vooraf (daarna krijgt de coach de les betaald).
create or replace function public.annuleer_coachles(p_les_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare l public.coach_lessen;
begin
  select * into l from public.coach_lessen where id = p_les_id for update;
  if not found or not public.is_family_parent(l.family_id) then raise exception 'Les niet gevonden'; end if;
  if l.status = 'wacht_op_betaling' then
    update public.coach_lessen set status = 'geannuleerd', geannuleerd_door = 'ouder', geannuleerd_at = now(), tijd_id = null
     where id = p_les_id;
    return false;
  end if;
  if l.status <> 'geboekt' then raise exception 'Deze les kan niet meer geannuleerd worden'; end if;
  if l.start_at < now() + interval '24 hours' then
    raise exception 'Annuleren kan tot 24 uur voor de les. Neem voor nu contact op via Hulp en vragen.';
  end if;
  update public.coach_lessen set status = 'geannuleerd', geannuleerd_door = 'ouder', geannuleerd_at = now(), tijd_id = null
   where id = p_les_id;
  if l.betaalwijze = 'pakket' and l.pakket_id is not null then perform public.coach_tegoed_terug(l.pakket_id); end if;
  return l.betaalwijze = 'los' and l.betaald_at is not null;
end;
$$;

-- "Ik ben in de buurt": pas dan mag een kind de les in. Kan vanaf een uur voor de les.
create or replace function public.ouder_in_de_buurt(p_les_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.coach_lessen;
begin
  select * into l from public.coach_lessen where id = p_les_id;
  if not found or not public.is_family_parent(l.family_id) then raise exception 'Les niet gevonden'; end if;
  if l.status <> 'geboekt' then raise exception 'Deze les staat niet gepland'; end if;
  if now() < l.start_at - interval '1 hour' then raise exception 'Dit kan vanaf een uur voor de les'; end if;
  update public.coach_lessen set ouder_in_buurt_at = coalesce(ouder_in_buurt_at, now()) where id = p_les_id;
end;
$$;

-- Pakket van 10 lessen klaarzetten (betalen via de serverfunctie). 2 euro korting per les.
create or replace function public.maak_coachpakket(p_family_id uuid, p_coach_id uuid, p_leerling_id uuid)
returns table (pakket_id uuid, lessen int, prijs_per_les_cent int, totaal_cent int, coach_voornaam text)
language plpgsql security definer set search_path = '' as $$
declare c public.coaches; v_groep text; v_prijs int; v_id uuid;
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen ouders kunnen lessen kopen'; end if;
  if not exists (select 1 from public.family_members m where m.id = p_leerling_id and m.family_id = p_family_id) then
    raise exception 'Kies voor wie de lessen zijn';
  end if;
  select * into c from public.coaches where id = p_coach_id;
  v_groep := public.coach_groep_van(p_leerling_id);
  if not found or not public.coach_mag_groep(c, v_groep) then raise exception 'Deze coach is nu niet beschikbaar voor deze leerling'; end if;
  if not c.uitbetaling_klaar then raise exception 'Bij deze coach kun je nog niet betalen'; end if;
  v_prijs := greatest(public.coach_lesprijs(c.uurprijs_cent, public.coach_lesduur(v_groep)) - 200, 500);
  insert into public.coach_pakketten (family_id, coach_id, lessen_totaal, lessen_over, prijs_per_les_cent, leerling_groep, gekocht_door)
  values (p_family_id, p_coach_id, 10, 10, v_prijs, v_groep, auth.uid()) returning id into v_id;
  return query select v_id, 10, v_prijs, v_prijs * 10, c.voornaam;
end;
$$;

-- Wat er voor een losse les betaald moet worden (de serverfunctie maakt er een betaalpagina van).
create or replace function public.coachles_te_betalen(p_les_id uuid)
returns table (les_id uuid, prijs_cent int, coach_voornaam text, start_at timestamptz, duur_min int)
language plpgsql stable security definer set search_path = '' as $$
declare l public.coach_lessen;
begin
  select * into l from public.coach_lessen where id = p_les_id;
  if not found or not public.is_family_parent(l.family_id) then raise exception 'Les niet gevonden'; end if;
  if l.status <> 'wacht_op_betaling' or l.created_at < now() - interval '30 minutes' then
    raise exception 'Deze les kan niet meer betaald worden. Boek opnieuw.';
  end if;
  return query select l.id, l.prijs_cent, c.voornaam, l.start_at, l.duur_min from public.coaches c where c.id = l.coach_id;
end;
$$;

-- Melden (kind of ouder). De coach gaat meteen op pauze; de beheerder beslist.
create or replace function public.meld_coach(p_les_id uuid, p_reden text, p_toelichting text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.coach_lessen; v_kind boolean;
begin
  select * into l from public.coach_lessen where id = p_les_id;
  if not found or not public.is_family_member(l.family_id) then raise exception 'Les niet gevonden'; end if;
  v_kind := public.my_role_in(l.family_id) = 'child';
  if (select count(*) from public.coach_meldingen where gemeld_door = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Je hebt vandaag al veel meldingen gedaan. Neem contact op via Hulp en vragen.';
  end if;
  insert into public.coach_meldingen (les_id, coach_id, family_id, gemeld_door, door_kind, reden, toelichting)
  values (l.id, l.coach_id, l.family_id, auth.uid(), v_kind, coalesce(p_reden, 'anders'), left(nullif(trim(p_toelichting), ''), 1000));
  update public.coaches set status = 'gepauzeerd', pauze_reden = 'Er is een melding gedaan. Het NestMundo-team neemt contact met je op.'
   where id = l.coach_id and status = 'goedgekeurd';
end;
$$;

-- ---------------------------------------------------------------
-- Kind: de les van vandaag en het huiswerk
-- ---------------------------------------------------------------
create or replace function public.mijn_coachles_kind()
returns table (id uuid, coach_voornaam text, coach_avatar text, start_at timestamptz, duur_min int,
               ouder_in_buurt boolean, verslag_huiswerk text[])
language sql stable security definer set search_path = '' as $$
  select l.id, c.voornaam, c.avatar, l.start_at, l.duur_min, l.ouder_in_buurt_at is not null or l.ouder_kijkt_mee_at is not null,
         (select h.huiswerk from public.coach_lessen h where h.leerling_id = l.leerling_id and h.status = 'gegeven'
            and cardinality(h.huiswerk) > 0 order by h.start_at desc limit 1)
  from public.coach_lessen l join public.coaches c on c.id = l.coach_id
  where l.leerling_id in (select public.my_member_ids()) and l.status = 'geboekt'
    and l.start_at < now() + interval '12 hours' and l.start_at + make_interval(mins => l.duur_min + 15) > now()
  order by l.start_at limit 1
$$;

create or replace function public.mijn_huiswerk()
returns table (les_id uuid, coach_voornaam text, coach_avatar text, huiswerk text[], gegeven_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select l.id, c.voornaam, c.avatar, l.huiswerk, l.start_at
  from public.coach_lessen l join public.coaches c on c.id = l.coach_id
  where l.leerling_id in (select public.my_member_ids()) and l.status = 'gegeven' and cardinality(l.huiswerk) > 0
    and l.start_at > now() - interval '14 days'
  order by l.start_at desc limit 1
$$;

-- ---------------------------------------------------------------
-- Leslokaal: wie mag erin, met welke link
-- ---------------------------------------------------------------
-- rol: coach (host), leerling (praat mee), kijker (ouder die meekijkt: geen microfoon of camera).
-- p_meekijken = true: een ouder vraagt de kijkerslink (wordt vastgelegd, de coach ziet het).
create or replace function public.leslokaal(p_les_id uuid, p_meekijken boolean default false)
returns table (les_id uuid, rol text, naam text, andere_naam text, start_at timestamptz, eind_at timestamptz,
               open boolean, wacht_op_ouder boolean, ouder_kijkt_mee boolean, kamer_bestaat boolean, url text)
language plpgsql security definer set search_path = '' as $$
declare l public.coach_lessen; c public.coaches; v_rol text; v_naam text; v_ander text; v_open boolean; v_wacht boolean := false;
        v_leerling public.family_members; v_url text;
begin
  select * into l from public.coach_lessen where id = p_les_id;
  if not found then raise exception 'Les niet gevonden'; end if;
  select * into c from public.coaches where id = l.coach_id;
  select * into v_leerling from public.family_members where id = l.leerling_id;
  if c.user_id = auth.uid() then
    v_rol := 'coach'; v_naam := c.voornaam; v_ander := v_leerling.display_name;
  elsif v_leerling.user_id = auth.uid() and not p_meekijken then
    v_rol := 'leerling'; v_naam := v_leerling.display_name; v_ander := c.voornaam;
  elsif public.is_family_parent(l.family_id) then
    v_rol := 'kijker'; v_naam := 'Ouder'; v_ander := c.voornaam;
  else
    raise exception 'Les niet gevonden';
  end if;
  v_open := l.status = 'geboekt' and now() between l.start_at - interval '10 minutes' and l.start_at + make_interval(mins => l.duur_min + 15);
  -- Een kind komt pas binnen als een ouder in de buurt is of meekijkt.
  if v_rol = 'leerling' and v_leerling.role = 'child' and l.ouder_in_buurt_at is null and l.ouder_kijkt_mee_at is null then
    v_wacht := true;
  end if;
  if v_open and v_rol = 'kijker' and p_meekijken then
    update public.coach_lessen set ouder_kijkt_mee_at = coalesce(ouder_kijkt_mee_at, now()) where id = l.id;
    l.ouder_kijkt_mee_at := coalesce(l.ouder_kijkt_mee_at, now());
  end if;
  v_url := case when not v_open or v_wacht then null
                when v_rol = 'coach' then l.kamer_host_url
                when v_rol = 'leerling' then l.kamer_url
                when v_rol = 'kijker' and p_meekijken then l.kamer_kijker_url end;
  return query select l.id, v_rol, v_naam, v_ander, l.start_at, l.start_at + make_interval(mins => l.duur_min), v_open, v_wacht,
                      l.ouder_kijkt_mee_at is not null, l.kamer_url is not null, v_url;
end;
$$;

-- ---------------------------------------------------------------
-- Alleen voor de serverfuncties (service-sleutel)
-- ---------------------------------------------------------------
create or replace function public.bewaar_leskamer(p_les_id uuid, p_kamer_id text, p_url text, p_host_url text, p_kijker_url text)
returns void language sql security definer set search_path = '' as $$
  update public.coach_lessen set kamer_id = p_kamer_id, kamer_url = p_url, kamer_host_url = p_host_url, kamer_kijker_url = p_kijker_url
   where id = p_les_id and kamer_url is null;
$$;

create or replace function public.coach_stripe_info(p_user_id uuid)
returns table (coach_id uuid, voornaam text, land text, stripe_account_id text)
language sql stable security definer set search_path = '' as $$
  select id, voornaam, land, stripe_account_id from public.coaches where user_id = p_user_id
$$;

create or replace function public.bewaar_coach_stripe(p_coach_id uuid, p_account text) returns void
language sql security definer set search_path = '' as $$
  update public.coaches set stripe_account_id = p_account where id = p_coach_id and stripe_account_id is null;
$$;

create or replace function public.coach_stripe_status(p_account text, p_klaar boolean) returns void
language sql security definer set search_path = '' as $$
  update public.coaches set uitbetaling_klaar = p_klaar where stripe_account_id = p_account;
$$;

create or replace function public.bewaar_checkout(p_soort text, p_id uuid, p_checkout text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_soort = 'les' then update public.coach_lessen set stripe_checkout_id = p_checkout where id = p_id;
  else update public.coach_pakketten set stripe_checkout_id = p_checkout where id = p_id; end if;
end;
$$;

-- Betaling ontvangen (Stripe-webhook). Een les die intussen vervallen is, wordt weer geboekt als de tijd nog vrij is;
-- anders gaat hij naar de lijst "terug te betalen".
create or replace function public.coach_betaling_ontvangen(p_soort text, p_id uuid, p_checkout text, p_payment_intent text)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.coach_lessen;
begin
  if p_soort = 'pakket' then
    update public.coach_pakketten set status = 'betaald', betaald_at = coalesce(betaald_at, now()), stripe_payment_intent = p_payment_intent
     where id = p_id and stripe_checkout_id = p_checkout;
    return;
  end if;
  select * into l from public.coach_lessen where id = p_id and stripe_checkout_id = p_checkout for update;
  if not found or l.betaald_at is not null then return; end if;
  if l.status = 'wacht_op_betaling' then
    update public.coach_lessen set status = 'geboekt', betaald_at = now(), stripe_payment_intent = p_payment_intent where id = p_id;
  elsif l.status = 'geannuleerd' and l.geannuleerd_door is null and l.start_at > now() and exists (
          select 1 from public.coach_tijden t where t.coach_id = l.coach_id and t.start_at = l.start_at
          and not exists (select 1 from public.coach_lessen x where x.tijd_id = t.id and x.status in ('wacht_op_betaling', 'geboekt', 'gegeven'))) then
    update public.coach_lessen set status = 'geboekt', betaald_at = now(), stripe_payment_intent = p_payment_intent,
           geannuleerd_at = null,
           tijd_id = (select t.id from public.coach_tijden t where t.coach_id = l.coach_id and t.start_at = l.start_at)
     where id = p_id;
  else
    update public.coach_lessen set betaald_at = now(), stripe_payment_intent = p_payment_intent,
           status = 'geannuleerd', geannuleerd_door = coalesce(geannuleerd_door, 'beheer'), geannuleerd_at = coalesce(geannuleerd_at, now())
     where id = p_id;
  end if;
end;
$$;

-- Wat er aan geld verwerkt moet worden: uitbetalen aan coaches (les gegeven) en terugbetalen (geannuleerde, betaalde losse les).
-- Coach: alleen de eigen lessen. Beheerder: alles. Aangeroepen door de serverfunctie namens de gebruiker.
create or replace function public.coach_geld_te_verwerken()
returns table (les_id uuid, actie text, bedrag_cent int, stripe_account_id text, payment_intent text)
language sql stable security definer set search_path = '' as $$
  select l.id, 'uitbetalen', l.prijs_cent - l.commissie_cent, c.stripe_account_id, null::text
  from public.coach_lessen l join public.coaches c on c.id = l.coach_id
  where l.status = 'gegeven' and l.betaald_at is not null and l.uitbetaald_at is null and l.prijs_cent > 0
    and c.stripe_account_id is not null and c.status <> 'gepauzeerd'
    and (c.user_id = auth.uid() or public.is_platform_admin())
  union all
  select l.id, 'terugbetalen', l.prijs_cent, null, l.stripe_payment_intent
  from public.coach_lessen l join public.coaches c on c.id = l.coach_id
  where l.status = 'geannuleerd' and l.betaalwijze = 'los' and l.betaald_at is not null and l.terugbetaald_at is null
    and l.stripe_payment_intent is not null
    and (c.user_id = auth.uid() or public.is_platform_admin() or public.is_family_parent(l.family_id))
$$;

create or replace function public.bewaar_coach_geld(p_les_id uuid, p_actie text, p_stripe_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_actie = 'uitbetalen' then
    update public.coach_lessen set uitbetaald_at = now(), stripe_transfer_id = p_stripe_id where id = p_les_id and uitbetaald_at is null;
  elsif p_actie = 'terugbetalen' then
    update public.coach_lessen set terugbetaald_at = now(), stripe_refund_id = p_stripe_id where id = p_les_id and terugbetaald_at is null;
  end if;
end;
$$;

-- ---------------------------------------------------------------
-- Beheer
-- ---------------------------------------------------------------
create or replace function public.admin_coaches()
returns table (id uuid, voornaam text, avatar text, email text, over_mij text, talen text[], groepen text[], land text,
               uurprijs_cent int, status text, id_gecontroleerd boolean, bewijs_soort text, bewijs_datum date,
               bewijs_geldig boolean, proefles_gedaan boolean, beheer_notitie text, pauze_reden text, zichtbaar boolean,
               uitbetaling_klaar boolean, lessen_gegeven int, lessen_gepland int, meldingen_open int, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query
  select c.id, c.voornaam, c.avatar, u.email::text, c.over_mij, c.talen, c.groepen, c.land, c.uurprijs_cent, c.status,
         c.id_gecontroleerd, c.bewijs_soort, c.bewijs_datum, public.coach_bewijs_geldig(c), c.proefles_gedaan,
         c.beheer_notitie, c.pauze_reden, public.coach_zichtbaar(c), c.uitbetaling_klaar,
         (select count(*)::int from public.coach_lessen l where l.coach_id = c.id and l.status = 'gegeven'),
         (select count(*)::int from public.coach_lessen l where l.coach_id = c.id and l.status = 'geboekt' and l.start_at > now()),
         (select count(*)::int from public.coach_meldingen g where g.coach_id = c.id and g.afgehandeld_at is null),
         c.created_at
  from public.coaches c left join auth.users u on u.id = c.user_id
  order by (c.status = 'aangemeld') desc, c.created_at desc;
end;
$$;

create or replace function public.admin_coach_bijwerken(
  p_id uuid, p_status text, p_id_gecontroleerd boolean, p_bewijs_soort text, p_bewijs_datum date,
  p_proefles_gedaan boolean, p_notitie text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  if p_status = 'goedgekeurd' and not (p_id_gecontroleerd and p_proefles_gedaan) then
    raise exception 'Controleer eerst identiteit en proefles';
  end if;
  update public.coaches set status = p_status, id_gecontroleerd = p_id_gecontroleerd,
         bewijs_soort = nullif(p_bewijs_soort, ''), bewijs_datum = p_bewijs_datum, proefles_gedaan = p_proefles_gedaan,
         beheer_notitie = nullif(trim(p_notitie), ''),
         pauze_reden = case when p_status = 'gepauzeerd' then coalesce(pauze_reden, 'Gepauzeerd door het NestMundo-team') end,
         goedgekeurd_at = case when p_status = 'goedgekeurd' then coalesce(goedgekeurd_at, now()) else goedgekeurd_at end
   where id = p_id;
end;
$$;

create or replace function public.admin_coach_meldingen()
returns table (id uuid, coach_id uuid, coach_voornaam text, les_start timestamptz, leerling_groep text, door_kind boolean,
               reden text, toelichting text, created_at timestamptz, afgehandeld_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query
  select g.id, g.coach_id, c.voornaam, l.start_at, l.leerling_groep, g.door_kind, g.reden, g.toelichting, g.created_at, g.afgehandeld_at
  from public.coach_meldingen g join public.coaches c on c.id = g.coach_id left join public.coach_lessen l on l.id = g.les_id
  order by (g.afgehandeld_at is null) desc, g.created_at desc
  limit 200;
end;
$$;

create or replace function public.admin_coach_melding_afhandelen(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.coach_meldingen set afgehandeld_at = now() where id = p_id;
end;
$$;

-- ---------------------------------------------------------------
-- Rechten
-- ---------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'public.ben_ik_coach()', 'public.coach_aanmelden(text, text, text[], text[], text, int, text)', 'public.mijn_coachprofiel()',
    'public.mijn_coachtijden()', 'public.voeg_coachtijd_toe(timestamptz, int)', 'public.verwijder_coachtijd(uuid)',
    'public.coach_mijn_lessen()', 'public.coach_verslag(uuid, text, text[])', 'public.coach_annuleer_les(uuid)',
    'public.coaches_voor_gezin(uuid)', 'public.coach_vrije_tijden(uuid)', 'public.boek_coachles(uuid, uuid, uuid, uuid, text, text)',
    'public.mijn_coachlessen(uuid)', 'public.annuleer_coachles(uuid)', 'public.ouder_in_de_buurt(uuid)',
    'public.maak_coachpakket(uuid, uuid, uuid)', 'public.coachles_te_betalen(uuid)', 'public.meld_coach(uuid, text, text)',
    'public.mijn_coachles_kind()', 'public.mijn_huiswerk()', 'public.leslokaal(uuid, boolean)', 'public.coach_geld_te_verwerken()',
    'public.admin_coaches()', 'public.admin_coach_bijwerken(uuid, text, boolean, text, date, boolean, text)',
    'public.admin_coach_meldingen()', 'public.admin_coach_melding_afhandelen(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  foreach f in array array[
    'public.bewaar_leskamer(uuid, text, text, text, text)', 'public.coach_stripe_info(uuid)', 'public.bewaar_coach_stripe(uuid, text)',
    'public.coach_stripe_status(text, boolean)', 'public.bewaar_checkout(text, uuid, text)',
    'public.coach_betaling_ontvangen(text, uuid, text, text)', 'public.bewaar_coach_geld(uuid, text, text)',
    'public.coach_ruim_op()', 'public.coach_tegoed_terug(uuid)', 'public.mijn_coach_id()', 'public.coach_groep_van(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;
