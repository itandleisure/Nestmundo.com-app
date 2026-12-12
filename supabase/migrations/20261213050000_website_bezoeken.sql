-- Eigen bezoekersstatistiek en heatmap voor www.nestmundo.com (in plaats van Google Analytics of Hotjar).
--
-- Privacy staat voorop:
-- - geen cookies, geen localStorage, geen IP-adres, geen browser-vingerafdruk, geen bezoekers-ID;
-- - elke paginaweergave staat los: we kunnen niet zien welke pagina's door dezelfde persoon zijn bekeken;
-- - van een klik bewaren we alleen waar op de pagina hij was en op welke knop of link (nooit wat iemand typt);
-- - de website kan alleen toevoegen (via twee functies), lezen kan alleen een beheerder met tweestapsverificatie;
-- - na 400 dagen gaat alles automatisch weg.

create table if not exists public.website_weergaven (
  id            bigint generated always as identity primary key,
  sleutel       uuid not null default gen_random_uuid(),  -- alleen het geopende tabblad kent deze, om de duur bij te werken
  tijd          timestamptz not null default now(),
  pad           text not null check (char_length(pad) between 1 and 200 and left(pad, 1) = '/'),
  taal          text check (taal is null or taal ~ '^[a-z]{2}$'),
  verwijzer     text check (verwijzer is null or char_length(verwijzer) <= 100),  -- alleen het domein, bv. google.com
  bron          text check (bron is null or char_length(bron) <= 60),             -- ?utm_source= of ?ref=
  apparaat      text not null check (apparaat in ('telefoon', 'tablet', 'computer')),
  nieuw_bezoek  boolean not null default true,  -- binnengekomen van buiten de site (niet doorgeklikt)
  tijdzone      text check (tijdzone is null or char_length(tijdzone) <= 40),  -- grove regio, bv. Europe/Madrid
  breedte       smallint check (breedte is null or breedte between 1 and 10000),
  hoogte        int check (hoogte is null or hoogte between 1 and 100000),        -- hoogte van de pagina in px
  duur_s        int check (duur_s is null or duur_s between 0 and 21600),
  scroll_pct    smallint check (scroll_pct is null or scroll_pct between 0 and 100),
  klikken       smallint not null default 0
);
create index if not exists website_weergaven_tijd on public.website_weergaven (tijd);
create index if not exists website_weergaven_pad on public.website_weergaven (pad, apparaat, tijd);

create table if not exists public.website_klikken (
  id           bigint generated always as identity primary key,
  weergave_id  bigint not null references public.website_weergaven (id) on delete cascade,
  tijd         timestamptz not null default now(),
  pad          text not null,
  apparaat     text not null,
  x            smallint not null check (x between 0 and 1000),  -- promille van de paginabreedte
  y            smallint not null check (y between 0 and 1000),  -- promille van de paginahoogte
  doel         text check (doel is null or char_length(doel) <= 80)  -- bv. "a /prijzen" of "button Aanmelden"
);
create index if not exists website_klikken_pad on public.website_klikken (pad, apparaat, tijd);
create index if not exists website_klikken_weergave on public.website_klikken (weergave_id);

alter table public.website_weergaven enable row level security;
alter table public.website_klikken enable row level security;
revoke all on public.website_weergaven from anon, authenticated;
revoke all on public.website_klikken from anon, authenticated;
-- Geen policies: direct lezen of schrijven kan niemand. Alles loopt via de functies hieronder.

-- Start van een paginaweergave. Geeft id en sleutel terug; die blijven alleen in het geheugen van het tabblad.
create or replace function public.website_meet_start(
  p_pad text, p_taal text default null, p_verwijzer text default null, p_bron text default null,
  p_apparaat text default 'computer', p_nieuw boolean default true, p_tijdzone text default null,
  p_breedte int default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r public.website_weergaven;
begin
  insert into public.website_weergaven (pad, taal, verwijzer, bron, apparaat, nieuw_bezoek, tijdzone, breedte)
  values (
    left(coalesce(nullif(p_pad, ''), '/'), 200),
    case when lower(p_taal) ~ '^[a-z]{2}$' then lower(p_taal) end,
    left(nullif(lower(p_verwijzer), ''), 100),
    left(nullif(lower(p_bron), ''), 60),
    case when p_apparaat in ('telefoon', 'tablet', 'computer') then p_apparaat else 'computer' end,
    coalesce(p_nieuw, true),
    left(nullif(p_tijdzone, ''), 40),
    case when p_breedte between 1 and 10000 then p_breedte end
  )
  returning * into r;

  -- Af en toe opruimen (ook als pg_cron niet aan staat)
  if random() < 0.002 then perform public.website_bezoeken_opruimen(); end if;

  return jsonb_build_object('id', r.id, 'sleutel', r.sleutel);
end;
$$;

-- Bijwerken als de bezoeker weggaat of het tabblad wisselt: duur, scrolldiepte en de nieuwe klikken.
-- Kan vaker per weergave (bij elke keer wegklikken), tot 6 uur na de start en tot 200 klikken.
create or replace function public.website_meet_einde(
  p_id bigint, p_sleutel uuid, p_duur int default null, p_scroll int default null, p_hoogte int default null,
  p_klikken jsonb default '[]'::jsonb
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r public.website_weergaven;
  ruimte int;
begin
  select * into r from public.website_weergaven
   where id = p_id and sleutel = p_sleutel and tijd > now() - interval '6 hours'
   for update;
  if not found then return; end if;

  ruimte := greatest(0, 200 - r.klikken);
  if ruimte > 0 and jsonb_typeof(p_klikken) = 'array' then
    with k as (
      select e from jsonb_array_elements(p_klikken) e limit least(ruimte, 50)
    ), ok as (
      select (e->>'x')::numeric as x, (e->>'y')::numeric as y, left(nullif(e->>'doel', ''), 80) as doel
        from k
       where jsonb_typeof(e->'x') = 'number' and jsonb_typeof(e->'y') = 'number'
    ), ins as (
      insert into public.website_klikken (weergave_id, pad, apparaat, x, y, doel)
      select r.id, r.pad, r.apparaat, least(1000, greatest(0, round(x)))::smallint,
             least(1000, greatest(0, round(y)))::smallint, doel
        from ok
      returning 1
    )
    select count(*) into ruimte from ins;
  else
    ruimte := 0;
  end if;

  update public.website_weergaven set
    duur_s     = greatest(coalesce(duur_s, 0), least(21600, greatest(0, coalesce(p_duur, 0)))),
    scroll_pct = greatest(coalesce(scroll_pct, 0), least(100, greatest(0, coalesce(p_scroll, 0)))),
    hoogte     = coalesce(case when p_hoogte between 1 and 100000 then p_hoogte end, hoogte),
    klikken    = klikken + ruimte
  where id = r.id;
end;
$$;

create or replace function public.website_bezoeken_opruimen()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.website_weergaven where tijd < now() - interval '400 days';
$$;

revoke all on function public.website_meet_start(text, text, text, text, text, boolean, text, int) from public;
revoke all on function public.website_meet_einde(bigint, uuid, int, int, int, jsonb) from public;
revoke all on function public.website_bezoeken_opruimen() from public, anon, authenticated;
grant execute on function public.website_meet_start(text, text, text, text, text, boolean, text, int) to anon, authenticated;
grant execute on function public.website_meet_einde(bigint, uuid, int, int, int, jsonb) to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('website-bezoeken-opruimen', '23 3 * * *', 'select public.website_bezoeken_opruimen()');
  end if;
end;
$$;

-- Beheer: opgetelde bezoekerscijfers over de laatste p_dagen dagen.
create or replace function public.admin_website_statistiek(p_dagen int default 28)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  tz constant text := 'Europe/Amsterdam';
  dagen int := least(400, greatest(1, coalesce(p_dagen, 28)));
  van timestamptz := date_trunc('day', now() at time zone tz) at time zone tz - make_interval(days => dagen - 1);
  res jsonb;
begin
  if not coalesce(public.is_platform_admin(), false) then
    raise exception 'alleen voor beheerders (met tweestapsverificatie)';
  end if;

  with w as (select * from public.website_weergaven where tijd >= van)
  select jsonb_build_object(
    'dagen', dagen,
    'van', (van at time zone tz)::date,
    'tot', (now() at time zone tz)::date,
    'totaal', (select jsonb_build_object(
        'weergaven', count(*),
        'bezoeken', count(*) filter (where nieuw_bezoek),
        'duur_s', coalesce(round(percentile_cont(0.5) within group (order by duur_s)), 0),
        'scroll_pct', coalesce(round(avg(scroll_pct)), 0),
        'klikken', coalesce(sum(klikken), 0)
      ) from w),
    'per_dag', coalesce((select jsonb_agg(jsonb_build_object('dag', d, 'weergaven', wg, 'bezoeken', bz) order by d) from (
        select g::date as d,
               count(w.id) as wg,
               count(w.id) filter (where w.nieuw_bezoek) as bz
          from generate_series((van at time zone tz)::date, (now() at time zone tz)::date, interval '1 day') g
          left join w on (w.tijd at time zone tz)::date = g::date
         group by g) x), '[]'::jsonb),
    'paginas', coalesce((select jsonb_agg(x order by x.weergaven desc) from (
        select pad, count(*) as weergaven, count(*) filter (where nieuw_bezoek) as binnenkomst,
               coalesce(round(percentile_cont(0.5) within group (order by duur_s)), 0) as duur_s,
               coalesce(round(avg(scroll_pct)), 0) as scroll_pct
          from w group by pad order by count(*) desc limit 50) x), '[]'::jsonb),
    'verwijzers', coalesce((select jsonb_agg(x order by x.bezoeken desc) from (
        select coalesce(verwijzer, '') as sleutel, count(*) as bezoeken
          from w where nieuw_bezoek group by 1 order by 2 desc limit 20) x), '[]'::jsonb),
    'bronnen', coalesce((select jsonb_agg(x order by x.bezoeken desc) from (
        select bron as sleutel, count(*) as bezoeken
          from w where nieuw_bezoek and bron is not null group by 1 order by 2 desc limit 20) x), '[]'::jsonb),
    'apparaten', coalesce((select jsonb_agg(x order by x.bezoeken desc) from (
        select apparaat as sleutel, count(*) as bezoeken from w group by 1) x), '[]'::jsonb),
    'talen', coalesce((select jsonb_agg(x order by x.bezoeken desc) from (
        select coalesce(taal, '') as sleutel, count(*) as bezoeken from w group by 1) x), '[]'::jsonb),
    'tijdzones', coalesce((select jsonb_agg(x order by x.bezoeken desc) from (
        select coalesce(tijdzone, '') as sleutel, count(*) as bezoeken
          from w where nieuw_bezoek group by 1 order by 2 desc limit 20) x), '[]'::jsonb)
  ) into res;
  return res;
end;
$$;

-- Beheer: heatmap van één pagina voor één soort apparaat.
create or replace function public.admin_website_heatmap(p_pad text, p_apparaat text default 'telefoon', p_dagen int default 28)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  dagen int := least(400, greatest(1, coalesce(p_dagen, 28)));
  van timestamptz := now() - make_interval(days => dagen);
  res jsonb;
begin
  if not coalesce(public.is_platform_admin(), false) then
    raise exception 'alleen voor beheerders (met tweestapsverificatie)';
  end if;

  with w as (
    select * from public.website_weergaven
     where pad = p_pad and apparaat = p_apparaat and tijd >= van
  ), k as (
    select * from public.website_klikken
     where pad = p_pad and apparaat = p_apparaat and tijd >= van
  )
  select jsonb_build_object(
    'weergaven', (select count(*) from w),
    'breedte', (select percentile_disc(0.5) within group (order by breedte) from w where breedte is not null),
    'hoogte', (select percentile_disc(0.5) within group (order by hoogte) from w where hoogte is not null),
    -- hoeveel procent van de bezoekers komt tot elk tiende deel van de pagina
    'scroll', (select coalesce(jsonb_agg(jsonb_build_object('pct', s, 'aandeel',
                 case when n = 0 then 0 else round(100.0 * bereikt / n) end) order by s), '[]'::jsonb)
               from (select s, count(*) filter (where w.scroll_pct >= s) as bereikt, count(w.id) as n
                       from generate_series(0, 100, 10) s
                       left join w on w.scroll_pct is not null
                      group by s) x),
    'klikken', coalesce((select jsonb_agg(jsonb_build_array(x, y)) from (
                 select x, y from k order by tijd desc limit 5000) x), '[]'::jsonb),
    'doelen', coalesce((select jsonb_agg(x order by x.klikken desc) from (
                 select doel, count(*) as klikken from k where doel is not null
                  group by doel order by 2 desc limit 15) x), '[]'::jsonb)
  ) into res;
  return res;
end;
$$;

revoke all on function public.admin_website_statistiek(int) from public, anon;
revoke all on function public.admin_website_heatmap(text, text, int) from public, anon;
grant execute on function public.admin_website_statistiek(int) to authenticated;
grant execute on function public.admin_website_heatmap(text, text, int) to authenticated;
