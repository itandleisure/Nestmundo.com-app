-- Klusjes en zakgeld.
--
-- Ouders maken klusjes met een pictogram (voor kinderen die nog niet lezen), kiezen voor welke kinderen en op
-- welke dagen, en een beloning: zakgeld (in centen), extra speeltijd voor vandaag, of allebei.
-- Het kind tikt op "Klaar!", een ouder keurt het goed (of vraagt "nog een keer") op de telefoon.
-- Pas bij goedkeuren komt de beloning erbij; dat rekent de server uit, niet de app.
--
-- Zakgeld: een spaarpot per kind (een lijst met boekingen; het saldo is de som). Vast zakgeld per week komt er
-- vanzelf bij op de gekozen dag (bijgewerkt zodra iemand de spaarpot bekijkt). Ouders boeken ook iets extra's
-- of iets wat het kind heeft uitgegeven: het echte geld blijft bij de ouders.
-- 10-12 jaar (budgetteren): drie potjes (uitgeven, sparen, geven), een eigen verdeling van wat binnenkomt,
-- geld verplaatsen tussen potjes en een spaardoel. 8-9 jaar: een spaardoel in euro's met centen.
--
-- Privacy: alleen het eigen gezin ziet dit. Geen gegevens naar buiten.

-- ---------------------------------------------------------------
-- Tabellen
-- ---------------------------------------------------------------
create table public.klusjes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  picto text not null check (picto ~ '^[a-z]{2,20}$'),
  titel text not null check (char_length(titel) between 1 and 60),
  -- De ouder heeft de naam zelf aangepast: die wordt door het toestel voorgelezen, niet door de gedeelde stem.
  eigen_titel boolean not null default false,
  -- Leeg = voor alle kinderen.
  member_ids uuid[],
  -- Dagen van de week (1 = maandag ... 7 = zondag). Leeg = elke dag.
  dagen smallint[] check (dagen is null or (dagen <@ array[1,2,3,4,5,6,7]::smallint[] and cardinality(dagen) between 1 and 7)),
  -- Eenmalig: na de eerste goedkeuring staat het klusje uit.
  eenmalig boolean not null default false,
  bedrag_cent int not null default 0 check (bedrag_cent between 0 and 2000),
  minuten int not null default 0 check (minuten between 0 and 60),
  actief boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index klusjes_gezin_idx on public.klusjes (family_id, created_at);

create table public.klus_meldingen (
  id uuid primary key default gen_random_uuid(),
  klus_id uuid not null references public.klusjes (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  member_id uuid not null references public.family_members (id) on delete cascade,
  dag date not null,
  status text not null default 'wacht' check (status in ('wacht', 'goed', 'opnieuw')),
  -- Wat het kind echt kreeg (ingevuld bij goedkeuren).
  bedrag_cent int not null default 0 check (bedrag_cent between 0 and 2000),
  minuten int not null default 0 check (minuten between 0 and 60),
  bericht text check (char_length(bericht) <= 200),
  beoordeeld_door uuid references auth.users (id) on delete set null,
  beoordeeld_at timestamptz,
  created_at timestamptz not null default now(),
  unique (klus_id, member_id, dag)
);
create index klus_meldingen_gezin_idx on public.klus_meldingen (family_id, status, created_at desc);
create index klus_meldingen_kind_idx on public.klus_meldingen (member_id, dag);

create table public.zakgeld (
  member_id uuid primary key references public.family_members (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  -- Vast zakgeld per week (0 = geen vast zakgeld) en op welke dag (1 = maandag ... 7 = zondag).
  week_cent int not null default 0 check (week_cent between 0 and 5000),
  weekdag smallint not null default 6 check (weekdag between 1 and 7),
  -- Tot en met deze dag is het vaste zakgeld geboekt.
  laatst date,
  -- Verdeling van wat binnenkomt (alleen 10-12 jaar), in procenten. De rest gaat naar "uitgeven".
  deel_sparen int not null default 0 check (deel_sparen between 0 and 100),
  deel_geven int not null default 0 check (deel_geven between 0 and 100),
  -- Spaardoel (8-12 jaar).
  doel_naam text check (char_length(doel_naam) <= 40),
  doel_picto text check (doel_picto ~ '^[a-z]{2,20}$'),
  doel_cent int check (doel_cent between 1 and 100000),
  updated_at timestamptz not null default now(),
  check (deel_sparen + deel_geven <= 100)
);

create table public.zakgeld_boekingen (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.family_members (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  pot text not null default 'uitgeven' check (pot in ('uitgeven', 'sparen', 'geven')),
  bedrag_cent int not null check (bedrag_cent between -100000 and 100000 and bedrag_cent <> 0),
  soort text not null check (soort in ('klus', 'zakgeld', 'extra', 'uitgave', 'verplaatst')),
  omschrijving text check (char_length(omschrijving) <= 80),
  klus_melding_id uuid references public.klus_meldingen (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index zakgeld_boekingen_kind_idx on public.zakgeld_boekingen (member_id, created_at desc);

-- ---------------------------------------------------------------
-- Beveiligingsregels: lezen via de regels, schrijven alleen via de functies hieronder.
-- ---------------------------------------------------------------
alter table public.klusjes enable row level security;
alter table public.klus_meldingen enable row level security;
alter table public.zakgeld enable row level security;
alter table public.zakgeld_boekingen enable row level security;

create policy "klusjes lezen als ouder" on public.klusjes
  for select to authenticated using (public.is_family_parent(family_id));
create policy "klusmeldingen lezen" on public.klus_meldingen
  for select to authenticated using (public.can_manage_member(member_id));
create policy "zakgeld lezen" on public.zakgeld
  for select to authenticated using (public.can_manage_member(member_id));
create policy "boekingen lezen" on public.zakgeld_boekingen
  for select to authenticated using (public.can_manage_member(member_id));

revoke all on public.klusjes, public.klus_meldingen, public.zakgeld, public.zakgeld_boekingen from anon, authenticated;
grant select on public.klusjes, public.klus_meldingen, public.zakgeld, public.zakgeld_boekingen to authenticated;

-- ---------------------------------------------------------------
-- Hulpfuncties (niet direct aan te roepen vanuit de app)
-- ---------------------------------------------------------------

-- Geld erbij boeken. Bij 10-12 jaar volgens de verdeling van het kind over de potjes.
create or replace function public.zakgeld_erbij(p_member_id uuid, p_cent int, p_soort text, p_omschrijving text,
                                                p_melding uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  z public.zakgeld;
  v_sparen int := 0;
  v_geven int := 0;
begin
  if p_cent <= 0 then return; end if;
  select * into m from public.family_members where id = p_member_id;
  select * into z from public.zakgeld where member_id = p_member_id;
  if m.age_band = '10-12' and z.member_id is not null then
    v_sparen := floor(p_cent * z.deel_sparen / 100.0);
    v_geven := floor(p_cent * z.deel_geven / 100.0);
  end if;
  if p_cent - v_sparen - v_geven > 0 then
    insert into public.zakgeld_boekingen (member_id, family_id, pot, bedrag_cent, soort, omschrijving, klus_melding_id, created_by)
    values (p_member_id, m.family_id, 'uitgeven', p_cent - v_sparen - v_geven, p_soort, p_omschrijving, p_melding, auth.uid());
  end if;
  if v_sparen > 0 then
    insert into public.zakgeld_boekingen (member_id, family_id, pot, bedrag_cent, soort, omschrijving, klus_melding_id, created_by)
    values (p_member_id, m.family_id, 'sparen', v_sparen, p_soort, p_omschrijving, p_melding, auth.uid());
  end if;
  if v_geven > 0 then
    insert into public.zakgeld_boekingen (member_id, family_id, pot, bedrag_cent, soort, omschrijving, klus_melding_id, created_by)
    values (p_member_id, m.family_id, 'geven', v_geven, p_soort, p_omschrijving, p_melding, auth.uid());
  end if;
end;
$$;

-- Vast zakgeld van de afgelopen weken boeken (hooguit 8 weken terug).
create or replace function public.zakgeld_bijwerken(p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  z public.zakgeld;
  d date;
  x date;
begin
  select * into z from public.zakgeld where member_id = p_member_id for update;
  if z.member_id is null or z.week_cent <= 0 then return; end if;
  d := public.family_today(z.family_id);
  if z.laatst is null then
    update public.zakgeld set laatst = d - 1 where member_id = p_member_id;
    z.laatst := d - 1;
  end if;
  if z.laatst >= d then return; end if;
  x := greatest(z.laatst + 1, d - 55);
  while x <= d loop
    if extract(isodow from x)::int = z.weekdag then
      perform public.zakgeld_erbij(p_member_id, z.week_cent, 'zakgeld', 'Zakgeld van de week');
    end if;
    x := x + 1;
  end loop;
  update public.zakgeld set laatst = d where member_id = p_member_id;
end;
$$;

-- Saldo per potje.
create or replace function public.zakgeld_potjes(p_member_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'uitgeven', coalesce(sum(bedrag_cent) filter (where pot = 'uitgeven'), 0),
    'sparen', coalesce(sum(bedrag_cent) filter (where pot = 'sparen'), 0),
    'geven', coalesce(sum(bedrag_cent) filter (where pot = 'geven'), 0))
  from public.zakgeld_boekingen where member_id = p_member_id;
$$;

revoke execute on function public.zakgeld_erbij(uuid, int, text, text, uuid) from public, anon, authenticated;
revoke execute on function public.zakgeld_bijwerken(uuid) from public, anon, authenticated;
revoke execute on function public.zakgeld_potjes(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Functies voor de app
-- ---------------------------------------------------------------

-- Spaarpot van een kind (kind zelf of ouder): saldo per potje, instellingen, spaardoel en de laatste boekingen.
create or replace function public.zakgeld_status(p_member_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  z public.zakgeld;
  potjes jsonb;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  perform public.zakgeld_bijwerken(p_member_id);
  select * into z from public.zakgeld where member_id = p_member_id;
  potjes := public.zakgeld_potjes(p_member_id);
  return jsonb_build_object(
    'actief', z.member_id is not null or exists (select 1 from public.zakgeld_boekingen where member_id = p_member_id),
    'potjes', potjes,
    'totaal', (potjes ->> 'uitgeven')::int + (potjes ->> 'sparen')::int + (potjes ->> 'geven')::int,
    'week_cent', coalesce(z.week_cent, 0),
    'weekdag', coalesce(z.weekdag, 6),
    'deel_sparen', coalesce(z.deel_sparen, 0),
    'deel_geven', coalesce(z.deel_geven, 0),
    'doel', case when z.doel_cent is null then null
                 else jsonb_build_object('naam', z.doel_naam, 'picto', z.doel_picto, 'cent', z.doel_cent) end,
    'boekingen', coalesce((select jsonb_agg(b order by b.created_at desc, b.id desc) from (
        select id, pot, bedrag_cent, soort, omschrijving, created_at
          from public.zakgeld_boekingen where member_id = p_member_id
         order by created_at desc, id desc limit 30) b), '[]'::jsonb)
  );
end;
$$;

-- Klusjes van vandaag voor dit kind, met wat er vandaag mee gebeurd is.
create or replace function public.klusjes_vandaag(p_member_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  d date;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  d := public.family_today(m.family_id);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', k.id, 'picto', k.picto, 'titel', k.titel, 'eigen_titel', k.eigen_titel,
        'bedrag_cent', k.bedrag_cent, 'minuten', k.minuten, 'eenmalig', k.eenmalig,
        'status', km.status, 'bericht', km.bericht,
        'kreeg_cent', km.bedrag_cent, 'kreeg_minuten', km.minuten)
      order by (km.status = 'goed') nulls first, k.created_at)
      from public.klusjes k
      left join public.klus_meldingen km on km.klus_id = k.id and km.member_id = p_member_id and km.dag = d
     where k.family_id = m.family_id
       and (k.member_ids is null or p_member_id = any (k.member_ids))
       and (k.dagen is null or extract(isodow from d)::smallint = any (k.dagen))
       and (k.actief or km.id is not null)
  ), '[]'::jsonb);
end;
$$;

-- Kind meldt: klusje klaar. Gaat naar de ouders om te bekijken.
create or replace function public.klus_klaar(p_klus_id uuid, p_member_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  k public.klusjes;
  d date;
  km public.klus_meldingen;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or m.user_id is distinct from auth.uid() then
    raise exception 'niet toegestaan';
  end if;
  select * into k from public.klusjes where id = p_klus_id;
  d := public.family_today(m.family_id);
  if k.id is null or k.family_id <> m.family_id or not k.actief
     or not (k.member_ids is null or p_member_id = any (k.member_ids))
     or not (k.dagen is null or extract(isodow from d)::smallint = any (k.dagen)) then
    raise exception 'dit klusje staat vandaag niet op je lijstje';
  end if;
  select * into km from public.klus_meldingen where klus_id = p_klus_id and member_id = p_member_id and dag = d for update;
  if km.id is not null then
    if km.status = 'opnieuw' then
      update public.klus_meldingen set status = 'wacht', bericht = null, created_at = now() where id = km.id;
    end if;
    return 'wacht';
  end if;
  if (select count(*) from public.klus_meldingen where member_id = p_member_id and dag = d) >= 40 then
    raise exception 'genoeg klusjes voor vandaag';
  end if;
  insert into public.klus_meldingen (klus_id, family_id, member_id, dag) values (p_klus_id, m.family_id, p_member_id, d);
  return 'wacht';
end;
$$;

-- Ouder keurt een klusje goed (met beloning) of vraagt het kind het nog een keer te doen.
-- Zonder bedrag of minuten geldt de beloning van het klusje.
create or replace function public.klus_beoordelen(p_melding_id uuid, p_goed boolean, p_bericht text default null,
                                                  p_bedrag_cent int default null, p_minuten int default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  km public.klus_meldingen;
  k public.klusjes;
  v_cent int;
  v_min int;
begin
  select * into km from public.klus_meldingen where id = p_melding_id for update;
  if km.id is null or not public.is_family_parent(km.family_id) then
    raise exception 'alleen ouders kunnen klusjes goedkeuren';
  end if;
  if km.status <> 'wacht' then
    raise exception 'dit klusje is al bekeken';
  end if;
  select * into k from public.klusjes where id = km.klus_id;
  if not p_goed then
    update public.klus_meldingen
       set status = 'opnieuw', bericht = nullif(trim(left(coalesce(p_bericht, ''), 200)), ''),
           beoordeeld_door = auth.uid(), beoordeeld_at = now()
     where id = km.id;
    return jsonb_build_object('status', 'opnieuw');
  end if;
  v_cent := coalesce(p_bedrag_cent, k.bedrag_cent);
  v_min := coalesce(p_minuten, k.minuten);
  if v_cent not between 0 and 2000 or v_min not between 0 and 60 then
    raise exception 'ongeldige beloning';
  end if;
  if v_cent > 0 then
    perform public.zakgeld_erbij(km.member_id, v_cent, 'klus', left(k.titel, 80), km.id);
  end if;
  if v_min > 0 then
    insert into public.playtime_bonus (member_id, day, minutes, reason, created_by)
    values (km.member_id, public.family_today(km.family_id), v_min, 'klusje', auth.uid());
  end if;
  update public.klus_meldingen
     set status = 'goed', bedrag_cent = v_cent, minuten = v_min,
         bericht = nullif(trim(left(coalesce(p_bericht, ''), 200)), ''),
         beoordeeld_door = auth.uid(), beoordeeld_at = now()
   where id = km.id;
  if k.eenmalig then
    update public.klusjes set actief = false where id = k.id;
  end if;
  return jsonb_build_object('status', 'goed', 'bedrag_cent', v_cent, 'minuten', v_min);
end;
$$;

-- Klusje maken of aanpassen (ouder). Geeft de id terug.
create or replace function public.klus_opslaan(p_family_id uuid, p_id uuid, p_picto text, p_titel text, p_eigen_titel boolean,
                                               p_member_ids uuid[], p_dagen smallint[], p_eenmalig boolean,
                                               p_bedrag_cent int, p_minuten int, p_actief boolean default true)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_ids uuid[];
begin
  if not public.is_family_parent(p_family_id) then
    raise exception 'alleen ouders kunnen klusjes maken';
  end if;
  -- Alleen kinderen van dit gezin; een lege lijst = alle kinderen.
  select array_agg(id) into v_ids from public.family_members
   where family_id = p_family_id and role = 'child' and id = any (coalesce(p_member_ids, '{}'));
  if p_id is null then
    if (select count(*) from public.klusjes where family_id = p_family_id) >= 100 then
      raise exception 'je hebt al 100 klusjes';
    end if;
    insert into public.klusjes (family_id, picto, titel, eigen_titel, member_ids, dagen, eenmalig, bedrag_cent, minuten, actief, created_by)
    values (p_family_id, p_picto, trim(p_titel), coalesce(p_eigen_titel, false), v_ids,
            case when cardinality(p_dagen) = 7 then null else nullif(p_dagen, '{}') end,
            coalesce(p_eenmalig, false), coalesce(p_bedrag_cent, 0), coalesce(p_minuten, 0), coalesce(p_actief, true), auth.uid())
    returning id into v_id;
  else
    update public.klusjes
       set picto = p_picto, titel = trim(p_titel), eigen_titel = coalesce(p_eigen_titel, false), member_ids = v_ids,
           dagen = case when cardinality(p_dagen) = 7 then null else nullif(p_dagen, '{}') end,
           eenmalig = coalesce(p_eenmalig, false), bedrag_cent = coalesce(p_bedrag_cent, 0),
           minuten = coalesce(p_minuten, 0), actief = coalesce(p_actief, true)
     where id = p_id and family_id = p_family_id
    returning id into v_id;
    if v_id is null then raise exception 'klusje niet gevonden'; end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.klus_verwijderen(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.klusjes;
begin
  select * into k from public.klusjes where id = p_id;
  if k.id is null or not public.is_family_parent(k.family_id) then
    raise exception 'niet toegestaan';
  end if;
  delete from public.klusjes where id = p_id;
end;
$$;

-- Vast zakgeld per week instellen (ouder). Wat er al openstond wordt eerst nog geboekt.
create or replace function public.zakgeld_weekgeld(p_member_id uuid, p_week_cent int, p_weekdag int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  oud int;
begin
  select * into m from public.family_members where id = p_member_id and role = 'child';
  if m.id is null or not public.is_family_parent(m.family_id) then
    raise exception 'alleen ouders kunnen zakgeld instellen';
  end if;
  if p_week_cent not between 0 and 5000 or p_weekdag not between 1 and 7 then
    raise exception 'ongeldig bedrag of dag';
  end if;
  insert into public.zakgeld (member_id, family_id) values (p_member_id, m.family_id) on conflict do nothing;
  perform public.zakgeld_bijwerken(p_member_id);
  select week_cent into oud from public.zakgeld where member_id = p_member_id;
  update public.zakgeld
     set week_cent = p_week_cent, weekdag = p_weekdag, updated_at = now(),
         -- Nieuw vast zakgeld: vandaag telt mee als het de gekozen dag is.
         laatst = case when oud = 0 and p_week_cent > 0 then public.family_today(m.family_id) - 1 else laatst end
   where member_id = p_member_id;
  return public.zakgeld_status(p_member_id);
end;
$$;

-- Ouder boekt iets extra's (cadeautje, verjaardag) of iets wat het kind heeft uitgegeven.
-- Uitgeven gaat van het gekozen potje, of anders eerst van "uitgeven", dan "sparen", dan "geven".
create or replace function public.zakgeld_boeken(p_member_id uuid, p_cent int, p_soort text, p_omschrijving text default null,
                                                 p_pot text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  potjes jsonb;
  rest int;
  af int;
  p text;
begin
  select * into m from public.family_members where id = p_member_id and role = 'child';
  if m.id is null or not public.is_family_parent(m.family_id) then
    raise exception 'alleen ouders kunnen geld boeken';
  end if;
  if p_cent not between 1 and 100000 or p_soort not in ('extra', 'uitgave') then
    raise exception 'ongeldig bedrag';
  end if;
  if p_pot is not null and p_pot not in ('uitgeven', 'sparen', 'geven') then
    raise exception 'ongeldig potje';
  end if;
  insert into public.zakgeld (member_id, family_id) values (p_member_id, m.family_id) on conflict do nothing;
  perform 1 from public.zakgeld where member_id = p_member_id for update;
  if p_soort = 'extra' then
    if p_pot is null then
      perform public.zakgeld_erbij(p_member_id, p_cent, 'extra', nullif(trim(left(coalesce(p_omschrijving, ''), 80)), ''));
    else
      insert into public.zakgeld_boekingen (member_id, family_id, pot, bedrag_cent, soort, omschrijving, created_by)
      values (p_member_id, m.family_id, p_pot, p_cent, 'extra', nullif(trim(left(coalesce(p_omschrijving, ''), 80)), ''), auth.uid());
    end if;
  else
    potjes := public.zakgeld_potjes(p_member_id);
    if p_pot is not null and (potjes ->> p_pot)::int < p_cent then
      raise exception 'er zit niet genoeg in dit potje';
    end if;
    if p_pot is null and (potjes ->> 'uitgeven')::int + (potjes ->> 'sparen')::int + (potjes ->> 'geven')::int < p_cent then
      raise exception 'er zit niet genoeg in de spaarpot';
    end if;
    rest := p_cent;
    foreach p in array case when p_pot is null then array['uitgeven', 'sparen', 'geven'] else array[p_pot] end loop
      af := least(rest, greatest((potjes ->> p)::int, 0));
      if af > 0 then
        insert into public.zakgeld_boekingen (member_id, family_id, pot, bedrag_cent, soort, omschrijving, created_by)
        values (p_member_id, m.family_id, p, -af, 'uitgave', nullif(trim(left(coalesce(p_omschrijving, ''), 80)), ''), auth.uid());
        rest := rest - af;
      end if;
    end loop;
  end if;
  return public.zakgeld_status(p_member_id);
end;
$$;

-- Geld verplaatsen tussen potjes (kind zelf of ouder). Er komt geen geld bij en er gaat niets af.
create or replace function public.zakgeld_verplaatsen(p_member_id uuid, p_van text, p_naar text, p_cent int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
begin
  select * into m from public.family_members where id = p_member_id and role = 'child';
  if m.id is null or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  if p_van not in ('uitgeven', 'sparen', 'geven') or p_naar not in ('uitgeven', 'sparen', 'geven') or p_van = p_naar
     or p_cent not between 1 and 100000 then
    raise exception 'ongeldig';
  end if;
  insert into public.zakgeld (member_id, family_id) values (p_member_id, m.family_id) on conflict do nothing;
  perform 1 from public.zakgeld where member_id = p_member_id for update;
  if (public.zakgeld_potjes(p_member_id) ->> p_van)::int < p_cent then
    raise exception 'er zit niet genoeg in dit potje';
  end if;
  insert into public.zakgeld_boekingen (member_id, family_id, pot, bedrag_cent, soort, omschrijving, created_by) values
    (p_member_id, m.family_id, p_van, -p_cent, 'verplaatst', 'Naar ' || p_naar, auth.uid()),
    (p_member_id, m.family_id, p_naar, p_cent, 'verplaatst', 'Van ' || p_van, auth.uid());
  return public.zakgeld_status(p_member_id);
end;
$$;

-- Spaardoel en verdeling (kind zelf of ouder). Zonder bedrag is er geen spaardoel.
create or replace function public.zakgeld_plan(p_member_id uuid, p_doel_naam text, p_doel_picto text, p_doel_cent int,
                                               p_deel_sparen int, p_deel_geven int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
begin
  select * into m from public.family_members where id = p_member_id and role = 'child';
  if m.id is null or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  if coalesce(p_deel_sparen, 0) not between 0 and 100 or coalesce(p_deel_geven, 0) not between 0 and 100
     or coalesce(p_deel_sparen, 0) + coalesce(p_deel_geven, 0) > 100 then
    raise exception 'de verdeling klopt niet';
  end if;
  if p_doel_cent is not null and p_doel_cent not between 1 and 100000 then
    raise exception 'ongeldig spaardoel';
  end if;
  insert into public.zakgeld (member_id, family_id) values (p_member_id, m.family_id) on conflict do nothing;
  update public.zakgeld
     set doel_naam = nullif(trim(left(coalesce(p_doel_naam, ''), 40)), ''),
         doel_picto = case when p_doel_picto ~ '^[a-z]{2,20}$' then p_doel_picto end,
         doel_cent = p_doel_cent,
         deel_sparen = coalesce(p_deel_sparen, 0), deel_geven = coalesce(p_deel_geven, 0), updated_at = now()
   where member_id = p_member_id;
  return public.zakgeld_status(p_member_id);
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.zakgeld_status(uuid)',
    'public.klusjes_vandaag(uuid)',
    'public.klus_klaar(uuid, uuid)',
    'public.klus_beoordelen(uuid, boolean, text, int, int)',
    'public.klus_opslaan(uuid, uuid, text, text, boolean, uuid[], smallint[], boolean, int, int, boolean)',
    'public.klus_verwijderen(uuid)',
    'public.zakgeld_weekgeld(uuid, int, int)',
    'public.zakgeld_boeken(uuid, int, text, text, text)',
    'public.zakgeld_verplaatsen(uuid, text, text, int)',
    'public.zakgeld_plan(uuid, text, text, int, int, int)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
