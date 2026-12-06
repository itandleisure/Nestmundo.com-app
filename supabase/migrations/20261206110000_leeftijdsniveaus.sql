-- Vaste leeftijdsgroepen voor kinderen, centraal voor alle leer- en spelonderdelen:
--   3-5   kleuters, nog niet lezen: alles met plaatjes en voorgelezen
--   6-7   beginnende lezers: tellen tot 20, eerste woordjes
--   8-9   lezen gaat vlot: tafels, geld met centen
--   10-12 meer uitdaging: budgetteren, wereldkennis
-- Binnen elke groep past het niveau (1 t/m 5) zich per onderdeel aan aan wat het kind goed of fout doet.
-- Ouders kiezen de groep zelf; een geboortejaar is niet nodig.

create or replace function public.age_band_for_year(p_birth_year int)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_birth_year is null then null
    when extract(year from now())::int - p_birth_year <= 5 then '3-5'
    when extract(year from now())::int - p_birth_year <= 7 then '6-7'
    when extract(year from now())::int - p_birth_year <= 9 then '8-9'
    else '10-12'
  end;
$$;

alter table public.family_members
  add column age_band text check (age_band in ('3-5', '6-7', '8-9', '10-12'));

-- Bestaande kinderen: groep afleiden uit het geboortejaar, anders 6-7.
update public.family_members
   set age_band = coalesce(public.age_band_for_year(birth_year), '6-7')
 where role = 'child' and age_band is null;

grant select (age_band) on public.family_members to authenticated;
grant update (age_band) on public.family_members to authenticated;

-- Niveau binnen de groep, per kind per onderdeel (bijv. 'sommen', 'woordjes-es').
create table public.learn_levels (
  member_id uuid not null references public.family_members (id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 40),
  level int not null default 1 check (level between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (member_id, subject)
);
alter table public.learn_levels enable row level security;
create policy "niveaus lezen" on public.learn_levels
  for select to authenticated using (public.can_manage_member(member_id));
revoke all on public.learn_levels from anon, authenticated;
grant select on public.learn_levels to authenticated;

-- Als ouders de leeftijdsgroep wijzigen, beginnen de niveaus opnieuw bij 1.
create or replace function public.reset_levels_on_band_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.age_band is distinct from old.age_band then
    delete from public.learn_levels where member_id = new.id;
  end if;
  return new;
end;
$$;
create trigger reset_levels_on_band_change
  after update of age_band on public.family_members
  for each row execute function public.reset_levels_on_band_change();
revoke execute on function public.reset_levels_on_band_change() from public, anon, authenticated;

-- add_child krijgt de leeftijdsgroep erbij.
drop function if exists public.add_child(uuid, text, text, text, int);

create or replace function public.add_child(
  p_family_id uuid,
  p_name text,
  p_avatar text,
  p_picture_code text,
  p_age_band text default '6-7',
  p_birth_year int default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  mid uuid;
begin
  if not public.is_family_parent(p_family_id) then
    raise exception 'alleen ouders kunnen kinderen toevoegen';
  end if;
  if p_picture_code is null or array_length(string_to_array(p_picture_code, '-'), 1) < 3 then
    raise exception 'een plaatjescode heeft minstens 3 plaatjes';
  end if;
  if coalesce(p_age_band, '') not in ('3-5', '6-7', '8-9', '10-12') then
    raise exception 'kies een leeftijdsgroep';
  end if;

  insert into public.family_members (family_id, role, display_name, avatar, birth_year, age_band, picture_code_hash)
  values (p_family_id, 'child', p_name, coalesce(p_avatar, '🙂'), p_birth_year, p_age_band,
          extensions.crypt(p_picture_code, extensions.gen_salt('bf')))
  returning id into mid;

  return mid;
end;
$$;

-- record_learning past nu ook het niveau binnen de groep aan:
-- 90% of meer goed: niveau omhoog; minder dan 50%: niveau omlaag.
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

revoke execute on function public.add_child(uuid, text, text, text, text, int) from public, anon;
grant execute on function public.add_child(uuid, text, text, text, text, int) to authenticated;
revoke execute on function public.age_band_for_year(int) from public, anon;
grant execute on function public.age_band_for_year(int) to authenticated;
