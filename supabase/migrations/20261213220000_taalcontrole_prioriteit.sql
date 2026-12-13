-- Taalcontrole behapbaar maken:
-- 1. Prioriteit: 1 = leren en spelen (woordjes, zinnen, verhalen, spellen), 2 = schermen voor kinderen, 3 = de rest
--    (ouders, coaches, partners). De controleur begint bij 1.
-- 2. Dezelfde tekst telt één keer: is "perro" één keer goedgekeurd, dan is elke andere plek met precies "perro"
--    in die taal ook goed (zelfde tekst = zelfde opname). In de lijst staat elke tekst maar één keer, met het aantal plekken.
-- 3. Beheerders kunnen een hele pagina in één keer goedkeuren (taalcontrole_goed_veel).

create or replace function public.taalcontrole_prio(p_sleutel text)
returns integer language sql immutable set search_path = ''
as $$
  select case when split_part(p_sleutel, '.', 1) <> 'ui' then 1
              when split_part(p_sleutel, '.', 2) in ('kind', 'lib', 'comp', 'huisstijl', 'speelvriend', 'tekenboek', 'les') then 2
              else 3 end
$$;

create index if not exists taalcontrole_stand_tekst on public.taalcontrole_stand (taal, tekst) where status = 'goed';

drop function if exists public.taalcontrole_rijen(text, text);
create function public.taalcontrole_rijen(p_taal text, p_vergelijk text)
returns table (sleutel text, groep text, prio integer, tekst text, bron text, staat text, reden text, versie integer)
language sql stable security definer set search_path = ''
as $$
  with t as (select e.key as sleutel, e.value as tekst from public.taalpakketten p, jsonb_each_text(p.teksten) e where p.taal = p_taal),
       nl as (select e.key as sleutel, e.value as tekst from public.taalpakketten p, jsonb_each_text(p.teksten) e where p.taal = 'nl'),
       v as (select e.key as sleutel, e.value as tekst from public.taalpakketten p, jsonb_each_text(p.teksten) e where p.taal = p_vergelijk),
       ok as (select distinct s.tekst from public.taalcontrole_stand s where s.taal = p_taal and s.status = 'goed')
  select t.sleutel, public.taalcontrole_groep(t.sleutel), public.taalcontrole_prio(t.sleutel), t.tekst, v.tekst,
         case when s.status = 'opnieuw' then 'opnieuw'
              when s.status = 'goed' and s.tekst = t.tekst and (p_taal = 'nl' or s.bron_tekst is not distinct from nl.tekst) then 'goed'
              when (s.status is null or s.status = 'goed' and s.tekst <> t.tekst) and ok.tekst is not null then 'goed'
              else 'nieuw' end,
         case when ok.tekst is not null and (s.status is null or s.tekst <> t.tekst) then null
              when s.status = 'goed' and s.tekst <> t.tekst then 'tekst'
              when s.status = 'goed' and p_taal <> 'nl' and s.bron_tekst is distinct from nl.tekst then 'bron'
              else null end,
         coalesce(s.versie, 1)
  from t
  left join nl on nl.sleutel = t.sleutel
  left join v on v.sleutel = t.sleutel
  left join public.taalcontrole_stand s on s.taal = p_taal and s.sleutel = t.sleutel
  left join ok on ok.tekst = t.tekst;
$$;
revoke all on function public.taalcontrole_rijen(text, text) from public, anon, authenticated;

create or replace function public.taalcontrole_overzicht(p_taal text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.taalcontrole_mag(p_taal) then raise exception 'Geen toegang tot deze taal'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('groep', g.groep, 'prio', g.prio, 'totaal', g.totaal, 'goed', g.goed,
                                    'nieuw', g.nieuw, 'opnieuw', g.opnieuw) order by g.prio, g.groep), '[]'::jsonb)
          from (select r.groep, min(r.prio) prio, count(distinct r.tekst) totaal,
                       count(distinct r.tekst) filter (where r.staat = 'goed') goed,
                       count(distinct r.tekst) filter (where r.staat = 'nieuw') nieuw,
                       count(distinct r.tekst) filter (where r.staat = 'opnieuw') opnieuw
                from public.taalcontrole_rijen(p_taal, 'nl') r group by r.groep) g);
end;
$$;

-- Lijst met prioriteit (0 = alle) en één regel per tekst. 'aantal' = op hoeveel plekken deze tekst staat.
drop function if exists public.taalcontrole_lijst(text, text, text, text, text);
create or replace function public.taalcontrole_lijst(p_taal text, p_vergelijk text, p_groep text, p_filter text,
  p_zoek text default '', p_prio integer default 0)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.taalcontrole_mag(p_taal) then raise exception 'Geen toegang tot deze taal'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
            'sleutel', r.sleutel, 'tekst', r.tekst, 'bron', r.bron, 'staat', r.staat, 'reden', r.reden, 'versie', r.versie,
            'prio', r.prio, 'aantal', r.aantal,
            'vorige', (select jsonb_build_object('versie', h.versie, 'tekst', h.tekst, 'nieuwe_tekst', h.nieuwe_tekst, 'uitspraak', h.uitspraak,
                                                 'opmerking', h.opmerking, 'opnames', to_jsonb(h.opnames), 'at', h.at)
                       from public.taalcontrole_historie h
                       where h.taal = p_taal and h.sleutel = r.sleutel and h.oordeel = 'fout' and r.staat = 'opnieuw'
                       order by h.id desc limit 1)
          ) order by (r.staat = 'opnieuw') desc, r.prio, r.sleutel), '[]'::jsonb)
          from (select distinct on (x.tekst, x.staat) x.*, count(*) over (partition by x.tekst) as aantal
                from public.taalcontrole_rijen(p_taal, p_vergelijk) x
                where (p_groep = '' or x.groep = p_groep)
                  and (coalesce(p_prio, 0) = 0 or x.prio = p_prio)
                  and case p_filter when 'te_doen' then x.staat <> 'goed' when 'goed' then x.staat = 'goed' else true end
                  and (coalesce(p_zoek, '') = '' or x.tekst ilike '%' || p_zoek || '%' or x.bron ilike '%' || p_zoek || '%'
                       or x.sleutel ilike '%' || p_zoek || '%')
                order by x.tekst, x.staat, x.prio, x.sleutel) r);
end;
$$;

-- Beheerders: een hele pagina in één keer goedkeuren.
create or replace function public.taalcontrole_goed_veel(p_taal text, p_sleutels text[])
returns integer language plpgsql security definer set search_path = ''
as $$
declare s text; n int := 0;
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  foreach s in array coalesce(p_sleutels, '{}') loop
    perform public.taalcontrole_goed(p_taal, s, '{}');
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on function public.taalcontrole_lijst(text, text, text, text, text, integer), public.taalcontrole_goed_veel(text, text[]) from public, anon;
grant execute on function public.taalcontrole_lijst(text, text, text, text, text, integer), public.taalcontrole_goed_veel(text, text[]) to authenticated;

-- Overzicht per taal voor beheerders: ook per tekst tellen.
create or replace function public.admin_taalcontrole_open()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('taal', p.taal, 'naam_nl', p.naam_nl, 'vlag', p.vlag,
            'totaal', x.totaal, 'goed', x.goed, 'nieuw', x.nieuw, 'opnieuw', x.opnieuw, 'prio1_open', x.prio1_open,
            'controleurs', (select count(*) from public.taalcontroleurs c where c.actief and p.taal = any(c.talen)))
            order by p.taal), '[]'::jsonb)
          from public.taalpakketten p
          cross join lateral (select count(distinct r.tekst) totaal, count(distinct r.tekst) filter (where r.staat = 'goed') goed,
                                     count(distinct r.tekst) filter (where r.staat = 'nieuw') nieuw,
                                     count(distinct r.tekst) filter (where r.staat = 'opnieuw') opnieuw,
                                     count(distinct r.tekst) filter (where r.staat <> 'goed' and r.prio = 1) prio1_open
                              from public.taalcontrole_rijen(p.taal, 'nl') r) x);
end;
$$;
