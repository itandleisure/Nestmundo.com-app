-- "Bekijk als kind": ouders kunnen het kinderscherm bekijken en uitproberen.
-- Als niet het kind zelf maar een ouder de functies aanroept, wordt niets opgeslagen:
-- geen stickers, geen speeltijd verbruikt of verdiend, geen niveauwijziging.

create or replace function public.record_learning(p_member_id uuid, p_subject text, p_correct int, p_total int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  cs public.child_settings;
  d date;
  earned_today int;
  minutes int := 0;
  sticker text := null;
  sessions_today int;
  old_level int;
  new_level int;
  keys text[] := array['ster','raket','dolfijn','zon','regenboog','draak','vlinder','schildpad','eenhoorn','vuurtoren','ananas','robot','uil','walvis','paddenstoel','kameel'];
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  if p_total < 1 or p_correct < 0 or p_correct > p_total or p_total > 100 then
    raise exception 'ongeldige score';
  end if;
  select * into cs from public.child_settings where member_id = p_member_id;
  d := public.family_today(m.family_id);

  -- Ouder kijkt mee ("Bekijk als kind"): laten zien wat het kind zou krijgen, maar niets opslaan.
  if m.user_id is distinct from auth.uid() then
    select level into old_level from public.learn_levels where member_id = p_member_id and subject = p_subject;
    old_level := coalesce(old_level, 1);
    return jsonb_build_object(
      'preview', true,
      'sticker', case when p_total >= 5 and p_correct * 10 >= p_total * 7
                      then keys[1 + floor(random() * array_length(keys, 1))::int] end,
      'minutes_earned', 0,
      'level', old_level, 'level_before', old_level,
      'status', public.playtime_status(p_member_id));
  end if;

  select count(*) into sessions_today from public.learn_sessions where member_id = p_member_id and day = d;
  if sessions_today >= 40 then
    raise exception 'genoeg geleerd voor vandaag';
  end if;

  if p_total >= 5 and p_correct * 10 >= p_total * 7 then
    select coalesce(sum(minutes_earned), 0) into earned_today
      from public.learn_sessions where member_id = p_member_id and day = d;
    minutes := greatest(least(coalesce(cs.minutes_per_sticker, 5), coalesce(cs.max_earn_minutes, 30) - earned_today), 0);
    sticker := keys[1 + floor(random() * array_length(keys, 1))::int];
    insert into public.stickers (member_id, sticker_key, subject) values (p_member_id, sticker, p_subject);
  end if;

  insert into public.learn_sessions (member_id, subject, correct, total, minutes_earned, day)
  values (p_member_id, p_subject, p_correct, p_total, minutes, d);

  select level into old_level from public.learn_levels where member_id = p_member_id and subject = p_subject;
  old_level := coalesce(old_level, 1);
  new_level := case
    when p_total >= 5 and p_correct * 10 >= p_total * 9 then least(old_level + 1, 5)
    when p_correct * 2 < p_total then greatest(old_level - 1, 1)
    else old_level
  end;
  insert into public.learn_levels (member_id, subject, level, updated_at)
  values (p_member_id, p_subject, new_level, now())
  on conflict (member_id, subject) do update set level = excluded.level, updated_at = now();

  return jsonb_build_object('sticker', sticker, 'minutes_earned', minutes,
                            'level', new_level, 'level_before', old_level,
                            'status', public.playtime_status(p_member_id));
end;
$$;

create or replace function public.use_playtime(p_member_id uuid, p_section text, p_seconds int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  st jsonb;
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
  insert into public.playtime_usage (member_id, section, day, seconds)
  values (p_member_id, p_section, public.family_today(m.family_id), least(greatest(p_seconds, 1), 300));
  return public.playtime_status(p_member_id);
end;
$$;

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

  -- Ouder kijkt mee: niveau tonen maar niet opslaan.
  if m.user_id is distinct from auth.uid() then
    return new_level;
  end if;

  insert into public.learn_levels (member_id, subject, level, updated_at)
  values (p_member_id, p_subject, new_level, now())
  on conflict (member_id, subject) do update set level = excluded.level, updated_at = now();

  return new_level;
end;
$$;
