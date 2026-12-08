-- Taalcoaches: meekijken door een ouder is een mogelijkheid, geen voorwaarde.
-- Een kind kan de les in zonder dat een ouder meekijkt; ouders kunnen altijd stil meekijken.

create or replace function public.leslokaal(p_les_id uuid, p_meekijken boolean default false)
returns table (les_id uuid, rol text, naam text, andere_naam text, start_at timestamptz, eind_at timestamptz,
               open boolean, wacht_op_ouder boolean, ouder_kijkt_mee boolean, kamer_bestaat boolean, url text)
language plpgsql security definer set search_path = '' as $$
declare l public.coach_lessen; c public.coaches; v_rol text; v_naam text; v_ander text; v_open boolean;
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
  if v_open and v_rol = 'kijker' and p_meekijken then
    update public.coach_lessen set ouder_kijkt_mee_at = coalesce(ouder_kijkt_mee_at, now()) where id = l.id;
    l.ouder_kijkt_mee_at := coalesce(l.ouder_kijkt_mee_at, now());
  end if;
  v_url := case when not v_open then null
                when v_rol = 'coach' then l.kamer_host_url
                when v_rol = 'leerling' then l.kamer_url
                when v_rol = 'kijker' and p_meekijken then l.kamer_kijker_url end;
  return query select l.id, v_rol, v_naam, v_ander, l.start_at, l.start_at + make_interval(mins => l.duur_min), v_open, false,
                      l.ouder_kijkt_mee_at is not null, l.kamer_url is not null, v_url;
end;
$$;
