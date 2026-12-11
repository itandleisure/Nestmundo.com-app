-- Olievlek: ook gratis speelvriend-gezinnen mogen vriendjes uitnodigen (ook andere gratis gezinnen).
-- Twee gratis kinderen (ook broertjes en zusjes in een gratis gezin) spelen samen max 3 potjes per dag;
-- met een kind van een gezin met abonnement onbeperkt. De grens zit in de serverfunctie samenspelen (samen_gratis_vandaag).

create or replace function public.samen_mag(p_a uuid, p_b uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select p_a <> p_b
    and exists (select 1 from public.family_members where id = p_a and role = 'child')
    and exists (select 1 from public.family_members where id = p_b and role = 'child')
    and coalesce((select online from public.spel_profielen where member_id = p_a), true)
    and coalesce((select online from public.spel_profielen where member_id = p_b), true)
    and (
      (select family_id from public.family_members where id = p_a) = (select family_id from public.family_members where id = p_b)
      or exists (
        select 1 from public.spel_vriendjes v
        where v.ok_b and ((v.kind_a = p_a and v.kind_b = p_b) or (v.kind_a = p_b and v.kind_b = p_a))
      )
    );
$$;

create or replace function public.samen_vriend_vragen(p_member uuid, p_code text, p_label text default null)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  fam uuid;
  ander public.spel_profielen;
  bestaand public.spel_vriendjes;
  code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  select family_id into fam from public.family_members where id = p_member and role = 'child';
  if fam is null or not public.is_family_parent(fam) then raise exception 'geen_toegang'; end if;
  if (select count(*) from public.spel_code_pogingen where family_id = fam and created_at > now() - interval '1 day') >= 30 then
    raise exception 'te_vaak';
  end if;
  insert into public.spel_code_pogingen (family_id) values (fam);
  perform public.samen_profiel(p_member);
  select * into ander from public.spel_profielen where vriendcode = code;
  if not found then raise exception 'code_onbekend'; end if;
  if ander.family_id = fam then raise exception 'eigen_gezin'; end if;

  select * into bestaand from public.spel_vriendjes
  where (kind_a = p_member and kind_b = ander.member_id) or (kind_a = ander.member_id and kind_b = p_member);
  if found then
    if bestaand.ok_b then return 'al_vriendjes'; end if;
    if bestaand.kind_b = p_member then
      update public.spel_vriendjes set ok_b = true, goedgekeurd_op = now(), label_b = coalesce(nullif(trim(p_label), ''), label_b)
      where id = bestaand.id;
      return 'vriendjes';
    end if;
    return 'wacht';
  end if;
  if (select count(*) from public.spel_vriendjes where gezin_a = fam and not ok_b) >= 20 then raise exception 'te_veel_open'; end if;
  insert into public.spel_vriendjes (kind_a, kind_b, gezin_a, gezin_b, label_a)
  values (p_member, ander.member_id, fam, ander.family_id, nullif(left(trim(coalesce(p_label, '')), 40), ''));
  return 'gevraagd';
end $$;

create or replace function public.speelvriend_link_maken(p_member uuid)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare fam uuid; t text;
begin
  select family_id into fam from public.family_members where id = p_member and role = 'child';
  if fam is null or not public.is_family_parent(fam) then raise exception 'geen_toegang'; end if;
  if (select count(*) from public.speelvriend_uitnodigingen where family_id = fam and created_at > now() - interval '1 day') >= 20 then
    raise exception 'te_veel_links';
  end if;
  perform public.samen_profiel(p_member); -- speelnaam bestaat, zodat de uitnodiging hem kan tonen
  t := encode(extensions.gen_random_bytes(18), 'base64');
  t := translate(t, '+/=', '-_');
  insert into public.speelvriend_uitnodigingen (family_id, kind_id, token_hash, created_by)
  values (fam, p_member, encode(extensions.digest(t, 'sha256'), 'hex'), auth.uid());
  return t;
end $$;

create or replace function public.speelvriend_info(p_token text)
returns json
language plpgsql stable security definer set search_path = '' as $$
declare u public.speelvriend_uitnodigingen; p public.spel_profielen;
begin
  u := public.speelvriend_zoek(p_token);
  if u.id is null then return null; end if;
  select * into p from public.spel_profielen where member_id = u.kind_id;
  return json_build_object('gezin', (select name from public.families where id = u.family_id),
    'bijnaam_a', p.bijnaam_a, 'bijnaam_b', p.bijnaam_b, 'nummer', p.nummer,
    'betaalt', (select soort = 'volledig' from public.families where id = u.family_id));
end $$;

-- Hoeveel potjes speelden twee gratis kinderen vandaag samen? null = geen grens (minstens één gezin betaalt).
create or replace function public.samen_gratis_vandaag(p_a uuid, p_b uuid)
returns integer
language sql stable security definer set search_path = '' as $$
  select case when public.samen_gratis(p_a) and public.samen_gratis(p_b) then
    (select count(*)::int from public.samen_partijen
     where ((speler_a = p_a and speler_b = p_b) or (speler_a = p_b and speler_b = p_a))
       and created_at > now() - interval '1 day'
       and status not in ('geweigerd', 'ingetrokken', 'verlopen'))
  end;
$$;
revoke all on function public.samen_gratis_vandaag(uuid, uuid) from public, anon, authenticated;
grant execute on function public.samen_gratis_vandaag(uuid, uuid) to service_role;
