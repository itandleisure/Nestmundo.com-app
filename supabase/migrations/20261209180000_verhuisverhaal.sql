-- Verhuisverhaal voor kinderen: hoofdstukken die opengaan naar de vertrekdatum (uit de verhuisgids).
--
-- De hoofdstukken zelf (verhaal, opdrachten, praatkaartjes) staan in de app (src/lib/verhuisverhaal.ts).
-- Hier bewaren we alleen:
--  * per gezin: wanneer het verhaal begon (zodat de hoofdstukken bij een korte aanloop dichter op elkaar komen)
--    en welke hoofdstukken een ouder eerder heeft opengezet;
--  * per kind: wat het in een hoofdstuk koos, voelde of schreef.
-- Alleen het kind zelf en de ouders van het gezin zien dit. Geen speeltijd, geen sterren.

alter table public.verhuisgids
  add column if not exists verhaal_start date,
  add column if not exists verhaal_open text[] not null default '{}';

create table public.verhuisverhaal_antwoord (
  member_id uuid not null references public.family_members (id) on delete cascade,
  hoofdstuk text not null check (hoofdstuk ~ '^[a-z0-9-]{1,30}$'),
  antwoord jsonb not null default '{}'::jsonb check (jsonb_typeof(antwoord) = 'object' and length(antwoord::text) <= 4000),
  klaar_op timestamptz not null default now(),
  primary key (member_id, hoofdstuk)
);
alter table public.verhuisverhaal_antwoord enable row level security;
-- Geen policies: alleen via de functies hieronder.

-- Startdatum van het verhaal vastleggen zodra er een vertrekdatum is (eenmalig).
create or replace function public.verhaal_start_zetten(p_family_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.verhuisgids set verhaal_start = least(current_date, vertrekdatum)
  where family_id = p_family_id and vertrekdatum is not null and verhaal_start is null;
$$;
revoke all on function public.verhaal_start_zetten(uuid) from public, anon, authenticated;

-- Voor het kind (of een ouder die meekijkt): de vertrekdatum, de route en de eigen antwoorden.
create or replace function public.verhuisverhaal_kind(p_member_id uuid)
returns table (vertrekdatum date, verhaal_start date, van_land text, naar_land text, verhaal_open text[], antwoorden jsonb)
language plpgsql security definer set search_path = ''
as $$
declare fid uuid;
begin
  select m.family_id into fid from public.family_members m where m.id = p_member_id;
  if fid is null or not public.can_manage_member(p_member_id) then raise exception 'Geen toegang'; end if;
  perform public.verhaal_start_zetten(fid);
  return query
    select v.vertrekdatum, v.verhaal_start, v.van_land, v.naar_land, v.verhaal_open,
      coalesce((select jsonb_object_agg(a.hoofdstuk, a.antwoord) from public.verhuisverhaal_antwoord a where a.member_id = p_member_id), '{}'::jsonb)
    from (select fid as family_id) f
    left join public.verhuisgids v on v.family_id = f.family_id;
end;
$$;

-- Het kind bewaart een hoofdstuk. Alleen het kind zelf (een ouder die meekijkt bewaart niets).
create or replace function public.bewaar_verhuishoofdstuk(p_member_id uuid, p_hoofdstuk text, p_antwoord jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.family_members m where m.id = p_member_id and m.user_id = auth.uid()) then
    raise exception 'Geen toegang';
  end if;
  if p_hoofdstuk !~ '^[a-z0-9-]{1,30}$' then raise exception 'Onbekend hoofdstuk'; end if;
  if p_antwoord is null or jsonb_typeof(p_antwoord) <> 'object' or length(p_antwoord::text) > 4000 then
    raise exception 'Antwoord te groot';
  end if;
  if (select count(*) from public.verhuisverhaal_antwoord a where a.member_id = p_member_id) >= 40
     and not exists (select 1 from public.verhuisverhaal_antwoord a where a.member_id = p_member_id and a.hoofdstuk = p_hoofdstuk) then
    raise exception 'Te veel hoofdstukken';
  end if;
  insert into public.verhuisverhaal_antwoord (member_id, hoofdstuk, antwoord) values (p_member_id, p_hoofdstuk, p_antwoord)
  on conflict (member_id, hoofdstuk) do update set antwoord = excluded.antwoord, klaar_op = now();
end;
$$;

-- Voor ouders: het verhaal van het hele gezin, met wat elk kind deed.
create or replace function public.verhuisverhaal_gezin(p_family_id uuid)
returns table (vertrekdatum date, verhaal_start date, van_land text, naar_land text, verhaal_open text[], kinderen jsonb)
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Geen toegang'; end if;
  perform public.verhaal_start_zetten(p_family_id);
  return query
    select v.vertrekdatum, v.verhaal_start, v.van_land, v.naar_land, coalesce(v.verhaal_open, '{}'),
      coalesce((select jsonb_object_agg(m.id, coalesce((
          select jsonb_object_agg(a.hoofdstuk, a.antwoord || jsonb_build_object('_klaar', a.klaar_op))
          from public.verhuisverhaal_antwoord a where a.member_id = m.id), '{}'::jsonb))
        from public.family_members m where m.family_id = p_family_id and m.role = 'child'), '{}'::jsonb)
    from (select p_family_id as family_id) f
    left join public.verhuisgids v on v.family_id = f.family_id;
end;
$$;

-- Een ouder zet een hoofdstuk eerder open (of weer dicht).
create or replace function public.zet_verhaal_open(p_family_id uuid, p_hoofdstuk text, p_open boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Geen toegang'; end if;
  if p_hoofdstuk !~ '^[a-z0-9-]{1,30}$' then raise exception 'Onbekend hoofdstuk'; end if;
  insert into public.verhuisgids (family_id) values (p_family_id) on conflict (family_id) do nothing;
  update public.verhuisgids set
    verhaal_open = case when p_open then array(select distinct x from unnest(verhaal_open || p_hoofdstuk) x)
                        else array_remove(verhaal_open, p_hoofdstuk) end,
    bijgewerkt_door = auth.uid(), updated_at = now()
  where family_id = p_family_id;
  if (select cardinality(verhaal_open) from public.verhuisgids where family_id = p_family_id) > 40 then
    raise exception 'Te veel hoofdstukken';
  end if;
end;
$$;

-- De vertrekdatum verandert: het verhaal begint opnieuw te tellen vanaf vandaag.
create or replace function public.verhaal_start_wissen()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.vertrekdatum is distinct from old.vertrekdatum then new.verhaal_start := null; end if;
  return new;
end;
$$;
create trigger verhuisgids_verhaal_start before update on public.verhuisgids
  for each row execute function public.verhaal_start_wissen();

revoke all on function public.verhuisverhaal_kind(uuid) from public, anon;
revoke all on function public.bewaar_verhuishoofdstuk(uuid, text, jsonb) from public, anon;
revoke all on function public.verhuisverhaal_gezin(uuid) from public, anon;
revoke all on function public.zet_verhaal_open(uuid, text, boolean) from public, anon;
revoke all on function public.verhaal_start_wissen() from public, anon, authenticated;
grant execute on function public.verhuisverhaal_kind(uuid) to authenticated;
grant execute on function public.bewaar_verhuishoofdstuk(uuid, text, jsonb) to authenticated;
grant execute on function public.verhuisverhaal_gezin(uuid) to authenticated;
grant execute on function public.zet_verhaal_open(uuid, text, boolean) to authenticated;
