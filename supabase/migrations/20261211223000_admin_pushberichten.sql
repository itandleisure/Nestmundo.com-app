-- Pushberichten voor beheerders (admin.nestmundo.com op telefoon of computer), voor nu bij een nieuw testgezin.
-- De functie testgezin-melding verstuurt ze. De sleutels voor pushberichten (VAPID) maakt die functie zelf
-- één keer aan en bewaart ze hier; alleen de service-sleutel kan erbij.

create table if not exists public.admin_push_sleutel (
  id          smallint primary key default 1 check (id = 1),
  publiek     text not null,
  prive       text not null,
  created_at  timestamptz not null default now()
);
alter table public.admin_push_sleutel enable row level security;
revoke all on public.admin_push_sleutel from anon, authenticated;

create table if not exists public.admin_push_abonnementen (
  endpoint    text primary key check (char_length(endpoint) <= 1000 and endpoint like 'https://%'),
  user_id     uuid not null references auth.users (id) on delete cascade,
  p256dh      text not null check (char_length(p256dh) <= 200),
  auth        text not null check (char_length(auth) <= 100),
  apparaat    text check (apparaat is null or char_length(apparaat) <= 120),
  created_at  timestamptz not null default now()
);
alter table public.admin_push_abonnementen enable row level security;
revoke all on public.admin_push_abonnementen from anon, authenticated;

-- Welke testgezinnen zijn al gemeld?
alter table public.testgezinnen add column if not exists gemeld_at timestamptz;
-- Bestaande aanmeldingen niet alsnog melden.
update public.testgezinnen set gemeld_at = aangemeld_op where gemeld_at is null and aangemeld_op < now();

create or replace function public.admin_push_aanmelden(p_endpoint text, p_p256dh text, p_auth text, p_apparaat text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  insert into public.admin_push_abonnementen (endpoint, user_id, p256dh, auth, apparaat)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, left(p_apparaat, 120))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
                                       apparaat = excluded.apparaat, created_at = now();
end;
$$;

create or replace function public.admin_push_afmelden(p_endpoint text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  delete from public.admin_push_abonnementen where endpoint = p_endpoint and user_id = auth.uid();
end;
$$;

-- Voor de functie (service-sleutel): pak nieuwe testgezinnen en markeer ze als gemeld, in één keer.
create or replace function public.testgezinnen_te_melden()
returns table (id bigint, voornaam text, fase text, regio text, leeftijden text[])
language sql security definer set search_path = ''
as $$
  update public.testgezinnen t set gemeld_at = now()
  where t.gemeld_at is null
  returning t.id, t.voornaam, t.fase, t.regio, t.leeftijden;
$$;

revoke execute on function public.admin_push_aanmelden(text, text, text, text) from public, anon;
revoke execute on function public.admin_push_afmelden(text) from public, anon;
revoke execute on function public.testgezinnen_te_melden() from public, anon, authenticated;
grant execute on function public.admin_push_aanmelden(text, text, text, text) to authenticated;
grant execute on function public.admin_push_afmelden(text) to authenticated;
grant execute on function public.testgezinnen_te_melden() to service_role;
