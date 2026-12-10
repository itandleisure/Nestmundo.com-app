-- Taalcoaches: testles zonder betaling, door de beheerder ingepland.
-- Zo kan getest worden (video, meekijken, verslag) zonder Stripe en zonder dat de coach zichtbaar wordt voor gezinnen.
-- De les start over een paar minuten en is voor het eerste kind van het gezin dat al eens heeft ingelogd,
-- of anders voor de ouder zelf.

create or replace function public.admin_coach_testles(p_coach_id uuid, p_email text, p_minuten int default 3)
returns table (les_id uuid, leerling text, start_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_ouder public.family_members; v_leerling public.family_members; v_id uuid; v_start timestamptz;
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  if not exists (select 1 from public.coaches where id = p_coach_id) then raise exception 'Coach niet gevonden'; end if;
  select u.id into v_user from auth.users u where lower(u.email) = lower(trim(p_email));
  if v_user is null then raise exception 'Geen account met dit e-mailadres'; end if;
  select * into v_ouder from public.family_members m where m.user_id = v_user and m.role in ('owner', 'parent') limit 1;
  if not found then raise exception 'Dit account is geen ouder in een gezin'; end if;
  select * into v_leerling from public.family_members m
   where m.family_id = v_ouder.family_id and m.role = 'child' and m.user_id is not null
   order by m.created_at limit 1;
  if not found then v_leerling := v_ouder; end if;
  v_start := now() + make_interval(mins => greatest(least(coalesce(p_minuten, 3), 120), 0));
  insert into public.coach_lessen (coach_id, family_id, leerling_id, start_at, duur_min, soort, doel, leerling_groep,
                                   prijs_cent, commissie_cent, betaalwijze, status, geboekt_door)
  values (p_coach_id, v_ouder.family_id, v_leerling.id, v_start, 60, 'les', 'Testles', public.coach_groep_van(v_leerling.id),
          0, 0, 'gratis', 'geboekt', auth.uid())
  returning id into v_id;
  return query select v_id, v_leerling.display_name, v_start;
end;
$$;
revoke execute on function public.admin_coach_testles(uuid, text, int) from public, anon;
grant execute on function public.admin_coach_testles(uuid, text, int) to authenticated;
