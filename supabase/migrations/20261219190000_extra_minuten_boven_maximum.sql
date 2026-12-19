-- Speeltijd is één pot voor spelletjes en filmpjes samen. Extra minuten van een ouder (+10 min extra)
-- tellen daarom voor allebei, ook als spelletjes of filmpjes hun eigen maximum al hebben bereikt.
-- Voorheen kon een ouder +10 geven terwijl het kind bij spelletjes toch niet verder kon (maximum bereikt).
create or replace function public.playtime_status(p_member_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  cs public.child_settings;
  d date;
  earned int;
  bonus int;
  used_games int;
  used_videos int;
  total_min int;
  used_total_sec int;
  result jsonb;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  select * into cs from public.child_settings where member_id = p_member_id;
  d := public.family_today(m.family_id);

  select coalesce(sum(minutes_earned), 0) into earned from public.learn_sessions where member_id = p_member_id and day = d;
  select coalesce(sum(minutes), 0) into bonus from public.playtime_bonus where member_id = p_member_id and day = d;
  select coalesce(sum(seconds) filter (where section = 'games'), 0),
         coalesce(sum(seconds) filter (where section = 'videos'), 0)
    into used_games, used_videos
    from public.playtime_usage where member_id = p_member_id and day = d;

  total_min := greatest(coalesce(cs.daily_base_minutes, 0) + least(earned, coalesce(cs.max_earn_minutes, 0)) + bonus, 0);
  used_total_sec := used_games + used_videos;

  select jsonb_build_object(
    'day', d,
    'base_minutes', coalesce(cs.daily_base_minutes, 0),
    'earned_minutes', least(earned, coalesce(cs.max_earn_minutes, 0)),
    'max_earn_minutes', coalesce(cs.max_earn_minutes, 0),
    'bonus_minutes', bonus,
    'total_minutes', total_min,
    'used_seconds', used_total_sec,
    'remaining_seconds', greatest(total_min * 60 - used_total_sec, 0),
    'youtube_kids_mode', coalesce(cs.youtube_kids_mode, true),
    'sections', coalesce(jsonb_object_agg(s.section, jsonb_build_object(
        'enabled', s.enabled,
        'daily_limit_minutes', s.daily_limit_minutes,
        'used_seconds', case s.section when 'games' then used_games when 'videos' then used_videos else 0 end,
        'remaining_seconds', case
          when not s.enabled then 0
          when s.section = 'learn' then null
          else least(
            greatest(total_min * 60 - used_total_sec, 0),
            coalesce((s.daily_limit_minutes + greatest(bonus, 0)) * 60 - case s.section when 'games' then used_games else used_videos end, 2147483647)
          )
        end
      )), '{}'::jsonb)
  ) into result
  from public.section_settings s where s.member_id = p_member_id;

  return result;
end;
$$;
