-- Lagere limiet tegen scrapen: per account maximaal 40 keer per uur en 200 keer per dag de foto's van een uitje openen.
create or replace function public.plek_fotos_bij(p_plek_ref text)
returns table (id uuid, bestand text, breedte int, hoogte int, created_at timestamptz, van_ons boolean, nummer bigint)
language plpgsql volatile security definer set search_path = ''
as $$
declare v_aantal int; v_dag int;
begin
  if not public.is_any_family_member() then return; end if;
  if not public.is_platform_admin() then
    insert into public.plek_foto_opvragingen as o (user_id, uur, aantal)
    values (auth.uid(), date_trunc('hour', now()), 1)
    on conflict (user_id, uur) do update set aantal = o.aantal + 1
    returning o.aantal into v_aantal;
    select coalesce(sum(o.aantal), 0) into v_dag from public.plek_foto_opvragingen o
     where o.user_id = auth.uid() and o.uur > now() - interval '24 hours';
    if v_aantal > 40 or v_dag > 200 then
      raise exception 'Je hebt de laatste tijd heel veel foto''s bekeken. Probeer het later opnieuw.';
    end if;
    -- Oude tellingen opruimen (één keer per uur per account is genoeg).
    if v_aantal = 1 then
      delete from public.plek_foto_opvragingen o where o.user_id = auth.uid() and o.uur < now() - interval '1 day';
    end if;
  end if;
  return query
  select f.id, f.bestand, f.breedte, f.hoogte, f.created_at, public.is_family_adult(f.family_id), f.nummer
  from public.plek_fotos f
  where f.plek_ref = p_plek_ref
    and f.status = 'zichtbaar'
  order by f.created_at desc
  limit 60;
end;
$$;
revoke execute on function public.plek_fotos_bij(text) from public, anon;
grant execute on function public.plek_fotos_bij(text) to authenticated;

