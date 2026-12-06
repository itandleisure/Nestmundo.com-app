-- Niveau bijhouden voor spelletjes, zonder beloning.
-- Spelen kost speeltijd en levert geen stickers of minuten op; alleen leren doet dat (record_learning).
-- p_subject begint met 'spel-' (bijv. 'spel-poetsen'); p_result is 'up', 'same' of 'down'.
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

  return new_level;
end;
$$;

revoke execute on function public.record_game_level(uuid, text, text) from public, anon;
grant execute on function public.record_game_level(uuid, text, text) to authenticated;
