-- Taalcoaches: wettelijke bedenktijd van 14 dagen (koop op afstand).
-- 1. Bij het betalen geeft de ouder uitdrukkelijk akkoord dat de lessen binnen de bedenktijd mogen beginnen
--    (we bewaren alleen het tijdstip van dat akkoord).
-- 2. Herroepingsknop: binnen 14 dagen na betaling kan de ouder de aankoop herroepen.
--    Losse les die nog niet begonnen is: alles terug. Pakket: geld terug voor de lessen die nog niet gegeven zijn.

alter table public.coach_lessen add column bedenktijd_akkoord_at timestamptz;
alter table public.coach_pakketten add column bedenktijd_akkoord_at timestamptz,
  add column herroepen_at timestamptz,
  add column terug_cent int not null default 0 check (terug_cent >= 0),
  add column terugbetaald_at timestamptz,
  add column stripe_refund_id text;
alter table public.coach_pakketten drop constraint coach_pakketten_status_check;
alter table public.coach_pakketten add constraint coach_pakketten_status_check
  check (status in ('wacht_op_betaling', 'betaald', 'herroepen'));

-- Alleen de serverfunctie (service_role) legt het akkoord vast, vlak voor de betaalpagina.
create or replace function public.bewaar_bedenktijd_akkoord(p_soort text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_soort = 'les' then update public.coach_lessen set bedenktijd_akkoord_at = now() where id = p_id;
  else update public.coach_pakketten set bedenktijd_akkoord_at = now() where id = p_id; end if;
end;
$$;
revoke all on function public.bewaar_bedenktijd_akkoord(text, uuid) from public, anon, authenticated;
grant execute on function public.bewaar_bedenktijd_akkoord(text, uuid) to service_role;

-- Aankopen van het gezin die nog in de bedenktijd zitten (of net herroepen zijn).
create or replace function public.mijn_coachaankopen(p_family_id uuid)
returns table (soort text, id uuid, omschrijving text, coach_voornaam text, betaald_at timestamptz, bedrag_cent int,
               herroepbaar_tot timestamptz, herroepbaar boolean, terug_cent int, herroepen boolean, terugbetaald boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen voor ouders'; end if;
  return query
  select 'pakket'::text, p.id, p.lessen_totaal || ' lessen', c.voornaam, p.betaald_at, p.lessen_totaal * p.prijs_per_les_cent,
         p.betaald_at + interval '14 days',
         p.status = 'betaald' and p.betaald_at > now() - interval '14 days',
         case when p.status = 'herroepen' then p.terug_cent
              else p.prijs_per_les_cent * greatest(p.lessen_totaal - (select count(*)::int from public.coach_lessen l
                     where l.pakket_id = p.id and (l.status = 'gegeven' or (l.status = 'geboekt' and l.start_at <= now()))), 0) end,
         p.status = 'herroepen', p.terugbetaald_at is not null
  from public.coach_pakketten p join public.coaches c on c.id = p.coach_id
  where p.family_id = p_family_id and p.betaald_at > now() - interval '14 days' and p.status in ('betaald', 'herroepen')
  union all
  select 'les', l.id, 'Les van ' || l.duur_min || ' minuten', c.voornaam, l.betaald_at, l.prijs_cent,
         l.betaald_at + interval '14 days',
         l.status = 'geboekt' and l.start_at > now() and l.betaald_at > now() - interval '14 days',
         l.prijs_cent, false, l.terugbetaald_at is not null
  from public.coach_lessen l join public.coaches c on c.id = l.coach_id
  where l.family_id = p_family_id and l.betaalwijze = 'los' and l.status = 'geboekt' and l.start_at > now()
    and l.betaald_at > now() - interval '14 days'
  order by 5 desc;
end;
$$;

-- Herroepen. Geeft true als er geld terug moet (de app roept daarna de serverfunctie 'verwerk' aan).
create or replace function public.herroep_coachaankoop(p_soort text, p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare p public.coach_pakketten; l public.coach_lessen; v_gebruikt int;
begin
  if p_soort = 'les' then
    select * into l from public.coach_lessen where id = p_id for update;
    if not found or not public.is_family_parent(l.family_id) then raise exception 'Les niet gevonden'; end if;
    if l.betaalwijze <> 'los' or l.status <> 'geboekt' or l.betaald_at is null then raise exception 'Deze les kun je niet herroepen'; end if;
    if l.betaald_at < now() - interval '14 days' then raise exception 'De bedenktijd van 14 dagen is voorbij'; end if;
    if l.start_at <= now() then raise exception 'De les is al begonnen; die kun je niet meer herroepen'; end if;
    update public.coach_lessen set status = 'geannuleerd', geannuleerd_door = 'ouder', geannuleerd_at = now(), tijd_id = null
     where id = p_id;
    return true;
  end if;

  select * into p from public.coach_pakketten where id = p_id for update;
  if not found or not public.is_family_parent(p.family_id) then raise exception 'Pakket niet gevonden'; end if;
  if p.status <> 'betaald' then raise exception 'Dit pakket kun je niet herroepen'; end if;
  if p.betaald_at < now() - interval '14 days' then raise exception 'De bedenktijd van 14 dagen is voorbij'; end if;
  -- Lessen die nog moeten beginnen vervallen; gegeven of lopende lessen blijven staan en worden betaald.
  update public.coach_lessen set status = 'geannuleerd', geannuleerd_door = 'ouder', geannuleerd_at = now(), tijd_id = null
   where pakket_id = p.id and status = 'geboekt' and start_at > now();
  select count(*)::int into v_gebruikt from public.coach_lessen
   where pakket_id = p.id and (status = 'gegeven' or (status = 'geboekt' and start_at <= now()));
  update public.coach_pakketten
     set status = 'herroepen', herroepen_at = now(), lessen_over = 0,
         terug_cent = prijs_per_les_cent * greatest(lessen_totaal - v_gebruikt, 0)
   where id = p.id;
  return p.prijs_per_les_cent * greatest(p.lessen_totaal - v_gebruikt, 0) > 0;
end;
$$;
revoke execute on function public.mijn_coachaankopen(uuid), public.herroep_coachaankoop(text, uuid) from public, anon;
grant execute on function public.mijn_coachaankopen(uuid), public.herroep_coachaankoop(text, uuid) to authenticated;

-- Geld verwerken: nu ook terugbetalen van herroepen pakketten (actie 'pakket_terug', les_id = pakket-id).
create or replace function public.coach_geld_te_verwerken()
returns table (les_id uuid, actie text, bedrag_cent int, stripe_account_id text, payment_intent text)
language sql stable security definer set search_path = '' as $$
  select l.id, 'uitbetalen', l.prijs_cent - l.commissie_cent, c.stripe_account_id, null::text
  from public.coach_lessen l join public.coaches c on c.id = l.coach_id
  where l.status = 'gegeven' and l.betaald_at is not null and l.uitbetaald_at is null and l.prijs_cent > 0
    and c.stripe_account_id is not null and c.status <> 'gepauzeerd'
    and (c.user_id = auth.uid() or public.is_platform_admin())
  union all
  select l.id, 'terugbetalen', l.prijs_cent, null, l.stripe_payment_intent
  from public.coach_lessen l join public.coaches c on c.id = l.coach_id
  where l.status = 'geannuleerd' and l.betaalwijze = 'los' and l.betaald_at is not null and l.terugbetaald_at is null
    and l.stripe_payment_intent is not null
    and (c.user_id = auth.uid() or public.is_platform_admin() or public.is_family_parent(l.family_id))
  union all
  select p.id, 'pakket_terug', p.terug_cent, null, p.stripe_payment_intent
  from public.coach_pakketten p
  where p.status = 'herroepen' and p.terug_cent > 0 and p.terugbetaald_at is null and p.stripe_payment_intent is not null
    and (public.is_platform_admin() or public.is_family_parent(p.family_id))
$$;

create or replace function public.bewaar_coach_geld(p_les_id uuid, p_actie text, p_stripe_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_actie = 'uitbetalen' then
    update public.coach_lessen set uitbetaald_at = now(), stripe_transfer_id = p_stripe_id where id = p_les_id and uitbetaald_at is null;
  elsif p_actie = 'terugbetalen' then
    update public.coach_lessen set terugbetaald_at = now(), stripe_refund_id = p_stripe_id where id = p_les_id and terugbetaald_at is null;
  elsif p_actie = 'pakket_terug' then
    update public.coach_pakketten set terugbetaald_at = now(), stripe_refund_id = p_stripe_id where id = p_les_id and terugbetaald_at is null;
  end if;
end;
$$;
