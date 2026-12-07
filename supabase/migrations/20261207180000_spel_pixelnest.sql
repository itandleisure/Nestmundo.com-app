-- Nieuw spel: Pixelnest (kleuren op nummer). Ouders kunnen het per kind aan- of uitzetten.
alter table public.family_members drop constraint if exists family_members_games_check;
alter table public.family_members
  add constraint family_members_games_check
  check (games <@ array['paartjes', 'ballonnen', 'poetsen', 'vlieguit', 'kiezels', 'puzzels', 'pixels']::text[]);
