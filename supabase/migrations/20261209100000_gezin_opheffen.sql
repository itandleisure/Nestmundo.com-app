-- 1. Inspreeklink voor opa/oma: blijft werken zolang hij gebruikt wordt. Elke keer dat de link wordt geopend,
--    schuift de einddatum op naar 90 dagen later. Een ouder kan hem altijd intrekken.
create or replace function public.gast_voorlezen_lid(p_token text)
returns table (member_id uuid, family_id uuid, naam text, avatar text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.voorlees_gastlinks;
begin
  if p_token !~ '^[0-9a-f]{48}$' then return; end if;
  select * into l from public.voorlees_gastlinks
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
     and ingetrokken_at is null and verloopt_at > now();
  if l.id is null then return; end if;
  update public.voorlees_gastlinks
     set laatst_gebruikt_at = now(), verloopt_at = greatest(verloopt_at, now() + interval '90 days')
   where id = l.id;
  return query select m.id, m.family_id, m.display_name, m.avatar from public.family_members m where m.id = l.member_id;
end;
$$;
revoke execute on function public.gast_voorlezen_lid(text) from public, anon, authenticated;
grant execute on function public.gast_voorlezen_lid(text) to service_role;

-- 2. Gezin opheffen (alleen de hoofdouder). Gaat via de serverfunctie gezin-opheffen, die ook de bestanden
--    (tekeningen, voorleesstemmen, plekfoto's, supportfoto's) en de inlogs verwijdert.
--    Openbare plekken op de Uitjes-kaart blijven staan, maar zonder gezin (ze zijn van iedereen).

-- Controle vooraf. Geeft het gezin, de inlogs en de supportvragen terug, of een reden waarom het nu niet kan.
create or replace function public.gezin_opheffen_voorbereiden(p_user_id uuid, p_bevestiging text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lid public.family_members;
  v_gezin public.families;
begin
  select * into v_lid from public.family_members where user_id = p_user_id and role = 'owner' order by created_at limit 1;
  if v_lid.id is null then return json_build_object('fout', 'Alleen de hoofdouder kan het gezin opheffen.'); end if;
  select * into v_gezin from public.families where id = v_lid.family_id;
  if lower(trim(coalesce(p_bevestiging, ''))) <> lower(trim(v_gezin.name)) then
    return json_build_object('fout', 'Typ de naam van jullie gezin precies over om te bevestigen.');
  end if;
  if exists (select 1 from public.coach_lessen where family_id = v_gezin.id and status = 'geboekt') then
    return json_build_object('fout', 'Er staat nog een taalles gepland. Annuleer die eerst bij Taalcoaches.');
  end if;
  if exists (select 1 from public.coach_lessen where family_id = v_gezin.id and status = 'gegeven'
                and betaald_at is not null and uitbetaald_at is null and prijs_cent > 0) then
    return json_build_object('fout', 'Een gegeven taalles wordt nog met de coach afgerekend. Probeer het over een paar dagen opnieuw.');
  end if;
  return json_build_object(
    'family_id', v_gezin.id,
    'users', coalesce((select json_agg(distinct m.user_id) from public.family_members m
                        where m.family_id = v_gezin.id and m.user_id is not null), '[]'::json),
    'tickets', coalesce((select json_agg(t.id) from public.support_tickets t where t.family_id = v_gezin.id), '[]'::json)
  );
end;
$$;
revoke execute on function public.gezin_opheffen_voorbereiden(uuid, text) from public, anon, authenticated;
grant execute on function public.gezin_opheffen_voorbereiden(uuid, text) to service_role;

-- Alles van het gezin weg (de bestanden zijn dan al verwijderd door de serverfunctie).
create or replace function public.gezin_opheffen_uitvoeren(p_family_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.plekken set family_id = null where family_id = p_family_id;
  delete from public.support_tickets where family_id = p_family_id;
  delete from public.families where id = p_family_id;
end;
$$;
revoke execute on function public.gezin_opheffen_uitvoeren(uuid) from public, anon, authenticated;
grant execute on function public.gezin_opheffen_uitvoeren(uuid) to service_role;

-- Mag deze inlog helemaal weg? Niet als hij nog bij een ander gezin hoort, coach is of beheerder is.
create or replace function public.inlog_mag_weg(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (select 1 from public.family_members where user_id = p_user_id)
     and not exists (select 1 from public.coaches where user_id = p_user_id)
     and not exists (select 1 from public.profiles where id = p_user_id and platform_role is not null);
$$;
revoke execute on function public.inlog_mag_weg(uuid) from public, anon, authenticated;
grant execute on function public.inlog_mag_weg(uuid) to service_role;
