-- Overzicht voor ouders: wat heeft een kind gedaan op de tablet (vandaag, de afgelopen week)?
-- Welke spelletjes en hoe lang, welke kanalen en filmpjes, wat er geleerd is en waar het kind staat.
--
-- Privacy: alles blijft binnen het gezin. Alleen een ouder van hetzelfde gezin kan het overzicht opvragen.
-- Welk spel of kanaal en de titel van een filmpje bewaren we 35 dagen; daarna blijft alleen het aantal minuten staan.

-- 1. Bij elke minuut speeltijd ook bewaren wat het was: het spel (bijv. "paartjes") of het kanaal (YouTube-kanaal-id),
--    en bij filmpjes de titel.
alter table public.playtime_usage add column if not exists wat text
  check (wat is null or wat ~ '^[A-Za-z0-9_-]{1,60}$');
alter table public.playtime_usage add column if not exists titel text
  check (titel is null or char_length(titel) <= 120);

-- 2. use_playtime met twee extra (optionele) velden. Oude versies van de app sturen ze niet mee; dat blijft werken.
drop function if exists public.use_playtime(uuid, text, int);
create or replace function public.use_playtime(p_member_id uuid, p_section text, p_seconds int,
  p_wat text default null, p_titel text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  st jsonb;
  v_wat text := case when p_wat ~ '^[A-Za-z0-9_-]{1,60}$' then p_wat end;
  v_titel text := nullif(left(btrim(coalesce(p_titel, '')), 120), '');
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  if p_section not in ('games', 'videos') then
    raise exception 'ongeldig onderdeel';
  end if;
  st := public.playtime_status(p_member_id);
  -- Ouder kijkt mee: speeltijd van het kind niet verbruiken.
  if m.user_id is distinct from auth.uid() then
    return st;
  end if;
  if coalesce((st -> 'sections' -> p_section ->> 'remaining_seconds')::int, 0) <= 0 then
    return st;
  end if;
  insert into public.playtime_usage (member_id, section, day, seconds, wat, titel)
  values (p_member_id, p_section, public.family_today(m.family_id), least(greatest(p_seconds, 1), 300),
          v_wat, case when p_section = 'videos' then v_titel end);
  return public.playtime_status(p_member_id);
end;
$$;
revoke execute on function public.use_playtime(uuid, text, int, text, text) from public, anon;
grant execute on function public.use_playtime(uuid, text, int, text, text) to authenticated;

-- 3. Het overzicht voor de ouder. p_dagen = 1 (vandaag) tot 28.
create or replace function public.kind_overzicht(p_member_id uuid, p_dagen int default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  tz text;
  d_tot date;
  d_van date;
  res jsonb;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.is_family_parent(m.family_id) then
    raise exception 'niet toegestaan';
  end if;
  select coalesce(timezone, 'Europe/Madrid') into tz from public.families where id = m.family_id;
  d_tot := public.family_today(m.family_id);
  d_van := d_tot - (least(greatest(coalesce(p_dagen, 7), 1), 28) - 1);

  with dagen as (
    select g::date as day from generate_series(d_van, d_tot, interval '1 day') g
  ), gebruik as (
    select * from public.playtime_usage where member_id = p_member_id and day between d_van and d_tot
  ), lessen as (
    select * from public.learn_sessions where member_id = p_member_id and day between d_van and d_tot
  )
  select jsonb_build_object(
    'van', d_van,
    'tot', d_tot,
    -- Per dag: seconden spelletjes en filmpjes, aantal leerrondes en verdiende minuten.
    'dagen', (select coalesce(jsonb_agg(jsonb_build_object(
        'day', dg.day,
        'games', coalesce((select sum(seconds) from gebruik u where u.day = dg.day and u.section = 'games'), 0),
        'videos', coalesce((select sum(seconds) from gebruik u where u.day = dg.day and u.section = 'videos'), 0),
        'rondes', (select count(*) from lessen l where l.day = dg.day),
        'verdiend', coalesce((select sum(minutes_earned) from lessen l where l.day = dg.day), 0)
      ) order by dg.day), '[]'::jsonb) from dagen dg),
    -- Spelletjes: per spel de seconden en op hoeveel dagen.
    'spellen', (select coalesce(jsonb_agg(x order by (x ->> 'seconden')::int desc), '[]'::jsonb) from (
        select jsonb_build_object('wat', wat, 'seconden', sum(seconds), 'dagen', count(distinct day)) as x
        from gebruik where section = 'games' and wat is not null group by wat) s),
    -- Filmpjes: per kanaal de seconden en de filmpjes (titel) die het langst bekeken zijn.
    'kanalen', (select coalesce(jsonb_agg(x order by (x ->> 'seconden')::int desc), '[]'::jsonb) from (
        select jsonb_build_object(
          'wat', k.wat,
          'naam', (select c.title from public.youtube_channels c where c.family_id = m.family_id and c.channel_id = k.wat limit 1),
          'seconden', sum(k.seconds),
          'filmpjes', (select coalesce(jsonb_agg(f order by (f ->> 'seconden')::int desc), '[]'::jsonb) from (
              select jsonb_build_object('titel', titel, 'seconden', sum(seconds)) as f
              from gebruik v where v.section = 'videos' and v.wat = k.wat and v.titel is not null
              group by titel order by sum(seconds) desc limit 15) ff)
        ) as x
        from gebruik k where k.section = 'videos' and k.wat is not null group by k.wat) s),
    -- Tijd zonder spel of kanaal erbij (van voor deze versie, of van een oudere app).
    'onbekend', jsonb_build_object(
        'games', coalesce((select sum(seconds) from gebruik where section = 'games' and wat is null), 0),
        'videos', coalesce((select sum(seconds) from gebruik where section = 'videos' and wat is null), 0)),
    -- Leren per onderwerp in deze periode, met het niveau en de plek op het leerpad van nu.
    'leren', (select coalesce(jsonb_agg(x order by (x ->> 'rondes')::int desc), '[]'::jsonb) from (
        select jsonb_build_object(
          'subject', l.subject,
          'rondes', count(*),
          'goed', sum(l.correct),
          'totaal', sum(l.total),
          'verdiend', sum(l.minutes_earned),
          'laatst', max(l.created_at),
          'niveau', (select level from public.learn_levels ll where ll.member_id = p_member_id and ll.subject = l.subject),
          'pad', (select done from public.learn_path lp where lp.member_id = p_member_id and lp.subject = l.subject)
        ) as x
        from lessen l group by l.subject) s),
    -- De laatste leerrondes, nieuwste eerst.
    'laatste', (select coalesce(jsonb_agg(x order by (x ->> 'tijd') desc), '[]'::jsonb) from (
        select jsonb_build_object('subject', subject, 'goed', correct, 'totaal', total, 'tijd', created_at) as x
        from lessen order by created_at desc limit 12) s),
    'stickers', (select count(*) from public.stickers s where s.member_id = p_member_id
        and (s.earned_at at time zone tz)::date between d_van and d_tot),
    'tekeningen', (select count(*) from public.tekeningen t where t.member_id = p_member_id
        and (t.created_at at time zone tz)::date between d_van and d_tot),
    'extra', coalesce((select sum(minutes) from public.playtime_bonus b where b.member_id = p_member_id
        and b.day between d_van and d_tot), 0)
  ) into res;
  return res;
end;
$$;
revoke execute on function public.kind_overzicht(uuid, int) from public, anon;
grant execute on function public.kind_overzicht(uuid, int) to authenticated;

-- 4. Na 35 dagen alleen de minuten bewaren: welk spel, welk kanaal en de titel gaan weg.
create or replace function public.speeltijd_details_opruimen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.playtime_usage set wat = null, titel = null
  where (wat is not null or titel is not null) and day < (now() - interval '35 days')::date;
$$;
revoke execute on function public.speeltijd_details_opruimen() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('speeltijd-details-opruimen', '41 3 * * *', 'select public.speeltijd_details_opruimen()');
  end if;
end;
$$;
