-- Community: "Ik ken dit land". Een ouder geeft aan welke landen hij of zij goed kent (ik woon er, ik heb er gewoond,
-- ik kom er vandaan). Zo kan een Nederlander in Spanje vragen over Nederland beantwoorden.
-- * Zolang een ouder niets heeft ingesteld, gebruiken we de verhuisroute van het gezin als voorstel
--   (land van bestemming = "woon er", land van vertrek = "gewoond").
-- * "Kun jij helpen?": vragen zonder antwoord over landen die je kent, met een melding op het startscherm.
-- * Bij een antwoord staat (zonder naam) bijvoorbeeld "woonde in Nederland", maar alleen als je dat zelf hebt ingesteld.

create table public.community_kenners (
  user_id uuid primary key references auth.users (id) on delete cascade,
  landen jsonb not null default '[]'::jsonb, -- [{ "land": "nl", "hoe": "gewoond" }, ...]
  vragen_gezien_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.community_kenners enable row level security;
-- Geen policies: alles via de functies hieronder.

alter table public.gids_berichten add column if not exists kenner text
  check (kenner ~ '^(es|nl|de|gb):(woon|gewoond|geboren)$');

-- Landen die deze ouder kent: ingesteld, of anders het voorstel uit de verhuisroute.
create or replace function public.mijn_landkennis()
returns table (land text, hoe text, voorstel boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare k public.community_kenners%rowtype;
begin
  if not public.is_any_family_parent() then return; end if;
  select * into k from public.community_kenners c where c.user_id = auth.uid();
  if found then
    return query select x->>'land', x->>'hoe', false from jsonb_array_elements(k.landen) x;
    return;
  end if;
  return query
  select distinct on (l.land) l.land, l.hoe, true from (
    select lower(coalesce(v.naar_land, 'ES')) as land, 'woon' as hoe, 1 as volgorde
      from public.verhuisgids v join public.family_members m on m.family_id = v.family_id
     where m.user_id = auth.uid() and m.role in ('owner', 'parent')
    union all
    select lower(coalesce(v.van_land, 'NL')), 'gewoond', 2
      from public.verhuisgids v join public.family_members m on m.family_id = v.family_id
     where m.user_id = auth.uid() and m.role in ('owner', 'parent')
  ) l
  where l.land in ('es', 'nl', 'de', 'gb')
  order by l.land, l.volgorde;
end;
$$;

create or replace function public.zet_landkennis(p_landen jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare schoon jsonb;
begin
  if not public.is_any_family_parent() then raise exception 'Alleen ouders'; end if;
  if jsonb_typeof(coalesce(p_landen, '[]'::jsonb)) <> 'array' then raise exception 'Ongeldige keuze'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('land', x->>'land', 'hoe', x->>'hoe')), '[]'::jsonb) into schoon
  from (select distinct on (x->>'land') x from jsonb_array_elements(coalesce(p_landen, '[]'::jsonb)) x
        where x->>'land' in ('es', 'nl', 'de', 'gb') and x->>'hoe' in ('woon', 'gewoond', 'geboren')) y;
  insert into public.community_kenners (user_id, landen) values (auth.uid(), schoon)
  on conflict (user_id) do update set landen = excluded.landen, updated_at = now();
end;
$$;

-- Vragen zonder antwoord van een ander gezin, per land dat ik ken (laatste 60 dagen, niet van ons gezin).
-- nieuw = gesteld na de laatste keer dat ik keek (eerste keer: de laatste 14 dagen).
create or replace function public.community_hulp_gevraagd()
returns table (land text, aantal int, nieuw int)
language sql stable security definer set search_path = ''
as $$
  select q.land, count(*)::int,
         count(*) filter (where q.created_at > coalesce(
           (select c.vragen_gezien_at from public.community_kenners c where c.user_id = auth.uid()), now() - interval '14 days'))::int
  from public.gids_berichten q
  where q.vraag_id is null and q.status = 'zichtbaar' and q.opgelost_at is null
    and q.created_at > now() - interval '60 days'
    and not public.is_family_adult(q.family_id)
    and q.land in (select k.land from public.mijn_landkennis() k)
    and not exists (select 1 from public.gids_berichten a
                    where a.vraag_id = q.id and a.status = 'zichtbaar' and a.family_id <> q.family_id)
  group by q.land;
$$;

create or replace function public.community_hulp_gezien()
returns void
language sql security definer set search_path = ''
as $$
  insert into public.community_kenners (user_id, landen, vragen_gezien_at)
  select auth.uid(), coalesce((select jsonb_agg(jsonb_build_object('land', k.land, 'hoe', k.hoe)) from public.mijn_landkennis() k), '[]'::jsonb), now()
  where public.is_any_family_parent()
    and not exists (select 1 from public.community_kenners c where c.user_id = auth.uid());
  update public.community_kenners set vragen_gezien_at = now() where user_id = auth.uid();
$$;

-- Vraag of antwoord plaatsen; een antwoord krijgt het label van de schrijver als die dat land zelf heeft ingesteld.
create or replace function public.plaats_community_bericht(p_family_id uuid, p_onderwerp text, p_vraag_id uuid, p_tekst text, p_land text default null)
returns table (id uuid, tekst text, aangepast boolean)
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_tekst text; v_onderwerp text := p_onderwerp; v_land text := coalesce(p_land, 'es'); v_kenner text;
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
    select v_land || ':' || (x->>'hoe') into v_kenner
      from public.community_kenners c, jsonb_array_elements(c.landen) x
     where c.user_id = auth.uid() and x->>'land' = v_land limit 1;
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
  insert into public.gids_berichten (onderwerp, land, vraag_id, family_id, geplaatst_door, tekst, kenner)
  values (v_onderwerp, v_land, p_vraag_id, p_family_id, auth.uid(), left(v_tekst, 1000), v_kenner)
  returning gids_berichten.id into v_id;
  return query select v_id, v_tekst, v_tekst is distinct from trim(p_tekst);
end;
$$;

-- community_berichten krijgt de kolommen kenner en heeft_antwoord (voor "alleen vragen zonder antwoord").
drop function if exists public.community_berichten(text, text, text);
create or replace function public.community_berichten(p_onderwerp text default null, p_taal text default null, p_land text default null)
returns table (id uuid, vraag_id uuid, onderwerp text, tekst text, created_at timestamptz, van_ons boolean, status text,
               mag_terugzetten boolean, taal text, vertaling text, volg_ik boolean, nieuw boolean, opgelost boolean, land text,
               kenner text, heeft_antwoord boolean)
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
         b.land,
         b.kenner,
         b.vraag_id is null and exists (select 1 from public.gids_berichten a
                                        where a.vraag_id = b.id and a.status = 'zichtbaar' and a.family_id <> b.family_id)
  from public.gids_berichten b
  where (p_onderwerp is null or b.onderwerp = p_onderwerp)
    and (p_land is null or b.land = p_land)
    and public.is_any_family_adult()
    and (b.status = 'zichtbaar' or public.is_family_adult(b.family_id))
  order by b.created_at desc
  limit 400;
$$;

revoke execute on function public.mijn_landkennis() from public, anon;
revoke execute on function public.zet_landkennis(jsonb) from public, anon;
revoke execute on function public.community_hulp_gevraagd() from public, anon;
revoke execute on function public.community_hulp_gezien() from public, anon;
revoke execute on function public.plaats_community_bericht(uuid, text, uuid, text, text) from public, anon;
revoke execute on function public.community_berichten(text, text, text) from public, anon;
grant execute on function public.mijn_landkennis() to authenticated;
grant execute on function public.zet_landkennis(jsonb) to authenticated;
grant execute on function public.community_hulp_gevraagd() to authenticated;
grant execute on function public.community_hulp_gezien() to authenticated;
grant execute on function public.plaats_community_bericht(uuid, text, uuid, text, text) to authenticated;
grant execute on function public.community_berichten(text, text, text) to authenticated;
