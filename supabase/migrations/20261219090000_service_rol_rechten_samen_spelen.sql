-- Rechten voor de service-rol (de serverfuncties). Nieuwe tabellen krijgen in dit project niet vanzelf rechten
-- voor de service-sleutel, dus de functies kregen "permission denied" (in de app: "serverfout").
--
-- 1. samenspelen: online tegen een vriendje of broertje/zusje. Een nieuw spel starten gaf altijd een serverfout,
--    omdat de functie samen_partijen en samen_staat niet mocht lezen of schrijven.
-- 2. Zelfde soort fout bij drie andere functies:
--    - youtube-videos: de lijst met filmpjes per kanaal werd nooit bewaard (elke keer opnieuw bij YouTube opgehaald).
--    - abonnement-stripe en aanbrengen: konden niet zien of een gezin al een abonnement heeft.
--    - gezin-opheffen: kon de foto's van plekken niet vinden om ze op te ruimen.
-- Alleen de service-rol krijgt rechten; gebruikers blijven er niet direct bij (RLS staat aan, geen nieuwe policies).
grant select, insert, update on public.samen_partijen to service_role;
grant select, insert, update on public.samen_staat to service_role;
grant select, insert, update on public.youtube_kanaal_cache to service_role;
grant select on public.gezin_abonnement to service_role;
grant select on public.plek_fotos to service_role;
