-- Community en prikbord per land: Spanje, Nederland, Duitsland en Engeland.
-- In de Community kies je eerst het land waar je vraag over gaat, daarna het onderwerp.
-- Bestaande vragen gingen over Spanje (de proefroute Nederland -> Spanje); antwoorden horen altijd bij het land van hun vraag.

alter table public.gids_berichten add column if not exists land text not null default 'es'
  check (land in ('es', 'nl', 'de', 'gb'));
create index if not exists gids_berichten_land_idx on public.gids_berichten (land, onderwerp, created_at desc);

-- Prikbord: ook Duitsland en Engeland (codes de-... en gb-...).
alter table public.families drop constraint if exists families_prikbord_regio_check;
alter table public.families add constraint families_prikbord_regio_check
  check (prikbord_regio ~ '^(es|nl|it|de|gb)-[a-z0-9-]{2,40}$');
alter table public.prikbord_berichten drop constraint if exists prikbord_berichten_regio_check;
alter table public.prikbord_berichten add constraint prikbord_berichten_regio_check
  check (regio ~ '^(es|nl|it|de|gb)-[a-z0-9-]{2,40}$');

create or replace function public.zet_prikbord_regio(p_family_id uuid, p_regio text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen ouders kunnen de regio kiezen'; end if;
  if p_regio is null or p_regio !~ '^(es|nl|it|de|gb)-[a-z0-9-]{2,40}$' then raise exception 'Kies een regio'; end if;
  update public.families set prikbord_regio = p_regio where id = p_family_id;
end;
$$;

create or replace function public.plaats_prikbord_bericht(
  p_family_id uuid, p_regio text, p_soort text, p_titel text, p_tekst text, p_plaats text, p_toon_naam boolean
)
returns table (id uuid, titel text, tekst text, aangepast boolean)
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_titel text; v_tekst text; v_plaats text;
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen ouders kunnen iets op het prikbord zetten'; end if;
  if p_regio is null or p_regio !~ '^(es|nl|it|de|gb)-[a-z0-9-]{2,40}$' then raise exception 'Kies een regio'; end if;
  if p_soort is null or p_soort not in ('hulp', 'tip', 'samen', 'spullen', 'lenen') then raise exception 'Kies wat voor bericht het is'; end if;
  if coalesce(trim(p_titel), '') = '' then raise exception 'Geef je bericht een korte titel'; end if;
  if char_length(trim(p_titel)) > 80 then raise exception 'De titel is maximaal 80 tekens'; end if;
  if coalesce(trim(p_tekst), '') = '' then raise exception 'Schrijf eerst je bericht'; end if;
  if char_length(trim(p_tekst)) > 1000 then raise exception 'Een bericht is maximaal 1000 tekens'; end if;
  if char_length(trim(coalesce(p_plaats, ''))) > 40 then raise exception 'De plaatsnaam is maximaal 40 tekens'; end if;
  if (select count(*) from public.prikbord_berichten g
      where g.family_id = p_family_id and g.bericht_id is null and g.created_at > now() - interval '1 day') >= 10 then
    raise exception 'Je hebt vandaag al veel berichten geplaatst. Probeer het morgen opnieuw.';
  end if;
  v_titel := public.gids_tekst_opschonen(p_family_id, p_titel);
  v_tekst := public.gids_tekst_opschonen(p_family_id, p_tekst);
  v_plaats := nullif(public.gids_tekst_opschonen(p_family_id, coalesce(p_plaats, '')), '');
  insert into public.prikbord_berichten (regio, soort, titel, tekst, plaats, family_id, geplaatst_door, naam)
  values (p_regio, p_soort, left(v_titel, 80), left(v_tekst, 1000), left(v_plaats, 40), p_family_id, auth.uid(),
          case when p_toon_naam then public.prikbord_voornaam(p_family_id) end)
  returning prikbord_berichten.id into v_id;
  return query select v_id, v_titel, v_tekst,
    v_titel is distinct from trim(p_titel) or v_tekst is distinct from trim(p_tekst)
    or coalesce(v_plaats, '') is distinct from trim(coalesce(p_plaats, ''));
end;
$$;

-- Community: vragen en antwoorden in één land en onderwerp (leeg = alles). p_land komt achteraan zodat oudere
-- versies van de app (zonder land) blijven werken.
drop function if exists public.community_berichten(text, text);
create or replace function public.community_berichten(p_onderwerp text default null, p_taal text default null, p_land text default null)
returns table (id uuid, vraag_id uuid, onderwerp text, tekst text, created_at timestamptz, van_ons boolean, status text,
               mag_terugzetten boolean, taal text, vertaling text, volg_ik boolean, nieuw boolean, opgelost boolean, land text)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.vraag_id, b.onderwerp, b.tekst, b.created_at, public.is_family_adult(b.family_id), b.status,
         b.status = 'verborgen' and not b.door_gezin_teruggezet,
         b.taal,
         (select v.tekst from public.gids_bericht_vertalingen v where v.bericht_id = b.id and v.taal = p_taal),
         b.vraag_id is null and exists (select 1 from public.gids_volgers f where f.user_id = auth.uid() and f.vraag_id = b.id),
         b.vraag_id is not null and b.geplaatst_door is distinct from auth.uid() and exists (
           select 1 from public.gids_volgers f where f.user_id = auth.uid() and f.vraag_id = b.vraag_id and b.created_at > f.gezien_at),
         b.opgelost_at is not null,
         b.land
  from public.gids_berichten b
  where (p_onderwerp is null or b.onderwerp = p_onderwerp)
    and (p_land is null or b.land = p_land)
    and public.is_any_family_adult()
    and (b.status = 'zichtbaar' or public.is_family_adult(b.family_id))
  order by b.created_at desc
  limit 400;
$$;

-- Aantal zichtbare vragen per land en onderwerp.
drop function if exists public.community_aantallen();
create or replace function public.community_aantallen()
returns table (land text, onderwerp text, aantal int)
language sql stable security definer set search_path = ''
as $$
  select b.land, b.onderwerp, count(*)::int from public.gids_berichten b
  where b.status = 'zichtbaar' and b.vraag_id is null and public.is_any_family_adult()
  group by b.land, b.onderwerp;
$$;

drop function if exists public.community_nieuwe_antwoorden(text);
create or replace function public.community_nieuwe_antwoorden(p_taal text default null)
returns table (vraag_id uuid, onderwerp text, vraag text, aantal int, land text)
language sql stable security definer set search_path = ''
as $$
  select q.id, q.onderwerp,
         coalesce((select v.tekst from public.gids_bericht_vertalingen v where v.bericht_id = q.id and v.taal = p_taal), q.tekst),
         count(a.id)::int, q.land
  from public.gids_volgers f
  join public.gids_berichten q on q.id = f.vraag_id and q.status = 'zichtbaar'
  join public.gids_berichten a on a.vraag_id = q.id and a.status = 'zichtbaar'
       and a.created_at > f.gezien_at and a.geplaatst_door is distinct from auth.uid()
  where f.user_id = auth.uid()
  group by q.id, q.onderwerp, q.tekst, q.land
  order by max(a.created_at) desc
  limit 20;
$$;

-- Vraag of antwoord plaatsen. Een vraag krijgt een land (leeg = Spanje, voor oudere versies van de app);
-- een antwoord hoort altijd bij het land van zijn vraag.
drop function if exists public.plaats_community_bericht(uuid, text, uuid, text);
create or replace function public.plaats_community_bericht(p_family_id uuid, p_onderwerp text, p_vraag_id uuid, p_tekst text, p_land text default null)
returns table (id uuid, tekst text, aangepast boolean)
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_tekst text; v_onderwerp text := p_onderwerp; v_land text := coalesce(p_land, 'es');
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen ouders kunnen vragen stellen en antwoorden'; end if;
  if coalesce(trim(p_tekst), '') = '' then raise exception 'Schrijf eerst je bericht'; end if;
  if char_length(trim(p_tekst)) > 1000 then raise exception 'Een bericht is maximaal 1000 tekens'; end if;
  if p_vraag_id is not null then
    select q.onderwerp, q.land into v_onderwerp, v_land from public.gids_berichten q
     where q.id = p_vraag_id and q.vraag_id is null and q.status = 'zichtbaar';
    if not found then raise exception 'Deze vraag bestaat niet meer'; end if;
    if exists (select 1 from public.gids_berichten q where q.id = p_vraag_id and q.opgelost_at is not null) then
      raise exception 'Deze vraag is opgelost en gesloten voor nieuwe antwoorden';
    end if;
  end if;
  if v_onderwerp is null or v_onderwerp not in ('papieren', 'verhuizen', 'wonen', 'school', 'zorg', 'geld', 'auto', 'taal', 'overig') then
    raise exception 'Kies een onderwerp';
  end if;
  if v_land not in ('es', 'nl', 'de', 'gb') then raise exception 'Kies een land'; end if;
  if (select count(*) from public.gids_berichten g
      where g.family_id = p_family_id and g.created_at > now() - interval '1 day') >= 30 then
    raise exception 'Je hebt vandaag al veel berichten geplaatst. Probeer het morgen opnieuw.';
  end if;
  v_tekst := public.gids_tekst_opschonen(p_family_id, p_tekst);
  insert into public.gids_berichten (onderwerp, land, vraag_id, family_id, geplaatst_door, tekst)
  values (v_onderwerp, v_land, p_vraag_id, p_family_id, auth.uid(), left(v_tekst, 1000))
  returning gids_berichten.id into v_id;
  return query select v_id, v_tekst, v_tekst is distinct from trim(p_tekst);
end;
$$;

revoke execute on function public.community_berichten(text, text, text) from public, anon;
revoke execute on function public.community_aantallen() from public, anon;
revoke execute on function public.community_nieuwe_antwoorden(text) from public, anon;
revoke execute on function public.plaats_community_bericht(uuid, text, uuid, text, text) from public, anon;
grant execute on function public.community_berichten(text, text, text) to authenticated;
grant execute on function public.community_aantallen() to authenticated;
grant execute on function public.community_nieuwe_antwoorden(text) to authenticated;
grant execute on function public.plaats_community_bericht(uuid, text, uuid, text, text) to authenticated;
