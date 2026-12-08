-- Taalcoaches: bij lessen aan kinderen moet een ouder meekijken (op het eigen scherm, als stille kijker).
-- "Ik ben in de buurt" is niet meer genoeg: de ouder hoeft niet in de buurt te zijn, maar kijkt wel mee.
-- Het kind komt pas in het leslokaal als een ouder de kijkerslink heeft geopend tijdens de les.

create or replace function public.leslokaal(p_les_id uuid, p_meekijken boolean default false)
returns table (les_id uuid, rol text, naam text, andere_naam text, start_at timestamptz, eind_at timestamptz,
               open boolean, wacht_op_ouder boolean, ouder_kijkt_mee boolean, kamer_bestaat boolean, url text)
language plpgsql security definer set search_path = '' as $$
declare l public.coach_lessen; c public.coaches; v_rol text; v_naam text; v_ander text; v_open boolean; v_wacht boolean := false;
        v_leerling public.family_members; v_url text;
begin
  select * into l from public.coach_lessen where id = p_les_id;
  if not found then raise exception 'Les niet gevonden'; end if;
  select * into c from public.coaches where id = l.coach_id;
  select * into v_leerling from public.family_members where id = l.leerling_id;
  if c.user_id = auth.uid() then
    v_rol := 'coach'; v_naam := c.voornaam; v_ander := v_leerling.display_name;
  elsif v_leerling.user_id = auth.uid() and not p_meekijken then
    v_rol := 'leerling'; v_naam := v_leerling.display_name; v_ander := c.voornaam;
  elsif public.is_family_parent(l.family_id) then
    v_rol := 'kijker'; v_naam := 'Ouder'; v_ander := c.voornaam;
  else
    raise exception 'Les niet gevonden';
  end if;
  v_open := l.status = 'geboekt' and now() between l.start_at - interval '10 minutes' and l.start_at + make_interval(mins => l.duur_min + 15);
  -- Een kind komt pas binnen als een ouder meekijkt.
  if v_rol = 'leerling' and v_leerling.role = 'child' and l.ouder_kijkt_mee_at is null then
    v_wacht := true;
  end if;
  if v_open and v_rol = 'kijker' and p_meekijken then
    update public.coach_lessen set ouder_kijkt_mee_at = coalesce(ouder_kijkt_mee_at, now()) where id = l.id;
    l.ouder_kijkt_mee_at := coalesce(l.ouder_kijkt_mee_at, now());
  end if;
  v_url := case when not v_open or v_wacht then null
                when v_rol = 'coach' then l.kamer_host_url
                when v_rol = 'leerling' then l.kamer_url
                when v_rol = 'kijker' and p_meekijken then l.kamer_kijker_url end;
  return query select l.id, v_rol, v_naam, v_ander, l.start_at, l.start_at + make_interval(mins => l.duur_min), v_open, v_wacht,
                      l.ouder_kijkt_mee_at is not null, l.kamer_url is not null, v_url;
end;
$$;

create or replace function public.mijn_coachles_kind()
returns table (id uuid, coach_voornaam text, coach_avatar text, start_at timestamptz, duur_min int,
               ouder_in_buurt boolean, verslag_huiswerk text[])
language sql stable security definer set search_path = '' as $$
  select l.id, c.voornaam, c.avatar, l.start_at, l.duur_min, l.ouder_kijkt_mee_at is not null,
         (select h.huiswerk from public.coach_lessen h where h.leerling_id = l.leerling_id and h.status = 'gegeven'
            and cardinality(h.huiswerk) > 0 order by h.start_at desc limit 1)
  from public.coach_lessen l join public.coaches c on c.id = l.coach_id
  where l.leerling_id in (select public.my_member_ids()) and l.status = 'geboekt'
    and l.start_at < now() + interval '12 hours' and l.start_at + make_interval(mins => l.duur_min + 15) > now()
  order by l.start_at limit 1
$$;
