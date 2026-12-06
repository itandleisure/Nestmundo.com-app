-- Stickerboek zoals in het familieportaal, en standaard speeltijd 30 + 45 minuten.
--
-- Elk goed antwoord in Leren is een ster. Elke X sterren (standaard 10) = een sticker.
-- Het stickerboek is vol na Y stickers (standaard 8). Een vol boek geeft extra speeltijd
-- (standaard 15 minuten) en daarna begint een nieuw boek. Elke sticker geeft daarnaast
-- de bestaande "minuten per sticker". Alles samen hoogstens "maximaal te verdienen" per dag.
-- Ouders stellen dit per kind in via Beheer.

alter table public.child_settings
  add column stars_per_sticker int not null default 10 check (stars_per_sticker between 1 and 50),
  add column stickers_per_book int not null default 8 check (stickers_per_book between 1 and 16),
  add column book_bonus_minutes int not null default 15 check (book_bonus_minutes between 0 and 120),
  -- Voortgang van het kind (alleen via record_learning aan te passen).
  add column stars int not null default 0 check (stars >= 0),
  add column stickers_in_book int not null default 0 check (stickers_in_book >= 0),
  add column books_full int not null default 0 check (books_full >= 0);

-- Nieuwe standaard: 30 minuten speeltijd per dag, maximaal 45 minuten te verdienen.
alter table public.child_settings
  alter column daily_base_minutes set default 30,
  alter column max_earn_minutes set default 45;
-- Kinderen die nog op de oude standaard staan, gaan mee naar de nieuwe.
update public.child_settings set daily_base_minutes = 30 where daily_base_minutes = 15;
update public.child_settings set max_earn_minutes = 45 where max_earn_minutes = 30;

grant update (stars_per_sticker, stickers_per_book, book_bonus_minutes) on public.child_settings to authenticated;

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
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  if p_total < 1 or p_correct < 0 or p_correct > p_total or p_total > 100 then
    raise exception 'ongeldige score';
  end if;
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

-- Leerstof per kind: een ouder zet het niveau (1-5) van een vak of spel zelf.
create or replace function public.set_learn_level(p_member_id uuid, p_subject text, p_level int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.is_family_parent(m.family_id) then
    raise exception 'niet toegestaan';
  end if;
  if p_subject !~ '^[a-z0-9-]{1,40}$' or p_level not between 1 and 5 then
    raise exception 'ongeldig niveau';
  end if;
  insert into public.learn_levels (member_id, subject, level, updated_at)
  values (p_member_id, p_subject, p_level, now())
  on conflict (member_id, subject) do update set level = excluded.level, updated_at = now();
  return p_level;
end;
$$;
revoke execute on function public.set_learn_level(uuid, text, int) from public, anon;
grant execute on function public.set_learn_level(uuid, text, int) to authenticated;
