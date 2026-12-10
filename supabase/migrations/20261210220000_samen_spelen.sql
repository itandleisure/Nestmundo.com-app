-- Samen spelen: online tegen vriendjes (en broertjes en zusjes), met klassementen.
--
-- Privacy:
-- * Kinderen spelen alleen tegen kinderen uit het eigen gezin of tegen een vriendje dat BEIDE ouders hebben
--   goedgekeurd: de ouder van kind A vult de vriendcode van kind B in, de ouder van kind B keurt goed.
-- * Andere kinderen zien nooit een echte naam of foto, alleen een bijnaam die uit vaste woorden bestaat
--   (bijv. "Snelle Uil 42"). Zo kan er geen naam, adres of scheldwoord in een bijnaam staan.
-- * Ouders kunnen een vriendje een eigen naam geven ("Sam van voetbal"); die naam ziet alleen hun eigen gezin.
-- * Het klassement per land staat standaard UIT. Alleen een ouder zet het aan. Ook dan staat er alleen de
--   bijnaam en het aantal punten in, geen gezin of plaats.
-- * De spelstand (bijv. waar de bootjes liggen) staat in een aparte tabel die alleen de server kan lezen.
-- * Geen chat: kinderen kunnen elkaar niets sturen, alleen een spel uitnodigen en zetten doen.

-- ---------------------------------------------------------------
-- Woorden voor de bijnamen (de app toont ze in de eigen taal)
-- ---------------------------------------------------------------
create or replace function public.samen_bijvoeglijk()
returns text[] language sql immutable as $$
  select array['snel','dapper','vrolijk','sterk','slim','stoer','wild','vrij','blij','groot','lenig','kalm','taai','sprankel']
$$;

create or replace function public.samen_dieren()
returns text[] language sql immutable as $$
  select array['uil','vos','panda','dolfijn','tijger','leeuw','beer','haas','egel','schildpad','pinguin','koala','otter','valk','eekhoorn','walvis']
$$;

-- ---------------------------------------------------------------
-- Spelprofiel per kind
-- ---------------------------------------------------------------
create table public.spel_profielen (
  member_id uuid primary key references public.family_members (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  bijnaam_a text not null check (bijnaam_a = any (public.samen_bijvoeglijk())),
  bijnaam_b text not null check (bijnaam_b = any (public.samen_dieren())),
  nummer smallint not null check (nummer between 1 and 99),
  -- Code die een ouder aan een andere ouder geeft om vriendjes te worden. Zonder 0/O en 1/I.
  vriendcode text not null unique check (vriendcode ~ '^[A-HJ-NP-Z2-9]{6}$'),
  online boolean not null default true,      -- ouder: samen spelen aan of uit
  openbaar boolean not null default false,   -- ouder: meedoen in het klassement van het land
  land text check (land in ('NL','BE','DE','ES','IT','FR','GB','PT','AT','CH','LU','IE')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index spel_profielen_family_idx on public.spel_profielen (family_id);
alter table public.spel_profielen enable row level security;
-- Geen policies: alles via de functies hieronder.

create table public.spel_vriendjes (
  id uuid primary key default gen_random_uuid(),
  kind_a uuid not null references public.family_members (id) on delete cascade, -- de ouder van dit kind vroeg
  kind_b uuid not null references public.family_members (id) on delete cascade,
  gezin_a uuid not null references public.families (id) on delete cascade,
  gezin_b uuid not null references public.families (id) on delete cascade,
  ok_b boolean not null default false, -- de ouder van kind B heeft goedgekeurd (A deed dat door het te vragen)
  label_a text check (char_length(label_a) <= 40), -- hoe gezin A dit vriendje noemt (alleen gezin A ziet dit)
  label_b text check (char_length(label_b) <= 40),
  created_at timestamptz not null default now(),
  goedgekeurd_op timestamptz,
  check (kind_a <> kind_b),
  check (gezin_a <> gezin_b)
);
create unique index spel_vriendjes_paar_idx on public.spel_vriendjes (least(kind_a, kind_b), greatest(kind_a, kind_b));
create index spel_vriendjes_b_idx on public.spel_vriendjes (gezin_b) where not ok_b;
alter table public.spel_vriendjes enable row level security;

-- Pogingen om een vriendcode in te vullen (tegen raden).
create table public.spel_code_pogingen (
  id bigint generated always as identity primary key,
  family_id uuid not null references public.families (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index spel_code_pogingen_idx on public.spel_code_pogingen (family_id, created_at desc);
alter table public.spel_code_pogingen enable row level security;

-- ---------------------------------------------------------------
-- Partijen
-- ---------------------------------------------------------------
create table public.samen_partijen (
  id uuid primary key default gen_random_uuid(),
  spel text not null check (spel in ('vier','zee','hokjes','drie')),
  groep text not null check (groep in ('3-5','6-7','8-9','10-12')),
  speler_a uuid not null references public.family_members (id) on delete cascade, -- nodigde uit, begint
  speler_b uuid not null references public.family_members (id) on delete cascade,
  status text not null default 'uitnodiging'
    check (status in ('uitnodiging','bezig','klaar','opgegeven','geweigerd','ingetrokken','gestopt','verlopen')),
  beurt smallint not null default 0 check (beurt in (0, 1)),
  winnaar smallint check (winnaar in (0, 1)),
  punten_a smallint not null default 0,
  punten_b smallint not null default 0,
  versie int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  klaar_op timestamptz,
  check (speler_a <> speler_b)
);
create index samen_partijen_a_idx on public.samen_partijen (speler_a, updated_at desc);
create index samen_partijen_b_idx on public.samen_partijen (speler_b, updated_at desc);
create index samen_partijen_klaar_idx on public.samen_partijen (klaar_op) where klaar_op is not null;
alter table public.samen_partijen enable row level security;
create policy "eigen partijen lezen" on public.samen_partijen for select to authenticated
  using (speler_a in (select public.my_member_ids()) or speler_b in (select public.my_member_ids()));
-- Schrijven doet alleen de serverfunctie samenspelen (die controleert elke zet).

-- De volledige spelstand. Alleen de server leest dit (de bootjes van de ander zijn geheim).
create table public.samen_staat (
  partij_id uuid primary key references public.samen_partijen (id) on delete cascade,
  staat jsonb not null
);
alter table public.samen_staat enable row level security;

-- Live meekijken: de app hoort meteen als de ander een zet doet.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.samen_partijen;
  end if;
end $$;

-- ---------------------------------------------------------------
-- Hulpfuncties
-- ---------------------------------------------------------------
create or replace function public.samen_nieuwe_vriendcode()
returns text language plpgsql volatile set search_path = '' as $$
declare
  tekens constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(tekens, 1 + floor(random() * length(tekens))::int, 1);
    end loop;
    exit when not exists (select 1 from public.spel_profielen where vriendcode = c);
  end loop;
  return c;
end $$;

-- Profiel van een kind; wordt de eerste keer vanzelf gemaakt met een willekeurige bijnaam.
create or replace function public.samen_profiel(p_member uuid)
returns public.spel_profielen
language plpgsql volatile security definer set search_path = '' as $$
declare
  p public.spel_profielen;
  m public.family_members;
begin
  select * into p from public.spel_profielen where member_id = p_member;
  if found then return p; end if;
  select * into m from public.family_members where id = p_member;
  if not found or m.role <> 'child' then return null; end if;
  insert into public.spel_profielen (member_id, family_id, bijnaam_a, bijnaam_b, nummer, vriendcode)
  values (
    p_member, m.family_id,
    (public.samen_bijvoeglijk())[1 + floor(random() * array_length(public.samen_bijvoeglijk(), 1))::int],
    (public.samen_dieren())[1 + floor(random() * array_length(public.samen_dieren(), 1))::int],
    1 + floor(random() * 99)::int,
    public.samen_nieuwe_vriendcode()
  )
  on conflict (member_id) do nothing;
  select * into p from public.spel_profielen where member_id = p_member;
  return p;
end $$;
revoke all on function public.samen_profiel(uuid) from public, anon, authenticated;
grant execute on function public.samen_profiel(uuid) to service_role;

-- Mogen deze twee kinderen tegen elkaar spelen?
create or replace function public.samen_mag(p_a uuid, p_b uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select p_a <> p_b
    and exists (select 1 from public.family_members where id = p_a and role = 'child')
    and exists (select 1 from public.family_members where id = p_b and role = 'child')
    and coalesce((select online from public.spel_profielen where member_id = p_a), true)
    and coalesce((select online from public.spel_profielen where member_id = p_b), true)
    and (
      (select family_id from public.family_members where id = p_a) = (select family_id from public.family_members where id = p_b)
      or exists (
        select 1 from public.spel_vriendjes v
        where v.ok_b and ((v.kind_a = p_a and v.kind_b = p_b) or (v.kind_a = p_b and v.kind_b = p_a))
      )
    );
$$;
revoke all on function public.samen_mag(uuid, uuid) from public, anon, authenticated;
grant execute on function public.samen_mag(uuid, uuid) to service_role;

-- Is dit gezinslid van de ingelogde gebruiker zelf (het kind dat speelt)?
create or replace function public.samen_is_ik(p_member uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.family_members where id = p_member and user_id = auth.uid());
$$;

-- Oude uitnodigingen en stilgevallen spellen opruimen.
create or replace function public.samen_opruimen(p_member uuid)
returns void language sql volatile security definer set search_path = '' as $$
  update public.samen_partijen set status = 'verlopen', updated_at = now(), versie = versie + 1
  where (speler_a = p_member or speler_b = p_member)
    and ((status = 'uitnodiging' and updated_at < now() - interval '3 days')
      or (status = 'bezig' and updated_at < now() - interval '14 days'));
$$;
revoke all on function public.samen_opruimen(uuid) from public, anon, authenticated;
grant execute on function public.samen_opruimen(uuid) to service_role;
revoke all on function public.samen_nieuwe_vriendcode() from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Voor het kind
-- ---------------------------------------------------------------
create or replace function public.samen_ik(p_member uuid)
returns json
language plpgsql volatile security definer set search_path = '' as $$
declare p public.spel_profielen;
begin
  if not public.can_manage_member(p_member) then raise exception 'geen_toegang'; end if;
  p := public.samen_profiel(p_member);
  if p is null then return null; end if;
  return json_build_object('bijnaam_a', p.bijnaam_a, 'bijnaam_b', p.bijnaam_b, 'nummer', p.nummer,
    'online', p.online, 'openbaar', p.openbaar, 'land', p.land);
end $$;

-- Kind of ouder kiest een andere bijnaam (alleen uit de vaste woorden).
create or replace function public.samen_bijnaam(p_member uuid, p_a text, p_b text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.can_manage_member(p_member) then raise exception 'geen_toegang'; end if;
  if not (p_a = any (public.samen_bijvoeglijk())) or not (p_b = any (public.samen_dieren())) then
    raise exception 'onbekend_woord';
  end if;
  perform public.samen_profiel(p_member);
  update public.spel_profielen set bijnaam_a = p_a, bijnaam_b = p_b, updated_at = now() where member_id = p_member;
end $$;

-- Tegen wie mag ik spelen? Broertjes en zusjes (met hun naam) en goedgekeurde vriendjes
-- (met de naam die mijn ouders gaven, anders de bijnaam).
create or replace function public.samen_tegenstanders(p_member uuid)
returns table (member_id uuid, soort text, naam text, avatar text, bijnaam_a text, bijnaam_b text, nummer smallint)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  ik public.family_members;
begin
  if not public.samen_is_ik(p_member) and not public.can_manage_member(p_member) then raise exception 'geen_toegang'; end if;
  select * into ik from public.family_members where id = p_member;
  if ik.role <> 'child' then return; end if;
  if not coalesce((public.samen_profiel(p_member)).online, true) then return; end if;
  -- Zorg dat iedereen een profiel heeft.
  perform public.samen_profiel(m.id) from public.family_members m where m.family_id = ik.family_id and m.role = 'child';
  return query
    select m.id, 'gezin'::text, m.display_name, m.avatar, p.bijnaam_a, p.bijnaam_b, p.nummer
    from public.family_members m join public.spel_profielen p on p.member_id = m.id
    where m.family_id = ik.family_id and m.role = 'child' and m.id <> p_member and p.online
    union all
    select p.member_id, 'vriend'::text,
      case when v.kind_a = p_member then v.label_a else v.label_b end,
      null::text, p.bijnaam_a, p.bijnaam_b, p.nummer
    from public.spel_vriendjes v
    join public.spel_profielen p on p.member_id = case when v.kind_a = p_member then v.kind_b else v.kind_a end
    where v.ok_b and (v.kind_a = p_member or v.kind_b = p_member) and p.online;
end $$;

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

-- Klassement.
-- p_bereik 'vrienden': ik, mijn broertjes en zusjes en mijn goedgekeurde vriendjes (met de namen die ik ken).
-- p_bereik 'land': alle kinderen in mijn leeftijdsgroep in het gekozen land waarvan een ouder dat heeft aangezet,
--   alleen met bijnaam. p_spel null = alle spellen samen. p_week = alleen deze week (vanaf maandag).
create or replace function public.samen_klassement(p_member uuid, p_bereik text, p_spel text default null,
  p_week boolean default true, p_land text default null)
returns json
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_ik public.family_members;
  v_mijn public.spel_profielen;
  vanaf timestamptz := case when p_week then date_trunc('week', now()) else '-infinity'::timestamptz end;
  v_land text;
  uit json;
begin
  if not public.samen_is_ik(p_member) and not public.can_manage_member(p_member) then raise exception 'geen_toegang'; end if;
  select * into v_ik from public.family_members where id = p_member;
  select * into v_mijn from public.spel_profielen where member_id = p_member;

  if p_bereik = 'vrienden' then
    with kring as (
      select p_member as id
      union select m.id from public.family_members m where m.family_id = v_ik.family_id and m.role = 'child'
      union select case when v.kind_a = p_member then v.kind_b else v.kind_a end
        from public.spel_vriendjes v where v.ok_b and (v.kind_a = p_member or v.kind_b = p_member)
    ), punten as (
      select speler_a as id, punten_a as p from public.samen_partijen
        where klaar_op >= vanaf and (p_spel is null or spel = p_spel)
      union all
      select speler_b, punten_b from public.samen_partijen
        where klaar_op >= vanaf and (p_spel is null or spel = p_spel)
    )
    select coalesce(json_agg(r order by r.punten desc, r.ik desc), '[]'::json) into uit from (
      select k.id = p_member as ik,
        case when m.family_id = v_ik.family_id then m.display_name
          else (select case when v.kind_a = p_member then v.label_a else v.label_b end from public.spel_vriendjes v
                where (v.kind_a = p_member and v.kind_b = k.id) or (v.kind_b = p_member and v.kind_a = k.id)) end as naam,
        case when m.family_id = v_ik.family_id then m.avatar end as avatar,
        sp.bijnaam_a, sp.bijnaam_b, sp.nummer,
        coalesce((select sum(p) from punten where punten.id = k.id), 0)::int as punten
      from kring k
      join public.family_members m on m.id = k.id
      left join public.spel_profielen sp on sp.member_id = k.id
    ) r;
    return json_build_object('bereik', 'vrienden', 'rijen', uit);
  end if;

  -- Land
  v_land := coalesce(p_land, v_mijn.land, 'NL');
  with mee as (
    select sp.member_id, sp.bijnaam_a, sp.bijnaam_b, sp.nummer
    from public.spel_profielen sp join public.family_members m on m.id = sp.member_id
    where sp.openbaar and sp.land = v_land and m.role = 'child'
      and coalesce(m.age_band, '6-7') = coalesce(v_ik.age_band, '6-7')
  ), punten as (
    select speler_a as id, punten_a as p from public.samen_partijen
      where klaar_op >= vanaf and (p_spel is null or spel = p_spel) and speler_a in (select member_id from mee)
    union all
    select speler_b, punten_b from public.samen_partijen
      where klaar_op >= vanaf and (p_spel is null or spel = p_spel) and speler_b in (select member_id from mee)
  ), stand as (
    select mee.member_id = p_member as ik, mee.bijnaam_a, mee.bijnaam_b, mee.nummer,
      coalesce((select sum(p) from punten where punten.id = mee.member_id), 0)::int as punten
    from mee
  ), geplaatst as (
    select *, rank() over (order by punten desc) as plek from stand where punten > 0 or ik
  )
  select coalesce(json_agg(g order by g.plek, g.ik desc), '[]'::json) into uit
  from (select * from geplaatst where plek <= 25 or ik) g;
  return json_build_object('bereik', 'land', 'land', v_land, 'groep', coalesce(v_ik.age_band, '6-7'),
    'doe_mee', coalesce(v_mijn.openbaar, false) and v_mijn.land = v_land, 'rijen', uit);
end $$;

-- ---------------------------------------------------------------
-- Voor ouders (mobiel): vriendjes beheren en instellingen
-- ---------------------------------------------------------------
create or replace function public.samen_ouder_overzicht(p_family uuid)
returns json
language plpgsql volatile security definer set search_path = '' as $$
declare uit json;
begin
  if not public.is_family_parent(p_family) then raise exception 'geen_toegang'; end if;
  perform public.samen_profiel(m.id) from public.family_members m where m.family_id = p_family and m.role = 'child';
  select coalesce(json_agg(k order by k.created_at), '[]'::json) into uit from (
    select m.id as member_id, m.display_name, m.avatar, m.age_band, m.created_at,
      p.bijnaam_a, p.bijnaam_b, p.nummer, p.vriendcode, p.online, p.openbaar, p.land,
      (select coalesce(json_agg(json_build_object(
          'id', v.id,
          'label', case when v.kind_a = m.id then v.label_a else v.label_b end,
          'bijnaam_a', vp.bijnaam_a, 'bijnaam_b', vp.bijnaam_b, 'nummer', vp.nummer,
          'gezin', vf.name,
          'status', case when v.ok_b then 'vriendjes' when v.kind_a = m.id then 'wacht_op_ander' else 'wacht_op_jou' end
        ) order by v.ok_b, v.created_at desc), '[]'::json)
        from public.spel_vriendjes v
        join public.spel_profielen vp on vp.member_id = case when v.kind_a = m.id then v.kind_b else v.kind_a end
        join public.families vf on vf.id = vp.family_id
        where v.kind_a = m.id or v.kind_b = m.id) as vriendjes
    from public.family_members m
    join public.spel_profielen p on p.member_id = m.id
    where m.family_id = p_family and m.role = 'child'
  ) k;
  return uit;
end $$;

-- Hoeveel vriendjesverzoeken wachten op mij (voor de melding op het ouderscherm)?
create or replace function public.samen_verzoeken()
returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.spel_vriendjes v
  where not v.ok_b and public.is_family_parent(v.gezin_b);
$$;

create or replace function public.samen_instellen(p_member uuid, p_online boolean, p_openbaar boolean, p_land text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare fam uuid;
begin
  select family_id into fam from public.family_members where id = p_member and role = 'child';
  if fam is null or not public.is_family_parent(fam) then raise exception 'geen_toegang'; end if;
  perform public.samen_profiel(p_member);
  update public.spel_profielen
  set online = coalesce(p_online, online), openbaar = coalesce(p_openbaar, openbaar),
      land = coalesce(p_land, land), updated_at = now()
  where member_id = p_member;
  if p_online = false then
    update public.samen_partijen set status = 'gestopt', updated_at = now(), versie = versie + 1
    where (speler_a = p_member or speler_b = p_member) and status in ('uitnodiging', 'bezig');
  end if;
end $$;

create or replace function public.samen_code_vernieuwen(p_member uuid)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare fam uuid; c text;
begin
  select family_id into fam from public.family_members where id = p_member and role = 'child';
  if fam is null or not public.is_family_parent(fam) then raise exception 'geen_toegang'; end if;
  perform public.samen_profiel(p_member);
  c := public.samen_nieuwe_vriendcode();
  update public.spel_profielen set vriendcode = c, updated_at = now() where member_id = p_member;
  return c;
end $$;

-- Ouder van p_member vult de vriendcode van een ander kind in. Heeft de andere ouder dit paar al gevraagd,
-- dan zijn ze meteen vriendjes; anders moet de andere ouder nog goedkeuren.
create or replace function public.samen_vriend_vragen(p_member uuid, p_code text, p_label text default null)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  fam uuid;
  ander public.spel_profielen;
  bestaand public.spel_vriendjes;
  code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  select family_id into fam from public.family_members where id = p_member and role = 'child';
  if fam is null or not public.is_family_parent(fam) then raise exception 'geen_toegang'; end if;
  if (select count(*) from public.spel_code_pogingen where family_id = fam and created_at > now() - interval '1 day') >= 30 then
    raise exception 'te_vaak';
  end if;
  insert into public.spel_code_pogingen (family_id) values (fam);
  perform public.samen_profiel(p_member);
  select * into ander from public.spel_profielen where vriendcode = code;
  if not found then raise exception 'code_onbekend'; end if;
  if ander.family_id = fam then raise exception 'eigen_gezin'; end if;

  select * into bestaand from public.spel_vriendjes
  where (kind_a = p_member and kind_b = ander.member_id) or (kind_a = ander.member_id and kind_b = p_member);
  if found then
    if bestaand.ok_b then return 'al_vriendjes'; end if;
    if bestaand.kind_b = p_member then
      update public.spel_vriendjes set ok_b = true, goedgekeurd_op = now(), label_b = coalesce(nullif(trim(p_label), ''), label_b)
      where id = bestaand.id;
      return 'vriendjes';
    end if;
    return 'wacht';
  end if;
  if (select count(*) from public.spel_vriendjes where gezin_a = fam and not ok_b) >= 20 then raise exception 'te_veel_open'; end if;
  insert into public.spel_vriendjes (kind_a, kind_b, gezin_a, gezin_b, label_a)
  values (p_member, ander.member_id, fam, ander.family_id, nullif(left(trim(coalesce(p_label, '')), 40), ''));
  return 'gevraagd';
end $$;

create or replace function public.samen_vriend_antwoord(p_id uuid, p_ja boolean, p_label text default null)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v public.spel_vriendjes;
begin
  select * into v from public.spel_vriendjes where id = p_id;
  if not found or not public.is_family_parent(v.gezin_b) then raise exception 'geen_toegang'; end if;
  if p_ja then
    update public.spel_vriendjes set ok_b = true, goedgekeurd_op = now(),
      label_b = coalesce(nullif(left(trim(coalesce(p_label, '')), 40), ''), label_b)
    where id = p_id;
  else
    delete from public.spel_vriendjes where id = p_id;
  end if;
end $$;

create or replace function public.samen_vriend_label(p_id uuid, p_label text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v public.spel_vriendjes; l text := nullif(left(trim(coalesce(p_label, '')), 40), '');
begin
  select * into v from public.spel_vriendjes where id = p_id;
  if not found then raise exception 'geen_toegang'; end if;
  if public.is_family_parent(v.gezin_a) then update public.spel_vriendjes set label_a = l where id = p_id;
  elsif public.is_family_parent(v.gezin_b) then update public.spel_vriendjes set label_b = l where id = p_id;
  else raise exception 'geen_toegang'; end if;
end $$;

-- Ouder (van een van beide kanten) haalt een vriendje weg. Lopende spellen stoppen meteen.
create or replace function public.samen_vriend_weg(p_id uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v public.spel_vriendjes;
begin
  select * into v from public.spel_vriendjes where id = p_id;
  if not found or not (public.is_family_parent(v.gezin_a) or public.is_family_parent(v.gezin_b)) then
    raise exception 'geen_toegang';
  end if;
  update public.samen_partijen set status = 'gestopt', updated_at = now(), versie = versie + 1
  where status in ('uitnodiging', 'bezig')
    and ((speler_a = v.kind_a and speler_b = v.kind_b) or (speler_a = v.kind_b and speler_b = v.kind_a));
  delete from public.spel_vriendjes where id = p_id;
end $$;

-- Ouders zien met wie hun kind de laatste tijd speelde (geen zetten, alleen wie, welk spel en de uitslag).
create or replace function public.samen_ouder_partijen(p_member uuid)
returns json
language plpgsql stable security definer set search_path = '' as $$
declare fam uuid; uit json;
begin
  select family_id into fam from public.family_members where id = p_member and role = 'child';
  if fam is null or not public.is_family_parent(fam) then raise exception 'geen_toegang'; end if;
  select coalesce(json_agg(x order by x.updated_at desc), '[]'::json) into uit from (
    select sp.spel, sp.status, sp.updated_at,
      case when sp.status in ('klaar','opgegeven') then
        case when sp.winnaar is null then 'gelijk'
             when (sp.winnaar = 0) = (sp.speler_a = p_member) then 'gewonnen' else 'verloren' end end as uitslag,
      case when t.family_id = fam then t.display_name
        else coalesce((select case when v.kind_a = p_member then v.label_a else v.label_b end from public.spel_vriendjes v
              where (v.kind_a = p_member and v.kind_b = t.id) or (v.kind_b = p_member and v.kind_a = t.id)), '') end as tegen_naam,
      tp.bijnaam_a as tegen_a, tp.bijnaam_b as tegen_b, tp.nummer as tegen_nummer
    from public.samen_partijen sp
    join public.family_members t on t.id = case when sp.speler_a = p_member then sp.speler_b else sp.speler_a end
    left join public.spel_profielen tp on tp.member_id = t.id
    where (sp.speler_a = p_member or sp.speler_b = p_member) and sp.updated_at > now() - interval '30 days'
    limit 30
  ) x;
  return uit;
end $$;

grant execute on function public.samen_ik(uuid), public.samen_bijnaam(uuid, text, text), public.samen_tegenstanders(uuid),
  public.samen_mijn_partijen(uuid), public.samen_klassement(uuid, text, text, boolean, text),
  public.samen_ouder_overzicht(uuid), public.samen_verzoeken(), public.samen_instellen(uuid, boolean, boolean, text),
  public.samen_code_vernieuwen(uuid), public.samen_vriend_vragen(uuid, text, text), public.samen_vriend_antwoord(uuid, boolean, text),
  public.samen_vriend_label(uuid, text), public.samen_vriend_weg(uuid), public.samen_ouder_partijen(uuid), public.samen_is_ik(uuid)
  to authenticated;
revoke execute on function public.samen_ik(uuid), public.samen_bijnaam(uuid, text, text), public.samen_tegenstanders(uuid),
  public.samen_mijn_partijen(uuid), public.samen_klassement(uuid, text, text, boolean, text),
  public.samen_ouder_overzicht(uuid), public.samen_verzoeken(), public.samen_instellen(uuid, boolean, boolean, text),
  public.samen_code_vernieuwen(uuid), public.samen_vriend_vragen(uuid, text, text), public.samen_vriend_antwoord(uuid, boolean, text),
  public.samen_vriend_label(uuid, text), public.samen_vriend_weg(uuid), public.samen_ouder_partijen(uuid), public.samen_is_ik(uuid)
  from anon, public;
