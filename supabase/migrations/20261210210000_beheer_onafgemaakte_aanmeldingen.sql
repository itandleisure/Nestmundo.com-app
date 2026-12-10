-- Beheer: wie heeft zich aangemeld maar is nog niet (helemaal) begonnen?
-- Onder "Gezinnen" staan alleen accounts die al een gezin hebben. Een gezin ontstaat pas in stap 2 van de keuzehulp,
-- dus wie alleen een account aanmaakte (en misschien de e-mail nog niet bevestigde) was onzichtbaar.
-- Deze lijst toont drie stappen:
--   'onbevestigd'  account aangemaakt, e-mail nog niet bevestigd
--   'geen_gezin'   e-mail bevestigd, maar nog geen gezin aangemaakt
--   'keuzehulp'    gezin aangemaakt, keuzehulp nog niet afgerond
-- Niet meegeteld: kinderaccounts (intern adres), taalcoaches met een profiel en beheerders.
-- Alleen e-mailadres en datums, geen andere gegevens.

create or replace function public.admin_onafgemaakte_aanmeldingen(p_limit int default 300)
returns table (
  user_id uuid, email text, stap text, aangemeld_at timestamptz, laatst_ingelogd_at timestamptz,
  family_id uuid, family_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'alleen voor beheerders (met tweestapsverificatie)';
  end if;
  return query
  select * from (
    select u.id, u.email::text,
           case when u.email_confirmed_at is null then 'onbevestigd' else 'geen_gezin' end,
           u.created_at, u.last_sign_in_at, null::uuid, null::text
      from auth.users u
     where coalesce(u.email, '') not like '%@kids.nestmundo.invalid'
       and not exists (select 1 from public.family_members m where m.user_id = u.id)
       and not exists (select 1 from public.coaches c where c.user_id = u.id)
       and not exists (select 1 from public.profiles p where p.id = u.id and p.platform_role is not null)
    union all
    select u.id, u.email::text, 'keuzehulp', f.created_at, u.last_sign_in_at, f.id, f.name
      from public.families f
      left join public.family_members o on o.family_id = f.id and o.role = 'owner'
      left join auth.users u on u.id = o.user_id
     where f.onboarded_at is null
  ) x
  order by 4 desc
  limit least(coalesce(p_limit, 300), 1000);
end;
$$;
revoke execute on function public.admin_onafgemaakte_aanmeldingen(int) from public, anon;
grant execute on function public.admin_onafgemaakte_aanmeldingen(int) to authenticated;
