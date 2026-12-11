-- Videobellen met opa en oma: 5 uur video per gezin per maand in het abonnement (was 10). Daarboven alleen geluid.
create or replace function public.video_tegoed_max() returns int language sql immutable as $$ select 18000 $$;
