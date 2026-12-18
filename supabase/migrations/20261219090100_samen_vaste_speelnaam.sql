-- Vaste speelnaam per kind.
-- Elk kind houdt altijd dezelfde speelnaam (bijv. "Stoere Leeuw 49"), zodat vriendjes het herkennen.
-- Het kind mag de naam één keer zelf kiezen; daarna kan alleen een ouder hem nog veranderen.
-- De naam blijft bestaan uit vaste woorden: geen echte namen naar andere kinderen.
alter table public.spel_profielen add column if not exists bijnaam_gekozen boolean not null default false;

create or replace function public.samen_bijnaam(p_member uuid, p_a text, p_b text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare p public.spel_profielen;
begin
  if not public.can_manage_member(p_member) then raise exception 'geen_toegang'; end if;
  if not (p_a = any (public.samen_bijvoeglijk())) or not (p_b = any (public.samen_dieren())) then
    raise exception 'onbekend_woord';
  end if;
  p := public.samen_profiel(p_member);
  -- Het kind zelf: maar één keer kiezen. Een ouder mag altijd.
  if p.bijnaam_gekozen and public.samen_is_ik(p_member) then raise exception 'al_gekozen'; end if;
  update public.spel_profielen set bijnaam_a = p_a, bijnaam_b = p_b, bijnaam_gekozen = true, updated_at = now()
  where member_id = p_member;
end $$;

create or replace function public.samen_ik(p_member uuid)
returns json
language plpgsql volatile security definer set search_path = '' as $$
declare p public.spel_profielen;
begin
  if not public.can_manage_member(p_member) then raise exception 'geen_toegang'; end if;
  p := public.samen_profiel(p_member);
  if p is null then return null; end if;
  return json_build_object('bijnaam_a', p.bijnaam_a, 'bijnaam_b', p.bijnaam_b, 'nummer', p.nummer,
    'online', p.online, 'openbaar', p.openbaar, 'land', p.land, 'gekozen', p.bijnaam_gekozen);
end $$;

create or replace function public.samen_ouder_overzicht(p_family uuid)
returns json
language plpgsql volatile security definer set search_path = '' as $$
declare uit json;
begin
  if not public.is_family_parent(p_family) then raise exception 'geen_toegang'; end if;
  perform public.samen_profiel(m.id) from public.family_members m where m.family_id = p_family and m.role = 'child';
  select coalesce(json_agg(k order by k.created_at), '[]'::json) into uit from (
    select m.id as member_id, m.display_name, m.avatar, m.age_band, m.created_at,
      p.bijnaam_a, p.bijnaam_b, p.nummer, p.vriendcode, p.online, p.openbaar, p.land, p.bijnaam_gekozen as gekozen,
      (select coalesce(json_agg(json_build_object(
          'id', v.id,
          'label', case when v.kind_a = m.id then v.label_a else v.label_b end,
          'bijnaam_a', vp.bijnaam_a, 'bijnaam_b', vp.bijnaam_b, 'nummer', vp.nummer,
          'gezin', vf.name,
          'status', case when v.ok_b then 'vriendjes' when v.kind_a = m.id then 'wacht_op_ander' else 'wacht_op_jou' end
        ) order by v.ok_b, v.created_at desc), '[]'::json)
        from public.spel_vriendjes v
        join public.spel_profielen vp on vp.member_id = case when v.kind_a = m.id then v.kind_b else v.kind_a end
        join public.families vf on vf.id = vp.family_id
        where v.kind_a = m.id or v.kind_b = m.id) as vriendjes
    from public.family_members m
    join public.spel_profielen p on p.member_id = m.id
    where m.family_id = p_family and m.role = 'child'
  ) k;
  return uit;
end $$;
