-- Foto's bij uitjes: vast fotonummer (NM-000250), een limiet tegen massaal binnenhalen (scrapen)
-- en een overzicht voor Beheer van alle uitjes met het aantal foto's.

-- 1. Vast volgnummer per foto. Bestandsnamen blijven willekeurig (geen plek- of gezinsnaam erin).
alter table public.plek_fotos add column if not exists nummer bigint generated always as identity;
create unique index if not exists plek_fotos_nummer_idx on public.plek_fotos (nummer);

-- 2. Limiet: per account maximaal 150 keer per uur de foto's van een plek opvragen.
--    Zonder deze lijst kun je de bestanden niet vinden, dus dit remt scrapen af. Beheerders hebben geen limiet.
create table if not exists public.plek_foto_opvragingen (
  user_id uuid not null references auth.users (id) on delete cascade,
  uur timestamptz not null,
  aantal int not null default 0,
  primary key (user_id, uur)
);
alter table public.plek_foto_opvragingen enable row level security;

drop function if exists public.plek_fotos_bij(text);
create function public.plek_fotos_bij(p_plek_ref text)
returns table (id uuid, bestand text, breedte int, hoogte int, created_at timestamptz, van_ons boolean, nummer bigint)
language plpgsql volatile security definer set search_path = ''
as $$
declare v_aantal int;
begin
  if not public.is_any_family_member() then return; end if;
  if not public.is_platform_admin() then
    insert into public.plek_foto_opvragingen as o (user_id, uur, aantal)
    values (auth.uid(), date_trunc('hour', now()), 1)
    on conflict (user_id, uur) do update set aantal = o.aantal + 1
    returning o.aantal into v_aantal;
    if v_aantal > 150 then
      raise exception 'Je hebt het afgelopen uur heel veel foto''s bekeken. Probeer het straks opnieuw.';
    end if;
    -- Oude tellingen opruimen (één keer per uur per account is genoeg).
    if v_aantal = 1 then
      delete from public.plek_foto_opvragingen o where o.user_id = auth.uid() and o.uur < now() - interval '1 day';
    end if;
  end if;
  return query
  select f.id, f.bestand, f.breedte, f.hoogte, f.created_at, public.is_family_adult(f.family_id), f.nummer
  from public.plek_fotos f
  where f.plek_ref = p_plek_ref
    and f.status = 'zichtbaar'
  order by f.created_at desc
  limit 60;
end;
$$;
revoke execute on function public.plek_fotos_bij(text) from public, anon;
grant execute on function public.plek_fotos_bij(text) to authenticated;

-- Gemelde foto's in Beheer: met fotonummer.
drop function if exists public.admin_plek_fotos_gemeld();
create function public.admin_plek_fotos_gemeld()
returns table (
  id uuid, plek_ref text, bestand text, created_at timestamptz, verborgen_at timestamptz,
  door_gezin_teruggezet boolean, gezichten_vervaagd int, family_name text, meldingen jsonb, nummer bigint
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Alleen voor beheerders';
  end if;
  return query
  select f.id, f.plek_ref, f.bestand, f.created_at, f.verborgen_at, f.door_gezin_teruggezet,
         f.gezichten_vervaagd, fa.name,
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.plek_foto_meldingen m
                   where m.foto_id = f.id and m.afgehandeld_at is null), '[]'::jsonb),
         f.nummer
  from public.plek_fotos f
  join public.families fa on fa.id = f.family_id
  where f.status = 'verborgen'
  order by f.verborgen_at nulls last;
end;
$$;
revoke execute on function public.admin_plek_fotos_gemeld() from public, anon;
grant execute on function public.admin_plek_fotos_gemeld() to authenticated;

-- 3. Beheer: alle uitjes met het aantal zichtbare foto's (ook plekken uit OpenStreetMap waar foto's bij staan).
create or replace function public.admin_uitjes_fotos()
returns table (plek_ref text, naam text, soort text, plaats text, fotos int, laatste_foto timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Alleen voor beheerders';
  end if;
  return query
  with tel as (
    select f.plek_ref, count(*)::int as n, max(f.created_at) as laatste
    from public.plek_fotos f where f.status = 'zichtbaar' group by f.plek_ref
  )
  select 'plek:' || p.id::text, p.naam, p.soort, p.plaats, coalesce(t.n, 0), t.laatste
  from public.plekken p
  left join tel t on t.plek_ref = 'plek:' || p.id::text
  where p.status = 'zichtbaar'
  union all
  select t.plek_ref, null::text, null::text, null::text, t.n, t.laatste
  from tel t
  where t.plek_ref not like 'plek:%'
  order by 5, 2 nulls last;
end;
$$;
revoke execute on function public.admin_uitjes_fotos() from public, anon;
grant execute on function public.admin_uitjes_fotos() to authenticated;
