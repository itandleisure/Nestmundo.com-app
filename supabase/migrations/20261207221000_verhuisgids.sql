-- Verhuisgids voor ouders: emigratie-checklist Nederland -> Spanje.
--
-- De stappen zelf (tekst, bronnen, termijnen) staan in de app (src/lib/verhuisgids.ts), niet in de database.
-- Hier bewaren we alleen per gezin: de vertrekdatum en welke stappen "bezig" of "klaar" zijn.
-- Geen documenten, geen nummers, geen adressen. Alleen ouders van het gezin zien en wijzigen dit.

create table public.verhuisgids (
  family_id uuid primary key references public.families (id) on delete cascade,
  vertrekdatum date,
  stappen jsonb not null default '{}'::jsonb check (jsonb_typeof(stappen) = 'object'),
  bijgewerkt_door uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.verhuisgids enable row level security;
-- Geen policies: alleen via de functies hieronder.

create or replace function public.mijn_verhuisgids(p_family_id uuid)
returns table (vertrekdatum date, stappen jsonb, updated_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select v.vertrekdatum, v.stappen, v.updated_at from public.verhuisgids v
  where v.family_id = p_family_id and public.is_family_parent(p_family_id);
$$;

-- Eén stap op 'bezig', 'klaar' of leeg (null = nog niet begonnen). Per stap, zodat twee ouders elkaar niet overschrijven.
create or replace function public.zet_verhuisstap(p_family_id uuid, p_stap text, p_status text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Geen toegang'; end if;
  if p_stap !~ '^[a-z0-9-]{1,40}$' then raise exception 'Onbekende stap'; end if;
  if p_status is not null and p_status not in ('bezig', 'klaar') then raise exception 'Onbekende status'; end if;
  insert into public.verhuisgids (family_id) values (p_family_id) on conflict (family_id) do nothing;
  update public.verhuisgids set
    stappen = case when p_status is null then stappen - p_stap else stappen || jsonb_build_object(p_stap, p_status) end,
    bijgewerkt_door = auth.uid(), updated_at = now()
  where family_id = p_family_id;
  -- Ruim genoeg voor de hele lijst, maar geen opslagplek voor andere dingen.
  if (select count(*) from public.verhuisgids v, jsonb_object_keys(v.stappen) where v.family_id = p_family_id) > 200 then
    raise exception 'Te veel stappen';
  end if;
end;
$$;

create or replace function public.zet_vertrekdatum(p_family_id uuid, p_datum date)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Geen toegang'; end if;
  if p_datum is not null and (p_datum < current_date - 3650 or p_datum > current_date + 3650) then
    raise exception 'Datum klopt niet';
  end if;
  insert into public.verhuisgids (family_id, vertrekdatum, bijgewerkt_door) values (p_family_id, p_datum, auth.uid())
  on conflict (family_id) do update set vertrekdatum = excluded.vertrekdatum, bijgewerkt_door = auth.uid(), updated_at = now();
end;
$$;

revoke all on function public.mijn_verhuisgids(uuid) from public, anon;
revoke all on function public.zet_verhuisstap(uuid, text, text) from public, anon;
revoke all on function public.zet_vertrekdatum(uuid, date) from public, anon;
grant execute on function public.mijn_verhuisgids(uuid) to authenticated;
grant execute on function public.zet_verhuisstap(uuid, text, text) to authenticated;
grant execute on function public.zet_vertrekdatum(uuid, date) to authenticated;
