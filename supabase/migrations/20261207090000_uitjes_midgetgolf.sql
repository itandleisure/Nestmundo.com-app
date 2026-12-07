-- Uitjes (vroeger Inspiratiekaart): soort Midgetgolf erbij.
alter table public.plekken drop constraint if exists plekken_soort_check;
alter table public.plekken add constraint plekken_soort_check check (soort in (
  'Speeltuin', 'Binnen spelen', 'Pretpark', 'Midgetgolf', 'Dieren', 'Zwembad', 'Strand', 'Natuur', 'Wandelen',
  'Museum', 'Cultuur', 'Restaurant met speelhoek', 'Restaurant', 'Overig'));
