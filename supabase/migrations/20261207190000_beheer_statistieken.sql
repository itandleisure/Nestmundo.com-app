-- Statistieken voor het beheer (admin.nestmundo.com > Statistieken).
--
-- Privacy voorop:
--   * Nieuwe tellingen (spel gestart, spelrondes) worden opgeslagen ZONDER kind- of gezinsnummer:
--     alleen dag, spel, leeftijdsgroep en een getal. Ze zijn dus nooit terug te leiden tot een kind.
--   * admin_statistieken() geeft alleen totalen terug. Een leeftijdsgroep met minder dan 3 kinderen op het
--     hele platform blijft helemaal leeg. Scores en "vastlopen" per onderdeel en leeftijdsgroep worden
--     pas getoond als minstens 3 verschillende kinderen dat onderdeel deden.

-- ---------------------------------------------------------------
-- Anonieme dagtellingen per spel en leeftijdsgroep
-- ---------------------------------------------------------------
create table if not exists public.stat_spel_dag (
  day date not null,
  spel text not null check (spel ~ '^[a-z0-9-]{1,40}$'),
  age_band text not null check (age_band in ('3-5', '6-7', '8-9', '10-12')),
  starts int not null default 0,
  rondes_omhoog int not null default 0,
  rondes_gelijk int not null default 0,
  rondes_omlaag int not null default 0,
  primary key (day, spel, age_band)
);
comment on table public.stat_spel_dag is 'Anonieme tellingen voor het beheer: geen kind- of gezinsnummer.';
alter table public.stat_spel_dag enable row level security;
revoke all on public.stat_spel_dag from anon, authenticated;

-- Een kind opent een spel (of een puzzel binnen Puzzels). Telt alleen op, slaat niet op wie.
create or replace function public.tel_spel_start(p_member_id uuid, p_spel text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
begin
  if p_spel is null or p_spel !~ '^[a-z0-9-]{1,40}$' then
    return;
  end if;
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    return;
  end if;
  insert into public.stat_spel_dag (day, spel, age_band, starts)
  values (public.family_today(m.family_id), p_spel, coalesce(m.age_band, '6-7'), 1)
  on conflict (day, spel, age_band) do update set starts = public.stat_spel_dag.starts + 1;
end;
$$;
revoke execute on function public.tel_spel_start(uuid, text) from public, anon;
grant execute on function public.tel_spel_start(uuid, text) to authenticated;

-- record_game_level: zelfde als voorheen, en telt de uitslag (omhoog/gelijk/omlaag) anoniem mee.
create or replace function public.record_game_level(p_member_id uuid, p_subject text, p_result text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  old_level int;
  new_level int;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  if p_subject is null or p_subject !~ '^spel-[a-z0-9-]{1,34}$' then
    raise exception 'onderwerp moet beginnen met spel-';
  end if;
  if p_result not in ('up', 'same', 'down') then
    raise exception 'resultaat moet up, same of down zijn';
  end if;

  select level into old_level from public.learn_levels where member_id = p_member_id and subject = p_subject;
  old_level := coalesce(old_level, 1);
  new_level := case p_result
    when 'up' then least(old_level + 1, 5)
    when 'down' then greatest(old_level - 1, 1)
    else old_level
  end;

  insert into public.learn_levels (member_id, subject, level, updated_at)
  values (p_member_id, p_subject, new_level, now())
  on conflict (member_id, subject) do update set level = excluded.level, updated_at = now();

  insert into public.stat_spel_dag (day, spel, age_band, rondes_omhoog, rondes_gelijk, rondes_omlaag)
  values (public.family_today(m.family_id), substr(p_subject, 6), coalesce(m.age_band, '6-7'),
          (p_result = 'up')::int, (p_result = 'same')::int, (p_result = 'down')::int)
  on conflict (day, spel, age_band) do update set
    rondes_omhoog = public.stat_spel_dag.rondes_omhoog + excluded.rondes_omhoog,
    rondes_gelijk = public.stat_spel_dag.rondes_gelijk + excluded.rondes_gelijk,
    rondes_omlaag = public.stat_spel_dag.rondes_omlaag + excluded.rondes_omlaag;

  return new_level;
end;
$$;
revoke execute on function public.record_game_level(uuid, text, text) from public, anon;
grant execute on function public.record_game_level(uuid, text, text) to authenticated;

-- Leeronderdeel zonder leeftijdsdeel: 'klok-6-7' -> 'klok', 'kassa-8-9' -> 'kassa'. Woordjes houden hun taal.
create or replace function public.stat_onderdeel(p_subject text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(p_subject, '-(3-5|6-7|8-9|10-12)$', '');
$$;
revoke execute on function public.stat_onderdeel(text) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Alles voor het tabblad Statistieken in één keer
-- ---------------------------------------------------------------
create or replace function public.admin_statistieken()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  k constant int := 3;  -- minimaal aantal kinderen voordat scores per groep zichtbaar worden
  tz constant text := 'Europe/Amsterdam';
  week0 date := date_trunc('week', (now() at time zone tz))::date;
  res jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'alleen voor beheerders (met tweestapsverificatie)';
  end if;

  with
  gezin as (
    select f.id, f.created_at, f.onboarded_at,
           exists (select 1 from public.family_members c where c.family_id = f.id and c.role = 'child') as met_kind,
           exists (select 1 from public.learn_sessions s join public.family_members c on c.id = s.member_id
                    where c.family_id = f.id)
             or exists (select 1 from public.learn_levels l join public.family_members c on c.id = l.member_id
                    where c.family_id = f.id) as kind_actief,
           (select max(x.last_seen_at) from public.family_members x where x.family_id = f.id) as laatst
      from public.families f
  ),
  -- Aantal kinderen per leeftijdsgroep op het hele platform: onder de drempel tonen we niets van die groep.
  groep_kinderen as (
    select coalesce(age_band, '6-7') as groep, count(*) as n
      from public.family_members where role = 'child' group by 1
  ),
  weken as (select (week0 - (i * 7))::date as wk from generate_series(11, 0, -1) i),
  -- Leersessies van de laatste 30 dagen, met de leeftijdsgroep van het kind (geen namen of nummers naar buiten).
  ls as (
    select s.member_id, public.stat_onderdeel(s.subject) as onderdeel, coalesce(c.age_band, '6-7') as groep,
           s.correct, s.total, s.minutes_earned, s.created_at,
           row_number() over (partition by s.member_id, public.stat_onderdeel(s.subject) order by s.created_at desc) as nr
      from public.learn_sessions s join public.family_members c on c.id = s.member_id
     where s.created_at > now() - interval '30 days'
  ),
  -- Per kind per onderdeel: vastgelopen = de laatste 3 sessies allemaal onder 60% goed.
  per_kind as (
    select member_id, onderdeel, groep,
           count(*) filter (where nr <= 3) as laatste,
           bool_and(correct * 10 < total * 6) filter (where nr <= 3) as alle_laag
      from ls group by member_id, onderdeel, groep
  ),
  leren as (
    select l.onderdeel, l.groep,
           count(*) as sessies,
           count(distinct l.member_id) as kinderen,
           round(100.0 * sum(l.correct) / nullif(sum(l.total), 0)) as score,
           round(100.0 * count(*) filter (where l.correct * 2 < l.total) / count(*)) as pct_onder_half,
           sum(l.minutes_earned) as minuten,
           (select count(*) from per_kind p where p.onderdeel = l.onderdeel and p.groep = l.groep
               and p.laatste >= 3 and p.alle_laag) as vast
      from ls l group by l.onderdeel, l.groep
  ),
  spel_kinderen as (
    select substr(l.subject, 6) as spel, coalesce(c.age_band, '6-7') as groep, count(*) as kinderen
      from public.learn_levels l join public.family_members c on c.id = l.member_id
     where l.subject like 'spel-%'
     group by 1, 2
  ),
  spel_tel as (
    select spel, age_band as groep, sum(starts) as starts, sum(rondes_omhoog) as omhoog,
           sum(rondes_gelijk) as gelijk, sum(rondes_omlaag) as omlaag
      from public.stat_spel_dag where day > (now() at time zone tz)::date - 30
     group by 1, 2
  ),
  spellen as (
    select coalesce(t.spel, k2.spel) as spel, coalesce(t.groep, k2.groep) as groep,
           coalesce(t.starts, 0) as starts, coalesce(t.omhoog, 0) as omhoog,
           coalesce(t.gelijk, 0) as gelijk, coalesce(t.omlaag, 0) as omlaag,
           coalesce(k2.kinderen, 0) as kinderen
      from spel_tel t full join spel_kinderen k2 on k2.spel = t.spel and k2.groep = t.groep
  )
  select jsonb_build_object(
    'drempel', k,
    'sinds_spel_tellingen', (select min(day) from public.stat_spel_dag),
    'groei', jsonb_build_object(
      'weken', (select coalesce(jsonb_agg(jsonb_build_object(
          'week', w.wk,
          'nieuw', (select count(*) from gezin g where (g.created_at at time zone tz)::date >= w.wk and (g.created_at at time zone tz)::date < w.wk + 7),
          'keuzehulp_af', (select count(*) from gezin g where (g.created_at at time zone tz)::date >= w.wk and (g.created_at at time zone tz)::date < w.wk + 7 and g.onboarded_at is not null),
          'met_kind', (select count(*) from gezin g where (g.created_at at time zone tz)::date >= w.wk and (g.created_at at time zone tz)::date < w.wk + 7 and g.met_kind)
        ) order by w.wk), '[]'::jsonb) from weken w),
      'trechter', jsonb_build_object(
        'aangemeld', (select count(*) from gezin),
        'keuzehulp_af', (select count(*) from gezin where onboarded_at is not null),
        'kind_toegevoegd', (select count(*) from gezin where met_kind),
        'kind_actief', (select count(*) from gezin where kind_actief)
      ),
      'behoud', jsonb_build_object(
        'd7_basis', (select count(*) from gezin where created_at <= now() - interval '7 days'),
        'd7_actief', (select count(*) from gezin where created_at <= now() - interval '7 days' and laatst >= created_at + interval '7 days'),
        'd30_basis', (select count(*) from gezin where created_at <= now() - interval '30 days'),
        'd30_actief', (select count(*) from gezin where created_at <= now() - interval '30 days' and laatst >= created_at + interval '30 days')
      )
    ),
    'spellen', (select coalesce(jsonb_agg(jsonb_build_object(
        'spel', s.spel, 'groep', s.groep,
        'verborgen', coalesce(gk.n, 0) < k,
        'starts', case when coalesce(gk.n, 0) >= k then s.starts end,
        'rondes', case when coalesce(gk.n, 0) >= k then s.omhoog + s.gelijk + s.omlaag end,
        'kinderen', case when s.kinderen >= k then s.kinderen end,
        'pct_omlaag', case when s.kinderen >= k and s.omhoog + s.gelijk + s.omlaag > 0
                           then round(100.0 * s.omlaag / (s.omhoog + s.gelijk + s.omlaag)) end
      )), '[]'::jsonb) from spellen s left join groep_kinderen gk on gk.groep = s.groep),
    'leren', (select coalesce(jsonb_agg(jsonb_build_object(
        'onderdeel', l.onderdeel, 'groep', l.groep,
        'verborgen', coalesce(gk.n, 0) < k,
        'sessies', case when coalesce(gk.n, 0) >= k then l.sessies end,
        'kinderen', case when l.kinderen >= k then l.kinderen end,
        'score', case when l.kinderen >= k then l.score end,
        'pct_onder_half', case when l.kinderen >= k then l.pct_onder_half end,
        'vast', case when l.kinderen >= k then l.vast end,
        'minuten', case when coalesce(gk.n, 0) >= k then l.minuten end
      )), '[]'::jsonb) from leren l left join groep_kinderen gk on gk.groep = l.groep),
    'beloning', jsonb_build_object(
      'minuten_verdiend_30d', (select coalesce(sum(minutes_earned), 0) from public.learn_sessions where created_at > now() - interval '30 days'),
      'lerende_kinderen_30d', (select count(distinct member_id) from public.learn_sessions where created_at > now() - interval '30 days'),
      'stickers_30d', (select count(*) from public.stickers where earned_at > now() - interval '30 days'),
      'tekeningen_30d', (select count(*) from public.tekeningen where created_at > now() - interval '30 days'),
      'tekeningen_beoordeeld_30d', (select count(*) from public.tekeningen where created_at > now() - interval '30 days' and status = 'beoordeeld')
    ),
    'speeltijd', (select coalesce(jsonb_object_agg(section, jsonb_build_object(
        'minuten', round(sec / 60.0), 'kind_dagen', kd,
        'gem_per_dag', round(sec / 60.0 / nullif(kd, 0), 1))), '{}'::jsonb)
      from (select section, sum(seconds) sec, count(distinct (member_id, day)) kd
              from public.playtime_usage where created_at > now() - interval '30 days' group by section) p),
    'uitjes', (select coalesce(jsonb_agg(jsonb_build_object(
        'week', w.wk,
        'plekken', (select count(*) from public.plekken p where p.family_id is not null and (p.created_at at time zone tz)::date >= w.wk and (p.created_at at time zone tz)::date < w.wk + 7),
        'tips', (select count(*) from public.plek_reacties r where (r.created_at at time zone tz)::date >= w.wk and (r.created_at at time zone tz)::date < w.wk + 7),
        'fotos', (select count(*) from public.plek_fotos f where (f.created_at at time zone tz)::date >= w.wk and (f.created_at at time zone tz)::date < w.wk + 7),
        'fotos_gemeld', (select count(*) from public.plek_foto_meldingen m where (m.created_at at time zone tz)::date >= w.wk and (m.created_at at time zone tz)::date < w.wk + 7),
        'tips_gemeld', (select count(*) from public.plek_reactie_meldingen m where (m.created_at at time zone tz)::date >= w.wk and (m.created_at at time zone tz)::date < w.wk + 7),
        'plekken_gemeld', (select count(*) from public.plek_meldingen m where (m.created_at at time zone tz)::date >= w.wk and (m.created_at at time zone tz)::date < w.wk + 7)
      ) order by w.wk), '[]'::jsonb) from weken w where w.wk >= week0 - 7 * 7),
    'techniek', jsonb_build_object(
      'tablets', (select count(*) from public.family_devices where revoked_at is null),
      'tablets_gebruikt_7d', (select count(*) from public.family_devices where revoked_at is null and last_used_at > now() - interval '7 days'),
      'kind_inlog_mislukt_7d', (select count(*) from public.child_login_attempts where not success and created_at > now() - interval '7 days'),
      'kind_inlog_gelukt_7d', (select count(*) from public.child_login_attempts where success and created_at > now() - interval '7 days'),
      'talen', (select coalesce(jsonb_object_agg(language, n), '{}'::jsonb)
                  from (select language, count(*) n from public.families group by language) t)
    )
  ) into res;

  return res;
end;
$$;
revoke execute on function public.admin_statistieken() from public, anon;
grant execute on function public.admin_statistieken() to authenticated;
