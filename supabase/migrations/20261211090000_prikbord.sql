-- Prikbord voor ouders: een hulpvraag, een tip, samen iets doen, spullen te geef of te koop, of iets lenen.
-- Voor nu één prikbord per land (regio 'es-spanje' en 'nl-nederland', zie src/lib/prikbord.ts). Komen er veel berichten,
-- dan kan de app later per streek opsplitsen: de kolom regio kent de vorm "land-naam" al.
--
-- Privacy voorop:
-- * Alleen ouders zien het prikbord (geen kinderen, geen opa/oma). Alles gaat via de functies hieronder.
-- * Je kiest zelf of anderen je voornaam zien; anders staat er "Een gezin". Achternaam en gezinsnaam nooit.
-- * In openbare berichten en reacties haalt de database telefoonnummers, e-mailadressen, links en de namen uit
--   je eigen gezin weg (zelfde regels als de Community).
-- * Je nummer delen kan alleen met een privéreactie: die ziet alleen het gezin dat het bericht plaatste (en jij).
--   Wie het bericht plaatste kan privé terugschrijven aan één gezin. Zo bepaal jij wie je nummer ziet.
-- * Privéreacties gaan nooit naar de vertaaldienst.
-- * Eén melding is genoeg: het bericht verdwijnt meteen. Het gezin mag één keer terugzetten, daarna beslist de beheerder.
-- * Een bericht verloopt na 60 dagen. Wie het plaatste kan het op "geregeld" zetten.

alter table public.families add column if not exists prikbord_regio text
  check (prikbord_regio ~ '^(es|nl|it)-[a-z0-9-]{2,40}$');

create table public.prikbord_berichten (
  id uuid primary key default gen_random_uuid(),
  bericht_id uuid references public.prikbord_berichten (id) on delete cascade, -- leeg = bericht, anders reactie op dat bericht
  regio text not null check (regio ~ '^(es|nl|it)-[a-z0-9-]{2,40}$'),
  soort text check (soort in ('hulp', 'tip', 'samen', 'spullen', 'lenen')),
  titel text check (char_length(titel) between 1 and 80),
  tekst text not null check (char_length(tekst) between 1 and 1000),
  plaats text check (char_length(plaats) <= 40),
  family_id uuid not null references public.families (id) on delete cascade,
  geplaatst_door uuid references auth.users (id) on delete set null,
  naam text check (char_length(naam) <= 40), -- leeg = "Een gezin"
  prive_voor uuid references public.families (id) on delete cascade, -- alleen bij privéreacties
  taal text check (taal ~ '^[a-z]{2}$'),
  status text not null default 'zichtbaar' check (status in ('zichtbaar', 'verborgen')),
  door_gezin_teruggezet boolean not null default false,
  verborgen_at timestamptz,
  geregeld_at timestamptz,
  verloopt_at timestamptz not null default now() + interval '60 days',
  created_at timestamptz not null default now(),
  check ((bericht_id is null) = (soort is not null and titel is not null)),
  check (bericht_id is not null or prive_voor is null)
);
create index prikbord_berichten_regio_idx on public.prikbord_berichten (regio, created_at desc) where bericht_id is null;
create index prikbord_berichten_bericht_idx on public.prikbord_berichten (bericht_id);
create index prikbord_berichten_gezin_idx on public.prikbord_berichten (family_id, created_at desc);
create index prikbord_berichten_prive_idx on public.prikbord_berichten (prive_voor) where prive_voor is not null;

create table public.prikbord_vertalingen (
  bericht_id uuid not null references public.prikbord_berichten (id) on delete cascade,
  taal text not null check (taal ~ '^[a-z]{2}$'),
  titel text check (char_length(titel) <= 300),
  tekst text not null check (char_length(tekst) between 1 and 3000),
  created_at timestamptz not null default now(),
  primary key (bericht_id, taal)
);

create table public.prikbord_meldingen (
  id uuid primary key default gen_random_uuid(),
  bericht_id uuid not null references public.prikbord_berichten (id) on delete cascade,
  gemeld_door uuid not null references auth.users (id) on delete cascade,
  reden text not null check (reden in ('persoonsgegevens', 'ongepast', 'reclame', 'anders')),
  toelichting text check (char_length(toelichting) <= 300),
  afgehandeld_at timestamptz,
  created_at timestamptz not null default now(),
  unique (bericht_id, gemeld_door)
);
create index prikbord_meldingen_door_idx on public.prikbord_meldingen (gemeld_door, created_at desc);

-- Wanneer keek deze ouder voor het laatst op het prikbord (voor "nieuwe reacties" op het startscherm).
create table public.prikbord_gezien (
  user_id uuid primary key references auth.users (id) on delete cascade,
  gezien_at timestamptz not null default now()
);

alter table public.prikbord_berichten enable row level security;
alter table public.prikbord_vertalingen enable row level security;
alter table public.prikbord_meldingen enable row level security;
alter table public.prikbord_gezien enable row level security;
-- Geen policies: alles via de functies hieronder.

create or replace function public.is_any_family_parent()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.family_members where user_id = auth.uid() and role in ('owner', 'parent'));
$$;

-- Mag deze ouder dit bericht of deze reactie zien?
create or replace function public.prikbord_mag_zien(b public.prikbord_berichten)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_any_family_parent() and (
    public.is_family_adult(b.family_id)
    or (b.status = 'zichtbaar'
        and (b.prive_voor is null or public.is_family_adult(b.prive_voor))
        and (b.bericht_id is not null or b.verloopt_at > now()))
  );
$$;

-- Regio van het gezin (standaard bij het openen van het prikbord).
create or replace function public.prikbord_mijn_regio(p_family_id uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select f.prikbord_regio from public.families f where f.id = p_family_id and public.is_family_parent(p_family_id);
$$;

create or replace function public.zet_prikbord_regio(p_family_id uuid, p_regio text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen ouders kunnen de regio kiezen'; end if;
  if p_regio is null or p_regio !~ '^(es|nl|it)-[a-z0-9-]{2,40}$' then raise exception 'Kies een regio'; end if;
  update public.families set prikbord_regio = p_regio where id = p_family_id;
end;
$$;

-- Berichten in een regio met hun reacties, nieuwste berichten eerst. Met vertaling in p_taal als die er is.
-- Verborgen of verlopen berichten ziet alleen het gezin dat ze schreef.
create or replace function public.prikbord_berichten(p_regio text, p_taal text default null)
returns table (
  id uuid, bericht_id uuid, soort text, titel text, tekst text, plaats text, naam text, created_at timestamptz,
  van_ons boolean, prive boolean, prive_aan_ons boolean, status text, mag_terugzetten boolean, geregeld boolean, verlopen boolean,
  taal text, vertaling_titel text, vertaling_tekst text, nieuw boolean
)
language sql stable security definer set search_path = ''
as $$
  with gezien as (
    select coalesce((select g.gezien_at from public.prikbord_gezien g where g.user_id = auth.uid()), '-infinity'::timestamptz) as t
  ), berichten as (
    select b.* from public.prikbord_berichten b
    where b.regio = p_regio and b.bericht_id is null and public.prikbord_mag_zien(b)
    order by b.created_at desc
    limit 300
  ), alles as (
    select * from berichten
    union all
    select r.* from public.prikbord_berichten r
    where r.bericht_id in (select berichten.id from berichten) and public.prikbord_mag_zien(r)
  )
  select a.id, a.bericht_id, a.soort, a.titel, a.tekst, a.plaats, a.naam, a.created_at,
         public.is_family_adult(a.family_id),
         a.prive_voor is not null,
         a.prive_voor is not null and public.is_family_adult(a.prive_voor),
         a.status,
         a.status = 'verborgen' and not a.door_gezin_teruggezet,
         a.geregeld_at is not null,
         a.bericht_id is null and a.verloopt_at <= now(),
         a.taal,
         v.titel, v.tekst,
         a.bericht_id is not null and not public.is_family_adult(a.family_id) and a.created_at > (select t from gezien)
           and (a.prive_voor is not null
                or exists (select 1 from public.prikbord_berichten p where p.id = a.bericht_id and public.is_family_adult(p.family_id)))
  from alles a
  left join public.prikbord_vertalingen v on v.bericht_id = a.id and v.taal = p_taal and a.prive_voor is null
  order by a.created_at desc;
$$;

-- Voornaam van de ouder die nu schrijft (eerste woord), of leeg.
create or replace function public.prikbord_voornaam(p_family_id uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select nullif(left(split_part(trim(m.display_name), ' ', 1), 40), '')
  from public.family_members m where m.family_id = p_family_id and m.user_id = auth.uid() limit 1;
$$;

-- Bericht plaatsen. Geeft de opgeschoonde titel en tekst terug.
create or replace function public.plaats_prikbord_bericht(
  p_family_id uuid, p_regio text, p_soort text, p_titel text, p_tekst text, p_plaats text, p_toon_naam boolean
)
returns table (id uuid, titel text, tekst text, aangepast boolean)
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_titel text; v_tekst text; v_plaats text;
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen ouders kunnen iets op het prikbord zetten'; end if;
  if p_regio is null or p_regio !~ '^(es|nl|it)-[a-z0-9-]{2,40}$' then raise exception 'Kies een regio'; end if;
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

-- Reactie plaatsen. Openbaar (opgeschoond) of privé:
-- * Een ander gezin schrijft privé aan het gezin van het bericht.
-- * Het gezin van het bericht schrijft privé terug aan het gezin van p_aan_reactie.
create or replace function public.plaats_prikbord_reactie(
  p_family_id uuid, p_bericht_id uuid, p_tekst text, p_prive boolean, p_aan_reactie uuid, p_toon_naam boolean
)
returns table (id uuid, tekst text, aangepast boolean)
language plpgsql security definer set search_path = ''
as $$
declare b public.prikbord_berichten%rowtype; v_id uuid; v_tekst text; v_voor uuid;
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen ouders kunnen reageren'; end if;
  if coalesce(trim(p_tekst), '') = '' then raise exception 'Schrijf eerst je reactie'; end if;
  if char_length(trim(p_tekst)) > 1000 then raise exception 'Een reactie is maximaal 1000 tekens'; end if;
  select * into b from public.prikbord_berichten x where x.id = p_bericht_id and x.bericht_id is null;
  if not found or b.status <> 'zichtbaar' or b.verloopt_at <= now() then raise exception 'Dit bericht staat niet meer op het prikbord'; end if;
  if b.geregeld_at is not null then raise exception 'Dit bericht is al geregeld. Reageren kan niet meer.'; end if;
  if (select count(*) from public.prikbord_berichten g
      where g.family_id = p_family_id and g.bericht_id is not null and g.created_at > now() - interval '1 day') >= 40 then
    raise exception 'Je hebt vandaag al veel reacties geplaatst. Probeer het morgen opnieuw.';
  end if;
  if p_prive then
    if b.family_id = p_family_id then
      select r.family_id into v_voor from public.prikbord_berichten r
       where r.id = p_aan_reactie and r.bericht_id = p_bericht_id and r.family_id <> p_family_id and r.status = 'zichtbaar';
      if v_voor is null then raise exception 'Kies de reactie waarop je privé wilt antwoorden'; end if;
    else
      v_voor := b.family_id;
    end if;
    v_tekst := trim(p_tekst); -- privé: hier mag je juist je nummer delen
  else
    v_tekst := public.gids_tekst_opschonen(p_family_id, p_tekst);
  end if;
  insert into public.prikbord_berichten (bericht_id, regio, tekst, family_id, geplaatst_door, naam, prive_voor)
  values (p_bericht_id, b.regio, left(v_tekst, 1000), p_family_id, auth.uid(),
          case when p_toon_naam then public.prikbord_voornaam(p_family_id) end, v_voor)
  returning prikbord_berichten.id into v_id;
  return query select v_id, v_tekst, v_tekst is distinct from trim(p_tekst);
end;
$$;

create or replace function public.verwijder_prikbord_bericht(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_family uuid;
begin
  select family_id into v_family from public.prikbord_berichten where id = p_id;
  if not found then raise exception 'Bericht niet gevonden'; end if;
  if not ((public.is_family_parent(v_family)) or public.is_platform_admin()) then raise exception 'Geen toegang'; end if;
  delete from public.prikbord_berichten where id = p_id;
end;
$$;

create or replace function public.zet_prikbord_geregeld(p_id uuid, p_geregeld boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_family uuid;
begin
  select family_id into v_family from public.prikbord_berichten where id = p_id and bericht_id is null;
  if not found then raise exception 'Bericht niet gevonden'; end if;
  if not public.is_family_parent(v_family) then raise exception 'Alleen het gezin dat het bericht plaatste kan dit aanpassen'; end if;
  update public.prikbord_berichten
     set geregeld_at = case when p_geregeld then coalesce(geregeld_at, now()) else null end
   where id = p_id;
end;
$$;

-- Nog 60 dagen laten staan (voor een verlopen of bijna verlopen bericht).
create or replace function public.verleng_prikbord_bericht(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_family uuid;
begin
  select family_id into v_family from public.prikbord_berichten where id = p_id and bericht_id is null;
  if not found then raise exception 'Bericht niet gevonden'; end if;
  if not public.is_family_parent(v_family) then raise exception 'Geen toegang'; end if;
  update public.prikbord_berichten set verloopt_at = now() + interval '60 days' where id = p_id;
end;
$$;

-- Melden: één melding is genoeg, het bericht verdwijnt meteen.
create or replace function public.meld_prikbord_bericht(p_id uuid, p_reden text, p_toelichting text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare b public.prikbord_berichten%rowtype;
begin
  select * into b from public.prikbord_berichten where id = p_id;
  if not found or not public.prikbord_mag_zien(b) then raise exception 'Bericht niet gevonden'; end if;
  if (select count(*) from public.prikbord_meldingen
      where gemeld_door = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Je hebt vandaag al veel berichten gemeld. Neem contact op via Hulp en vragen.';
  end if;
  insert into public.prikbord_meldingen (bericht_id, gemeld_door, reden, toelichting)
  values (p_id, auth.uid(), p_reden, nullif(trim(coalesce(p_toelichting, '')), ''))
  on conflict (bericht_id, gemeld_door) do update
    set reden = excluded.reden, toelichting = excluded.toelichting, created_at = now(), afgehandeld_at = null;
  update public.prikbord_berichten set status = 'verborgen', verborgen_at = now()
   where id = p_id and status = 'zichtbaar';
end;
$$;

-- Terugzetten: het gezin één keer, daarna alleen de beheerder.
create or replace function public.zet_prikbord_bericht_terug(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare r public.prikbord_berichten%rowtype;
begin
  select * into r from public.prikbord_berichten where id = p_id;
  if not found then raise exception 'Bericht niet gevonden'; end if;
  if public.is_platform_admin() then
    null;
  elsif public.is_family_parent(r.family_id) then
    if r.door_gezin_teruggezet then
      raise exception 'Dit bericht is opnieuw gemeld. Een beheerder van Nestmundo bekijkt het.';
    end if;
  else
    raise exception 'Geen toegang';
  end if;
  update public.prikbord_berichten
     set status = 'zichtbaar', verborgen_at = null,
         door_gezin_teruggezet = door_gezin_teruggezet or not public.is_platform_admin()
   where id = p_id;
  update public.prikbord_meldingen set afgehandeld_at = now() where bericht_id = p_id and afgehandeld_at is null;
end;
$$;

-- Nieuwe reacties op berichten van ons gezin, of privé aan ons, sinds de laatste keer kijken.
create or replace function public.prikbord_nieuw()
returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int from public.prikbord_berichten r
  join public.prikbord_berichten p on p.id = r.bericht_id
  where public.is_any_family_parent()
    and r.status = 'zichtbaar'
    and not public.is_family_adult(r.family_id)
    and ((r.prive_voor is null and public.is_family_adult(p.family_id)) or (r.prive_voor is not null and public.is_family_adult(r.prive_voor)))
    and r.created_at > coalesce((select g.gezien_at from public.prikbord_gezien g where g.user_id = auth.uid()), '-infinity'::timestamptz);
$$;

create or replace function public.prikbord_gezien()
returns void
language sql security definer set search_path = ''
as $$
  insert into public.prikbord_gezien (user_id, gezien_at) select auth.uid(), now() where public.is_any_family_parent()
  on conflict (user_id) do update set gezien_at = now();
$$;

-- Vertalen (via de serverfunctie vertaal-tips, namens de lezer). Nooit privéreacties.
create or replace function public.prikbord_te_vertalen(p_regio text, p_taal text)
returns table (id uuid, titel text, tekst text)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.titel, b.tekst from public.prikbord_berichten b
  where b.regio = p_regio
    and b.status = 'zichtbaar'
    and b.prive_voor is null
    and (b.bericht_id is not null or b.verloopt_at > now())
    and public.is_any_family_parent()
    and p_taal ~ '^[a-z]{2}$'
    and (b.taal is null or b.taal <> p_taal)
    and not exists (select 1 from public.prikbord_vertalingen v where v.bericht_id = b.id and v.taal = p_taal)
  order by b.created_at desc
  limit 30;
$$;

-- Vertalingen bewaren (alleen de serverfunctie, met de service-sleutel).
create or replace function public.bewaar_prikbord_vertalingen(p_items jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare it jsonb;
begin
  for it in select * from jsonb_array_elements(p_items) loop
    update public.prikbord_berichten set taal = lower(it->>'bron')
     where id = (it->>'id')::uuid and taal is null and lower(it->>'bron') ~ '^[a-z]{2}$';
    if lower(it->>'bron') is distinct from lower(it->>'taal') and coalesce(it->>'tekst', '') <> '' then
      insert into public.prikbord_vertalingen (bericht_id, taal, titel, tekst)
      values ((it->>'id')::uuid, lower(it->>'taal'), left(nullif(it->>'titel', ''), 300), left(it->>'tekst', 3000))
      on conflict (bericht_id, taal) do nothing;
    end if;
  end loop;
end;
$$;

-- Beheer: verborgen (gemelde) berichten en reacties.
create or replace function public.admin_prikbord_gemeld()
returns table (
  id uuid, is_reactie boolean, prive boolean, regio text, soort text, titel text, tekst text, created_at timestamptz,
  verborgen_at timestamptz, door_gezin_teruggezet boolean, family_name text, meldingen jsonb
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query
  select b.id, b.bericht_id is not null, b.prive_voor is not null, b.regio, b.soort, b.titel, b.tekst, b.created_at,
         b.verborgen_at, b.door_gezin_teruggezet, fa.name,
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.prikbord_meldingen m where m.bericht_id = b.id and m.afgehandeld_at is null), '[]'::jsonb)
  from public.prikbord_berichten b
  join public.families fa on fa.id = b.family_id
  where b.status = 'verborgen'
  order by b.verborgen_at nulls last;
end;
$$;

revoke execute on function public.is_any_family_parent() from public, anon;
revoke execute on function public.prikbord_mag_zien(public.prikbord_berichten) from public, anon, authenticated;
revoke execute on function public.prikbord_voornaam(uuid) from public, anon, authenticated;
revoke execute on function public.prikbord_mijn_regio(uuid) from public, anon;
revoke execute on function public.zet_prikbord_regio(uuid, text) from public, anon;
revoke execute on function public.prikbord_berichten(text, text) from public, anon;
revoke execute on function public.plaats_prikbord_bericht(uuid, text, text, text, text, text, boolean) from public, anon;
revoke execute on function public.plaats_prikbord_reactie(uuid, uuid, text, boolean, uuid, boolean) from public, anon;
revoke execute on function public.verwijder_prikbord_bericht(uuid) from public, anon;
revoke execute on function public.zet_prikbord_geregeld(uuid, boolean) from public, anon;
revoke execute on function public.verleng_prikbord_bericht(uuid) from public, anon;
revoke execute on function public.meld_prikbord_bericht(uuid, text, text) from public, anon;
revoke execute on function public.zet_prikbord_bericht_terug(uuid) from public, anon;
revoke execute on function public.prikbord_nieuw() from public, anon;
revoke execute on function public.prikbord_gezien() from public, anon;
revoke execute on function public.prikbord_te_vertalen(text, text) from public, anon;
revoke execute on function public.bewaar_prikbord_vertalingen(jsonb) from public, anon, authenticated;
revoke execute on function public.admin_prikbord_gemeld() from public, anon;
grant execute on function public.is_any_family_parent() to authenticated;
grant execute on function public.prikbord_mijn_regio(uuid) to authenticated;
grant execute on function public.zet_prikbord_regio(uuid, text) to authenticated;
grant execute on function public.prikbord_berichten(text, text) to authenticated;
grant execute on function public.plaats_prikbord_bericht(uuid, text, text, text, text, text, boolean) to authenticated;
grant execute on function public.plaats_prikbord_reactie(uuid, uuid, text, boolean, uuid, boolean) to authenticated;
grant execute on function public.verwijder_prikbord_bericht(uuid) to authenticated;
grant execute on function public.zet_prikbord_geregeld(uuid, boolean) to authenticated;
grant execute on function public.verleng_prikbord_bericht(uuid) to authenticated;
grant execute on function public.meld_prikbord_bericht(uuid, text, text) to authenticated;
grant execute on function public.zet_prikbord_bericht_terug(uuid) to authenticated;
grant execute on function public.prikbord_nieuw() to authenticated;
grant execute on function public.prikbord_gezien() to authenticated;
grant execute on function public.prikbord_te_vertalen(text, text) to authenticated;
grant execute on function public.bewaar_prikbord_vertalingen(jsonb) to service_role;
grant execute on function public.admin_prikbord_gemeld() to authenticated;
