-- Leerpad: 10 stops per stuk in plaats van 5 (totaal 50). Bestaande voortgang omrekenen naar het nieuwe pad.
alter table public.learn_path drop constraint if exists learn_path_done_check;
update public.learn_path set done = (done / 5) * 10 + (done % 5) * 2;
alter table public.learn_path add constraint learn_path_done_check check (done between 0 and 50);

create or replace function public.leerpad_stap(p_member_id uuid, p_subject text, p_done int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  v_done int;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or not public.can_manage_member(p_member_id)
     or (m.role <> 'child' and m.user_id is distinct from auth.uid()) then
    raise exception 'niet toegestaan';
  end if;
  if p_subject is null or char_length(p_subject) not between 1 and 40 or p_done not between 0 and 50 then
    raise exception 'ongeldige stap';
  end if;
  if m.user_id is distinct from auth.uid() then
    select done into v_done from public.learn_path where member_id = p_member_id and subject = p_subject;
    return coalesce(v_done, 0);
  end if;
  insert into public.learn_path (member_id, subject, done, updated_at)
  values (p_member_id, p_subject, p_done, now())
  on conflict (member_id, subject) do update
    set done = greatest(public.learn_path.done, excluded.done), updated_at = now()
  returning done into v_done;
  return v_done;
end;
$$;
