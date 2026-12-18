-- Tablet: een ouder logt op de klaargezette tablet in met de ouderpincode van het gezin, in plaats van met
-- e-mail en wachtwoord. Werkt alleen op een tablet die een ouder heeft klaargezet (apparaatcode), en na
-- 5 foute pogingen 15 minuten niet (dezelfde teller als bij de ouderpincode).

-- De ouders van het gezin van deze tablet (naam en avatar), om op te tikken.
create or replace function public.device_parents(p_device_token text)
returns table(id uuid, display_name text, avatar text)
language sql stable security definer set search_path to ''
as $$
  select m.id, m.display_name, m.avatar
    from public.family_devices d
    join public.family_members m on m.family_id = d.family_id and m.role in ('owner', 'parent')
   where d.token_hash = encode(extensions.digest(p_device_token, 'sha256'), 'hex')
     and d.revoked_at is null
     and m.user_id is not null
   order by m.created_at;
$$;
revoke execute on function public.device_parents(text) from public;
grant execute on function public.device_parents(text) to anon, authenticated;

-- Controle voor de functie ouder-pincode (alleen de server): pincode goed en ouder van dit gezin? Dan user_id.
create or replace function public.device_parent_login(p_device_token text, p_member_id uuid, p_pin text)
returns jsonb
language plpgsql security definer set search_path to ''
as $$
declare
  r jsonb;
  m public.family_members;
begin
  r := public.device_check_parent_pin(p_device_token, p_pin);
  if not coalesce((r->>'ok')::boolean, false) then
    return r;
  end if;
  select fm.* into m
    from public.family_members fm
    join public.family_devices d on d.family_id = fm.family_id
   where d.token_hash = encode(extensions.digest(p_device_token, 'sha256'), 'hex')
     and d.revoked_at is null
     and fm.id = p_member_id and fm.role in ('owner', 'parent') and fm.user_id is not null;
  if m.id is null then
    return jsonb_build_object('ok', false, 'reason', 'member');
  end if;
  update public.family_devices set last_used_at = now()
   where token_hash = encode(extensions.digest(p_device_token, 'sha256'), 'hex');
  return jsonb_build_object('ok', true, 'user_id', m.user_id);
end;
$$;
revoke execute on function public.device_parent_login(text, uuid, text) from public, anon, authenticated;
grant execute on function public.device_parent_login(text, uuid, text) to service_role;
