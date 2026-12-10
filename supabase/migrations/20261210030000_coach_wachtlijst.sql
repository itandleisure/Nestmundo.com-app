-- Taalcoaches: wachtlijst zolang er nog geen coaches beschikbaar zijn.
-- Per gezin één aanmelding: welke talen en voor wie (kinderen en/of ouders). Geen namen of andere gegevens.
-- De beheerder ziet de lijst met het e-mailadres van de ouder die zich aanmeldde, om één keer te laten weten dat het zover is.

create table public.coach_wachtlijst (
  family_id uuid primary key references public.families (id) on delete cascade,
  aangemeld_door uuid references auth.users (id) on delete cascade,
  talen text[] not null default '{}' check (talen <@ array['es', 'nl', 'en']),
  voor text[] not null default '{}' check (voor <@ array['kinderen', 'ouders']),
  bericht_gestuurd_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.coach_wachtlijst enable row level security;
revoke all on public.coach_wachtlijst from anon, authenticated;

-- Zijn er al coaches te boeken? (voor de tegel op het startscherm en de pagina)
create or replace function public.taalcoaches_live() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.coaches c where public.coach_zichtbaar(c))
$$;

create or replace function public.mijn_coach_wachtlijst(p_family_id uuid)
returns table (talen text[], voor text[], created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen voor ouders'; end if;
  return query select w.talen, w.voor, w.created_at from public.coach_wachtlijst w where w.family_id = p_family_id;
end;
$$;

create or replace function public.zet_op_coach_wachtlijst(p_family_id uuid, p_talen text[], p_voor text[], p_aan boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen voor ouders'; end if;
  if not p_aan then delete from public.coach_wachtlijst where family_id = p_family_id; return; end if;
  if coalesce(cardinality(p_talen), 0) = 0 then raise exception 'Kies minstens één taal'; end if;
  if coalesce(cardinality(p_voor), 0) = 0 then raise exception 'Kies voor wie de lessen zijn'; end if;
  insert into public.coach_wachtlijst (family_id, aangemeld_door, talen, voor)
  values (p_family_id, auth.uid(), p_talen, p_voor)
  on conflict (family_id) do update set talen = excluded.talen, voor = excluded.voor, aangemeld_door = excluded.aangemeld_door;
end;
$$;

create or replace function public.admin_coach_wachtlijst()
returns table (family_id uuid, email text, talen text[], voor text[], created_at timestamptz, bericht_gestuurd_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query select w.family_id, u.email::text, w.talen, w.voor, w.created_at, w.bericht_gestuurd_at
    from public.coach_wachtlijst w left join auth.users u on u.id = w.aangemeld_door
    order by w.created_at;
end;
$$;

create or replace function public.admin_coach_wachtlijst_bericht(p_family_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.coach_wachtlijst set bericht_gestuurd_at = coalesce(bericht_gestuurd_at, now()) where family_id = p_family_id;
end;
$$;

revoke execute on function public.taalcoaches_live(), public.mijn_coach_wachtlijst(uuid),
  public.zet_op_coach_wachtlijst(uuid, text[], text[], boolean), public.admin_coach_wachtlijst(),
  public.admin_coach_wachtlijst_bericht(uuid) from public, anon;
grant execute on function public.taalcoaches_live(), public.mijn_coach_wachtlijst(uuid),
  public.zet_op_coach_wachtlijst(uuid, text[], text[], boolean), public.admin_coach_wachtlijst(),
  public.admin_coach_wachtlijst_bericht(uuid) to authenticated;
