-- Frans: volgorde van de foto's bij een uitje aanpassen en een uitgelichte foto aanwijzen.
-- Alleen een beheerder van Nestmundo mag dit. De uitgelichte foto staat altijd vooraan, daarna de volgorde
-- die de beheerder koos, en nieuwe foto's (nog zonder volgorde) achteraan, nieuwste eerst.

alter table public.plek_fotos add column if not exists volgorde int;
alter table public.plek_fotos add column if not exists uitgelicht boolean not null default false;
create unique index if not exists plek_fotos_een_uitgelicht on public.plek_fotos (plek_ref) where uitgelicht;

drop function if exists public.plek_fotos_bij(text);
create or replace function public.plek_fotos_bij(p_plek_ref text)
returns table (id uuid, bestand text, breedte int, hoogte int, created_at timestamptz, van_ons boolean, nummer bigint, uitgelicht boolean)
language plpgsql volatile security definer set search_path = ''
as $$
declare v_aantal int; v_dag int;
begin
  if not public.is_any_family_member() then return; end if;
  if not public.is_platform_admin() then
    -- Telt verschillende uitjes: hetzelfde uitje opnieuw openen telt niet nog een keer.
    insert into public.plek_foto_bekeken (user_id, plek_ref, uur)
    values (auth.uid(), p_plek_ref, date_trunc('hour', now()))
    on conflict do nothing;
    select count(distinct b.plek_ref) filter (where b.uur >= date_trunc('hour', now()) - interval '1 hour'),
           count(distinct b.plek_ref)
      into v_aantal, v_dag
      from public.plek_foto_bekeken b
     where b.user_id = auth.uid() and b.uur > now() - interval '24 hours';
    if v_aantal > 80 or v_dag > 300 then
      raise exception 'Je hebt de laatste tijd heel veel foto''s bekeken. Probeer het later opnieuw.';
    end if;
    if random() < 0.02 then
      delete from public.plek_foto_bekeken b where b.user_id = auth.uid() and b.uur < now() - interval '2 days';
    end if;
  end if;
  return query
  select f.id, f.bestand, f.breedte, f.hoogte, f.created_at, public.is_family_adult(f.family_id), f.nummer, f.uitgelicht
  from public.plek_fotos f
  where f.plek_ref = p_plek_ref
    and f.status = 'zichtbaar'
  order by f.uitgelicht desc, f.volgorde asc nulls last, f.created_at desc
  limit 60;
end;
$$;
revoke execute on function public.plek_fotos_bij(text) from public, anon;
grant execute on function public.plek_fotos_bij(text) to authenticated;

-- Volgorde opslaan: p_ids in de gewenste volgorde (alleen foto's van deze plek tellen mee).
create or replace function public.admin_plek_fotos_volgorde(p_plek_ref text, p_ids uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Alleen een beheerder van Nestmundo kan de volgorde aanpassen.';
  end if;
  update public.plek_fotos f
     set volgorde = v.nr
    from unnest(p_ids) with ordinality as v(id, nr)
   where f.id = v.id and f.plek_ref = p_plek_ref;
end;
$$;
revoke execute on function public.admin_plek_fotos_volgorde(text, uuid[]) from public, anon;
grant execute on function public.admin_plek_fotos_volgorde(text, uuid[]) to authenticated;

-- Uitgelichte foto aanwijzen; nog een keer op dezelfde foto = niet meer uitgelicht.
create or replace function public.admin_plek_foto_uitlichten(p_foto_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare v_ref text; v_was boolean;
begin
  if not public.is_platform_admin() then
    raise exception 'Alleen een beheerder van Nestmundo kan een foto uitlichten.';
  end if;
  select plek_ref, uitgelicht into v_ref, v_was from public.plek_fotos where id = p_foto_id;
  if v_ref is null then raise exception 'Deze foto bestaat niet meer.'; end if;
  update public.plek_fotos set uitgelicht = false where plek_ref = v_ref and uitgelicht;
  if not v_was then
    update public.plek_fotos set uitgelicht = true where id = p_foto_id;
  end if;
  return not v_was;
end;
$$;
revoke execute on function public.admin_plek_foto_uitlichten(uuid) from public, anon;
grant execute on function public.admin_plek_foto_uitlichten(uuid) to authenticated;

-- De uitgelichte foto van één plek, voor bovenaan de plekpagina en in het kaartje op de kaart.
-- Telt mee in dezelfde limiet tegen scrapen als plek_fotos_bij.
create or replace function public.uitgelichte_plek_foto(p_plek_ref text)
returns table (id uuid, bestand text, breedte int, hoogte int)
language plpgsql volatile security definer set search_path = ''
as $$
declare v_aantal int; v_dag int;
begin
  if not public.is_any_family_member() then return; end if;
  if not exists (select 1 from public.plek_fotos f where f.plek_ref = p_plek_ref and f.uitgelicht and f.status = 'zichtbaar') then
    return;
  end if;
  if not public.is_platform_admin() then
    insert into public.plek_foto_bekeken (user_id, plek_ref, uur)
    values (auth.uid(), p_plek_ref, date_trunc('hour', now()))
    on conflict do nothing;
    select count(distinct b.plek_ref) filter (where b.uur >= date_trunc('hour', now()) - interval '1 hour'),
           count(distinct b.plek_ref)
      into v_aantal, v_dag
      from public.plek_foto_bekeken b
     where b.user_id = auth.uid() and b.uur > now() - interval '24 hours';
    if v_aantal > 80 or v_dag > 300 then return; end if;
  end if;
  return query
  select f.id, f.bestand, f.breedte, f.hoogte
  from public.plek_fotos f
  where f.plek_ref = p_plek_ref and f.uitgelicht and f.status = 'zichtbaar'
  limit 1;
end;
$$;
revoke execute on function public.uitgelichte_plek_foto(text) from public, anon;
grant execute on function public.uitgelichte_plek_foto(text) to authenticated;
