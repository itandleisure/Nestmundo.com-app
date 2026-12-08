-- Frans: de daglimiet van 30 foto's per gezin per dag mag eruit.
-- Zelfde functie als in 20261207224500_plek_fotos_controle.sql, zonder die controle.

create or replace function public.plaats_plek_foto(
  p_family_id uuid,
  p_plek_ref text,
  p_bestand text,
  p_breedte int,
  p_hoogte int,
  p_gezichten_vervaagd int,
  p_niemand_herkenbaar boolean,
  p_open_gezichten int default 0,
  p_ter_controle boolean default false
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_controle boolean := coalesce(p_ter_controle, false) or coalesce(p_open_gezichten, 0) > 0;
begin
  if not public.is_family_adult(p_family_id) then
    raise exception 'Alleen ouders en opa/oma kunnen foto''s plaatsen';
  end if;
  if p_niemand_herkenbaar is distinct from true then
    raise exception 'Vink eerst aan dat er niemand herkenbaar op de foto staat';
  end if;
  if p_bestand !~ ('^' || p_family_id::text || '/[0-9a-f-]{36}\.jpg$') then
    raise exception 'Ongeldig bestand';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'plek-fotos' and name = p_bestand) then
    raise exception 'Foto niet gevonden';
  end if;

  insert into public.plek_fotos (plek_ref, family_id, geplaatst_door, bestand, breedte, hoogte,
                                 gezichten_vervaagd, niemand_herkenbaar_bevestigd, status, open_gezichten)
  values (trim(p_plek_ref), p_family_id, auth.uid(), p_bestand, p_breedte, p_hoogte,
          greatest(coalesce(p_gezichten_vervaagd, 0), 0), true,
          case when v_controle then 'controle' else 'zichtbaar' end,
          greatest(coalesce(p_open_gezichten, 0), 0))
  returning id into v_id;
  return v_id;
end;
$$;


revoke execute on function public.plaats_plek_foto(uuid, text, text, int, int, int, boolean, int, boolean) from public, anon;
grant execute on function public.plaats_plek_foto(uuid, text, text, int, int, int, boolean, int, boolean) to authenticated;
