-- Offerteaanvragen van werkgevers via de website (nestmundo.com/werkgevers/ en de vertalingen).
-- Werkgevers (HR, relocatie) bieden Nestmundo aan expatgezinnen aan als secundaire arbeidsvoorwaarde.
-- Staffels: tot 25 gezinnen, tot 100 gezinnen, meer dan 100 gezinnen (prijs op aanvraag).
-- De website mag alleen toevoegen; lezen, opvolgen en verwijderen kan alleen in beheer.
-- Privacy: alleen zakelijke contactgegevens. Geen gegevens van de gezinnen of kinderen van de werknemers.

create table if not exists public.werkgever_offertes (
  id              bigint generated always as identity primary key,
  aangevraagd_op  timestamptz not null default now(),
  bedrijf         text not null check (char_length(btrim(bedrijf)) between 2 and 120),
  naam            text not null check (char_length(btrim(naam)) between 2 and 80),
  functie         text check (functie is null or char_length(functie) <= 80),
  email           text not null
                  check (char_length(email) between 5 and 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  telefoon        text check (telefoon is null or (char_length(telefoon) <= 40 and telefoon ~ '^[0-9+()./ -]+$')),
  staffel         text not null check (staffel in ('tot-25', 'tot-100', 'meer-100')),
  aantal_gezinnen integer check (aantal_gezinnen is null or aantal_gezinnen between 1 and 100000),
  landen          text check (landen is null or char_length(landen) <= 200),
  bericht         text check (bericht is null or char_length(bericht) <= 1000),
  taal            text not null default 'nl' check (taal in ('nl', 'en', 'es', 'de')),
  bron            text check (bron is null or char_length(bron) <= 200),
  toestemming     boolean not null check (toestemming),
  status          text not null default 'nieuw'
                  check (status in ('nieuw', 'gemaild', 'offerte_verstuurd', 'klant', 'past_niet')),
  status_at       timestamptz,
  gemeld_at       timestamptz
);

alter table public.werkgever_offertes enable row level security;
revoke all on public.werkgever_offertes from anon, authenticated;
-- De website mag alleen deze kolommen invullen; status en gemeld_at blijven op de standaard.
grant insert (bedrijf, naam, functie, email, telefoon, staffel, aantal_gezinnen, landen, bericht, taal, bron, toestemming)
  on public.werkgever_offertes to anon;

drop policy if exists "website mag offerte aanvragen" on public.werkgever_offertes;
create policy "website mag offerte aanvragen" on public.werkgever_offertes for insert to anon with check (toestemming);

-- Beheer: alle aanvragen, nieuwste eerst.
create or replace function public.admin_werkgever_offertes()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
            'id', o.id, 'aangevraagd_op', o.aangevraagd_op, 'bedrijf', o.bedrijf, 'naam', o.naam, 'functie', o.functie,
            'email', o.email, 'telefoon', o.telefoon, 'staffel', o.staffel, 'aantal_gezinnen', o.aantal_gezinnen,
            'landen', o.landen, 'bericht', o.bericht, 'taal', o.taal, 'bron', o.bron,
            'status', o.status, 'status_at', o.status_at) order by o.aangevraagd_op desc), '[]'::jsonb)
          from public.werkgever_offertes o);
end;
$$;

create or replace function public.admin_werkgever_offerte_status(p_id bigint, p_status text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.werkgever_offertes set status = p_status, status_at = now() where id = p_id;
end;
$$;

-- Verwijderen als er geen klant uit voortkomt, of op verzoek.
create or replace function public.admin_werkgever_offerte_verwijderen(p_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  delete from public.werkgever_offertes where id = p_id;
end;
$$;

-- Voor de functie testgezin-melding (service-sleutel): nieuwe aanvragen ophalen en meteen als gemeld markeren.
create or replace function public.werkgever_offertes_te_melden()
returns table (id bigint, bedrijf text, staffel text, aantal_gezinnen integer)
language sql security definer set search_path = ''
as $$
  update public.werkgever_offertes o set gemeld_at = now()
  where o.gemeld_at is null
  returning o.id, o.bedrijf, o.staffel, o.aantal_gezinnen;
$$;

revoke execute on function public.admin_werkgever_offertes() from public, anon;
revoke execute on function public.admin_werkgever_offerte_status(bigint, text) from public, anon;
revoke execute on function public.admin_werkgever_offerte_verwijderen(bigint) from public, anon;
revoke execute on function public.werkgever_offertes_te_melden() from public, anon, authenticated;
grant execute on function public.admin_werkgever_offertes() to authenticated;
grant execute on function public.admin_werkgever_offerte_status(bigint, text) to authenticated;
grant execute on function public.admin_werkgever_offerte_verwijderen(bigint) to authenticated;
grant execute on function public.werkgever_offertes_te_melden() to service_role;
