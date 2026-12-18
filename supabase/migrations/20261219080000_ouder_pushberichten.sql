-- Pushberichten voor ouders: een melding op de telefoon zodra er iets ter beoordeling staat
-- (een nieuwe tekening of een klusje dat klaar is). De functie ouder-melding verstuurt ze.
-- Privacy: in de database staat alleen het adres van de pushdienst van de browser en de sleutels om het bericht
-- te versleutelen. Het bericht zelf is versleuteld; de pushdienst (Google, Apple, Mozilla) kan het niet lezen.
-- De sleutels van de afzender (VAPID) zijn dezelfde als voor beheer (public.admin_push_sleutel).

create table if not exists public.ouder_push_abonnementen (
  endpoint    text primary key check (char_length(endpoint) <= 1000 and endpoint like 'https://%'),
  user_id     uuid not null references auth.users (id) on delete cascade,
  family_id   uuid not null references public.families (id) on delete cascade,
  p256dh      text not null check (char_length(p256dh) <= 200),
  auth        text not null check (char_length(auth) <= 100),
  apparaat    text check (apparaat is null or char_length(apparaat) <= 120),
  created_at  timestamptz not null default now()
);
create index if not exists ouder_push_abonnementen_family on public.ouder_push_abonnementen (family_id);
alter table public.ouder_push_abonnementen enable row level security;
revoke all on public.ouder_push_abonnementen from anon, authenticated;

-- Wat is al gemeld? Bestaande tekeningen en klusjes niet alsnog melden.
alter table public.tekeningen add column if not exists gemeld_at timestamptz;
alter table public.klus_meldingen add column if not exists gemeld_at timestamptz;
update public.tekeningen set gemeld_at = created_at where gemeld_at is null;
update public.klus_meldingen set gemeld_at = created_at where gemeld_at is null;

-- Doet een kind een klusje opnieuw (na "nog een keer"), dan is het weer nieuw voor de ouder.
create or replace function public.klus_melding_opnieuw_melden()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.status = 'wacht' and old.status is distinct from 'wacht' then new.gemeld_at := null; end if;
  return new;
end;
$$;
drop trigger if exists klus_melding_opnieuw_melden on public.klus_meldingen;
create trigger klus_melding_opnieuw_melden before update of status on public.klus_meldingen
  for each row execute function public.klus_melding_opnieuw_melden();

-- Een ouder zet pushberichten aan op dit apparaat (voor het eigen gezin).
create or replace function public.ouder_push_aanmelden(p_family_id uuid, p_endpoint text, p_p256dh text, p_auth text, p_apparaat text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_family_parent(p_family_id) then raise exception 'Alleen voor ouders'; end if;
  insert into public.ouder_push_abonnementen (endpoint, user_id, family_id, p256dh, auth, apparaat)
  values (p_endpoint, auth.uid(), p_family_id, p_p256dh, p_auth, left(p_apparaat, 120))
  on conflict (endpoint) do update set user_id = excluded.user_id, family_id = excluded.family_id, p256dh = excluded.p256dh,
                                       auth = excluded.auth, apparaat = excluded.apparaat, created_at = now();
end;
$$;

create or replace function public.ouder_push_afmelden(p_endpoint text)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.ouder_push_abonnementen where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- Voor de functie (service-sleutel): pak wat nog niet gemeld is en markeer het als gemeld, in één keer.
-- Ouder dan een dag: wel markeren, niet meer melden (een melding van gisteren helpt niemand).
create or replace function public.ouder_meldingen_te_melden()
returns table (soort text, family_id uuid, member_id uuid, naam text, vers boolean)
language sql security definer set search_path = ''
as $$
  with t as (
    update public.tekeningen x set gemeld_at = now()
    where x.gemeld_at is null and x.status = 'nieuw'
    returning 'tekening'::text as soort, x.family_id, x.member_id, x.created_at
  ), k as (
    update public.klus_meldingen x set gemeld_at = now()
    where x.gemeld_at is null and x.status = 'wacht'
    returning 'klusje'::text as soort, x.family_id, x.member_id, x.created_at
  ), alles as (select * from t union all select * from k)
  select a.soort, a.family_id, a.member_id, m.display_name, a.created_at > now() - interval '1 day'
  from alles a left join public.family_members m on m.id = a.member_id;
$$;

revoke execute on function public.ouder_push_aanmelden(uuid, text, text, text, text) from public, anon;
revoke execute on function public.ouder_push_afmelden(text) from public, anon;
revoke execute on function public.ouder_meldingen_te_melden() from public, anon, authenticated;
grant execute on function public.ouder_push_aanmelden(uuid, text, text, text, text) to authenticated;
grant execute on function public.ouder_push_afmelden(text) to authenticated;
grant execute on function public.ouder_meldingen_te_melden() to service_role;
