-- De spellen uit de Spellenkast hebben nu elk een eigen tegel, dus een ouder kan ze per kind los aan- of uitzetten.
-- De oude vaste lijst met toegestane spellen liet nieuwe spellen (Feestspel, Samen spelen, de kastspellen) niet toe.
-- De app negeert onbekende namen, dus alleen nog controleren dat het een korte lijst met korte namen is.
alter table public.family_members drop constraint if exists family_members_games_check;
alter table public.family_members
  add constraint family_members_games_check
  check (games is null or (cardinality(games) <= 200 and array_to_string(games, ',') ~ '^[a-z0-9,]*$'));
