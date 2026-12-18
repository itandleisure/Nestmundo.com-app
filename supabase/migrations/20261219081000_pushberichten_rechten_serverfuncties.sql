-- De serverfuncties voor pushberichten (ouder-melding, testgezin-melding) lezen met de service-sleutel.
-- In dit project krijgt service_role niet vanzelf rechten op nieuwe tabellen, dus hier alleen wat ze nodig hebben.
grant select, insert on public.admin_push_sleutel to service_role;
grant select, delete on public.admin_push_abonnementen to service_role;
grant select, delete on public.ouder_push_abonnementen to service_role;
grant select on public.taalpakketten to service_role;
grant select on public.families to service_role;
