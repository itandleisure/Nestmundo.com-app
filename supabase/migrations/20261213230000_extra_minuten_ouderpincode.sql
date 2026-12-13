-- Extra speeltijd geven op de tablet van het kind, met de ouderpincode. Ook zonder internet (bijvoorbeeld in het vliegtuig).
--
-- Met internet: de tablet stuurt de pincode mee en de server controleert hem (zelfde blokkade als bij de kindermodus:
-- 5 keer fout in 15 minuten = even wachten).
-- Zonder internet: de tablet controleert de pincode zelf met een versleutelde kopie (bcrypt, dezelfde als op de server)
-- en bewaart de extra minuten. Zodra er weer internet is, gaan ze naar de server. Daar geldt een grens: hooguit
-- 120 minuten per kind per dag zonder internet gegeven, en alleen voor vandaag (een voorbije dag telt niet meer).
-- Elke gift heeft een eigen nummer van de tablet, zodat hij nooit dubbel telt.

alter table public.playtime_bonus add column if not exists client_id uuid;
alter table public.playtime_bonus add column if not exists via text check (via in ('tablet', 'tablet_offline'));
create unique index if not exists playtime_bonus_client_id on public.playtime_bonus (client_id) where client_id is not null;

-- De versleutelde ouderpincode voor een klaargezette tablet (alleen met de apparaatcode van die tablet).
-- Nodig om zonder internet de pincode te kunnen controleren. De pincode zelf staat nergens leesbaar.
create or replace function public.device_parent_pin_hash(p_device_token text)
returns text
language sql stable security definer set search_path = ''
as $$
  select p.pin_hash
    from public.family_devices d
    join public.family_parent_pins p on p.family_id = d.family_id
   where d.token_hash = encode(extensions.digest(p_device_token, 'sha256'), 'hex')
     and d.revoked_at is null;
$$;

-- Hulpje: het kind hoort bij het gezin van deze tablet?
create or replace function public.device_child(p_device_token text, p_member_id uuid)
returns public.family_members
language sql stable security definer set search_path = ''
as $$
  select m.*
    from public.family_devices d
    join public.family_members m on m.family_id = d.family_id and m.role = 'child'
   where d.token_hash = encode(extensions.digest(p_device_token, 'sha256'), 'hex')
     and d.revoked_at is null
     and m.id = p_member_id;
$$;

-- Met internet: pincode controleren en meteen de minuten geven.
create or replace function public.device_grant_bonus(p_device_token text, p_pin text, p_member_id uuid, p_minutes int, p_client_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  m public.family_members;
  r jsonb;
begin
  m := public.device_child(p_device_token, p_member_id);
  if m.id is null then
    return jsonb_build_object('ok', false, 'reason', 'device');
  end if;
  if p_minutes is null or p_minutes < 1 or p_minutes > 60 then
    return jsonb_build_object('ok', false, 'reason', 'minuten');
  end if;
  r := public.device_check_parent_pin(p_device_token, p_pin);
  if not coalesce((r ->> 'ok')::boolean, false) then
    return r;
  end if;
  insert into public.playtime_bonus (member_id, day, minutes, reason, created_by, client_id, via)
  values (m.id, public.family_today(m.family_id), p_minutes, null, null, p_client_id, 'tablet')
  on conflict (client_id) where client_id is not null do nothing;
  return jsonb_build_object('ok', true);
end;
$$;

-- Zonder internet gegeven: later doorsturen. De pincode is op de tablet gecontroleerd.
create or replace function public.device_offline_bonus(p_device_token text, p_member_id uuid, p_client_id uuid, p_day date, p_minutes int)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  m public.family_members;
  al int;
begin
  m := public.device_child(p_device_token, p_member_id);
  if m.id is null then
    return jsonb_build_object('ok', false, 'reason', 'device');
  end if;
  if p_client_id is null or p_minutes is null or p_minutes < 1 or p_minutes > 60 then
    return jsonb_build_object('ok', false, 'reason', 'minuten');
  end if;
  if exists (select 1 from public.playtime_bonus where client_id = p_client_id) then
    return jsonb_build_object('ok', true);
  end if;
  if p_day is distinct from public.family_today(m.family_id) then
    return jsonb_build_object('ok', false, 'reason', 'dag');
  end if;
  select coalesce(sum(minutes), 0) into al from public.playtime_bonus
   where member_id = m.id and day = p_day and via = 'tablet_offline';
  if al + p_minutes > 120 then
    return jsonb_build_object('ok', false, 'reason', 'grens');
  end if;
  insert into public.playtime_bonus (member_id, day, minutes, reason, created_by, client_id, via)
  values (m.id, p_day, p_minutes, null, null, p_client_id, 'tablet_offline')
  on conflict (client_id) where client_id is not null do nothing;
  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.device_parent_pin_hash(text) from public;
revoke execute on function public.device_child(text, uuid) from public, anon, authenticated;
revoke execute on function public.device_grant_bonus(text, text, uuid, int, uuid) from public;
revoke execute on function public.device_offline_bonus(text, uuid, uuid, date, int) from public;
grant execute on function public.device_parent_pin_hash(text) to anon, authenticated;
grant execute on function public.device_grant_bonus(text, text, uuid, int, uuid) to anon, authenticated;
grant execute on function public.device_offline_bonus(text, uuid, uuid, date, int) to anon, authenticated;
