-- Samen spelen: na een potje mag je de ander één vaste emoticon sturen (duimpje, feestje, klappen, lachen, hand, wauw).
-- Bewust GEEN chat, geen eigen tekst en geen privékanaal: alleen deze zes plaatjes, alleen na afloop van een spel,
-- alleen naar je tegenstander van dat spel. Eén per speler per spel (je kunt hem nog veranderen).
alter table public.samen_partijen
  add column reactie_a text check (reactie_a in ('duim','feest','klap','lach','hand','wauw')),
  add column reactie_b text check (reactie_b in ('duim','feest','klap','lach','hand','wauw'));

-- Mijn partijen: uitnodigingen, lopende spellen en de spellen van de laatste dagen.
create or replace function public.samen_mijn_partijen(p_member uuid)
returns json
language plpgsql volatile security definer set search_path = '' as $$
declare uit json;
begin
  if not public.samen_is_ik(p_member) and not public.can_manage_member(p_member) then raise exception 'geen_toegang'; end if;
  perform public.samen_opruimen(p_member);
  select coalesce(json_agg(x order by x.volgorde, x.updated_at desc), '[]'::json) into uit from (
    select sp.id, sp.spel, sp.groep, sp.status, sp.beurt, sp.winnaar, sp.versie, sp.updated_at,
      case when sp.speler_a = p_member then 0 else 1 end as ik,
      case when sp.speler_a = p_member then sp.punten_a else sp.punten_b end as punten,
      case when sp.speler_a = p_member then sp.reactie_a else sp.reactie_b end as ik_reactie,
      case when sp.speler_a = p_member then sp.reactie_b else sp.reactie_a end as tegen_reactie,
      t.id as tegen_id,
      case when t.family_id = (select family_id from public.family_members where id = p_member) then t.display_name
        else (select case when v.kind_a = p_member then v.label_a else v.label_b end from public.spel_vriendjes v
              where (v.kind_a = p_member and v.kind_b = t.id) or (v.kind_b = p_member and v.kind_a = t.id)) end as tegen_naam,
      case when t.family_id = (select family_id from public.family_members where id = p_member) then t.avatar end as tegen_avatar,
      tp.bijnaam_a as tegen_a, tp.bijnaam_b as tegen_b, tp.nummer as tegen_nummer,
      case when sp.status in ('uitnodiging','bezig') then 0 else 1 end as volgorde
    from public.samen_partijen sp
    join public.family_members t on t.id = case when sp.speler_a = p_member then sp.speler_b else sp.speler_a end
    left join public.spel_profielen tp on tp.member_id = t.id
    where (sp.speler_a = p_member or sp.speler_b = p_member)
      and (sp.status in ('uitnodiging','bezig') or sp.updated_at > now() - interval '3 days')
      and not (sp.status = 'ingetrokken')
    order by volgorde, sp.updated_at desc
    limit 40
  ) x;
  return uit;
end $$;
