-- Weekrooster voor taalcoaches: uren met één tik aan- of uitzetten, een standaardweek, en een week kopiëren.
-- Elk uur is een blok van 60 minuten (een les is 60 minuten; een kennismaking van 15 minuten past ook).
-- De app rekent de uren om naar echte tijden in de tijdzone van het toestel van de coach.

-- Standaardweek: per vakje dag * 100 + uur, met dag 1 = maandag ... 7 = zondag (bijv. 209 = dinsdag 9:00).
alter table public.coaches add column standaardweek smallint[] not null default '{}';

create or replace function public.mijn_standaardweek() returns smallint[]
language sql stable security definer set search_path = '' as $$
  select standaardweek from public.coaches where user_id = auth.uid()
$$;

create or replace function public.bewaar_standaardweek(p_vakjes smallint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.mijn_coach_id() is null then raise exception 'Alleen voor coaches'; end if;
  update public.coaches set standaardweek = (select coalesce(array_agg(distinct v order by v), '{}') from unnest(p_vakjes) v
                                    where v / 100 between 1 and 7 and v % 100 between 0 and 23)
   where user_id = auth.uid();
end;
$$;

-- Eén uur aan of uit. Aan: blok van 60 minuten. Uit: alleen als er geen les op geboekt is.
-- Geeft true terug als het uur nu aan staat.
create or replace function public.wissel_coachuur(p_start timestamptz) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_coach uuid := public.mijn_coach_id(); v_id uuid;
begin
  if v_coach is null then raise exception 'Alleen voor coaches'; end if;
  perform public.coach_ruim_op();
  select t.id into v_id from public.coach_tijden t where t.coach_id = v_coach and t.start_at = p_start;
  if v_id is not null then
    if exists (select 1 from public.coach_lessen l where l.tijd_id = v_id and l.status in ('wacht_op_betaling', 'geboekt', 'gegeven')) then
      raise exception 'Op dit uur is al een les geboekt. Annuleer eerst de les.';
    end if;
    delete from public.coach_tijden where id = v_id;
    return false;
  end if;
  perform public.voeg_coachtijd_toe(p_start, 60);
  return true;
end;
$$;

-- Veel uren tegelijk aanzetten (standaardweek toepassen, week kopiëren). Slaat over wat voorbij is, al bestaat of overlapt.
create or replace function public.voeg_coachuren_toe(p_starts timestamptz[]) returns int
language plpgsql security definer set search_path = '' as $$
declare v_coach uuid := public.mijn_coach_id(); s timestamptz; n int := 0;
begin
  if v_coach is null then raise exception 'Alleen voor coaches'; end if;
  if cardinality(p_starts) > 1500 then raise exception 'Te veel uren tegelijk'; end if;
  foreach s in array coalesce(p_starts, '{}') loop
    continue when s < now() + interval '1 hour' or s > now() + interval '90 days';
    continue when exists (select 1 from public.coach_tijden t where t.coach_id = v_coach
                          and tstzrange(t.start_at, t.start_at + make_interval(mins => t.duur_min)) && tstzrange(s, s + interval '60 minutes'));
    insert into public.coach_tijden (coach_id, start_at, duur_min) values (v_coach, s, 60);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Alle vrije (niet geboekte) uren in een periode weghalen, bijvoorbeeld "week leegmaken".
create or replace function public.leeg_coachuren(p_van timestamptz, p_tot timestamptz) returns int
language plpgsql security definer set search_path = '' as $$
declare v_coach uuid := public.mijn_coach_id(); n int;
begin
  if v_coach is null then raise exception 'Alleen voor coaches'; end if;
  perform public.coach_ruim_op();
  delete from public.coach_tijden t
   where t.coach_id = v_coach and t.start_at >= greatest(p_van, now()) and t.start_at < p_tot
     and not exists (select 1 from public.coach_lessen l where l.tijd_id = t.id and l.status in ('wacht_op_betaling', 'geboekt', 'gegeven'));
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Ook de tijden in een gekozen week kunnen ophalen (tot 90 dagen vooruit).
create or replace function public.mijn_coachtijden()
returns table (id uuid, start_at timestamptz, duur_min int, geboekt boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.start_at, t.duur_min,
         exists (select 1 from public.coach_lessen l where l.tijd_id = t.id and l.status in ('wacht_op_betaling', 'geboekt', 'gegeven'))
  from public.coach_tijden t
  where t.coach_id = public.mijn_coach_id() and t.start_at > now() - interval '8 days'
  order by t.start_at
  limit 2000
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.mijn_standaardweek()', 'public.bewaar_standaardweek(smallint[])', 'public.wissel_coachuur(timestamptz)',
    'public.voeg_coachuren_toe(timestamptz[])', 'public.leeg_coachuren(timestamptz, timestamptz)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;
