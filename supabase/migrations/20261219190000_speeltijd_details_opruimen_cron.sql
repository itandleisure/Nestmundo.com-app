-- pg_cron aanzetten en het opruimen van welk spel, kanaal en filmpje (na 35 dagen) elke nacht laten draaien.
-- (In 20261219180000 werd het alleen ingepland als pg_cron al aan stond; dat was niet zo.)
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
select cron.schedule('speeltijd-details-opruimen', '41 3 * * *', 'select public.speeltijd_details_opruimen()');
