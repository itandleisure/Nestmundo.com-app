-- Ouderpincode van het gezin (4 tot 6 cijfers). Eén pincode voor het hele gezin; hij werkt op elke tablet
-- die het gezin heeft klaargezet. Nodig om de kindermodus op een tablet uit te zetten.
-- Alleen de versleutelde pincode wordt bewaard (bcrypt). Lezen kan niemand; controleren gaat via functies.

create table if not exists public.family_parent_pins (
  family_id uuid primary key references public.families (id) on delete cascade,
  pin_hash text not null,
  updated_at timestamptz not null default now()
);
alter table public.family_parent_pins enable row level security;
revoke all on public.family_parent_pins from public, anon, authenticated;

-- Foute pogingen per tablet (tegen raden): na 5 fout in 15 minuten even geblokkeerd.
create table if not exists public.parent_pin_attempts (
  id bigint generated always as identity primary key,
  device_id uuid not null references public.family_devices (id) on delete cascade,
  success boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists parent_pin_attempts_device on public.parent_pin_attempts (device_id, created_at);
alter table public.parent_pin_attempts enable row level security;
revoke all on public.parent_pin_attempts from public, anon, authenticated;

-- Heeft dit gezin al een ouderpincode? (alleen voor ouders van het gezin)
create or replace function public.has_parent_pin(p_family_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_family_parent(p_family_id)
     and exists (select 1 from public.family_parent_pins where family_id = p_family_id);
$$;

-- Ouderpincode instellen of wijzigen (alleen ouders; inloggen als ouder is genoeg, ook na "wachtwoord vergeten").
create or replace function public.set_parent_pin(p_family_id uuid, p_pin text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_family_parent(p_family_id) then
    raise exception 'Alleen ouders kunnen de ouderpincode instellen';
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,6}$' then
    raise exception 'De ouderpincode is 4 tot 6 cijfers';
  end if;
  insert into public.family_parent_pins (family_id, pin_hash, updated_at)
  values (p_family_id, extensions.crypt(p_pin, extensions.gen_salt('bf')), now())
  on conflict (family_id) do update set pin_hash = excluded.pin_hash, updated_at = now();
end;
$$;

-- Heeft het gezin van deze tablet een ouderpincode? (de tablet heeft geen ouder ingelogd, alleen de apparaatcode)
create or replace function public.device_has_parent_pin(p_device_token text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.family_devices d
      join public.family_parent_pins p on p.family_id = d.family_id
     where d.token_hash = encode(extensions.digest(p_device_token, 'sha256'), 'hex')
       and d.revoked_at is null
  );
$$;

-- Ouderpincode controleren op een tablet.
create or replace function public.device_check_parent_pin(p_device_token text, p_pin text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  dev public.family_devices;
  h text;
  fails int;
  ok boolean;
begin
  select * into dev from public.family_devices
   where token_hash = encode(extensions.digest(p_device_token, 'sha256'), 'hex')
     and revoked_at is null;
  if dev.id is null then
    return jsonb_build_object('ok', false, 'reason', 'device');
  end if;

  select pin_hash into h from public.family_parent_pins where family_id = dev.family_id;
  if h is null then
    return jsonb_build_object('ok', false, 'reason', 'nopin');
  end if;

  select count(*) into fails from public.parent_pin_attempts
   where device_id = dev.id and not success and created_at > now() - interval '15 minutes';
  if fails >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'locked');
  end if;

  ok := h = extensions.crypt(coalesce(p_pin, ''), h);
  insert into public.parent_pin_attempts (device_id, success) values (dev.id, ok);
  if not ok then
    return jsonb_build_object('ok', false, 'reason', 'pin', 'attempts_left', 4 - fails);
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.has_parent_pin(uuid) from public;
revoke execute on function public.set_parent_pin(uuid, text) from public;
revoke execute on function public.device_has_parent_pin(text) from public;
revoke execute on function public.device_check_parent_pin(text, text) from public;
grant execute on function public.has_parent_pin(uuid) to authenticated;
grant execute on function public.set_parent_pin(uuid, text) to authenticated;
grant execute on function public.device_has_parent_pin(text) to anon, authenticated;
grant execute on function public.device_check_parent_pin(text, text) to anon, authenticated;
