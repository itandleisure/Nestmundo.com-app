-- Nieuwe teksten toevoegen aan een taalpakket (alleen de server, via functie taalpakket-import):
-- teksten die al in de database staan blijven staan.
create or replace function public.taalpakket_samenvoegen(p_taal text, p_teksten jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if jsonb_typeof(p_teksten) <> 'object' then raise exception 'teksten_geen_object'; end if;
  update public.taalpakketten set teksten = p_teksten || teksten where taal = p_taal;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.taalpakket_samenvoegen(text, jsonb) from public, anon, authenticated;
grant execute on function public.taalpakket_samenvoegen(text, jsonb) to service_role;
