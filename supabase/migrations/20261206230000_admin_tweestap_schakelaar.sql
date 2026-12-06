-- Schakelaar voor tweestapsverificatie in admin.nestmundo.com.
-- Voorlopig UIT, op verzoek: alleen Frans werkt nu in het beheer.
-- Weer AAN zetten (doen vóór er echte gezinnen gebruikmaken van Nestmundo):
--   update public.platform_settings set admin_mfa_required = true;
-- Zolang hij uit staat, is een beheerder ook zonder tweede stap beheerder (alleen e-mail + wachtwoord).

create table public.platform_settings (
  id boolean primary key default true check (id), -- precies één rij
  admin_mfa_required boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.platform_settings (id, admin_mfa_required) values (true, false);

alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from anon, authenticated;

-- Mag iedereen opvragen (alleen ja/nee), zodat het beheerscherm weet of de tweede stap nodig is.
create or replace function public.admin_mfa_required()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select admin_mfa_required from public.platform_settings where id), true);
$$;
grant execute on function public.admin_mfa_required() to anon, authenticated;

create or replace function public.is_platform_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (coalesce((auth.jwt() ->> 'aal') = 'aal2', false) or not public.admin_mfa_required())
     and exists (
       select 1 from public.profiles
       where id = auth.uid() and platform_role = 'admin'
     );
$$;
