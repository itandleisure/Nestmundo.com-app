-- Community: vragen van gezinnen per onderwerp in plaats van per stap van de Verhuisgids.
-- Zo staat de community los van de checklist: stappen kunnen veranderen zonder dat vragen zoekraken.
-- stap_id blijft bewaard (bij welke stap de vraag ooit gesteld is), maar is niet meer verplicht.

alter table public.gids_berichten alter column stap_id drop not null;
alter table public.gids_berichten add column onderwerp text not null default 'overig'
  check (onderwerp in ('papieren', 'verhuizen', 'wonen', 'school', 'zorg', 'geld', 'auto', 'taal', 'overig'));

update public.gids_berichten set onderwerp = case
  when stap_id in ('id-geldig', 'nie', 'akten', 'uitschrijven', 'empadronamiento', 'registro-ue', 'digid', 'adres-nl',
                   'paspoort-buitenland', 'gestoria') then 'papieren'
  when stap_id in ('verhuizer', 'opruimen', 'huisdieren', 'abonnementen') then 'verhuizen'
  when stap_id in ('hypotheek', 'verzekeringen', 'buurt') then 'wonen'
  when stap_id in ('school-kiezen', 'leerplicht', 'school-start', 'school-evaluatie') then 'school'
  when stap_id in ('zorg-regelen', 'zorg-stoppen', 'zorg-es', 'medisch') then 'zorg'
  when stap_id in ('svb', 'toeslagen', 'bank-es', 'm-formulier', 'renta') then 'geld'
  when stap_id in ('auto-nl', 'auto-es', 'rijbewijs') then 'auto'
  when stap_id in ('spaans-kinderen', 'nederlands-bijhouden') then 'taal'
  else 'overig' end;
-- Een antwoord hoort altijd bij het onderwerp van zijn vraag.
update public.gids_berichten a set onderwerp = q.onderwerp
  from public.gids_berichten q where a.vraag_id = q.id;
create index gids_berichten_onderwerp_idx on public.gids_berichten (onderwerp, created_at desc);

drop function if exists public.gids_vragen_bij(text, text);
drop function if exists public.gids_vragen_aantallen();
drop function if exists public.plaats_gids_bericht(uuid, text, uuid, text);
drop function if exists public.gids_te_vertalen(text, text);
drop function if exists public.admin_gids_berichten_gemeld();

-- Vragen en antwoorden in één onderwerp (p_onderwerp leeg = alle onderwerpen, nieuwste eerst). Zonder namen.
create or replace function public.community_berichten(p_onderwerp text default null, p_taal text default null)
returns table (id uuid, vraag_id uuid, onderwerp text, tekst text, created_at timestamptz, van_ons boolean, status text,
               mag_terugzetten boolean, taal text, vertaling text)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.vraag_id, b.onderwerp, b.tekst, b.created_at, public.is_family_adult(b.family_id), b.status,
         b.status = 'verborgen' and not b.door_gezin_teruggezet,
         b.taal,
         (select v.tekst from public.gids_bericht_vertalingen v where v.bericht_id = b.id and v.taal = p_taal)
  from public.gids_berichten b
  where (p_onderwerp is null or b.onderwerp = p_onderwerp)
    and public.is_any_family_adult()
    and (b.status = 'zichtbaar' or public.is_family_adult(b.family_id))
  order by b.created_at desc
  limit 400;
$$;

-- Aantal zichtbare vragen per onderwerp.
create or replace function public.community_aantallen()
returns table (onderwerp text, aantal int)
language sql stable security definer set search_path = ''
as $$
  select b.onderwerp, count(*)::int from public.gids_berichten b
  where b.status = 'zichtbaar' and b.vraag_id is null and public.is_any_family_adult()
  group by b.onderwerp;
$$;

-- Vraag (p_vraag_id leeg) of antwoord plaatsen. Geeft de opgeschoonde tekst terug.
create or replace function public.plaats_community_bericht(p_family_id uuid, p_onderwerp text, p_vraag_id uuid, p_tekst text)
returns table (id uuid, tekst text, aangepast boolean)
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_tekst text; v_onderwerp text := p_onderwerp;
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen ouders kunnen vragen stellen en antwoorden'; end if;
  if coalesce(trim(p_tekst), '') = '' then raise exception 'Schrijf eerst je bericht'; end if;
  if char_length(trim(p_tekst)) > 1000 then raise exception 'Een bericht is maximaal 1000 tekens'; end if;
  if p_vraag_id is not null then
    select q.onderwerp into v_onderwerp from public.gids_berichten q
     where q.id = p_vraag_id and q.vraag_id is null and q.status = 'zichtbaar';
    if not found then raise exception 'Deze vraag bestaat niet meer'; end if;
  end if;
  if v_onderwerp is null or v_onderwerp not in ('papieren', 'verhuizen', 'wonen', 'school', 'zorg', 'geld', 'auto', 'taal', 'overig') then
    raise exception 'Kies een onderwerp';
  end if;
  if (select count(*) from public.gids_berichten g
      where g.family_id = p_family_id and g.created_at > now() - interval '1 day') >= 30 then
    raise exception 'Je hebt vandaag al veel berichten geplaatst. Probeer het morgen opnieuw.';
  end if;
  v_tekst := public.gids_tekst_opschonen(p_family_id, p_tekst);
  insert into public.gids_berichten (onderwerp, vraag_id, family_id, geplaatst_door, tekst)
  values (v_onderwerp, p_vraag_id, p_family_id, auth.uid(), left(v_tekst, 1000))
  returning gids_berichten.id into v_id;
  return query select v_id, v_tekst, v_tekst is distinct from trim(p_tekst);
end;
$$;

-- Vertalen (via de serverfunctie vertaal-tips, namens de lezer).
create or replace function public.community_te_vertalen(p_onderwerp text, p_taal text)
returns table (id uuid, tekst text)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.tekst from public.gids_berichten b
  where (p_onderwerp is null or b.onderwerp = p_onderwerp)
    and b.status = 'zichtbaar'
    and public.is_any_family_adult()
    and p_taal ~ '^[a-z]{2}$'
    and (b.taal is null or b.taal <> p_taal)
    and not exists (select 1 from public.gids_bericht_vertalingen v where v.bericht_id = b.id and v.taal = p_taal)
  order by b.created_at desc
  limit 40;
$$;

-- Beheer: verborgen (gemelde) berichten.
create or replace function public.admin_gids_berichten_gemeld()
returns table (
  id uuid, onderwerp text, is_antwoord boolean, tekst text, created_at timestamptz, verborgen_at timestamptz,
  door_gezin_teruggezet boolean, family_name text, meldingen jsonb
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query
  select b.id, b.onderwerp, b.vraag_id is not null, b.tekst, b.created_at, b.verborgen_at, b.door_gezin_teruggezet, fa.name,
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.gids_bericht_meldingen m where m.bericht_id = b.id and m.afgehandeld_at is null), '[]'::jsonb)
  from public.gids_berichten b
  join public.families fa on fa.id = b.family_id
  where b.status = 'verborgen'
  order by b.verborgen_at nulls last;
end;
$$;

revoke execute on function public.community_berichten(text, text) from public, anon;
revoke execute on function public.community_aantallen() from public, anon;
revoke execute on function public.plaats_community_bericht(uuid, text, uuid, text) from public, anon;
revoke execute on function public.community_te_vertalen(text, text) from public, anon;
revoke execute on function public.admin_gids_berichten_gemeld() from public, anon;
grant execute on function public.community_berichten(text, text) to authenticated;
grant execute on function public.community_aantallen() to authenticated;
grant execute on function public.plaats_community_bericht(uuid, text, uuid, text) to authenticated;
grant execute on function public.community_te_vertalen(text, text) to authenticated;
grant execute on function public.admin_gids_berichten_gemeld() to authenticated;
