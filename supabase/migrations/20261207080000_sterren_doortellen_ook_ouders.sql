-- Sterren tellen door over alle rondes heen (dat deden ze al voor kinderen: child_settings.stars).
-- Nieuw: een ouder die zelf leert ("Zelf spelen") spaart ook sterren en stickers, in een eigen stickerboek.
-- Elke 10 goede antwoorden = 1 sticker, 8 stickers = boek vol (instelbaar per persoon).

-- Ouders krijgen ook een rij in child_settings (voor sterren en stickers).
insert into public.child_settings (member_id)
select id from public.family_members where role <> 'child'
on conflict do nothing;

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
  minutes_raw int := 0;
  minutes int := 0;
  sticker text := null;
  new_stickers text[] := '{}';
  v_stars int;
  v_in_book int;
  v_books int;
  book_full boolean := false;
  is_preview boolean;
  sessions_today int;
  old_level int;
  new_level int;
  keys text[] := array['ster','raket','dolfijn','zon','regenboog','draak','vlinder','schildpad','eenhoorn','vuurtoren','ananas','robot','uil','walvis','paddenstoel','kameel'];
begin
  select * into m from public.family_members where id = p_member_id;
  -- Kinderen (door henzelf of een ouder), of een ouder die zelf leert.
  if m.id is null or not public.can_manage_member(p_member_id)
     or (m.role <> 'child' and m.user_id is distinct from auth.uid()) then
    raise exception 'niet toegestaan';
  end if;
  if p_total < 1 or p_correct < 0 or p_correct > p_total or p_total > 100 then
    raise exception 'ongeldige score';
  end if;
  insert into public.child_settings (member_id) values (p_member_id) on conflict do nothing;
  select * into cs from public.child_settings where member_id = p_member_id;
  d := public.family_today(m.family_id);
  -- Ouder kijkt mee ("Bekijk als kind"): laten zien wat het kind zou krijgen, maar niets opslaan.
  is_preview := m.user_id is distinct from auth.uid();

  if not is_preview then
    select count(*) into sessions_today from public.learn_sessions where member_id = p_member_id and day = d;
    if sessions_today >= 40 then
      raise exception 'genoeg geleerd voor vandaag';
    end if;
  end if;

  -- Sterren optellen en omzetten in stickers.
  v_stars := coalesce(cs.stars, 0) + p_correct;
  v_in_book := coalesce(cs.stickers_in_book, 0);
  v_books := coalesce(cs.books_full, 0);
  while v_stars >= greatest(coalesce(cs.stars_per_sticker, 10), 1) loop
    v_stars := v_stars - greatest(coalesce(cs.stars_per_sticker, 10), 1);
    sticker := keys[1 + ((v_books * 5 + v_in_book) % array_length(keys, 1))];
    new_stickers := array_append(new_stickers, sticker);
    minutes_raw := minutes_raw + coalesce(cs.minutes_per_sticker, 5);
    v_in_book := v_in_book + 1;
    if v_in_book >= coalesce(cs.stickers_per_book, 8) then
      v_in_book := 0;
      v_books := v_books + 1;
      book_full := true;
      minutes_raw := minutes_raw + coalesce(cs.book_bonus_minutes, 15);
    end if;
  end loop;

  select level into old_level from public.learn_levels where member_id = p_member_id and subject = p_subject;
  old_level := coalesce(old_level, 1);
  new_level := case
    when p_total >= 5 and p_correct * 10 >= p_total * 9 then least(old_level + 1, 5)
    when p_correct * 2 < p_total then greatest(old_level - 1, 1)
    else old_level
  end;

  if is_preview then
    return jsonb_build_object(
      'preview', true, 'sticker', sticker, 'stickers', to_jsonb(new_stickers), 'minutes_earned', 0,
      'book_full', book_full, 'stars', v_stars, 'stars_per_sticker', coalesce(cs.stars_per_sticker, 10),
      'stickers_in_book', v_in_book, 'stickers_per_book', coalesce(cs.stickers_per_book, 8), 'books_full', v_books,
      'level', old_level, 'level_before', old_level,
      'status', public.playtime_status(p_member_id));
  end if;

  select coalesce(sum(minutes_earned), 0) into earned_today
    from public.learn_sessions where member_id = p_member_id and day = d;
  minutes := greatest(least(minutes_raw, coalesce(cs.max_earn_minutes, 45) - earned_today), 0);
  if m.role <> 'child' then minutes := 0; end if; -- ouders hebben geen speeltijd nodig

  if array_length(new_stickers, 1) > 0 then
    insert into public.stickers (member_id, sticker_key, subject)
    select p_member_id, k, p_subject from unnest(new_stickers) as k;
  end if;
  update public.child_settings set stars = v_stars, stickers_in_book = v_in_book, books_full = v_books
    where member_id = p_member_id;

  insert into public.learn_sessions (member_id, subject, correct, total, minutes_earned, day)
  values (p_member_id, p_subject, p_correct, p_total, minutes, d);

  insert into public.learn_levels (member_id, subject, level, updated_at)
  values (p_member_id, p_subject, new_level, now())
  on conflict (member_id, subject) do update set level = excluded.level, updated_at = now();

  return jsonb_build_object(
    'sticker', sticker, 'stickers', to_jsonb(new_stickers), 'minutes_earned', minutes,
    'book_full', book_full, 'stars', v_stars, 'stars_per_sticker', coalesce(cs.stars_per_sticker, 10),
    'stickers_in_book', v_in_book, 'stickers_per_book', coalesce(cs.stickers_per_book, 8), 'books_full', v_books,
    'level', new_level, 'level_before', old_level,
    'status', public.playtime_status(p_member_id));
end;
$$;
