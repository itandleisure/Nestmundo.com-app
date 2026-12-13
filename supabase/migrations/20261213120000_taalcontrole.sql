-- Taalcontrole: moedertaalsprekers (taalcontroleurs) lopen per taal alle teksten uit de taalpakketten na,
-- met de opname van de stem erbij (ElevenLabs, zie functie `stem`). Per tekst: goed (groen) of niet goed (rood).
-- Bij rood schrijft de controleur wat er mis is, en eventueel de juiste tekst en/of hoe het uitgesproken moet worden.
-- Dan wordt meteen een nieuwe versie van de opname gemaakt; die staat daarna weer bij "te doen" (versie 1 en 2 naast elkaar).
-- Nieuwe of gewijzigde teksten (nieuwe lessen, spellen) staan vanzelf weer bij "te doen".
-- Uren: een klok per controleur (start, pauze, en vanzelf op pauze na 10 minuten niets doen), met een uurprijs.
--
-- Privacy: hier staan geen gegevens van gezinnen. Een controleur ziet alleen de teksten van zijn eigen talen
-- en zijn eigen uren. Beheerders zien alles.

-- Wie controleert welke talen, tegen welke uurprijs.
create table if not exists public.taalcontroleurs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  naam text not null check (char_length(naam) between 1 and 80),
  talen text[] not null default '{}',
  uurprijs_cent integer not null default 0 check (uurprijs_cent between 0 and 100000),
  actief boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.taalcontroleurs enable row level security;

-- Stand per tekst: het oordeel geldt voor precies deze tekst (en deze brontekst). Verandert de tekst later, dan is hij weer "nieuw".
create table if not exists public.taalcontrole_stand (
  taal text not null,
  sleutel text not null,
  status text not null check (status in ('goed', 'opnieuw')),
  tekst text not null,              -- de tekst waarover het oordeel gaat
  bron_tekst text,                  -- de Nederlandse tekst op dat moment (verandert die, dan opnieuw kijken)
  versie integer not null default 1,
  door uuid references auth.users(id) on delete set null,
  at timestamptz not null default now(),
  primary key (taal, sleutel)
);
alter table public.taalcontrole_stand enable row level security;

-- Alle oordelen, ook de oude versies (voor "versie 1 was dit, met deze aantekening").
create table if not exists public.taalcontrole_historie (
  id bigint generated always as identity primary key,
  taal text not null,
  sleutel text not null,
  versie integer not null,
  oordeel text not null check (oordeel in ('goed', 'fout')),
  tekst text not null,              -- de tekst die beoordeeld werd
  nieuwe_tekst text,                -- verbeterde tekst (alleen bij fout, als de tekst zelf niet klopte)
  uitspraak text,                   -- zo moet het klinken (alleen voor de stem, de app toont gewoon de tekst)
  opmerking text check (char_length(opmerking) <= 1000),
  opnames text[] not null default '{}', -- de opname(s) die beoordeeld zijn
  door uuid references auth.users(id) on delete set null,
  at timestamptz not null default now()
);
create index if not exists taalcontrole_historie_sleutel on public.taalcontrole_historie (taal, sleutel, id desc);
alter table public.taalcontrole_historie enable row level security;

-- Uitspraak voor de stem: per taal en per stuk tekst (zoals de app het naar de functie `stem` stuurt).
-- spreektekst = wat ElevenLabs voorleest in plaats van de tekst; versie = elke keer een nieuwe opname.
-- Alleen de serverfunctie leest dit (geen policies).
create table if not exists public.stem_uitspraak (
  taal text not null,
  tekst text not null,
  spreektekst text check (char_length(spreektekst) <= 300),
  versie integer not null default 1,
  bijgewerkt_op timestamptz not null default now(),
  primary key (taal, tekst)
);
alter table public.stem_uitspraak enable row level security;

-- Gewerkte tijd. Een blok loopt van start tot de laatste keer dat de controleur iets deed.
create table if not exists public.taalcontrole_uren (
  id bigint generated always as identity primary key,
  controleur uuid not null references public.taalcontroleurs(user_id) on delete cascade,
  taal text,
  start timestamptz not null default now(),
  laatst timestamptz not null default now(),
  gestopt boolean not null default false,
  beoordeeld integer not null default 0,
  uitbetaald_op timestamptz
);
create index if not exists taalcontrole_uren_controleur on public.taalcontrole_uren (controleur, start desc);
alter table public.taalcontrole_uren enable row level security;

-- Groep van een sleutel: "ui.kind.x.y" -> "ui.kind", "woordzoeker.dieren.hond" -> "woordzoeker".
create or replace function public.taalcontrole_groep(p_sleutel text)
returns text language sql immutable set search_path = ''
as $$ select case when split_part(p_sleutel, '.', 1) = 'ui' then 'ui.' || split_part(p_sleutel, '.', 2) else split_part(p_sleutel, '.', 1) end $$;

-- Mag de ingelogde gebruiker deze taal controleren?
create or replace function public.taalcontrole_mag(p_taal text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_platform_admin() or exists (
    select 1 from public.taalcontroleurs c where c.user_id = auth.uid() and c.actief and p_taal = any(c.talen));
$$;

-- Wie ben ik? Voor het beheerscherm: beheerder (met of zonder tweede stap) en/of taalcontroleur.
create or replace function public.taalcontrole_ik()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'beheerder', exists (select 1 from public.profiles p where p.id = auth.uid() and p.platform_role = 'admin'),
    'controleur', (select jsonb_build_object('naam', c.naam, 'talen', to_jsonb(c.talen), 'uurprijs_cent', c.uurprijs_cent)
                   from public.taalcontroleurs c where c.user_id = auth.uid() and c.actief),
    'talen', (select coalesce(jsonb_agg(jsonb_build_object('taal', t.taal, 'naam', t.naam, 'naam_nl', t.naam_nl, 'vlag', t.vlag) order by t.taal), '[]'::jsonb)
              from public.taalpakketten t));
$$;

-- Alle teksten van een taal met hun stand. Intern; de rechten controleren de functies hieronder.
create or replace function public.taalcontrole_rijen(p_taal text, p_vergelijk text)
returns table (sleutel text, groep text, tekst text, bron text, staat text, reden text, versie integer)
language sql stable security definer set search_path = ''
as $$
  with t as (select e.key as sleutel, e.value as tekst from public.taalpakketten p, jsonb_each_text(p.teksten) e where p.taal = p_taal),
       nl as (select e.key as sleutel, e.value as tekst from public.taalpakketten p, jsonb_each_text(p.teksten) e where p.taal = 'nl'),
       v as (select e.key as sleutel, e.value as tekst from public.taalpakketten p, jsonb_each_text(p.teksten) e where p.taal = p_vergelijk)
  select t.sleutel, public.taalcontrole_groep(t.sleutel), t.tekst, v.tekst,
         case when s.status = 'opnieuw' then 'opnieuw'
              when s.status = 'goed' and s.tekst = t.tekst and (p_taal = 'nl' or s.bron_tekst is not distinct from nl.tekst) then 'goed'
              else 'nieuw' end,
         case when s.status = 'goed' and s.tekst <> t.tekst then 'tekst'
              when s.status = 'goed' and p_taal <> 'nl' and s.bron_tekst is distinct from nl.tekst then 'bron'
              else null end,
         coalesce(s.versie, 1)
  from t
  left join nl on nl.sleutel = t.sleutel
  left join v on v.sleutel = t.sleutel
  left join public.taalcontrole_stand s on s.taal = p_taal and s.sleutel = t.sleutel;
$$;
revoke all on function public.taalcontrole_rijen(text, text) from public, anon, authenticated;

-- Overzicht per groep: hoeveel goed, nieuw en opnieuw.
create or replace function public.taalcontrole_overzicht(p_taal text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.taalcontrole_mag(p_taal) then raise exception 'Geen toegang tot deze taal'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('groep', g.groep, 'totaal', g.totaal, 'goed', g.goed, 'nieuw', g.nieuw, 'opnieuw', g.opnieuw)
                                    order by g.groep), '[]'::jsonb)
          from (select r.groep, count(*) totaal, count(*) filter (where r.staat = 'goed') goed,
                       count(*) filter (where r.staat = 'nieuw') nieuw, count(*) filter (where r.staat = 'opnieuw') opnieuw
                from public.taalcontrole_rijen(p_taal, 'nl') r group by r.groep) g);
end;
$$;

-- De teksten van één groep (of alle groepen bij p_groep = ''), met filter: 'te_doen' (nieuw + opnieuw), 'goed' of 'alles'.
create or replace function public.taalcontrole_lijst(p_taal text, p_vergelijk text, p_groep text, p_filter text, p_zoek text default '')
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.taalcontrole_mag(p_taal) then raise exception 'Geen toegang tot deze taal'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
            'sleutel', r.sleutel, 'tekst', r.tekst, 'bron', r.bron, 'staat', r.staat, 'reden', r.reden, 'versie', r.versie,
            'vorige', (select jsonb_build_object('versie', h.versie, 'tekst', h.tekst, 'nieuwe_tekst', h.nieuwe_tekst, 'uitspraak', h.uitspraak,
                                                 'opmerking', h.opmerking, 'opnames', to_jsonb(h.opnames), 'at', h.at)
                       from public.taalcontrole_historie h
                       where h.taal = p_taal and h.sleutel = r.sleutel and h.oordeel = 'fout' and r.staat = 'opnieuw'
                       order by h.id desc limit 1)
          ) order by (r.staat = 'opnieuw') desc, r.sleutel), '[]'::jsonb)
          from public.taalcontrole_rijen(p_taal, p_vergelijk) r
          where (p_groep = '' or r.groep = p_groep)
            and case p_filter when 'te_doen' then r.staat <> 'goed' when 'goed' then r.staat = 'goed' else true end
            and (coalesce(p_zoek, '') = '' or r.tekst ilike '%' || p_zoek || '%' or r.bron ilike '%' || p_zoek || '%'
                 or r.sleutel ilike '%' || p_zoek || '%'));
end;
$$;

-- Klok: interne hulp. Sluit een blok dat al 10 minuten niets meer deed, en geeft het lopende blok (of null).
create or replace function public.taalcontrole_klok_blok(p_wie uuid)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare v_id bigint;
begin
  update public.taalcontrole_uren set gestopt = true
   where controleur = p_wie and not gestopt and laatst < now() - interval '10 minutes';
  select id into v_id from public.taalcontrole_uren where controleur = p_wie and not gestopt order by id desc limit 1;
  return v_id;
end;
$$;
revoke all on function public.taalcontrole_klok_blok(uuid) from public, anon, authenticated;

-- Klok bedienen: 'start', 'tik' (ik ben nog bezig) of 'stop'. Geeft de stand terug.
-- Alleen voor taalcontroleurs; voor een beheerder zonder controleursrol loopt er geen klok.
create or replace function public.taalcontrole_klok(p_actie text, p_taal text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_id bigint; v_wie uuid := auth.uid();
begin
  if not exists (select 1 from public.taalcontroleurs where user_id = v_wie and actief) then
    return jsonb_build_object('controleur', false);
  end if;
  v_id := public.taalcontrole_klok_blok(v_wie);
  if p_actie = 'start' and v_id is null then
    insert into public.taalcontrole_uren (controleur, taal) values (v_wie, p_taal) returning id into v_id;
  elsif p_actie in ('start', 'tik') and v_id is not null then
    update public.taalcontrole_uren set laatst = now() where id = v_id;
  elsif p_actie = 'stop' and v_id is not null then
    update public.taalcontrole_uren set laatst = now(), gestopt = true where id = v_id;
    v_id := null;
  end if;
  return jsonb_build_object(
    'controleur', true,
    'loopt', v_id is not null,
    'blok_sec', coalesce((select extract(epoch from laatst - start)::int from public.taalcontrole_uren where id = v_id), 0),
    'vandaag_sec', (select coalesce(sum(extract(epoch from laatst - start)), 0)::int from public.taalcontrole_uren
                    where controleur = v_wie and start >= date_trunc('day', now() at time zone 'Europe/Amsterdam') at time zone 'Europe/Amsterdam'),
    'open_sec', (select coalesce(sum(extract(epoch from laatst - start)), 0)::int from public.taalcontrole_uren
                 where controleur = v_wie and uitbetaald_op is null),
    'uurprijs_cent', (select uurprijs_cent from public.taalcontroleurs where user_id = v_wie));
end;
$$;

-- Interne hulp na een oordeel: klok laten doorlopen (en starten als hij stond) en het aantal ophogen.
create or replace function public.taalcontrole_geteld(p_taal text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_id bigint;
begin
  if not exists (select 1 from public.taalcontroleurs where user_id = auth.uid() and actief) then return; end if;
  v_id := public.taalcontrole_klok_blok(auth.uid());
  if v_id is null then
    insert into public.taalcontrole_uren (controleur, taal, beoordeeld) values (auth.uid(), p_taal, 1);
  else
    update public.taalcontrole_uren set laatst = now(), beoordeeld = beoordeeld + 1 where id = v_id;
  end if;
end;
$$;
revoke all on function public.taalcontrole_geteld(text) from public, anon, authenticated;

-- Groen: deze tekst en opname zijn goed.
create or replace function public.taalcontrole_goed(p_taal text, p_sleutel text, p_opnames text[] default '{}')
returns void language plpgsql security definer set search_path = ''
as $$
declare v_tekst text; v_bron text; v_versie int;
begin
  if not public.taalcontrole_mag(p_taal) then raise exception 'Geen toegang tot deze taal'; end if;
  select teksten ->> p_sleutel into v_tekst from public.taalpakketten where taal = p_taal;
  if v_tekst is null then raise exception 'Deze tekst bestaat niet (meer)'; end if;
  select teksten ->> p_sleutel into v_bron from public.taalpakketten where taal = 'nl';
  select versie into v_versie from public.taalcontrole_stand where taal = p_taal and sleutel = p_sleutel;
  insert into public.taalcontrole_stand (taal, sleutel, status, tekst, bron_tekst, versie, door, at)
  values (p_taal, p_sleutel, 'goed', v_tekst, v_bron, coalesce(v_versie, 1), auth.uid(), now())
  on conflict (taal, sleutel) do update set status = 'goed', tekst = excluded.tekst, bron_tekst = excluded.bron_tekst,
    door = excluded.door, at = excluded.at;
  insert into public.taalcontrole_historie (taal, sleutel, versie, oordeel, tekst, opnames, door)
  values (p_taal, p_sleutel, coalesce(v_versie, 1), 'goed', v_tekst, coalesce(p_opnames, '{}'), auth.uid());
  perform public.taalcontrole_geteld(p_taal);
end;
$$;

-- Rood: er klopt iets niet. Met een opmerking, en eventueel de juiste tekst en/of hoe het moet klinken.
-- p_stukken: de stukken tekst zoals de app ze naar de stem stuurt (na de verbetering). Voor elk stuk komt er een nieuwe
-- opname; de uitspraak geldt alleen als de tekst uit één stuk bestaat.
-- Geeft de nieuwe versie terug. Daarna maakt het beheerscherm de nieuwe opname(s) via de functie `stem`.
create or replace function public.taalcontrole_fout(p_taal text, p_sleutel text, p_opmerking text, p_nieuwe_tekst text,
  p_uitspraak text, p_stukken text[], p_opnames text[] default '{}')
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_tekst text; v_nieuw text; v_bron text; v_versie int; v_uitspraak text; s text;
begin
  if not public.taalcontrole_mag(p_taal) then raise exception 'Geen toegang tot deze taal'; end if;
  select teksten ->> p_sleutel into v_tekst from public.taalpakketten where taal = p_taal;
  if v_tekst is null then raise exception 'Deze tekst bestaat niet (meer)'; end if;
  v_nieuw := nullif(btrim(coalesce(p_nieuwe_tekst, '')), '');
  if v_nieuw = v_tekst then v_nieuw := null; end if;
  v_uitspraak := nullif(btrim(coalesce(p_uitspraak, '')), '');
  if char_length(v_nieuw) > 4000 or char_length(v_uitspraak) > 300 then raise exception 'Te lang'; end if;
  if nullif(btrim(coalesce(p_opmerking, '')), '') is null and v_nieuw is null and v_uitspraak is null then
    raise exception 'Schrijf even wat er niet klopt';
  end if;
  -- Invulplekken zoals {naam} of {uur} moeten blijven staan, anders gaat de app stuk.
  if v_nieuw is not null and
     (select coalesce(array_agg(m[1] order by m[1]), '{}') from regexp_matches(v_tekst, '(\{[^}]*\})', 'g') m)
     is distinct from
     (select coalesce(array_agg(m[1] order by m[1]), '{}') from regexp_matches(v_nieuw, '(\{[^}]*\})', 'g') m) then
    raise exception 'De invulplekken tussen { } moeten precies hetzelfde blijven';
  end if;

  select teksten ->> p_sleutel into v_bron from public.taalpakketten where taal = 'nl';
  select coalesce(max(versie), 1) + 1 into v_versie from public.taalcontrole_stand where taal = p_taal and sleutel = p_sleutel;

  insert into public.taalcontrole_historie (taal, sleutel, versie, oordeel, tekst, nieuwe_tekst, uitspraak, opmerking, opnames, door)
  values (p_taal, p_sleutel, v_versie - 1, 'fout', v_tekst, v_nieuw, v_uitspraak, nullif(btrim(coalesce(p_opmerking, '')), ''),
          coalesce(p_opnames, '{}'), auth.uid());

  -- Verbeterde tekst meteen in het taalpakket (de app haalt hem op; de oude tekst staat in de historie).
  if v_nieuw is not null then
    update public.taalpakketten set teksten = jsonb_set(teksten, array[p_sleutel], to_jsonb(v_nieuw)) where taal = p_taal;
  end if;

  -- Nieuwe opname voor elk stuk: andere versie (= andere opname), en de uitspraak als het één stuk is.
  foreach s in array coalesce(p_stukken, '{}') loop
    s := btrim(regexp_replace(s, '\s+', ' ', 'g'));
    continue when s = '' or char_length(s) > 300;
    insert into public.stem_uitspraak (taal, tekst, spreektekst, versie)
    values (p_taal, s, case when cardinality(p_stukken) = 1 then v_uitspraak end, v_versie)
    on conflict (taal, tekst) do update
      set spreektekst = case when cardinality(p_stukken) = 1 then coalesce(v_uitspraak, public.stem_uitspraak.spreektekst)
                             else public.stem_uitspraak.spreektekst end,
          versie = greatest(public.stem_uitspraak.versie + 1, excluded.versie), bijgewerkt_op = now();
  end loop;

  insert into public.taalcontrole_stand (taal, sleutel, status, tekst, bron_tekst, versie, door, at)
  values (p_taal, p_sleutel, 'opnieuw', coalesce(v_nieuw, v_tekst), v_bron, v_versie, auth.uid(), now())
  on conflict (taal, sleutel) do update set status = 'opnieuw', tekst = excluded.tekst, bron_tekst = excluded.bron_tekst,
    versie = excluded.versie, door = excluded.door, at = excluded.at;

  perform public.taalcontrole_geteld(p_taal);
  return v_versie;
end;
$$;

-- ===== Beheer =====

-- Gebruiker opzoeken op e-mailadres (om een bestaand account controleur te maken).
create or replace function public.admin_gebruiker_bij_email(p_email text)
returns uuid language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return (select id from auth.users where lower(email) = lower(btrim(p_email)) limit 1);
end;
$$;

create or replace function public.admin_taalcontroleur_opslaan(p_user uuid, p_naam text, p_talen text[], p_uurprijs_cent integer, p_actief boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  if exists (select 1 from unnest(p_talen) t where t not in (select taal from public.taalpakketten)) then
    raise exception 'Onbekende taal';
  end if;
  insert into public.taalcontroleurs (user_id, naam, talen, uurprijs_cent, actief)
  values (p_user, btrim(p_naam), p_talen, p_uurprijs_cent, p_actief)
  on conflict (user_id) do update set naam = excluded.naam, talen = excluded.talen,
    uurprijs_cent = excluded.uurprijs_cent, actief = excluded.actief;
end;
$$;

-- Lijst van controleurs met uren: nog niet uitbetaald, deze maand, en wat ze deze maand deden.
create or replace function public.admin_taalcontroleurs()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
            'user_id', c.user_id, 'naam', c.naam, 'email', u.email, 'talen', to_jsonb(c.talen), 'uurprijs_cent', c.uurprijs_cent,
            'actief', c.actief, 'created_at', c.created_at,
            'open_sec', (select coalesce(sum(extract(epoch from r.laatst - r.start)), 0)::int from public.taalcontrole_uren r
                         where r.controleur = c.user_id and r.uitbetaald_op is null),
            'maand_sec', (select coalesce(sum(extract(epoch from r.laatst - r.start)), 0)::int from public.taalcontrole_uren r
                          where r.controleur = c.user_id and r.start >= date_trunc('month', now())),
            'maand_beoordeeld', (select count(*) from public.taalcontrole_historie h
                                 where h.door = c.user_id and h.at >= date_trunc('month', now())),
            'maand_fout', (select count(*) from public.taalcontrole_historie h
                           where h.door = c.user_id and h.oordeel = 'fout' and h.at >= date_trunc('month', now())),
            'laatst', (select max(r.laatst) from public.taalcontrole_uren r where r.controleur = c.user_id),
            'loopt', exists (select 1 from public.taalcontrole_uren r where r.controleur = c.user_id and not r.gestopt
                             and r.laatst >= now() - interval '10 minutes')
          ) order by c.actief desc, c.naam), '[]'::jsonb)
          from public.taalcontroleurs c left join auth.users u on u.id = c.user_id);
end;
$$;

-- De werkblokken van één controleur (laatste 100).
create or replace function public.admin_taalcontrole_uren(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'taal', r.taal, 'start', r.start, 'laatst', r.laatst,
            'sec', extract(epoch from r.laatst - r.start)::int, 'beoordeeld', r.beoordeeld, 'uitbetaald_op', r.uitbetaald_op)
            order by r.start desc), '[]'::jsonb)
          from (select * from public.taalcontrole_uren where controleur = p_user order by start desc limit 100) r);
end;
$$;

-- Alle afgesloten, nog niet betaalde uren van een controleur als uitbetaald markeren. Geeft seconden en bedrag terug.
create or replace function public.admin_taalcontrole_uitbetaald(p_user uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_sec int; v_prijs int;
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  perform public.taalcontrole_klok_blok(p_user);
  select uurprijs_cent into v_prijs from public.taalcontroleurs where user_id = p_user;
  with b as (
    update public.taalcontrole_uren set uitbetaald_op = now()
    where controleur = p_user and uitbetaald_op is null and gestopt
    returning extract(epoch from laatst - start)::int as sec)
  select coalesce(sum(sec), 0) into v_sec from b;
  return jsonb_build_object('sec', v_sec, 'bedrag_cent', round(v_sec / 3600.0 * coalesce(v_prijs, 0)));
end;
$$;

-- Hoeveel staat er per taal te doen (voor het overzicht van de beheerder).
create or replace function public.admin_taalcontrole_open()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('taal', p.taal, 'naam_nl', p.naam_nl, 'vlag', p.vlag,
            'totaal', x.totaal, 'goed', x.goed, 'nieuw', x.nieuw, 'opnieuw', x.opnieuw,
            'controleurs', (select count(*) from public.taalcontroleurs c where c.actief and p.taal = any(c.talen)))
            order by p.taal), '[]'::jsonb)
          from public.taalpakketten p
          cross join lateral (select count(*) totaal, count(*) filter (where r.staat = 'goed') goed,
                                     count(*) filter (where r.staat = 'nieuw') nieuw, count(*) filter (where r.staat = 'opnieuw') opnieuw
                              from public.taalcontrole_rijen(p.taal, 'nl') r) x);
end;
$$;

revoke all on function public.admin_gebruiker_bij_email(text), public.admin_taalcontroleur_opslaan(uuid, text, text[], integer, boolean),
  public.admin_taalcontroleurs(), public.admin_taalcontrole_uren(uuid), public.admin_taalcontrole_uitbetaald(uuid),
  public.admin_taalcontrole_open(), public.taalcontrole_ik(), public.taalcontrole_overzicht(text),
  public.taalcontrole_lijst(text, text, text, text, text), public.taalcontrole_klok(text, text),
  public.taalcontrole_goed(text, text, text[]), public.taalcontrole_fout(text, text, text, text, text, text[], text[]),
  public.taalcontrole_mag(text)
  from public, anon;
grant execute on function public.admin_gebruiker_bij_email(text), public.admin_taalcontroleur_opslaan(uuid, text, text[], integer, boolean),
  public.admin_taalcontroleurs(), public.admin_taalcontrole_uren(uuid), public.admin_taalcontrole_uitbetaald(uuid),
  public.admin_taalcontrole_open(), public.taalcontrole_ik(), public.taalcontrole_overzicht(text),
  public.taalcontrole_lijst(text, text, text, text, text), public.taalcontrole_klok(text, text),
  public.taalcontrole_goed(text, text, text[]), public.taalcontrole_fout(text, text, text, text, text, text[], text[]),
  public.taalcontrole_mag(text)
  to authenticated;
