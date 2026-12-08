-- Community: wie een vraag stelde, kan hem als opgelost markeren. Daarna kan niemand meer antwoorden
-- (dus ook geen nieuwe meldingen voor volgers). Het gezin kan de vraag weer openen.

alter table public.gids_berichten add column if not exists opgelost_at timestamptz;

create or replace function public.zet_vraag_opgelost(p_vraag_id uuid, p_opgelost boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_family uuid;
begin
  select q.family_id into v_family from public.gids_berichten q where q.id = p_vraag_id and q.vraag_id is null;
  if not found then raise exception 'Vraag niet gevonden'; end if;
  if not public.is_family_adult(v_family) then raise exception 'Alleen het gezin dat de vraag stelde kan dit aanpassen'; end if;
  update public.gids_berichten
     set opgelost_at = case when p_opgelost then coalesce(opgelost_at, now()) else null end
   where id = p_vraag_id;
end;
$$;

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
    if exists (select 1 from public.gids_berichten q where q.id = p_vraag_id and q.opgelost_at is not null) then
      raise exception 'Deze vraag is opgelost en gesloten voor nieuwe antwoorden';
    end if;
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

drop function if exists public.community_berichten(text, text);
create or replace function public.community_berichten(p_onderwerp text default null, p_taal text default null)
returns table (id uuid, vraag_id uuid, onderwerp text, tekst text, created_at timestamptz, van_ons boolean, status text,
               mag_terugzetten boolean, taal text, vertaling text, volg_ik boolean, nieuw boolean, opgelost boolean)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.vraag_id, b.onderwerp, b.tekst, b.created_at, public.is_family_adult(b.family_id), b.status,
         b.status = 'verborgen' and not b.door_gezin_teruggezet,
         b.taal,
         (select v.tekst from public.gids_bericht_vertalingen v where v.bericht_id = b.id and v.taal = p_taal),
         b.vraag_id is null and exists (select 1 from public.gids_volgers f where f.user_id = auth.uid() and f.vraag_id = b.id),
         b.vraag_id is not null and b.geplaatst_door is distinct from auth.uid() and exists (
           select 1 from public.gids_volgers f where f.user_id = auth.uid() and f.vraag_id = b.vraag_id and b.created_at > f.gezien_at),
         b.opgelost_at is not null
  from public.gids_berichten b
  where (p_onderwerp is null or b.onderwerp = p_onderwerp)
    and public.is_any_family_adult()
    and (b.status = 'zichtbaar' or public.is_family_adult(b.family_id))
  order by b.created_at desc
  limit 400;
$$;

revoke execute on function public.zet_vraag_opgelost(uuid, boolean) from public, anon;
revoke execute on function public.plaats_community_bericht(uuid, text, uuid, text) from public, anon;
revoke execute on function public.community_berichten(text, text) from public, anon;
grant execute on function public.zet_vraag_opgelost(uuid, boolean) to authenticated;
grant execute on function public.plaats_community_bericht(uuid, text, uuid, text) to authenticated;
grant execute on function public.community_berichten(text, text) to authenticated;
