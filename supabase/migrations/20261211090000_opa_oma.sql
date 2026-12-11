-- Opa en oma: videobellen met de kleinkinderen (met spelletjes tijdens het bellen), zien wat de kleinkinderen
-- leren en ze iets geven (een duimpje, hartje, ster of knuffel, of extra speeltijd).
--
-- Privacy:
-- * Ouders bepalen per opa/oma en per kind wat mag: bellen, en/of zien wat het kind leert (en iets geven).
--   Alles staat standaard UIT, ook voor opa/oma die al een inspreeklink hebben.
-- * Opa/oma zien van het leren alleen wat er deze week geoefend is (vakken, aantal rondjes, sterren en
--   stickers), geen losse antwoorden of fouten.
-- * Bellen alleen tussen een kind en opa/oma van het eigen gezin. Geen opnames, geen chat. De video draait bij
--   Whereby (Europese aanbieder). Alleen de server kent de link van de kamer; na het gesprek wordt hij gewist.
-- * Ouders zien wie met wie heeft gebeld, wanneer en hoe lang. Niet wat er gezegd is.
-- * Videobellen zit in het abonnement tot 10 uur video per gezin per maand. Daarboven gaat het gesprek door
--   met alleen geluid.

-- ---------------------------------------------------------------
-- Wat mag opa/oma bij welk kind?
-- ---------------------------------------------------------------
create table public.opa_oma_toegang (
  opa_id uuid not null references public.family_members (id) on delete cascade,
  kind_id uuid not null references public.family_members (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  bellen boolean not null default false,
  leren boolean not null default false,   -- ziet wat het kind leert en mag iets geven
  updated_at timestamptz not null default now(),
  primary key (opa_id, kind_id)
);
create index opa_oma_toegang_kind_idx on public.opa_oma_toegang (kind_id);
alter table public.opa_oma_toegang enable row level security;
create policy "toegang lezen als ouder" on public.opa_oma_toegang
  for select to authenticated using (public.is_family_parent(family_id));
grant select on public.opa_oma_toegang to authenticated;
grant select, insert, update, delete on public.opa_oma_toegang to service_role;

-- Hoeveel extra speeltijd opa en oma samen per dag mogen geven (0 = niet).
alter table public.child_settings
  add column opa_oma_speeltijd int not null default 10 check (opa_oma_speeltijd between 0 and 60);

-- ---------------------------------------------------------------
-- Gesprekken
-- ---------------------------------------------------------------
create table public.gesprekken (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  kind_id uuid not null references public.family_members (id) on delete cascade,
  opa_id uuid not null references public.family_members (id) on delete cascade,
  beller uuid not null references public.family_members (id) on delete cascade,
  status text not null default 'belt' check (status in ('belt', 'bezig', 'klaar', 'gemist', 'geweigerd')),
  created_at timestamptz not null default now(),
  opgenomen_at timestamptz,
  klaar_at timestamptz,
  ping_kind_at timestamptz,
  ping_opa_at timestamptz,
  geteld_tot timestamptz,
  video_sec int not null default 0,
  geluid_sec int not null default 0,
  -- Whereby-kamer (alleen voor de server; gewist na het gesprek).
  kamer_id text,
  kamer_url text,
  -- Spelletje tijdens het bellen. Speler 0 = het kind, speler 1 = opa/oma.
  spel text check (spel in ('vier', 'zee', 'hokjes', 'drie')),
  spel_groep text,
  spel_staat jsonb,
  spel_status text check (spel_status in ('bezig', 'klaar', 'gestopt')),
  spel_beurt smallint,
  spel_winnaar smallint,
  versie int not null default 0
);
create index gesprekken_gezin_idx on public.gesprekken (family_id, created_at desc);
create index gesprekken_kind_idx on public.gesprekken (kind_id) where status in ('belt', 'bezig');
create index gesprekken_opa_idx on public.gesprekken (opa_id) where status in ('belt', 'bezig');
alter table public.gesprekken enable row level security;
create policy "gesprekken lezen als ouder" on public.gesprekken
  for select to authenticated using (public.is_family_parent(family_id));
grant select (id, family_id, kind_id, opa_id, beller, status, created_at, opgenomen_at, klaar_at, video_sec, geluid_sec)
  on public.gesprekken to authenticated;
grant select, insert, update on public.gesprekken to service_role;

-- ---------------------------------------------------------------
-- Groetjes van opa en oma (duimpje, hartje, ster, knuffel of extra speeltijd)
-- ---------------------------------------------------------------
create table public.opa_oma_groeten (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  kind_id uuid not null references public.family_members (id) on delete cascade,
  van_id uuid not null references public.family_members (id) on delete cascade,
  soort text not null check (soort in ('duim', 'hart', 'ster', 'knuffel', 'speeltijd')),
  minuten int check (minuten between 1 and 60),
  dag date not null,
  created_at timestamptz not null default now(),
  gezien_at timestamptz
);
create index opa_oma_groeten_kind_idx on public.opa_oma_groeten (kind_id, created_at desc);
alter table public.opa_oma_groeten enable row level security;
create policy "groeten lezen als ouder" on public.opa_oma_groeten
  for select to authenticated using (public.is_family_parent(family_id));
grant select on public.opa_oma_groeten to authenticated;
grant select, insert, update on public.opa_oma_groeten to service_role;

-- ---------------------------------------------------------------
-- Video-tegoed: 10 uur per gezin per kalendermaand (in de tijdzone van het gezin)
-- ---------------------------------------------------------------
create or replace function public.video_tegoed_max() returns int language sql immutable as $$ select 36000 $$;

create or replace function public.video_tegoed(p_family uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'gebruikt', coalesce(sum(g.video_sec), 0),
    'max', public.video_tegoed_max(),
    'over', greatest(0, public.video_tegoed_max() - coalesce(sum(g.video_sec), 0)))
  from public.gesprekken g
  where g.family_id = p_family
    and g.created_at >= (date_trunc('month', public.family_today(p_family)::timestamp)
                         at time zone coalesce((select timezone from public.families where id = p_family), 'Europe/Madrid'));
$$;
revoke all on function public.video_tegoed(uuid) from public, anon, authenticated;
grant execute on function public.video_tegoed(uuid) to service_role;

-- ---------------------------------------------------------------
-- Opruimen: niet opgenomen na 45 seconden = gemist; niemand meer aan de lijn = klaar.
-- ---------------------------------------------------------------
create or replace function public.gesprekken_opruimen(p_family uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.gesprekken set status = 'gemist', klaar_at = now(), kamer_url = null
   where family_id = p_family and status = 'belt' and created_at < now() - interval '45 seconds';
  update public.gesprekken set status = 'klaar', klaar_at = now(), kamer_url = null
   where family_id = p_family and status = 'bezig'
     and (greatest(coalesce(ping_kind_at, opgenomen_at), coalesce(ping_opa_at, opgenomen_at)) < now() - interval '2 minutes'
          or opgenomen_at < now() - interval '3 hours');
$$;
revoke all on function public.gesprekken_opruimen(uuid) from public, anon, authenticated;
grant execute on function public.gesprekken_opruimen(uuid) to service_role;

-- Hulp: het gezinslid dat iets doet (kind of opa/oma).
create or replace function public.oo_lid(p_actor uuid)
returns public.family_members
language plpgsql stable security definer set search_path = ''
as $$
declare m public.family_members;
begin
  select * into m from public.family_members where id = p_actor and role in ('child', 'grandparent');
  if m.id is null then raise exception 'geen_toegang'; end if;
  return m;
end $$;
revoke all on function public.oo_lid(uuid) from public, anon, authenticated;
grant execute on function public.oo_lid(uuid) to service_role;

-- Het lopende gesprek van een gezinslid, zoals hij of zij het mag zien (zonder kamerlink).
create or replace function public.oo_gesprek_info(p_actor uuid, g public.gesprekken)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  ander public.family_members;
  t jsonb;
begin
  if g.id is null then return null; end if;
  select * into ander from public.family_members where id = case when g.kind_id = p_actor then g.opa_id else g.kind_id end;
  t := public.video_tegoed(g.family_id);
  return jsonb_build_object(
    'id', g.id, 'status', g.status, 'ik_belde', g.beller = p_actor, 'ik', case when g.kind_id = p_actor then 0 else 1 end,
    'ander', jsonb_build_object('id', ander.id, 'naam', ander.display_name, 'avatar', ander.avatar),
    'alleen_geluid', (t ->> 'over')::int <= 0, 'tegoed', t,
    'spel', g.spel, 'spel_status', g.spel_status, 'versie', g.versie,
    'groep', coalesce((select age_band from public.family_members where id = g.kind_id), '6-7'));
end $$;
revoke all on function public.oo_gesprek_info(uuid, public.gesprekken) from public, anon, authenticated;
grant execute on function public.oo_gesprek_info(uuid, public.gesprekken) to service_role;

-- ---------------------------------------------------------------
-- Overzicht voor kind of opa/oma: wie mag ik bellen, belt er iemand?
-- ---------------------------------------------------------------
create or replace function public.oo_overzicht(p_actor uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  m public.family_members;
  g public.gesprekken;
  contacten jsonb;
begin
  m := public.oo_lid(p_actor);
  perform public.gesprekken_opruimen(m.family_id);
  if m.role = 'child' then
    select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'naam', o.display_name, 'avatar', o.avatar,
             'bellen', t.bellen, 'leren', t.leren) order by o.created_at), '[]'::jsonb) into contacten
      from public.opa_oma_toegang t join public.family_members o on o.id = t.opa_id
     where t.kind_id = m.id and (t.bellen or t.leren);
  else
    select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'naam', k.display_name, 'avatar', k.avatar,
             'bellen', t.bellen, 'leren', t.leren) order by k.created_at), '[]'::jsonb) into contacten
      from public.opa_oma_toegang t join public.family_members k on k.id = t.kind_id
     where t.opa_id = m.id and (t.bellen or t.leren);
  end if;
  select * into g from public.gesprekken
   where (kind_id = m.id or opa_id = m.id) and status in ('belt', 'bezig') order by created_at desc limit 1;
  return jsonb_build_object(
    'ik', jsonb_build_object('id', m.id, 'naam', m.display_name, 'avatar', m.avatar, 'rol', m.role),
    'contacten', contacten,
    'gesprek', public.oo_gesprek_info(m.id, g));
end $$;
revoke all on function public.oo_overzicht(uuid) from public, anon, authenticated;
grant execute on function public.oo_overzicht(uuid) to service_role;

-- Ingelogd kind of opa/oma met een account: zelf het overzicht ophalen (om de paar seconden, voor "Oma belt!").
create or replace function public.oo_mijn_overzicht(p_member_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.family_members where id = p_member_id and user_id = auth.uid() and role in ('child', 'grandparent')) then
    raise exception 'geen_toegang';
  end if;
  return public.oo_overzicht(p_member_id);
end $$;
revoke all on function public.oo_mijn_overzicht(uuid) from public, anon;
grant execute on function public.oo_mijn_overzicht(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Bellen, opnemen, ophangen
-- ---------------------------------------------------------------
create or replace function public.oo_bel(p_actor uuid, p_ander uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  m public.family_members;
  a public.family_members;
  kind uuid; opa uuid;
  g public.gesprekken;
begin
  m := public.oo_lid(p_actor);
  select * into a from public.family_members where id = p_ander and family_id = m.family_id and role in ('child', 'grandparent') and role <> m.role;
  if a.id is null then raise exception 'geen_toegang'; end if;
  kind := case when m.role = 'child' then m.id else a.id end;
  opa := case when m.role = 'child' then a.id else m.id end;
  if not exists (select 1 from public.opa_oma_toegang where opa_id = opa and kind_id = kind and bellen) then
    raise exception 'Bellen staat (nog) niet aan. Vraag papa of mama.';
  end if;
  perform public.gesprekken_opruimen(m.family_id);
  if (select count(*) from public.gesprekken where family_id = m.family_id and created_at > now() - interval '1 day') >= 60 then
    raise exception 'Vandaag is er al heel vaak gebeld. Probeer het morgen weer.';
  end if;
  -- Ben ik nog ergens anders aan het bellen? Dan stopt dat gesprek.
  update public.gesprekken set status = case when status = 'belt' then 'gemist' else 'klaar' end, klaar_at = now(), kamer_url = null
   where (kind_id = m.id or opa_id = m.id) and status in ('belt', 'bezig');
  if exists (select 1 from public.gesprekken where (kind_id = a.id or opa_id = a.id) and status in ('belt', 'bezig')) then
    raise exception 'bezet';
  end if;
  insert into public.gesprekken (family_id, kind_id, opa_id, beller) values (m.family_id, kind, opa, m.id) returning * into g;
  return public.oo_gesprek_info(m.id, g);
end $$;
revoke all on function public.oo_bel(uuid, uuid) from public, anon, authenticated;
grant execute on function public.oo_bel(uuid, uuid) to service_role;

create or replace function public.oo_antwoord(p_actor uuid, p_gesprek uuid, p_ja boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare g public.gesprekken;
begin
  perform public.oo_lid(p_actor);
  select * into g from public.gesprekken where id = p_gesprek and (kind_id = p_actor or opa_id = p_actor) for update;
  if g.id is null then raise exception 'geen_toegang'; end if;
  perform public.gesprekken_opruimen(g.family_id);
  select * into g from public.gesprekken where id = p_gesprek;
  if g.status = 'belt' and g.beller <> p_actor then
    if p_ja and not exists (select 1 from public.opa_oma_toegang where opa_id = g.opa_id and kind_id = g.kind_id and bellen) then
      p_ja := false;
    end if;
    update public.gesprekken
       set status = case when p_ja then 'bezig' else 'geweigerd' end,
           opgenomen_at = case when p_ja then now() end, geteld_tot = case when p_ja then now() end,
           ping_kind_at = case when p_ja then now() end, ping_opa_at = case when p_ja then now() end,
           klaar_at = case when p_ja then null else now() end,
           kamer_url = case when p_ja then kamer_url end
     where id = g.id returning * into g;
  end if;
  return public.oo_gesprek_info(p_actor, g);
end $$;
revoke all on function public.oo_antwoord(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.oo_antwoord(uuid, uuid, boolean) to service_role;

-- Ophangen. Geeft het kamer-id terug, zodat de server de kamer bij Whereby kan weghalen.
create or replace function public.oo_ophangen(p_actor uuid, p_gesprek uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare g public.gesprekken;
begin
  select * into g from public.gesprekken where id = p_gesprek and (kind_id = p_actor or opa_id = p_actor) for update;
  if g.id is null then raise exception 'geen_toegang'; end if;
  if g.status in ('belt', 'bezig') then
    perform public.oo_ping(p_actor, p_gesprek);
    update public.gesprekken
       set status = case when status = 'belt' then (case when beller = p_actor then 'gemist' else 'geweigerd' end) else 'klaar' end,
           klaar_at = now(), kamer_url = null,
           spel_status = case when spel_status = 'bezig' then 'gestopt' else spel_status end
     where id = g.id;
  end if;
  return g.kamer_id;
end $$;

-- Elke paar seconden tijdens het gesprek. Telt de beltijd (alleen als allebei aan de lijn zijn) en
-- zegt of er nog video mag of alleen geluid.
create or replace function public.oo_ping(p_actor uuid, p_gesprek uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  g public.gesprekken;
  t jsonb;
  extra int;
begin
  select * into g from public.gesprekken where id = p_gesprek and (kind_id = p_actor or opa_id = p_actor) for update;
  if g.id is null then raise exception 'geen_toegang'; end if;
  if g.status = 'bezig' then
    if g.kind_id = p_actor then g.ping_kind_at := now(); else g.ping_opa_at := now(); end if;
    -- Allebei de afgelopen 45 seconden gezien: de tijd sinds de vorige telling telt mee (hooguit een minuut per keer).
    if g.ping_kind_at > now() - interval '45 seconds' and g.ping_opa_at > now() - interval '45 seconds' then
      extra := least(60, greatest(0, extract(epoch from now() - coalesce(g.geteld_tot, g.opgenomen_at))::int));
    else
      extra := 0;
    end if;
    t := public.video_tegoed(g.family_id);
    update public.gesprekken
       set ping_kind_at = g.ping_kind_at, ping_opa_at = g.ping_opa_at,
           geteld_tot = case when extra > 0 or geteld_tot is null then now() else geteld_tot end,
           video_sec = video_sec + case when (t ->> 'over')::int > 0 then least(extra, (t ->> 'over')::int) else 0 end,
           geluid_sec = geluid_sec + case when (t ->> 'over')::int > 0 then greatest(0, extra - (t ->> 'over')::int) else extra end
     where id = g.id;
  end if;
  perform public.gesprekken_opruimen(g.family_id);
  select * into g from public.gesprekken where id = p_gesprek;
  return public.oo_gesprek_info(p_actor, g);
end $$;
revoke all on function public.oo_ping(uuid, uuid) from public, anon, authenticated;
grant execute on function public.oo_ping(uuid, uuid) to service_role;
revoke all on function public.oo_ophangen(uuid, uuid) from public, anon, authenticated;
grant execute on function public.oo_ophangen(uuid, uuid) to service_role;

-- ---------------------------------------------------------------
-- Wat leren de kleinkinderen? Alleen voor opa/oma met toestemming per kind.
-- ---------------------------------------------------------------
create or replace function public.oo_kleinkinderen(p_actor uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  m public.family_members;
  uit jsonb;
begin
  m := public.oo_lid(p_actor);
  if m.role <> 'grandparent' then raise exception 'geen_toegang'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', k.id, 'naam', k.display_name, 'avatar', k.avatar, 'groep', k.age_band,
      'bellen', t.bellen, 'leren', t.leren,
      'vakken', case when t.leren then (
          select coalesce(jsonb_agg(jsonb_build_object('vak', v.vak, 'rondjes', v.rondjes, 'goed', v.goed) order by v.rondjes desc), '[]'::jsonb)
          from (select regexp_replace(ls.subject, '-(3-5|6-7|8-9|10-12)$', '') as vak, count(*) as rondjes,
                       count(*) filter (where ls.correct * 4 >= ls.total * 3) as goed
                  from public.learn_sessions ls
                 where ls.member_id = k.id and ls.day > public.family_today(k.family_id) - 7
                 group by 1) v) end,
      'stickers', case when t.leren then (select count(*) from public.stickers s where s.member_id = k.id
          and s.earned_at > now() - interval '7 days') end,
      'vandaag', case when t.leren then (select count(*) from public.learn_sessions ls where ls.member_id = k.id
          and ls.day = public.family_today(k.family_id)) end,
      'speeltijd_max', case when t.leren then coalesce(cs.opa_oma_speeltijd, 0) end,
      'speeltijd_gegeven', case when t.leren then (select coalesce(sum(gr.minuten), 0) from public.opa_oma_groeten gr
          where gr.kind_id = k.id and gr.soort = 'speeltijd' and gr.dag = public.family_today(k.family_id)) end,
      'mijn_groeten', case when t.leren then (select coalesce(jsonb_agg(jsonb_build_object('soort', gr.soort, 'minuten', gr.minuten,
          'gezien', gr.gezien_at is not null) order by gr.created_at desc), '[]'::jsonb) from public.opa_oma_groeten gr
          where gr.kind_id = k.id and gr.van_id = m.id and gr.dag = public.family_today(k.family_id)) end
    ) order by k.created_at), '[]'::jsonb) into uit
  from public.opa_oma_toegang t
  join public.family_members k on k.id = t.kind_id
  left join public.child_settings cs on cs.member_id = k.id
  where t.opa_id = m.id and (t.bellen or t.leren);
  return jsonb_build_object('ik', jsonb_build_object('id', m.id, 'naam', m.display_name, 'avatar', m.avatar), 'kinderen', uit);
end $$;
revoke all on function public.oo_kleinkinderen(uuid) from public, anon, authenticated;
grant execute on function public.oo_kleinkinderen(uuid) to service_role;

-- Opa/oma geeft iets. Extra speeltijd alleen binnen wat de ouders per dag toestaan.
create or replace function public.oo_geef(p_actor uuid, p_kind uuid, p_soort text, p_minuten int default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  m public.family_members;
  k public.family_members;
  d date;
  max_min int;
  gegeven int;
begin
  m := public.oo_lid(p_actor);
  if m.role <> 'grandparent' then raise exception 'geen_toegang'; end if;
  select * into k from public.family_members where id = p_kind and family_id = m.family_id and role = 'child';
  if k.id is null or not exists (select 1 from public.opa_oma_toegang where opa_id = m.id and kind_id = k.id and leren) then
    raise exception 'geen_toegang';
  end if;
  if p_soort not in ('duim', 'hart', 'ster', 'knuffel', 'speeltijd') then raise exception 'bad_request'; end if;
  d := public.family_today(k.family_id);
  if (select count(*) from public.opa_oma_groeten where kind_id = k.id and van_id = m.id and dag = d) >= 20 then
    raise exception 'Voor vandaag is het genoeg. Morgen kan het weer!';
  end if;
  if p_soort = 'speeltijd' then
    select coalesce(opa_oma_speeltijd, 0) into max_min from public.child_settings where member_id = k.id;
    select coalesce(sum(minuten), 0) into gegeven from public.opa_oma_groeten where kind_id = k.id and soort = 'speeltijd' and dag = d;
    if coalesce(p_minuten, 0) not in (5, 10, 15) then raise exception 'bad_request'; end if;
    if coalesce(max_min, 0) - gegeven < p_minuten then
      raise exception 'Vandaag kan er niet meer speeltijd bij. Papa en mama bepalen hoeveel.';
    end if;
    insert into public.playtime_bonus (member_id, day, minutes, reason, created_by)
    values (k.id, d, p_minuten, 'Van ' || m.display_name, null);
  else
    p_minuten := null;
  end if;
  insert into public.opa_oma_groeten (family_id, kind_id, van_id, soort, minuten, dag)
  values (k.family_id, k.id, m.id, p_soort, p_minuten, d);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.oo_geef(uuid, uuid, text, int) from public, anon, authenticated;
grant execute on function public.oo_geef(uuid, uuid, text, int) to service_role;

-- ---------------------------------------------------------------
-- Kind: groetjes van opa en oma op het startscherm
-- ---------------------------------------------------------------
create or replace function public.kind_groeten(p_member_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.family_members where id = p_member_id and role = 'child'
                  and (user_id = auth.uid() or public.is_family_parent(family_id))) then
    raise exception 'geen_toegang';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'soort', g.soort, 'minuten', g.minuten,
            'van', o.display_name, 'avatar', o.avatar) order by g.created_at), '[]'::jsonb)
            from public.opa_oma_groeten g join public.family_members o on o.id = g.van_id
           where g.kind_id = p_member_id and g.gezien_at is null and g.created_at > now() - interval '3 days');
end $$;
revoke all on function public.kind_groeten(uuid) from public, anon;
grant execute on function public.kind_groeten(uuid) to authenticated;

create or replace function public.kind_groeten_gezien(p_member_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.family_members where id = p_member_id and role = 'child' and user_id = auth.uid()) then
    raise exception 'geen_toegang';
  end if;
  update public.opa_oma_groeten set gezien_at = now() where kind_id = p_member_id and gezien_at is null;
end $$;
revoke all on function public.kind_groeten_gezien(uuid) from public, anon;
grant execute on function public.kind_groeten_gezien(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Ouders: instellen en overzicht
-- ---------------------------------------------------------------
create or replace function public.zet_opa_oma_toegang(p_opa uuid, p_kind uuid, p_bellen boolean, p_leren boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare o public.family_members; k public.family_members;
begin
  select * into o from public.family_members where id = p_opa and role = 'grandparent';
  select * into k from public.family_members where id = p_kind and role = 'child';
  if o.id is null or k.id is null or o.family_id <> k.family_id or not public.is_family_parent(o.family_id) then
    raise exception 'geen_toegang';
  end if;
  insert into public.opa_oma_toegang (opa_id, kind_id, family_id, bellen, leren)
  values (o.id, k.id, o.family_id, coalesce(p_bellen, false), coalesce(p_leren, false))
  on conflict (opa_id, kind_id) do update set bellen = excluded.bellen, leren = excluded.leren, updated_at = now();
  -- Bellen uitgezet: een lopend gesprek stopt meteen.
  if not coalesce(p_bellen, false) then
    update public.gesprekken set status = case when status = 'belt' then 'gemist' else 'klaar' end, klaar_at = now(), kamer_url = null
     where opa_id = o.id and kind_id = k.id and status in ('belt', 'bezig');
  end if;
end $$;
revoke all on function public.zet_opa_oma_toegang(uuid, uuid, boolean, boolean) from public, anon;
grant execute on function public.zet_opa_oma_toegang(uuid, uuid, boolean, boolean) to authenticated;

create or replace function public.zet_opa_oma_speeltijd(p_kind uuid, p_minuten int)
returns void
language plpgsql security definer set search_path = ''
as $$
declare k public.family_members;
begin
  select * into k from public.family_members where id = p_kind and role = 'child';
  if k.id is null or not public.is_family_parent(k.family_id) then raise exception 'geen_toegang'; end if;
  update public.child_settings set opa_oma_speeltijd = greatest(0, least(60, p_minuten)), updated_at = now() where member_id = k.id;
end $$;
revoke all on function public.zet_opa_oma_speeltijd(uuid, int) from public, anon;
grant execute on function public.zet_opa_oma_speeltijd(uuid, int) to authenticated;

create or replace function public.opa_oma_beheer()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare fam uuid;
begin
  select family_id into fam from public.family_members
   where user_id = auth.uid() and role in ('owner', 'parent') order by created_at limit 1;
  if fam is null then raise exception 'geen_toegang'; end if;
  perform public.gesprekken_opruimen(fam);
  return jsonb_build_object(
    'opas', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'naam', o.display_name, 'avatar', o.avatar,
               'account', o.user_id is not null,
               'link', exists (select 1 from public.voorlees_gastlinks l where l.member_id = o.id and l.ingetrokken_at is null and l.verloopt_at > now()))
               order by o.created_at), '[]'::jsonb)
             from public.family_members o where o.family_id = fam and o.role = 'grandparent'),
    'kinderen', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'naam', k.display_name, 'avatar', k.avatar,
               'speeltijd', coalesce(cs.opa_oma_speeltijd, 0)) order by k.created_at), '[]'::jsonb)
             from public.family_members k left join public.child_settings cs on cs.member_id = k.id
            where k.family_id = fam and k.role = 'child'),
    'toegang', (select coalesce(jsonb_agg(jsonb_build_object('opa', t.opa_id, 'kind', t.kind_id, 'bellen', t.bellen, 'leren', t.leren)), '[]'::jsonb)
             from public.opa_oma_toegang t where t.family_id = fam),
    'tegoed', public.video_tegoed(fam),
    'gesprekken', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
             select g.id, g.status, g.created_at, g.video_sec + g.geluid_sec as duur, g.geluid_sec,
                    k.display_name as kind, k.avatar as kind_avatar, o.display_name as opa, o.avatar as opa_avatar, g.beller = k.id as kind_belde
               from public.gesprekken g join public.family_members k on k.id = g.kind_id join public.family_members o on o.id = g.opa_id
              where g.family_id = fam order by g.created_at desc limit 20) x),
    'groeten', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
             select gr.soort, gr.minuten, gr.created_at, k.display_name as kind, o.display_name as opa, o.avatar as opa_avatar
               from public.opa_oma_groeten gr join public.family_members k on k.id = gr.kind_id join public.family_members o on o.id = gr.van_id
              where gr.family_id = fam and gr.created_at > now() - interval '7 days' order by gr.created_at desc limit 20) x));
end $$;
revoke all on function public.opa_oma_beheer() from public, anon;
grant execute on function public.opa_oma_beheer() to authenticated;
