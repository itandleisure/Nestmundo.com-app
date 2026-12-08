-- Taalcoaches: een lessenpakket (10 lessen) is 6 maanden geldig, gerekend vanaf de betaling.
-- Lessen van het pakket moeten binnen die 6 maanden plaatsvinden; daarna telt het tegoed niet meer mee.

create or replace function public.coaches_voor_gezin(p_family_id uuid)
returns table (id uuid, voornaam text, avatar text, over_mij text, talen text[], groepen text[], land text,
               uurprijs_cent int, mag_kinderen boolean, lessen_gegeven int, eerste_vrije_tijd timestamptz,
               kennismaking_gehad boolean, tegoed int, kan_betalen boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen voor ouders'; end if;
  return query
  select c.id, c.voornaam, c.avatar, c.over_mij, c.talen,
         case when public.coach_bewijs_geldig(c) then c.groepen else array['ouders'] end,
         c.land, c.uurprijs_cent, public.coach_bewijs_geldig(c),
         (select count(*)::int from public.coach_lessen l where l.coach_id = c.id and l.status = 'gegeven'),
         (select min(t.start_at) from public.coach_tijden t where t.coach_id = c.id and t.start_at > now() + interval '2 hours'
            and not exists (select 1 from public.coach_lessen l where l.tijd_id = t.id
                            and (l.status in ('geboekt', 'gegeven') or (l.status = 'wacht_op_betaling' and l.created_at > now() - interval '35 minutes')))),
         exists (select 1 from public.coach_lessen l where l.coach_id = c.id and l.family_id = p_family_id
                 and l.soort = 'kennismaking' and l.status in ('geboekt', 'gegeven')),
         (select coalesce(sum(p.lessen_over), 0)::int from public.coach_pakketten p
           where p.coach_id = c.id and p.family_id = p_family_id and p.status = 'betaald'
             and p.betaald_at + interval '6 months' > now() + interval '2 hours'),
         c.uitbetaling_klaar
  from public.coaches c
  where public.coach_zichtbaar(c)
  order by c.voornaam;
end;
$$;

create or replace function public.boek_coachles(
  p_family_id uuid, p_coach_id uuid, p_tijd_id uuid, p_leerling_id uuid, p_soort text, p_doel text default ''
) returns table (les_id uuid, status text, prijs_cent int, betaalwijze text)
language plpgsql security definer set search_path = '' as $$
declare
  c public.coaches; t public.coach_tijden; v_groep text; v_duur int; v_prijs int := 0; v_wijze text := 'gratis';
  v_status text := 'geboekt'; v_pakket uuid; v_id uuid;
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen ouders kunnen lessen boeken'; end if;
  if p_soort not in ('kennismaking', 'les') then raise exception 'Onbekende soort les'; end if;
  if not exists (select 1 from public.family_members m where m.id = p_leerling_id and m.family_id = p_family_id
                 and m.role in ('owner', 'parent', 'child')) then
    raise exception 'Kies voor wie de les is';
  end if;
  select * into c from public.coaches where id = p_coach_id;
  if not found or not public.coach_zichtbaar(c) then raise exception 'Deze coach is nu niet beschikbaar'; end if;
  v_groep := public.coach_groep_van(p_leerling_id);
  if not public.coach_mag_groep(c, v_groep) then
    raise exception 'Deze coach geeft geen les aan deze leeftijdsgroep';
  end if;

  perform public.coach_ruim_op();
  select * into t from public.coach_tijden where id = p_tijd_id and coach_id = p_coach_id for update;
  if not found or t.start_at < now() + interval '2 hours' then raise exception 'Deze tijd is niet meer beschikbaar'; end if;
  if exists (select 1 from public.coach_lessen l where l.tijd_id = t.id and l.status in ('wacht_op_betaling', 'geboekt', 'gegeven')) then
    raise exception 'Deze tijd is net door iemand anders geboekt';
  end if;
  -- Vervallen of geannuleerde lessen houden de tijd niet vast.
  update public.coach_lessen set tijd_id = null where tijd_id = t.id;

  if p_soort = 'kennismaking' then
    if exists (select 1 from public.coach_lessen l where l.coach_id = p_coach_id and l.family_id = p_family_id
               and l.soort = 'kennismaking' and l.status in ('geboekt', 'gegeven')) then
      raise exception 'Jullie hebben al kennisgemaakt met deze coach';
    end if;
    v_duur := 15;
  else
    v_duur := public.coach_lesduur(v_groep);
    select p.id, p.prijs_per_les_cent into v_pakket, v_prijs from public.coach_pakketten p
     where p.family_id = p_family_id and p.coach_id = p_coach_id and p.status = 'betaald' and p.lessen_over > 0
       and p.leerling_groep = v_groep and t.start_at < p.betaald_at + interval '6 months'
     order by p.created_at limit 1 for update;
    if v_pakket is not null then
      update public.coach_pakketten set lessen_over = lessen_over - 1 where id = v_pakket;
      v_wijze := 'pakket';
    else
      if not c.uitbetaling_klaar then raise exception 'Bij deze coach kun je nog niet betalen. Probeer het later opnieuw.'; end if;
      v_prijs := public.coach_lesprijs(c.uurprijs_cent, v_duur);
      v_wijze := 'los'; v_status := 'wacht_op_betaling';
    end if;
  end if;
  if v_duur > t.duur_min then raise exception 'Dit tijdsblok is te kort voor deze les'; end if;

  insert into public.coach_lessen (coach_id, family_id, leerling_id, tijd_id, start_at, duur_min, soort, doel, leerling_groep,
                                   prijs_cent, commissie_cent, betaalwijze, pakket_id, status, geboekt_door, betaald_at)
  values (p_coach_id, p_family_id, p_leerling_id, t.id, t.start_at, v_duur, p_soort, left(coalesce(trim(p_doel), ''), 300), v_groep,
          v_prijs, (round(v_prijs * public.coach_commissie_pct() / 100.0))::int, v_wijze, v_pakket, v_status, auth.uid(),
          case when v_wijze = 'pakket' then now() end)
  returning id into v_id;
  return query select v_id, v_status, v_prijs, v_wijze;
end;
$$;
