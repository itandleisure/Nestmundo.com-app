-- Uitjes: "Midgetgolf" heet voortaan "Minigolf" (is hetzelfde) en de soort Bowling komt erbij.
alter table public.plekken drop constraint if exists plekken_soort_check;
update public.plekken set soort = 'Minigolf' where soort = 'Midgetgolf';
alter table public.plekken add constraint plekken_soort_check check (soort in (
  'Speeltuin', 'Binnen spelen', 'Pretpark', 'Minigolf', 'Bowling', 'Dieren', 'Zwembad', 'Strand', 'Natuur', 'Wandelen',
  'Museum', 'Cultuur', 'Restaurant met speelhoek', 'Restaurant', 'Overig'));

-- Startplek: minigolf in Torremolinos (zonder speld; de app zoekt hem één keer op naam op).
insert into public.plekken (id, naam, soort, plaats, omschrijving) values
  ('6e570004-0000-4000-8000-000000000001', 'Mini Golf Park Torremolinos', 'Minigolf', 'Torremolinos',
   'Minigolf met 18 holes bij het strand van Bajondillo, met daarnaast kleine attracties en een bowlingbaan. Alles is buiten, dus ''s avonds het fijnst in de zomer.')
on conflict (id) do nothing;
