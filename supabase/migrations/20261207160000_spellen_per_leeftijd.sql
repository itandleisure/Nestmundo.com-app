-- Spelletjes per leeftijdsgroep. Leeg (null) = de spellen die bij de leeftijdsgroep passen.
-- Een ouder kan per kind zelf kiezen welke spellen het ziet (ook spellen buiten de groep).
alter table public.family_members
  add column if not exists games text[]
  check (games <@ array['paartjes', 'ballonnen', 'poetsen', 'vlieguit', 'kiezels', 'puzzels']::text[]);
comment on column public.family_members.games is 'Welke spelletjes dit kind ziet. Leeg = volgens de leeftijdsgroep.';
grant select (games) on public.family_members to authenticated;
grant update (games) on public.family_members to authenticated;
