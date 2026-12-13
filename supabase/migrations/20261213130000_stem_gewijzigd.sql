-- Welke stemopnames zijn vernieuwd (na een afkeuring in de taalcontrole)? De app vraagt dit op en vergeet dan
-- de opname die hij voor die tekst op het toestel had, zodat elk gezin de verbeterde versie hoort.
-- Privacy: alleen vaste app-teksten (dezelfde voor iedereen), niets over gezinnen.
create or replace function public.stem_gewijzigd(p_sinds timestamptz)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'nu', now(),
    'teksten', coalesce((select jsonb_agg(jsonb_build_object('taal', s.taal, 'tekst', s.tekst))
                         from (select taal, tekst from public.stem_uitspraak
                               where bijgewerkt_op > coalesce(p_sinds, '-infinity'::timestamptz)
                               order by bijgewerkt_op desc limit 5000) s), '[]'::jsonb));
$$;
grant execute on function public.stem_gewijzigd(timestamptz) to anon, authenticated;
