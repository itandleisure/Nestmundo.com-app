-- Ouders kiezen per kind de vorm van de beloning, in plaats van dat de leeftijd het vastzet:
-- leeg = volgens de leeftijdsgroep (standaard), 'muntjes' (muntjes tellen, geen bedragen),
-- 'euros' (euro's met centen) of 'speeltijd' (klusjes leveren alleen speeltijd op, geen zakgeld).

alter table public.zakgeld
  add column vorm text check (vorm in ('muntjes', 'euros', 'speeltijd'));

create or replace function public.zakgeld_erbij(p_member_id uuid, p_cent int, p_soort text, p_omschrijving text,
                                                p_melding uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  z public.zakgeld;
  v_sparen int := 0;
  v_geven int := 0;
begin
  if p_cent <= 0 then return; end if;
  select * into m from public.family_members where id = p_member_id;
  select * into z from public.zakgeld where member_id = p_member_id;
  if m.age_band = '10-12' and z.member_id is not null and coalesce(z.vorm, 'euros') = 'euros' then
    v_sparen := floor(p_cent * z.deel_sparen / 100.0);
    v_geven := floor(p_cent * z.deel_geven / 100.0);
  end if;
  if p_cent - v_sparen - v_geven > 0 then
    insert into public.zakgeld_boekingen (member_id, family_id, pot, bedrag_cent, soort, omschrijving, klus_melding_id, created_by)
    values (p_member_id, m.family_id, 'uitgeven', p_cent - v_sparen - v_geven, p_soort, p_omschrijving, p_melding, auth.uid());
  end if;
  if v_sparen > 0 then
    insert into public.zakgeld_boekingen (member_id, family_id, pot, bedrag_cent, soort, omschrijving, klus_melding_id, created_by)
    values (p_member_id, m.family_id, 'sparen', v_sparen, p_soort, p_omschrijving, p_melding, auth.uid());
  end if;
  if v_geven > 0 then
    insert into public.zakgeld_boekingen (member_id, family_id, pot, bedrag_cent, soort, omschrijving, klus_melding_id, created_by)
    values (p_member_id, m.family_id, 'geven', v_geven, p_soort, p_omschrijving, p_melding, auth.uid());
  end if;
end;
$$;

create or replace function public.klus_beoordelen(p_melding_id uuid, p_goed boolean, p_bericht text default null,
                                                  p_bedrag_cent int default null, p_minuten int default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  km public.klus_meldingen;
  k public.klusjes;
  v_cent int;
  v_min int;
begin
  select * into km from public.klus_meldingen where id = p_melding_id for update;
  if km.id is null or not public.is_family_parent(km.family_id) then
    raise exception 'alleen ouders kunnen klusjes goedkeuren';
  end if;
  if km.status <> 'wacht' then
    raise exception 'dit klusje is al bekeken';
  end if;
  select * into k from public.klusjes where id = km.klus_id;
  if not p_goed then
    update public.klus_meldingen
       set status = 'opnieuw', bericht = nullif(trim(left(coalesce(p_bericht, ''), 200)), ''),
           beoordeeld_door = auth.uid(), beoordeeld_at = now()
     where id = km.id;
    return jsonb_build_object('status', 'opnieuw');
  end if;
  v_cent := coalesce(p_bedrag_cent, k.bedrag_cent);
  -- Ouders kozen "alleen speeltijd" voor dit kind: geen zakgeld.
  if (select vorm from public.zakgeld where member_id = km.member_id) = 'speeltijd' then
    v_cent := 0;
  end if;
  v_min := coalesce(p_minuten, k.minuten);
  if v_cent not between 0 and 2000 or v_min not between 0 and 60 then
    raise exception 'ongeldige beloning';
  end if;
  if v_cent > 0 then
    perform public.zakgeld_erbij(km.member_id, v_cent, 'klus', left(k.titel, 80), km.id);
  end if;
  if v_min > 0 then
    insert into public.playtime_bonus (member_id, day, minutes, reason, created_by)
    values (km.member_id, public.family_today(km.family_id), v_min, 'klusje', auth.uid());
  end if;
  update public.klus_meldingen
     set status = 'goed', bedrag_cent = v_cent, minuten = v_min,
         bericht = nullif(trim(left(coalesce(p_bericht, ''), 200)), ''),
         beoordeeld_door = auth.uid(), beoordeeld_at = now()
   where id = km.id;
  if k.eenmalig then
    update public.klusjes set actief = false where id = k.id;
  end if;
  return jsonb_build_object('status', 'goed', 'bedrag_cent', v_cent, 'minuten', v_min);
end;
$$;

create or replace function public.zakgeld_status(p_member_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  z public.zakgeld;
  potjes jsonb;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  perform public.zakgeld_bijwerken(p_member_id);
  select * into z from public.zakgeld where member_id = p_member_id;
  potjes := public.zakgeld_potjes(p_member_id);
  return jsonb_build_object(
    'actief', z.member_id is not null or exists (select 1 from public.zakgeld_boekingen where member_id = p_member_id),
    'potjes', potjes,
    'totaal', (potjes ->> 'uitgeven')::int + (potjes ->> 'sparen')::int + (potjes ->> 'geven')::int,
    'vorm', z.vorm,
    'week_cent', coalesce(z.week_cent, 0),
    'weekdag', coalesce(z.weekdag, 6),
    'deel_sparen', coalesce(z.deel_sparen, 0),
    'deel_geven', coalesce(z.deel_geven, 0),
    'doel', case when z.doel_cent is null then null
                 else jsonb_build_object('naam', z.doel_naam, 'picto', z.doel_picto, 'cent', z.doel_cent) end,
    'boekingen', coalesce((select jsonb_agg(b order by b.created_at desc, b.id desc) from (
        select id, pot, bedrag_cent, soort, omschrijving, created_at
          from public.zakgeld_boekingen where member_id = p_member_id
         order by created_at desc, id desc limit 30) b), '[]'::jsonb)
  );
end;
$$;

-- Vorm van de beloning instellen (ouder). Leeg = volgens leeftijd.
create or replace function public.zakgeld_vorm(p_member_id uuid, p_vorm text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
begin
  select * into m from public.family_members where id = p_member_id and role = 'child';
  if m.id is null or not public.is_family_parent(m.family_id) then
    raise exception 'alleen ouders kunnen dit instellen';
  end if;
  if p_vorm is not null and p_vorm not in ('muntjes', 'euros', 'speeltijd') then
    raise exception 'ongeldige keuze';
  end if;
  insert into public.zakgeld (member_id, family_id) values (p_member_id, m.family_id) on conflict do nothing;
  update public.zakgeld set vorm = p_vorm, updated_at = now() where member_id = p_member_id;
  return public.zakgeld_status(p_member_id);
end;
$$;

revoke execute on function public.zakgeld_erbij(uuid, int, text, text, uuid) from public, anon, authenticated;
revoke execute on function public.zakgeld_vorm(uuid, text) from public, anon;
grant execute on function public.zakgeld_vorm(uuid, text) to authenticated;
