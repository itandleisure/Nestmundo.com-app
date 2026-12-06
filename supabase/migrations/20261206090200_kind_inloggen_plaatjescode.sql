-- Inloggen van kinderen met een plaatjescode, alleen op een apparaat dat een ouder
-- heeft toegestaan. Deze functies worden aangeroepen door de server-functie
-- "child-login" (met de service-sleutel), niet rechtstreeks door de app.

-- Kinderen die op dit apparaat kunnen inloggen (voor het kiesscherm).
create or replace function public.device_children(p_device_token text)
returns table (id uuid, display_name text, avatar text, family_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.display_name, m.avatar, f.name
    from public.family_devices d
    join public.families f on f.id = d.family_id
    join public.family_members m on m.family_id = d.family_id and m.role = 'child'
   where d.token_hash = encode(extensions.digest(p_device_token, 'sha256'), 'hex')
     and d.revoked_at is null
     and m.picture_code_hash is not null
   order by m.created_at;
$$;
revoke execute on function public.device_children(text) from public;
grant execute on function public.device_children(text) to anon, authenticated;

-- Controleer apparaat en plaatjescode. Na 5 foute pogingen in 15 minuten
-- wordt het kind tijdelijk geblokkeerd.
create or replace function public.check_child_login(p_device_token text, p_member_id uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  dev public.family_devices;
  m public.family_members;
  fails int;
  ok boolean;
begin
  select * into dev from public.family_devices
   where token_hash = encode(extensions.digest(p_device_token, 'sha256'), 'hex')
     and revoked_at is null;
  if dev.id is null then
    return jsonb_build_object('ok', false, 'reason', 'device');
  end if;

  select * into m from public.family_members
   where id = p_member_id and family_id = dev.family_id and role = 'child';
  if m.id is null or m.picture_code_hash is null then
    return jsonb_build_object('ok', false, 'reason', 'member');
  end if;

  select count(*) into fails from public.child_login_attempts
   where member_id = m.id and not success and created_at > now() - interval '15 minutes';
  if fails >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'locked');
  end if;

  ok := m.picture_code_hash = extensions.crypt(p_code, m.picture_code_hash);
  insert into public.child_login_attempts (member_id, success) values (m.id, ok);
  if not ok then
    return jsonb_build_object('ok', false, 'reason', 'code', 'attempts_left', 4 - fails);
  end if;

  update public.family_devices set last_used_at = now() where id = dev.id;
  return jsonb_build_object('ok', true, 'member_id', m.id, 'user_id', m.user_id,
                            'display_name', m.display_name, 'family_id', m.family_id);
end;
$$;

-- Koppel een (nieuw aangemaakte) inlog aan het kind.
create or replace function public.link_child_user(p_member_id uuid, p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.family_members set user_id = p_user_id
   where id = p_member_id and role = 'child' and user_id is null;
$$;

revoke execute on function public.check_child_login(text, uuid, text) from public, anon, authenticated;
revoke execute on function public.link_child_user(uuid, uuid) from public, anon, authenticated;
grant execute on function public.check_child_login(text, uuid, text) to service_role;
grant execute on function public.link_child_user(uuid, uuid) to service_role;
