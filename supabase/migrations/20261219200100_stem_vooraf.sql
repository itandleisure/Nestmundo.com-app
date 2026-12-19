-- Vooraf opnemen met de menselijke stem (functie stem, kop x-stem-vooraf): tijdelijke beheersleutels.
-- Alleen de SHA-256 van een sleutel staat hier, met een einddatum. Geen toegang voor app-gebruikers (RLS aan, geen regels);
-- alleen de server (service role) leest deze tabel.
create table if not exists public.stem_vooraf (
  sleutel_hash text primary key,
  geldig_tot timestamptz not null,
  aangemaakt_at timestamptz not null default now()
);
alter table public.stem_vooraf enable row level security;
revoke all on public.stem_vooraf from anon, authenticated;
grant select on public.stem_vooraf to service_role;
