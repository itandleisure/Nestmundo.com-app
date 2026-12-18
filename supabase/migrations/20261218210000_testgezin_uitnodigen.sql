-- Testgezin goedkeuren: in admin drukt de beheerder op "Uitnodigen". De serverfunctie testgezin-uitnodigen maakt
-- dan een account en stuurt het gezin een uitnodigingsmail; via de link kiest de ouder zelf een wachtwoord.
-- Hier: bijhouden wanneer iemand is uitgenodigd en of er al een account is (alleen ja/nee, geen gegevens uit het account).

alter table public.testgezinnen add column if not exists uitgenodigd_op timestamptz;

create or replace function public.admin_website_aanmeldingen()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_test jsonb;
  v_founders jsonb := '[]'::jsonb;
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', t.id, 'aangemeld_op', t.aangemeld_op, 'email', t.email, 'voornaam', t.voornaam, 'fase', t.fase,
           'regio', t.regio, 'leeftijden', t.leeftijden, 'zorg', t.zorg, 'gesprek', t.gesprek, 'bron', t.bron,
           'status', t.status, 'status_at', t.status_at, 'uitgenodigd_op', t.uitgenodigd_op,
           'heeft_account', exists (select 1 from auth.users u where lower(u.email) = lower(t.email)),
           'heeft_ingelogd', exists (select 1 from auth.users u where lower(u.email) = lower(t.email) and u.last_sign_in_at is not null)
         ) order by t.aangemeld_op desc), '[]'::jsonb)
    into v_test from public.testgezinnen t;
  if to_regclass('public.wachtlijst') is not null then
    execute $q$
      select coalesce(jsonb_agg(jsonb_build_object(
               'aangemeld_op', w.aangemeld_op, 'email', w.email, 'voornaam', w.voornaam, 'verhuisplan', w.verhuisplan,
               'regio', w.regio, 'kinderen', w.kinderen, 'taal', w.taal, 'bron', w.bron) order by w.aangemeld_op desc), '[]'::jsonb)
      from public.wachtlijst w where w.soort = 'founder'
    $q$ into v_founders;
  end if;
  return jsonb_build_object('testgezinnen', v_test, 'founders', v_founders);
end;
$$;

-- Voor de serverfunctie: e-mailadres van één aanmelding (alleen voor beheerders).
create or replace function public.admin_testgezin_email(p_id bigint)
returns text
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return (select email from public.testgezinnen where id = p_id);
end;
$$;

-- Na een geslaagde uitnodiging: datum zetten en status op Testgezin.
create or replace function public.admin_testgezin_uitgenodigd(p_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.testgezinnen set uitgenodigd_op = now(), status = 'testgezin', status_at = now() where id = p_id;
end;
$$;

revoke execute on function public.admin_website_aanmeldingen() from public, anon;
revoke execute on function public.admin_testgezin_email(bigint) from public, anon;
revoke execute on function public.admin_testgezin_uitgenodigd(bigint) from public, anon;
grant execute on function public.admin_website_aanmeldingen() to authenticated;
grant execute on function public.admin_testgezin_email(bigint) to authenticated;
grant execute on function public.admin_testgezin_uitgenodigd(bigint) to authenticated;
