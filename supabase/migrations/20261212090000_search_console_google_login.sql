-- Koppeling met Google Search Console via het Google-account van een beheerder (alleen-lezen).
-- Alleen de serverfunctie search-console (service-sleutel) leest en schrijft deze tabellen;
-- voor gebruikers van de app en het beheer zijn ze dicht (RLS aan, geen regels, geen rechten).

create table if not exists public.gsc_koppeling (
  id int primary key default 1 check (id = 1),
  refresh_token text not null,
  gekoppeld_door uuid references auth.users(id) on delete set null,
  gekoppeld_op timestamptz not null default now()
);

create table if not exists public.gsc_oauth_state (
  state text primary key,
  gebruiker uuid not null references auth.users(id) on delete cascade,
  aangemaakt timestamptz not null default now()
);

alter table public.gsc_koppeling enable row level security;
alter table public.gsc_oauth_state enable row level security;
revoke all on public.gsc_koppeling from public, anon, authenticated;
revoke all on public.gsc_oauth_state from public, anon, authenticated;
