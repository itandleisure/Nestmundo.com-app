-- Beheer kan een gemelde foto onherkenbaar maken met een smiley in plaats van hem weg te halen. Dat gebruikt
-- admin_keur_plek_foto met een nieuwe versie van de foto. Foto's van een oud-lid staan zonder gezin in de map
-- oud-lid/; daar mag de nieuwe versie nu ook komen.
create or replace function public.admin_keur_plek_foto(p_foto_id uuid, p_nieuw_bestand text default null)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  f public.plek_fotos%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'Alleen voor beheerders';
  end if;
  select * into f from public.plek_fotos where id = p_foto_id;
  if not found then
    raise exception 'Foto niet gevonden';
  end if;
  if p_nieuw_bestand is not null then
    if p_nieuw_bestand !~ ('^' || coalesce(f.family_id::text, 'oud-lid') || '/[0-9a-f-]{36}\.jpg$') then
      raise exception 'Ongeldig bestand';
    end if;
    if not exists (select 1 from storage.objects where bucket_id = 'plek-fotos' and name = p_nieuw_bestand) then
      raise exception 'Foto niet gevonden';
    end if;
  end if;
  update public.plek_fotos
     set status = 'zichtbaar', verborgen_at = null, open_gezichten = 0,
         bestand = coalesce(p_nieuw_bestand, bestand)
   where id = p_foto_id;
  return case when p_nieuw_bestand is not null and p_nieuw_bestand <> f.bestand then f.bestand end;
end;
$$;
revoke execute on function public.admin_keur_plek_foto(uuid, text) from public, anon;
grant execute on function public.admin_keur_plek_foto(uuid, text) to authenticated;
