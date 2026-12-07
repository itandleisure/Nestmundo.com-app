-- Uitjes: soorten Waterpark, Kinderboerderij, IJsbaan, Skatepark en Klimhal, en het kenmerk "skatepark"
-- (een plek met een skatepark erbij komt ook bij het filter Skatepark).
alter table public.plekken drop constraint if exists plekken_soort_check;
update public.plekken set soort = 'Waterpark'
 where id in ('6e570001-0000-4000-8000-000000000001', '6e570001-0000-4000-8000-000000000003', '6e570001-0000-4000-8000-000000000004');
alter table public.plekken add constraint plekken_soort_check check (soort in (
  'Speeltuin', 'Indoor speelparadijs', 'Trampolinepark', 'Pretpark', 'Waterpark', 'Minigolf', 'Bowling', 'Klimbos', 'Klimhal',
  'Skatepark', 'IJsbaan', 'Dieren', 'Kinderboerderij', 'Zwembad', 'Strand', 'Natuur', 'Wandelen', 'Museum', 'Cultuur',
  'Kindvriendelijk restaurant', 'Restaurant', 'Overig'));

alter table public.plekken drop constraint if exists plekken_kenmerken_check;
alter table public.plekken add constraint plekken_kenmerken_check
  check (kenmerken <@ array['kinderfeestjes', 'regen', 'speelplek', 'ondiep', 'schaduw', 'kinderen', 'skatepark']::text[]);

create or replace function public.schone_kenmerken(p text[])
returns text[]
language sql immutable set search_path = ''
as $$
  select coalesce(array_agg(distinct k order by k), '{}')
  from unnest(coalesce(p, '{}')) k
  where k = any (array['kinderfeestjes', 'regen', 'speelplek', 'ondiep', 'schaduw', 'kinderen', 'skatepark']);
$$;

-- Parque del Mediterráneo heeft ook een skatepark.
update public.plekken set kenmerken = array['schaduw', 'skatepark']
 where id = '6e570005-0000-4000-8000-000000000001';

-- Startplekken.
insert into public.plekken (id, naam, soort, plaats, omschrijving, prijs, kenmerken) values
  ('6e570006-0000-4000-8000-000000000002', 'Bobby Jump', 'Trampolinepark', 'Calle Tucídides 38, Málaga',
   'Groot trampolinepark met basketbal, trefbal, een schuimbak en reuzenglijbanen die in een ballenbak eindigen. Aparte hoek voor de kleintjes en een groot café. Doordeweeks vooral ''s middags en ''s avonds open.',
   'betaald', array['kinderfeestjes', 'regen']),
  ('6e570007-0000-4000-8000-000000000001', 'SpaceBlock', 'Klimhal', 'Calle la Bohème 21, Cruz de Humilladero, Málaga',
   'Klimhal (boulderen) voor alle leeftijden. Vraag vooraf naar kinderlessen en schoentjes in kindermaten.',
   'betaald', array['regen'])
on conflict (id) do nothing;
