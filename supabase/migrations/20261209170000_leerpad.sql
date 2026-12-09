-- Leerpad: hoe ver een kind op het pad van een vak is (aantal gehaalde stops, 0 t/m 25).
-- subject is bijv. 'natuur-6-7' of 'sommen|6-7'. Sterren, stickers en speeltijd blijven via record_learning gaan.
create table if not exists public.learn_path (
  member_id uuid not null references public.family_members (id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 40),
  done int not null default 0 check (done between 0 and 25),
  updated_at timestamptz not null default now(),
  primary key (member_id, subject)
);
alter table public.learn_path enable row level security;
drop policy if exists "leerpad lezen" on public.learn_path;
create policy "leerpad lezen" on public.learn_path
  for select to authenticated using (public.can_manage_member(member_id));
revoke all on public.learn_path from anon, authenticated;
grant select on public.learn_path to authenticated;

-- Voortgang bewaren. Alleen vooruit (nooit terug), en niet als een ouder meekijkt ("Bekijk als kind").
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
  if p_subject is null or char_length(p_subject) not between 1 and 40 or p_done not between 0 and 25 then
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
revoke all on function public.leerpad_stap(uuid, text, int) from public, anon;
grant execute on function public.leerpad_stap(uuid, text, int) to authenticated;

-- Andere leeftijdsgroep gekozen: het pad begint opnieuw (net als de niveaus).
create or replace function public.reset_path_on_band_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.age_band is distinct from old.age_band then
    delete from public.learn_path where member_id = new.id;
  end if;
  return new;
end;
$$;
drop trigger if exists reset_path_on_band_change on public.family_members;
create trigger reset_path_on_band_change after update of age_band on public.family_members
  for each row execute function public.reset_path_on_band_change();
