-- YouTube-lijsten bewaren. De functie youtube-videos vroeg bij elk geopend kanaal de lijst op bij YouTube.
-- Het gratis YouTube-quotum (10.000 punten per dag) is dan bij een paar duizend kinderen op.
-- Nu bewaren we per kanaal de lijst en vragen we hem hooguit eens per 6 uur opnieuw op,
-- hoeveel kinderen hetzelfde kanaal ook kijken. Alleen de serverfunctie (service role) leest en schrijft hier.

create table if not exists public.youtube_kanaal_cache (
  channel_id text primary key check (channel_id ~ '^UC[A-Za-z0-9_-]{22}$'),
  videos jsonb not null default '[]'::jsonb,
  shorts jsonb not null default '[]'::jsonb,
  opgehaald_at timestamptz not null default now()
);
alter table public.youtube_kanaal_cache enable row level security;
revoke all on public.youtube_kanaal_cache from anon, authenticated;
