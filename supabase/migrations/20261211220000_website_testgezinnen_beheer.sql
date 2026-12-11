-- Aanmeldingen van de website (nestmundo.com/testgezin/ en de wachtlijst) zichtbaar maken in admin.
-- De tabel testgezinnen is eerder met de hand aangemaakt (zie www.nestmundo.com/supabase/testgezinnen.sql);
-- hier staat hij nog eens, zodat de database compleet in deze map staat. Bestaat hij al, dan verandert er niets.

create table if not exists public.testgezinnen (
  id           bigint generated always as identity primary key,
  aangemeld_op timestamptz not null default now(),
  email        text not null
               check (char_length(email) between 5 and 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  voornaam     text check (voornaam is null or char_length(voornaam) <= 80),
  fase         text check (fase is null or fase in ('nog-in-nl', 'korter-dan-1-jaar', 'langer-dan-1-jaar', 'anders')),
  regio        text check (regio is null or char_length(regio) <= 80),
  leeftijden   text[] not null
               check (cardinality(leeftijden) between 1 and 6
                      and leeftijden <@ array['0-2', '3-5', '6-7', '8-9', '10-12', '13+']),
  zorg         text check (zorg is null or char_length(zorg) <= 600),
  gesprek      boolean not null default false,
  bron         text check (bron is null or char_length(bron) <= 200),
  toestemming  boolean not null check (toestemming)
);
create unique index if not exists testgezinnen_email_uniek on public.testgezinnen (lower(email));
alter table public.testgezinnen enable row level security;
revoke all on public.testgezinnen from anon, authenticated;
grant insert on public.testgezinnen to anon;
drop policy if exists "website mag testgezin aanmelden" on public.testgezinnen;
create policy "website mag testgezin aanmelden" on public.testgezinnen for insert to anon with check (toestemming);

-- Opvolging door het team: waar staat elk gezin? De website kan dit niet zetten (de insert-policy laat de standaard staan).
alter table public.testgezinnen
  add column if not exists status text not null default 'nieuw'
    check (status in ('nieuw', 'gemaild', 'gesprek_gepland', 'testgezin', 'past_niet')),
  add column if not exists status_at timestamptz;

-- Lijst voor admin: testgezinnen en (als die tabel bestaat) founder-aanmeldingen van de wachtlijst.
create or replace function public.admin_website_aanmeldingen()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_test jsonb;
  v_founders jsonb := '[]'::jsonb;
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', t.id, 'aangemeld_op', t.aangemeld_op, 'email', t.email, 'voornaam', t.voornaam, 'fase', t.fase,
           'regio', t.regio, 'leeftijden', t.leeftijden, 'zorg', t.zorg, 'gesprek', t.gesprek, 'bron', t.bron,
           'status', t.status, 'status_at', t.status_at) order by t.aangemeld_op desc), '[]'::jsonb)
    into v_test from public.testgezinnen t;
  if to_regclass('public.wachtlijst') is not null then
    execute $q$
      select coalesce(jsonb_agg(jsonb_build_object(
               'aangemeld_op', w.aangemeld_op, 'email', w.email, 'voornaam', w.voornaam, 'verhuisplan', w.verhuisplan,
               'regio', w.regio, 'kinderen', w.kinderen, 'taal', w.taal, 'bron', w.bron) order by w.aangemeld_op desc), '[]'::jsonb)
      from public.wachtlijst w where w.soort = 'founder'
    $q$ into v_founders;
  end if;
  return jsonb_build_object('testgezinnen', v_test, 'founders', v_founders);
end;
$$;

create or replace function public.admin_testgezin_status(p_id bigint, p_status text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.testgezinnen set status = p_status, status_at = now() where id = p_id;
end;
$$;

-- Verwijderen na de test, of op verzoek van het gezin.
create or replace function public.admin_testgezin_verwijderen(p_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  delete from public.testgezinnen where id = p_id;
end;
$$;

revoke execute on function public.admin_website_aanmeldingen() from public, anon;
revoke execute on function public.admin_testgezin_status(bigint, text) from public, anon;
revoke execute on function public.admin_testgezin_verwijderen(bigint) from public, anon;
grant execute on function public.admin_website_aanmeldingen() to authenticated;
grant execute on function public.admin_testgezin_status(bigint, text) to authenticated;
grant execute on function public.admin_testgezin_verwijderen(bigint) to authenticated;
