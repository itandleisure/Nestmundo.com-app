-- Beheer: nieuwe aanmeldingen vandaag, met een seintje bij een piek.
-- Telt ouder- en coachaccounts (geen kinderen: die hebben een intern adres op kids.nestmundo.invalid).
-- "Vandaag" is in Spaanse tijd. Een gewone dag = het gemiddelde van de 14 dagen ervoor.
-- Niveau: 'normaal', 'let_op' (minstens 10 en 3x zoveel als normaal, of 10+ in het laatste uur)
-- of 'piek' (minstens 25 en 5x zoveel als normaal, of 25+ in het laatste uur).

create or replace function public.admin_aanmeldingen()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_start timestamptz := date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid';
  v_vandaag int;
  v_uur int;
  v_onbevestigd int;
  v_gezinnen int;
  v_gemiddeld numeric;
  v_per_uur int[];
  v_niveau text := 'normaal';
begin
  if not public.is_platform_admin() then
    raise exception 'alleen voor beheerders (met tweestapsverificatie)';
  end if;

  select count(*), count(*) filter (where created_at > now() - interval '1 hour'),
         count(*) filter (where email_confirmed_at is null)
    into v_vandaag, v_uur, v_onbevestigd
    from auth.users
   where created_at >= v_start and coalesce(email, '') not like '%@kids.nestmundo.invalid';

  select count(*) into v_gezinnen from public.families where created_at >= v_start;

  select coalesce(count(*)::numeric / 14, 0) into v_gemiddeld
    from auth.users
   where created_at >= v_start - interval '14 days' and created_at < v_start
     and coalesce(email, '') not like '%@kids.nestmundo.invalid';

  select array_agg(coalesce(n, 0) order by h) into v_per_uur
    from generate_series(0, 23) h
    left join (
      select extract(hour from created_at at time zone 'Europe/Madrid')::int as uur, count(*)::int n
        from auth.users
       where created_at >= v_start and coalesce(email, '') not like '%@kids.nestmundo.invalid'
       group by 1
    ) x on x.uur = h;

  if (v_vandaag >= 25 and v_vandaag >= 5 * greatest(v_gemiddeld, 1)) or v_uur >= 25 then
    v_niveau := 'piek';
  elsif (v_vandaag >= 10 and v_vandaag >= 3 * greatest(v_gemiddeld, 1)) or v_uur >= 10 then
    v_niveau := 'let_op';
  end if;

  return jsonb_build_object(
    'vandaag', v_vandaag,
    'laatste_uur', v_uur,
    'onbevestigd', v_onbevestigd,
    'gezinnen_vandaag', v_gezinnen,
    'gemiddeld_per_dag', round(v_gemiddeld, 1),
    'per_uur', to_jsonb(v_per_uur),
    'niveau', v_niveau
  );
end;
$$;
revoke execute on function public.admin_aanmeldingen() from public, anon;
grant execute on function public.admin_aanmeldingen() to authenticated;
