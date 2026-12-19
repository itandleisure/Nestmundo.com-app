-- Hulpgesprek: een beheerder belt een ouder van een testgezin (video via Whereby, Europees, geen opnames),
-- om samen te kijken waar het gezin tegenaan loopt. De ouder kiest zelf of die opneemt.
-- Tijdens het gesprek ziet de beheerder alleen op welke pagina van de app de ouder is (geen inhoud, geen invoer).
-- Na het ophangen worden de kamerlinks en de paginalijst gewist; alleen wie, wanneer en hoe lang blijft staan.
create table if not exists public.hulpgesprekken (
  id             uuid primary key default gen_random_uuid(),
  testgezin_id   bigint references public.testgezinnen (id) on delete set null,
  ouder_id       uuid not null references auth.users (id) on delete cascade,
  beheerder_id   uuid not null references auth.users (id) on delete cascade,
  beheerder_naam text not null,
  status         text not null default 'belt' check (status in ('belt', 'bezig', 'klaar', 'gemist', 'geweigerd')),
  kamer_id       text,
  kamer_url      text,
  host_url       text,
  waar_pad       text,
  waar_info      jsonb,
  waar_at        timestamptz,
  paden          jsonb not null default '[]'::jsonb,
  created_at     timestamptz not null default now(),
  opgenomen_at   timestamptz,
  klaar_at       timestamptz
);
create index if not exists hulpgesprekken_ouder on public.hulpgesprekken (ouder_id, created_at desc);
alter table public.hulpgesprekken enable row level security;
revoke all on public.hulpgesprekken from anon, authenticated;

-- Gesprekken die te lang overgaan worden "gemist"; een gesprek duurt hooguit 3 uur.
create or replace function public.hulp_opruimen()
returns void
language sql security definer set search_path = ''
as $$
  update public.hulpgesprekken set status = 'gemist', klaar_at = now(), kamer_url = null, host_url = null
   where status = 'belt' and created_at < now() - interval '2 minutes';
  update public.hulpgesprekken set status = 'klaar', klaar_at = now(), kamer_url = null, host_url = null,
         waar_pad = null, waar_info = null, paden = '[]'::jsonb
   where status = 'bezig' and created_at < now() - interval '3 hours';
$$;

-- Beheerder: een ouder van een testgezin bellen. Geeft het gesprek terug (de serverfunctie maakt daarna de kamer).
create or replace function public.admin_hulp_bel(p_testgezin_id bigint)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text; v_ouder uuid; v_naam text; v_id uuid;
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  select email into v_email from public.testgezinnen where id = p_testgezin_id;
  if v_email is null then raise exception 'Deze aanmelding bestaat niet (meer).'; end if;
  select u.id into v_ouder from auth.users u
    where lower(u.email) = lower(v_email)
      and exists (select 1 from public.family_members m where m.user_id = u.id and m.role in ('owner', 'parent'))
    limit 1;
  if v_ouder is null then raise exception 'Dit gezin heeft nog geen ouder in de app. Eerst inloggen en het gezin aanmaken.'; end if;
  perform public.hulp_opruimen();
  -- Een eerder gesprek van deze beheerder of met deze ouder dat nog openstaat, eerst afsluiten.
  update public.hulpgesprekken set status = case when status = 'belt' then 'gemist' else 'klaar' end, klaar_at = now(),
         kamer_url = null, host_url = null, waar_pad = null, waar_info = null, paden = '[]'::jsonb
   where status in ('belt', 'bezig') and (beheerder_id = auth.uid() or ouder_id = v_ouder);
  select coalesce(nullif(trim(display_name), ''), 'NestMundo') into v_naam from public.profiles where id = auth.uid();
  insert into public.hulpgesprekken (testgezin_id, ouder_id, beheerder_id, beheerder_naam)
    values (p_testgezin_id, v_ouder, auth.uid(), coalesce(v_naam, 'NestMundo'))
    returning id into v_id;
  return jsonb_build_object('id', v_id, 'ouder_id', v_ouder);
end;
$$;

-- Alleen voor de serverfunctie (service-sleutel): de videokamer bewaren.
create or replace function public.bewaar_hulpkamer(p_id uuid, p_kamer_id text, p_url text, p_host_url text)
returns void
language sql security definer set search_path = ''
as $$
  update public.hulpgesprekken set kamer_id = p_kamer_id, kamer_url = p_url, host_url = p_host_url
   where id = p_id and status = 'belt';
$$;

-- Beheerder: hoe staat het gesprek ervoor, en op welke pagina is de ouder.
create or replace function public.admin_hulp_status(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare g public.hulpgesprekken;
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  perform public.hulp_opruimen();
  select * into g from public.hulpgesprekken where id = p_id and beheerder_id = auth.uid();
  if g.id is null then raise exception 'Dit gesprek bestaat niet (meer).'; end if;
  return jsonb_build_object('id', g.id, 'status', g.status, 'host_url', g.host_url, 'waar_pad', g.waar_pad,
    'waar_info', g.waar_info, 'waar_at', g.waar_at, 'paden', g.paden, 'created_at', g.created_at,
    'opgenomen_at', g.opgenomen_at, 'klaar_at', g.klaar_at);
end;
$$;

-- Beheerder: ophangen. Geeft de kamer terug zodat de serverfunctie hem kan weghalen.
create or replace function public.admin_hulp_ophangen(p_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare v_kamer text;
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  select kamer_id into v_kamer from public.hulpgesprekken where id = p_id and beheerder_id = auth.uid();
  update public.hulpgesprekken set status = case when status = 'belt' then 'gemist' when status = 'bezig' then 'klaar' else status end,
         klaar_at = coalesce(klaar_at, now()), kamer_url = null, host_url = null, waar_pad = null, waar_info = null, paden = '[]'::jsonb
   where id = p_id and beheerder_id = auth.uid();
  return v_kamer;
end;
$$;

-- Ouder: is er een hulpgesprek voor mij? (Alleen een gesprek dat overgaat of bezig is, met een klaarstaande kamer.)
create or replace function public.mijn_hulpgesprek()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare g public.hulpgesprekken;
begin
  if auth.uid() is null then return null; end if;
  select * into g from public.hulpgesprekken
   where ouder_id = auth.uid() and kamer_url is not null
     and ((status = 'belt' and created_at > now() - interval '2 minutes') or (status = 'bezig' and created_at > now() - interval '3 hours'))
   order by created_at desc limit 1;
  if g.id is null then return null; end if;
  return jsonb_build_object('id', g.id, 'status', g.status, 'naam', g.beheerder_naam,
    'kamer_url', case when g.status = 'bezig' then g.kamer_url end);
end;
$$;

-- Ouder: opnemen. Geeft de link van de kamer.
create or replace function public.hulp_opnemen(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare g public.hulpgesprekken;
begin
  update public.hulpgesprekken set status = 'bezig', opgenomen_at = coalesce(opgenomen_at, now())
   where id = p_id and ouder_id = auth.uid() and status in ('belt', 'bezig') and kamer_url is not null
     and created_at > now() - interval '3 hours'
   returning * into g;
  if g.id is null then raise exception 'Dit gesprek is al voorbij.'; end if;
  return jsonb_build_object('id', g.id, 'status', g.status, 'naam', g.beheerder_naam, 'kamer_url', g.kamer_url);
end;
$$;

-- Ouder: niet opnemen of ophangen.
create or replace function public.hulp_neerleggen(p_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.hulpgesprekken set status = case when status = 'belt' then 'geweigerd' else 'klaar' end, klaar_at = now(),
         kamer_url = null, waar_pad = null, waar_info = null, paden = '[]'::jsonb
   where id = p_id and ouder_id = auth.uid() and status in ('belt', 'bezig');
$$;

-- Ouder (tijdens het gesprek): op welke pagina van de app ben ik. Alleen het adres van de pagina,
-- de breedte van het scherm, app of browser en de versie. Geen inhoud.
create or replace function public.hulp_waar(p_id uuid, p_pad text, p_info jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_pad text := left(coalesce(p_pad, ''), 120);
begin
  if p_info is not null and length(p_info::text) > 300 then p_info := null; end if;
  update public.hulpgesprekken
     set waar_pad = v_pad, waar_info = p_info, waar_at = now(),
         paden = case when coalesce(waar_pad, '') = v_pad then paden
                 else (select coalesce(jsonb_agg(x order by n), '[]'::jsonb) from (
                         select x, n from jsonb_array_elements(paden || jsonb_build_array(jsonb_build_object('pad', v_pad, 'at', now())))
                           with ordinality as t(x, n)
                         order by n desc limit 25) s) end
   where id = p_id and ouder_id = auth.uid() and status = 'bezig';
end;
$$;

revoke execute on function public.hulp_opruimen() from public, anon, authenticated;
revoke execute on function public.bewaar_hulpkamer(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.admin_hulp_bel(bigint) from public, anon;
revoke execute on function public.admin_hulp_status(uuid) from public, anon;
revoke execute on function public.admin_hulp_ophangen(uuid) from public, anon;
revoke execute on function public.mijn_hulpgesprek() from public, anon;
revoke execute on function public.hulp_opnemen(uuid) from public, anon;
revoke execute on function public.hulp_neerleggen(uuid) from public, anon;
revoke execute on function public.hulp_waar(uuid, text, jsonb) from public, anon;
grant execute on function public.bewaar_hulpkamer(uuid, text, text, text) to service_role;
grant execute on function public.admin_hulp_bel(bigint) to authenticated;
grant execute on function public.admin_hulp_status(uuid) to authenticated;
grant execute on function public.admin_hulp_ophangen(uuid) to authenticated;
grant execute on function public.mijn_hulpgesprek() to authenticated;
grant execute on function public.hulp_opnemen(uuid) to authenticated;
grant execute on function public.hulp_neerleggen(uuid) to authenticated;
grant execute on function public.hulp_waar(uuid, text, jsonb) to authenticated;
