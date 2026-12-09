-- Verhuisgids per land: elk gezin kiest het land van vertrek en het land van bestemming.
-- De stappen per land staan in de app (src/lib/verhuisgids.ts). Leeg = de oorspronkelijke route Nederland -> Spanje.

alter table public.verhuisgids
  add column if not exists van_land text check (van_land ~ '^([A-Z]{2}|anders)$'),
  add column if not exists naar_land text check (naar_land ~ '^[A-Z]{2}$');

drop function if exists public.mijn_verhuisgids(uuid);
create or replace function public.mijn_verhuisgids(p_family_id uuid)
returns table (vertrekdatum date, stappen jsonb, updated_at timestamptz, van_land text, naar_land text)
language sql stable security definer set search_path = ''
as $$
  select v.vertrekdatum, v.stappen, v.updated_at, v.van_land, v.naar_land from public.verhuisgids v
  where v.family_id = p_family_id and public.is_family_parent(p_family_id);
$$;

create or replace function public.zet_verhuisroute(p_family_id uuid, p_van text, p_naar text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Geen toegang'; end if;
  if p_van is null or p_van !~ '^([A-Z]{2}|anders)$' then raise exception 'Kies het land waar jullie nu wonen'; end if;
  if p_naar is null or p_naar !~ '^[A-Z]{2}$' then raise exception 'Kies het land waar jullie heen gaan'; end if;
  if p_van = p_naar then raise exception 'Kies twee verschillende landen'; end if;
  insert into public.verhuisgids (family_id, van_land, naar_land, bijgewerkt_door) values (p_family_id, p_van, p_naar, auth.uid())
  on conflict (family_id) do update set van_land = excluded.van_land, naar_land = excluded.naar_land,
    bijgewerkt_door = auth.uid(), updated_at = now();
end;
$$;

revoke all on function public.mijn_verhuisgids(uuid) from public, anon;
revoke all on function public.zet_verhuisroute(uuid, text, text) from public, anon;
grant execute on function public.mijn_verhuisgids(uuid) to authenticated;
grant execute on function public.zet_verhuisroute(uuid, text, text) to authenticated;
