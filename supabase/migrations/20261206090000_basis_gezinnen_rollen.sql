-- Nestmundo basis: profielen, gezinnen, gezinsleden en rollen.
-- Elk gezin ziet alleen zijn eigen gegevens (Row Level Security).
-- Alleen het e-mailadres van ouders is verplicht; we slaan geen locatie van kinderen op.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------
-- Typen
-- ---------------------------------------------------------------
create type public.family_role as enum ('owner', 'parent', 'child', 'grandparent');
create type public.platform_role as enum ('admin', 'moderator');

-- ---------------------------------------------------------------
-- Profielen: één rij per ingelogde gebruiker (auth.users)
-- ---------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  locale text not null default 'nl' check (locale in ('nl', 'es', 'en')),
  platform_role public.platform_role,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

-- Maak automatisch een profiel aan bij een nieuwe gebruiker.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', null))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------
-- Gezinnen en gezinsleden
-- ---------------------------------------------------------------
create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  language text not null default 'nl' check (language in ('nl', 'es', 'en')),
  learn_language text check (learn_language in ('es', 'en', 'nl')),
  goals text[] not null default '{}',
  onboarded_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  -- Kinderen krijgen pas een user_id bij hun eerste inlog met de plaatjescode.
  user_id uuid references auth.users (id) on delete set null,
  role public.family_role not null,
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar text not null default '🙂',
  -- Alleen het geboortejaar (optioneel), voor het niveau van de oefeningen.
  birth_year int check (birth_year between 1900 and 2100),
  -- Plaatjescode van kinderen, alleen als hash opgeslagen.
  picture_code_hash text,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (family_id, user_id)
);

create index family_members_user_idx on public.family_members (user_id);
create index family_members_family_idx on public.family_members (family_id);

-- Uitnodigingen voor een tweede ouder of opa/oma (per e-mail of link).
create table public.family_invites (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  role public.family_role not null check (role in ('parent', 'grandparent')),
  display_name text not null,
  token_hash text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- Apparaten waarop een ouder het inloggen met plaatjescode heeft toegestaan
-- (bijvoorbeeld de gezinstablet). Kinderen kunnen alleen daar inloggen.
create table public.family_devices (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null default 'Tablet',
  token_hash text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- Mislukte inlogpogingen met plaatjescode (tegen raden).
create table public.child_login_attempts (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.family_members (id) on delete cascade,
  success boolean not null,
  created_at timestamptz not null default now()
);
create index child_login_attempts_idx on public.child_login_attempts (member_id, created_at desc);

-- ---------------------------------------------------------------
-- Hulpfuncties voor de beveiligingsregels
-- (security definer zodat ze de regels zelf niet opnieuw activeren)
-- ---------------------------------------------------------------
create or replace function public.my_role_in(fid uuid)
returns public.family_role
language sql stable security definer set search_path = ''
as $$
  select role from public.family_members
  where family_id = fid and user_id = auth.uid()
  limit 1;
$$;

create or replace function public.is_family_member(fid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.family_members
    where family_id = fid and user_id = auth.uid()
  );
$$;

create or replace function public.is_family_parent(fid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.family_members
    where family_id = fid and user_id = auth.uid() and role in ('owner', 'parent')
  );
$$;

create or replace function public.is_family_owner(fid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.family_members
    where family_id = fid and user_id = auth.uid() and role = 'owner'
  );
$$;

-- Gezinslid-id's van de ingelogde gebruiker (meestal één).
create or replace function public.my_member_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select id from public.family_members where user_id = auth.uid();
$$;

-- Mag de ingelogde gebruiker gegevens van dit gezinslid zien/beheren?
-- Ja als het zijn eigen lid is, of als hij ouder is in hetzelfde gezin.
create or replace function public.can_manage_member(mid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.family_members m
    where m.id = mid
      and (m.user_id = auth.uid() or public.is_family_parent(m.family_id))
  );
$$;

-- Beheerder van Nestmundo, alleen met tweede inlogstap (MFA, aal2).
create or replace function public.is_platform_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
     and exists (
       select 1 from public.profiles
       where id = auth.uid() and platform_role = 'admin'
     );
$$;

-- ---------------------------------------------------------------
-- Beveiligingsregels
-- ---------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_invites enable row level security;
alter table public.family_devices enable row level security;
alter table public.child_login_attempts enable row level security;

-- Profielen: eigen profiel lezen en aanpassen; gezinsgenoten zien elkaars naam.
create policy "eigen profiel lezen" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_platform_admin());
create policy "eigen profiel aanpassen" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Gebruikers mogen hun eigen platformrol niet wijzigen.
create or replace function public.protect_platform_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.platform_role is distinct from old.platform_role
     and current_user in ('authenticated', 'anon') then
    raise exception 'platform_role kan niet door gebruikers worden gewijzigd';
  end if;
  return new;
end;
$$;
create trigger protect_platform_role
  before update on public.profiles
  for each row execute function public.protect_platform_role();

-- Gezinnen
create policy "gezin lezen als lid" on public.families
  for select to authenticated using (public.is_family_member(id) or public.is_platform_admin());
create policy "gezin aanpassen als ouder" on public.families
  for update to authenticated using (public.is_family_parent(id)) with check (public.is_family_parent(id));
create policy "gezin verwijderen als hoofdouder" on public.families
  for delete to authenticated using (public.is_family_owner(id));
-- Aanmaken gaat via de functie create_family().

-- Gezinsleden
create policy "gezinsleden lezen" on public.family_members
  for select to authenticated using (public.is_family_member(family_id) or public.is_platform_admin());
-- Toevoegen gaat via add_child() en accept_invite().
create policy "gezinsleden aanpassen als ouder" on public.family_members
  for update to authenticated
  using (public.is_family_parent(family_id))
  with check (public.is_family_parent(family_id));
create policy "gezinsleden verwijderen als ouder" on public.family_members
  for delete to authenticated
  using (public.is_family_parent(family_id) and role <> 'owner');


-- Uitnodigingen en apparaten: alleen ouders.
create policy "uitnodigingen lezen als ouder" on public.family_invites
  for select to authenticated using (public.is_family_parent(family_id));
create policy "uitnodigingen intrekken als ouder" on public.family_invites
  for delete to authenticated using (public.is_family_parent(family_id));

create policy "apparaten lezen als ouder" on public.family_devices
  for select to authenticated using (public.is_family_parent(family_id));
create policy "apparaten intrekken als ouder" on public.family_devices
  for update to authenticated using (public.is_family_parent(family_id)) with check (public.is_family_parent(family_id));

-- child_login_attempts: geen toegang via de app (alleen de server).

-- ---------------------------------------------------------------
-- Functies die de app aanroept
-- ---------------------------------------------------------------

-- Keuzehulp: gezin aanmaken; de maker wordt hoofdouder.
create or replace function public.create_family(
  p_name text,
  p_language text default 'nl',
  p_learn_language text default 'es',
  p_goals text[] default '{}',
  p_parent_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  fid uuid;
begin
  if auth.uid() is null then
    raise exception 'niet ingelogd';
  end if;
  if exists (select 1 from public.family_members where user_id = auth.uid()) then
    raise exception 'je hoort al bij een gezin';
  end if;

  insert into public.families (name, language, learn_language, goals, created_by)
  values (p_name, p_language, p_learn_language, coalesce(p_goals, '{}'), auth.uid())
  returning id into fid;

  insert into public.family_members (family_id, user_id, role, display_name, avatar)
  values (fid, auth.uid(), 'owner', coalesce(nullif(trim(p_parent_name), ''), 'Ouder'), '🧑');

  update public.profiles set locale = p_language,
    display_name = coalesce(nullif(trim(p_parent_name), ''), display_name)
  where id = auth.uid();

  return fid;
end;
$$;

-- Kind toevoegen met plaatjescode (reeks plaatjes, bijv. 'kat-zon-bal-boom').
create or replace function public.add_child(
  p_family_id uuid,
  p_name text,
  p_avatar text,
  p_picture_code text,
  p_birth_year int default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  mid uuid;
begin
  if not public.is_family_parent(p_family_id) then
    raise exception 'alleen ouders kunnen kinderen toevoegen';
  end if;
  if p_picture_code is null or array_length(string_to_array(p_picture_code, '-'), 1) < 3 then
    raise exception 'een plaatjescode heeft minstens 3 plaatjes';
  end if;

  insert into public.family_members (family_id, role, display_name, avatar, birth_year, picture_code_hash)
  values (p_family_id, 'child', p_name, coalesce(p_avatar, '🙂'), p_birth_year,
          extensions.crypt(p_picture_code, extensions.gen_salt('bf')))
  returning id into mid;

  return mid;
end;
$$;

-- Plaatjescode van een kind wijzigen (ouder).
create or replace function public.set_child_picture_code(p_member_id uuid, p_picture_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  fid uuid;
begin
  select family_id into fid from public.family_members where id = p_member_id and role = 'child';
  if fid is null or not public.is_family_parent(fid) then
    raise exception 'niet toegestaan';
  end if;
  if p_picture_code is null or array_length(string_to_array(p_picture_code, '-'), 1) < 3 then
    raise exception 'een plaatjescode heeft minstens 3 plaatjes';
  end if;
  update public.family_members
     set picture_code_hash = extensions.crypt(p_picture_code, extensions.gen_salt('bf'))
   where id = p_member_id;
end;
$$;

-- Keuzehulp afronden.
create or replace function public.finish_onboarding(p_family_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.families set onboarded_at = coalesce(onboarded_at, now())
  where id = p_family_id and public.is_family_parent(p_family_id);
$$;

-- Dit apparaat toestaan voor inloggen met plaatjescode. Geeft een geheime
-- code terug die alleen op het apparaat wordt bewaard.
create or replace function public.register_family_device(p_family_id uuid, p_name text default 'Tablet')
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  raw text;
begin
  if not public.is_family_parent(p_family_id) then
    raise exception 'alleen ouders kunnen een apparaat toestaan';
  end if;
  raw := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.family_devices (family_id, name, token_hash, created_by)
  values (p_family_id, coalesce(nullif(trim(p_name), ''), 'Tablet'),
          encode(extensions.digest(raw, 'sha256'), 'hex'), auth.uid());
  return raw;
end;
$$;

-- Uitnodiging maken voor een tweede ouder of opa/oma. Geeft de code voor de link terug.
create or replace function public.create_invite(p_family_id uuid, p_role public.family_role, p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  raw text;
begin
  if not public.is_family_parent(p_family_id) then
    raise exception 'alleen ouders kunnen uitnodigen';
  end if;
  if p_role not in ('parent', 'grandparent') then
    raise exception 'ongeldige rol';
  end if;
  raw := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.family_invites (family_id, role, display_name, token_hash, created_by)
  values (p_family_id, p_role, p_name, encode(extensions.digest(raw, 'sha256'), 'hex'), auth.uid());
  return raw;
end;
$$;

-- Uitnodiging accepteren (de genodigde is ingelogd met eigen e-mail).
create or replace function public.accept_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.family_invites;
begin
  if auth.uid() is null then
    raise exception 'niet ingelogd';
  end if;
  select * into inv from public.family_invites
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
     and accepted_at is null and expires_at > now()
   for update;
  if inv.id is null then
    raise exception 'uitnodiging is ongeldig of verlopen';
  end if;
  if exists (select 1 from public.family_members where user_id = auth.uid()) then
    raise exception 'je hoort al bij een gezin';
  end if;
  insert into public.family_members (family_id, user_id, role, display_name, avatar)
  values (inv.family_id, auth.uid(), inv.role, inv.display_name,
          case when inv.role = 'grandparent' then '👵' else '🧑' end);
  update public.family_invites set accepted_at = now() where id = inv.id;
  return inv.family_id;
end;
$$;

-- Bijhouden wanneer iemand actief was (voor het beheeroverzicht).
create or replace function public.touch_last_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set last_seen_at = now() where id = auth.uid();
  update public.family_members set last_seen_at = now() where user_id = auth.uid();
$$;

-- Functies alleen voor ingelogde gebruikers.
revoke execute on function public.create_family(text, text, text, text[], text) from public, anon;
revoke execute on function public.add_child(uuid, text, text, text, int) from public, anon;
revoke execute on function public.set_child_picture_code(uuid, text) from public, anon;
revoke execute on function public.finish_onboarding(uuid) from public, anon;
revoke execute on function public.register_family_device(uuid, text) from public, anon;
revoke execute on function public.create_invite(uuid, public.family_role, text) from public, anon;
revoke execute on function public.accept_invite(text) from public, anon;
revoke execute on function public.touch_last_seen() from public, anon;
grant execute on function public.create_family(text, text, text, text[], text) to authenticated;
grant execute on function public.add_child(uuid, text, text, text, int) to authenticated;
grant execute on function public.set_child_picture_code(uuid, text) to authenticated;
grant execute on function public.finish_onboarding(uuid) to authenticated;
grant execute on function public.register_family_device(uuid, text) to authenticated;
grant execute on function public.create_invite(uuid, public.family_role, text) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.touch_last_seen() to authenticated;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Tabellen expliciet openzetten voor de API, kolom voor kolom.
-- Geheime kolommen (plaatjescode-hash, apparaat- en uitnodigingscodes) gaan nooit naar de app.
revoke all on public.profiles, public.families, public.family_members, public.family_invites,
  public.family_devices, public.child_login_attempts from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (display_name, locale) on public.profiles to authenticated;

grant select on public.families to authenticated;
grant update (name, language, learn_language, goals) on public.families to authenticated;
grant delete on public.families to authenticated;

grant select (id, family_id, user_id, role, display_name, avatar, birth_year, last_seen_at, created_at)
  on public.family_members to authenticated;
grant update (display_name, avatar, birth_year) on public.family_members to authenticated;
grant delete on public.family_members to authenticated;

grant select (id, family_id, role, display_name, expires_at, accepted_at, created_at)
  on public.family_invites to authenticated;
grant delete on public.family_invites to authenticated;

grant select (id, family_id, name, last_used_at, revoked_at, created_at)
  on public.family_devices to authenticated;
grant update (name, revoked_at) on public.family_devices to authenticated;
