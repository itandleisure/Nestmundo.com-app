-- Bellen met opa en oma: meer spelletjes tijdens het bellen (Paartjes Samen, Dam in het Nest, Koningsjacht, Teken en Raad).
alter table public.gesprekken drop constraint if exists gesprekken_spel_check;
alter table public.gesprekken add constraint gesprekken_spel_check
  check (spel in ('vier', 'zee', 'hokjes', 'drie', 'paar', 'dam', 'schaak', 'teken'));
