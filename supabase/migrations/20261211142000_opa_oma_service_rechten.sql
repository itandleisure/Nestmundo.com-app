-- Fix: bellen met opa en oma gaf "Dat mag (nog) niet."
-- De serverfunctie opa-oma controleert met de service-rol of het ingelogde kind (of opa/oma) echt dat gezinslid is,
-- en leest de leeftijdsgroep voor het spelletje. De service-rol mocht family_members niet lezen
-- (dit project geeft tabellen niet automatisch aan de service-rol), waardoor die controle altijd mislukte.
grant select on public.family_members to service_role;
