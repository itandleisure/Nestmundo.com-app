-- Fix: inspreken via de opa/oma-link lukte niet ("Dat lukte niet. Is er internet?").
-- De serverfunctie voorlees-gast werkt met de service-rol, maar die had geen rechten op voorlees_opnames
-- (dit project geeft nieuwe tabellen niet automatisch aan de service-rol). Daardoor konden opnames
-- niet worden gelezen, bewaard of weggehaald.
grant select, insert, update, delete on public.voorlees_opnames to service_role;
