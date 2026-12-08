-- Vragen van gezinnen bij de stappen van de Verhuisgids.
--
-- * Bij elke stap kunnen ouders een vraag stellen en op vragen antwoorden. Andere gezinnen zien geen naam,
--   alleen "Een gezin" (of "Jullie" bij je eigen berichten).
-- * Bij het plaatsen haalt de database telefoonnummers, e-mailadressen, links en de namen van je eigen
--   gezinsleden en gezin uit de tekst.
-- * Eén melding is genoeg: het bericht verdwijnt meteen. Het gezin mag één keer terugzetten, daarna beslist de beheerder.
-- * Berichten worden vertaald naar de taal van de lezer (serverfunctie vertaal-tips, DeepL); alleen de tekst gaat naar DeepL.

create table public.gids_berichten (
  id uuid primary key default gen_random_uuid(),
  stap_id text not null check (stap_id ~ '^[a-z0-9-]{1,40}$'),
  vraag_id uuid references public.gids_berichten (id) on delete cascade, -- leeg = vraag, anders antwoord op die vraag
  family_id uuid not null references public.families (id) on delete cascade,
  geplaatst_door uuid references auth.users (id) on delete set null,
  tekst text not null check (char_length(tekst) between 1 and 1000),
  taal text check (taal ~ '^[a-z]{2}$'),
  status text not null default 'zichtbaar' check (status in ('zichtbaar', 'verborgen')),
  door_gezin_teruggezet boolean not null default false,
  verborgen_at timestamptz,
  created_at timestamptz not null default now()
);
create index gids_berichten_stap_idx on public.gids_berichten (stap_id, created_at desc);
create index gids_berichten_vraag_idx on public.gids_berichten (vraag_id);
create index gids_berichten_gezin_idx on public.gids_berichten (family_id, created_at desc);

create table public.gids_bericht_vertalingen (
  bericht_id uuid not null references public.gids_berichten (id) on delete cascade,
  taal text not null check (taal ~ '^[a-z]{2}$'),
  tekst text not null check (char_length(tekst) between 1 and 3000),
  created_at timestamptz not null default now(),
  primary key (bericht_id, taal)
);

create table public.gids_bericht_meldingen (
  id uuid primary key default gen_random_uuid(),
  bericht_id uuid not null references public.gids_berichten (id) on delete cascade,
  gemeld_door uuid not null references auth.users (id) on delete cascade,
  reden text not null check (reden in ('persoonsgegevens', 'ongepast', 'reclame', 'anders')),
  toelichting text check (char_length(toelichting) <= 300),
  afgehandeld_at timestamptz,
  created_at timestamptz not null default now(),
  unique (bericht_id, gemeld_door)
);
create index gids_bericht_meldingen_door_idx on public.gids_bericht_meldingen (gemeld_door, created_at desc);

alter table public.gids_berichten enable row level security;
alter table public.gids_bericht_vertalingen enable row level security;
alter table public.gids_bericht_meldingen enable row level security;
-- Geen policies: alles via de functies hieronder.

-- Haalt persoonsgegevens uit een tekst: telefoonnummers, e-mail, links en namen uit het eigen gezin.
create or replace function public.gids_tekst_opschonen(p_family_id uuid, p_tekst text)
returns text
language plpgsql stable security definer set search_path = ''
as $$
declare
  t text := trim(p_tekst);
  naam text;
begin
  t := regexp_replace(t, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[e-mail weggehaald]', 'g');
  t := regexp_replace(t, '(https?://|www\.)\S+', '[link weggehaald]', 'gi');
  -- 9 of meer cijfers, eventueel met +, spaties, streepjes, punten of haakjes ertussen.
  t := regexp_replace(t, '\+?\(?[0-9][0-9 ().-]{7,}[0-9]', '[nummer weggehaald]', 'g');
  for naam in
    select distinct n from (
      select trim(display_name) as n from public.family_members where family_id = p_family_id
      union select trim(name) from public.families where id = p_family_id
    ) x where char_length(n) >= 3
  loop
    t := regexp_replace(t, '\m' || regexp_replace(naam, '([.*+?^${}()|\[\]\\])', '\\\1', 'g') || '\M', '[naam]', 'gi');
  end loop;
  return t;
end;
$$;

-- Alle vragen en antwoorden bij een stap, met vertaling in p_taal als die er is. Zonder namen.
-- Verborgen berichten ziet alleen het gezin dat ze schreef (zodat het kan terugzetten).
create or replace function public.gids_vragen_bij(p_stap_id text, p_taal text default null)
returns table (id uuid, vraag_id uuid, tekst text, created_at timestamptz, van_ons boolean, status text,
               mag_terugzetten boolean, taal text, vertaling text)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.vraag_id, b.tekst, b.created_at, public.is_family_adult(b.family_id), b.status,
         b.status = 'verborgen' and not b.door_gezin_teruggezet,
         b.taal,
         (select v.tekst from public.gids_bericht_vertalingen v where v.bericht_id = b.id and v.taal = p_taal)
  from public.gids_berichten b
  where b.stap_id = p_stap_id
    and public.is_any_family_adult()
    and (b.status = 'zichtbaar' or public.is_family_adult(b.family_id))
  order by b.created_at desc
  limit 300;
$$;

-- Aantal zichtbare vragen per stap (voor de knop bij elke stap).
create or replace function public.gids_vragen_aantallen()
returns table (stap_id text, aantal int)
language sql stable security definer set search_path = ''
as $$
  select b.stap_id, count(*)::int from public.gids_berichten b
  where b.status = 'zichtbaar' and b.vraag_id is null and public.is_any_family_adult()
  group by b.stap_id;
$$;

-- Vraag (p_vraag_id leeg) of antwoord plaatsen. Geeft de opgeschoonde tekst terug.
create or replace function public.plaats_gids_bericht(p_family_id uuid, p_stap_id text, p_vraag_id uuid, p_tekst text)
returns table (id uuid, tekst text, aangepast boolean)
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_tekst text;
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen ouders kunnen vragen stellen en antwoorden'; end if;
  if p_stap_id !~ '^[a-z0-9-]{1,40}$' then raise exception 'Onbekende stap'; end if;
  if coalesce(trim(p_tekst), '') = '' then raise exception 'Schrijf eerst je bericht'; end if;
  if char_length(trim(p_tekst)) > 1000 then raise exception 'Een bericht is maximaal 1000 tekens'; end if;
  if p_vraag_id is not null and not exists (
    select 1 from public.gids_berichten q
    where q.id = p_vraag_id and q.vraag_id is null and q.stap_id = p_stap_id and q.status = 'zichtbaar'
  ) then raise exception 'Deze vraag bestaat niet meer'; end if;
  if (select count(*) from public.gids_berichten g
      where g.family_id = p_family_id and g.created_at > now() - interval '1 day') >= 30 then
    raise exception 'Je hebt vandaag al veel berichten geplaatst. Probeer het morgen opnieuw.';
  end if;
  v_tekst := public.gids_tekst_opschonen(p_family_id, p_tekst);
  insert into public.gids_berichten (stap_id, vraag_id, family_id, geplaatst_door, tekst)
  values (p_stap_id, p_vraag_id, p_family_id, auth.uid(), left(v_tekst, 1000))
  returning gids_berichten.id into v_id;
  return query select v_id, v_tekst, v_tekst is distinct from trim(p_tekst);
end;
$$;

create or replace function public.verwijder_gids_bericht(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_family uuid;
begin
  select family_id into v_family from public.gids_berichten where id = p_id;
  if not found then raise exception 'Bericht niet gevonden'; end if;
  if not (public.is_family_adult(v_family) or public.is_platform_admin()) then raise exception 'Geen toegang'; end if;
  delete from public.gids_berichten where id = p_id;
end;
$$;

-- Melden: één melding is genoeg, het bericht verdwijnt meteen.
create or replace function public.meld_gids_bericht(p_id uuid, p_reden text, p_toelichting text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_any_family_adult() then raise exception 'Alleen ouders kunnen een bericht melden'; end if;
  if not exists (select 1 from public.gids_berichten where id = p_id) then raise exception 'Bericht niet gevonden'; end if;
  if (select count(*) from public.gids_bericht_meldingen
      where gemeld_door = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Je hebt vandaag al veel berichten gemeld. Neem contact op via Hulp en vragen.';
  end if;
  insert into public.gids_bericht_meldingen (bericht_id, gemeld_door, reden, toelichting)
  values (p_id, auth.uid(), p_reden, nullif(trim(coalesce(p_toelichting, '')), ''))
  on conflict (bericht_id, gemeld_door) do update
    set reden = excluded.reden, toelichting = excluded.toelichting, created_at = now(), afgehandeld_at = null;
  update public.gids_berichten set status = 'verborgen', verborgen_at = now()
   where id = p_id and status = 'zichtbaar';
end;
$$;

-- Terugzetten: het gezin één keer, daarna alleen de beheerder.
create or replace function public.zet_gids_bericht_terug(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare r public.gids_berichten%rowtype;
begin
  select * into r from public.gids_berichten where id = p_id;
  if not found then raise exception 'Bericht niet gevonden'; end if;
  if public.is_platform_admin() then
    null;
  elsif public.is_family_adult(r.family_id) then
    if r.door_gezin_teruggezet then
      raise exception 'Dit bericht is opnieuw gemeld. Een beheerder van Nestmundo bekijkt het.';
    end if;
  else
    raise exception 'Geen toegang';
  end if;
  update public.gids_berichten
     set status = 'zichtbaar', verborgen_at = null,
         door_gezin_teruggezet = door_gezin_teruggezet or not public.is_platform_admin()
   where id = p_id;
  update public.gids_bericht_meldingen set afgehandeld_at = now() where bericht_id = p_id and afgehandeld_at is null;
end;
$$;

-- Beheer: verborgen (gemelde) berichten.
create or replace function public.admin_gids_berichten_gemeld()
returns table (
  id uuid, stap_id text, is_antwoord boolean, tekst text, created_at timestamptz, verborgen_at timestamptz,
  door_gezin_teruggezet boolean, family_name text, meldingen jsonb
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query
  select b.id, b.stap_id, b.vraag_id is not null, b.tekst, b.created_at, b.verborgen_at, b.door_gezin_teruggezet, fa.name,
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.gids_bericht_meldingen m where m.bericht_id = b.id and m.afgehandeld_at is null), '[]'::jsonb)
  from public.gids_berichten b
  join public.families fa on fa.id = b.family_id
  where b.status = 'verborgen'
  order by b.verborgen_at nulls last;
end;
$$;

-- Vertalen (via de serverfunctie vertaal-tips, namens de lezer).
create or replace function public.gids_te_vertalen(p_stap_id text, p_taal text)
returns table (id uuid, tekst text)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.tekst from public.gids_berichten b
  where b.stap_id = p_stap_id
    and b.status = 'zichtbaar'
    and public.is_any_family_adult()
    and p_taal ~ '^[a-z]{2}$'
    and (b.taal is null or b.taal <> p_taal)
    and not exists (select 1 from public.gids_bericht_vertalingen v where v.bericht_id = b.id and v.taal = p_taal)
  order by b.created_at desc
  limit 40;
$$;

-- Vertalingen bewaren (alleen de serverfunctie, met de service-sleutel).
create or replace function public.bewaar_gids_vertalingen(p_items jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare it jsonb;
begin
  for it in select * from jsonb_array_elements(p_items) loop
    update public.gids_berichten set taal = lower(it->>'bron')
     where id = (it->>'id')::uuid and taal is null and lower(it->>'bron') ~ '^[a-z]{2}$';
    if lower(it->>'bron') is distinct from lower(it->>'taal') then
      insert into public.gids_bericht_vertalingen (bericht_id, taal, tekst)
      values ((it->>'id')::uuid, lower(it->>'taal'), left(it->>'tekst', 3000))
      on conflict (bericht_id, taal) do nothing;
    end if;
  end loop;
end;
$$;

revoke execute on function public.gids_tekst_opschonen(uuid, text) from public, anon, authenticated;
revoke execute on function public.gids_vragen_bij(text, text) from public, anon;
revoke execute on function public.gids_vragen_aantallen() from public, anon;
revoke execute on function public.plaats_gids_bericht(uuid, text, uuid, text) from public, anon;
revoke execute on function public.verwijder_gids_bericht(uuid) from public, anon;
revoke execute on function public.meld_gids_bericht(uuid, text, text) from public, anon;
revoke execute on function public.zet_gids_bericht_terug(uuid) from public, anon;
revoke execute on function public.admin_gids_berichten_gemeld() from public, anon;
revoke execute on function public.gids_te_vertalen(text, text) from public, anon;
revoke execute on function public.bewaar_gids_vertalingen(jsonb) from public, anon, authenticated;
grant execute on function public.gids_vragen_bij(text, text) to authenticated;
grant execute on function public.gids_vragen_aantallen() to authenticated;
grant execute on function public.plaats_gids_bericht(uuid, text, uuid, text) to authenticated;
grant execute on function public.verwijder_gids_bericht(uuid) to authenticated;
grant execute on function public.meld_gids_bericht(uuid, text, text) to authenticated;
grant execute on function public.zet_gids_bericht_terug(uuid) to authenticated;
grant execute on function public.admin_gids_berichten_gemeld() to authenticated;
grant execute on function public.gids_te_vertalen(text, text) to authenticated;
grant execute on function public.bewaar_gids_vertalingen(jsonb) to service_role;
