-- Startscherm zelf indelen.
-- home_order: de volgorde van de tegels op het startscherm van een ouder, plus vastgezette snelkoppelingen
-- naar instellingen (die beginnen met 'snel:'). Leeg (null) = standaardvolgorde zonder snelkoppelingen.
-- Tegels die er later bij komen en nog niet in de lijst staan, komen vanzelf achteraan.

alter table public.family_members
  add column if not exists home_order text[]
    check (home_order is null or (cardinality(home_order) <= 80
      and array_to_string(home_order, '') ~ '^[a-z0-9:_-]*$'));

grant select (home_order) on public.family_members to authenticated;
grant update (home_order) on public.family_members to authenticated;
