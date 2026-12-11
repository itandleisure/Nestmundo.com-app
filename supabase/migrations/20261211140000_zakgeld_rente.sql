-- Rente op rente (het "8e wereldwonder"): de ouderbank.
-- Ouders kiezen per kind een rente per maand op het spaargeld (0 tot 10%) en een maximum per maand.
-- Op de 1e van elke maand komt de rente erbij, over wat er dan in de spaarpot zit (bij 10-12 met euro's: het potje Sparen).
-- Volgende maand krijgt het kind ook rente over de rente van vorige maand: zo zie je rente op rente gebeuren.
-- Bijgewerkt zodra iemand de spaarpot bekijkt (hooguit 3 maanden terug). Niet bij "alleen speeltijd".
-- Het echte geld betalen de ouders, net als zakgeld. Beleggen in de app is alleen een oefenspel (geen echt geld).

alter table public.zakgeld
  add column rente_pct numeric(4,1) not null default 0 check (rente_pct between 0 and 10),
  add column rente_max_cent int not null default 500 check (rente_max_cent between 1 and 10000),
  -- Tot en met deze dag is de rente geboekt.
  add column rente_laatst date;

alter table public.zakgeld_boekingen drop constraint zakgeld_boekingen_soort_check;
alter table public.zakgeld_boekingen add constraint zakgeld_boekingen_soort_check
  check (soort in ('klus', 'zakgeld', 'extra', 'uitgave', 'verplaatst', 'rente'));

-- Vast zakgeld van de afgelopen weken en rente van de afgelopen maanden boeken.
create or replace function public.zakgeld_bijwerken(p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  z public.zakgeld;
  m public.family_members;
  d date;
  x date;
  potjes jsonb;
  basis int;
  rente int;
  groot boolean;
begin
  select * into z from public.zakgeld where member_id = p_member_id for update;
  if z.member_id is null then return; end if;
  d := public.family_today(z.family_id);

  -- Vast zakgeld per week.
  if z.week_cent > 0 then
    if z.laatst is null then
      update public.zakgeld set laatst = d - 1 where member_id = p_member_id;
      z.laatst := d - 1;
    end if;
    if z.laatst < d then
      x := greatest(z.laatst + 1, d - 55);
      while x <= d loop
        if extract(isodow from x)::int = z.weekdag then
          perform public.zakgeld_erbij(p_member_id, z.week_cent, 'zakgeld', 'Zakgeld van de week');
        end if;
        x := x + 1;
      end loop;
      update public.zakgeld set laatst = d where member_id = p_member_id;
    end if;
  end if;

  -- Rente op de 1e van de maand.
  if z.rente_pct > 0 and coalesce(z.vorm, '') <> 'speeltijd' then
    if z.rente_laatst is null then
      update public.zakgeld set rente_laatst = d where member_id = p_member_id;
    elsif z.rente_laatst < d then
      select * into m from public.family_members where id = p_member_id;
      groot := m.age_band = '10-12' and coalesce(z.vorm, 'euros') = 'euros';
      x := greatest(date_trunc('month', z.rente_laatst)::date + interval '1 month', date_trunc('month', d)::date - interval '2 months')::date;
      while x <= d loop
        potjes := public.zakgeld_potjes(p_member_id);
        basis := case when groot then (potjes ->> 'sparen')::int
                      else (potjes ->> 'uitgeven')::int + (potjes ->> 'sparen')::int + (potjes ->> 'geven')::int end;
        rente := least(floor(greatest(basis, 0) * z.rente_pct / 100.0)::int, z.rente_max_cent);
        if rente > 0 then
          insert into public.zakgeld_boekingen (member_id, family_id, pot, bedrag_cent, soort, omschrijving, created_at)
          values (p_member_id, z.family_id, case when groot then 'sparen' else 'uitgeven' end, rente, 'rente',
                  'Rente van ' || to_char(x - 1, 'MM-YYYY'), x::timestamptz);
        end if;
        x := (x + interval '1 month')::date;
      end loop;
      update public.zakgeld set rente_laatst = d where member_id = p_member_id;
    end if;
  end if;
end;
$$;
revoke execute on function public.zakgeld_bijwerken(uuid) from public, anon, authenticated;

create or replace function public.zakgeld_status(p_member_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  z public.zakgeld;
  potjes jsonb;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  perform public.zakgeld_bijwerken(p_member_id);
  select * into z from public.zakgeld where member_id = p_member_id;
  potjes := public.zakgeld_potjes(p_member_id);
  return jsonb_build_object(
    'actief', z.member_id is not null or exists (select 1 from public.zakgeld_boekingen where member_id = p_member_id),
    'potjes', potjes,
    'totaal', (potjes ->> 'uitgeven')::int + (potjes ->> 'sparen')::int + (potjes ->> 'geven')::int,
    'vorm', z.vorm,
    'rente_pct', coalesce(z.rente_pct, 0),
    'rente_max_cent', coalesce(z.rente_max_cent, 500),
    'week_cent', coalesce(z.week_cent, 0),
    'weekdag', coalesce(z.weekdag, 6),
    'deel_sparen', coalesce(z.deel_sparen, 0),
    'deel_geven', coalesce(z.deel_geven, 0),
    'doel', case when z.doel_cent is null then null
                 else jsonb_build_object('naam', z.doel_naam, 'picto', z.doel_picto, 'cent', z.doel_cent) end,
    'boekingen', coalesce((select jsonb_agg(b order by b.created_at desc, b.id desc) from (
        select id, pot, bedrag_cent, soort, omschrijving, created_at
          from public.zakgeld_boekingen where member_id = p_member_id
         order by created_at desc, id desc limit 30) b), '[]'::jsonb)
  );
end;
$$;

-- Rente van de ouderbank instellen (ouder). 0 = geen rente.
create or replace function public.zakgeld_rente(p_member_id uuid, p_pct numeric, p_max_cent int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
begin
  select * into m from public.family_members where id = p_member_id and role = 'child';
  if m.id is null or not public.is_family_parent(m.family_id) then
    raise exception 'alleen ouders kunnen rente instellen';
  end if;
  if p_pct not between 0 and 10 or p_max_cent not between 1 and 10000 then
    raise exception 'ongeldige rente';
  end if;
  insert into public.zakgeld (member_id, family_id) values (p_member_id, m.family_id) on conflict do nothing;
  perform public.zakgeld_bijwerken(p_member_id);
  update public.zakgeld
     set rente_pct = round(p_pct, 1), rente_max_cent = p_max_cent, updated_at = now(),
         -- Nieuwe rente: telt vanaf vandaag (eerste rente op de 1e van volgende maand).
         rente_laatst = case when rente_pct = 0 and p_pct > 0 then public.family_today(m.family_id) else rente_laatst end
   where member_id = p_member_id;
  return public.zakgeld_status(p_member_id);
end;
$$;
revoke execute on function public.zakgeld_rente(uuid, numeric, int) from public, anon;
grant execute on function public.zakgeld_rente(uuid, numeric, int) to authenticated;
