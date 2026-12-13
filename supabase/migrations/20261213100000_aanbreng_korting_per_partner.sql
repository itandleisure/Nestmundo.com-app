-- Aanbrengen: per partner een eigen korting voor het nieuwe gezin (naast de eigen commissie die er al was).
-- Leeg = de standaard uit aanbreng_instellingen. Zo kan beheer een partner die het goed doet meer commissie geven,
-- of zijn lezers meer korting, zonder dat de standaard voor iedereen verandert.
-- Google Play: een afwijkende korting werkt in de Android-app alleen als er een aanbieding met de tag
-- "aanbreng-<centen>" bestaat (bijvoorbeeld aanbreng-1500 voor €15); anders noemt de app geen korting.

alter table public.aanbreng_codes add column if not exists korting_centen integer
  check (korting_centen is null or korting_centen between 0 and 7900);

create or replace function public.aanbreng_code_controleren(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  c public.aanbreng_codes;
  i public.aanbreng_instellingen;
begin
  select * into c from public.aanbreng_codes where code = public.aanbreng_code_netjes(p_code) and actief;
  select * into i from public.aanbreng_instellingen;
  if c.id is null then return jsonb_build_object('geldig', false); end if;
  return jsonb_build_object('geldig', true, 'code', c.code, 'soort', c.soort, 'korting_centen', coalesce(c.korting_centen, i.korting_centen));
end;
$$;

create or replace function public.aanbreng_mijn_koppeling(p_family uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  k public.aanbreng_koppelingen;
  c public.aanbreng_codes;
  i public.aanbreng_instellingen;
begin
  if not public.is_family_parent(p_family) then raise exception 'geen_toegang'; end if;
  select * into k from public.aanbreng_koppelingen where family_id = p_family;
  select * into i from public.aanbreng_instellingen;
  if k.family_id is null then
    return jsonb_build_object('gekoppeld', false, 'kan_koppelen', not public.aanbreng_gezin_al_klant(p_family),
                              'korting_centen', i.korting_centen);
  end if;
  select * into c from public.aanbreng_codes where id = k.code_id;
  return jsonb_build_object('gekoppeld', true, 'code', c.code, 'soort', c.soort,
    'korting', not k.geblokkeerd and c.actief and not public.aanbreng_gezin_al_klant(p_family),
    'korting_centen', coalesce(c.korting_centen, i.korting_centen), 'standaard_korting_centen', i.korting_centen, 'kan_wijzigen', k.eerste_betaling_op is null and not k.geblokkeerd);
end;
$$;

create or replace function public.aanbreng_koppeling_service(p_family uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when k.family_id is null then null else jsonb_build_object(
    'code', c.code, 'soort', c.soort, 'aanbrenger_family', c.family_id, 'geblokkeerd', k.geblokkeerd,
    'korting', not k.geblokkeerd and c.actief and not public.aanbreng_gezin_al_klant(p_family),
    'korting_centen', coalesce(c.korting_centen, (select i.korting_centen from public.aanbreng_instellingen i))) end
  from public.aanbreng_koppelingen k join public.aanbreng_codes c on c.id = k.code_id
  where k.family_id = p_family;
$$;

create or replace function public.aanbreng_partner_overzicht(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  c public.aanbreng_codes;
  i public.aanbreng_instellingen;
begin
  if p_token is null or char_length(p_token) < 20 then return null; end if;
  select * into c from public.aanbreng_codes
   where soort = 'partner' and token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if c.id is null then return null; end if;
  select * into i from public.aanbreng_instellingen;
  return jsonb_build_object(
    'code', c.code, 'naam', c.partner_naam, 'actief', c.actief,
    'commissie_pct', coalesce(c.commissie_pct, i.commissie_pct), 'korting_centen', coalesce(c.korting_centen, i.korting_centen),
    'wachtdagen', i.wachtdagen, 'commissie_maanden', i.commissie_maanden, 'min_uitbetaling_centen', i.min_uitbetaling_centen,
    'aangemeld', (select count(*) from public.aanbreng_koppelingen k where k.code_id = c.id and not k.geblokkeerd),
    'betaald', (select count(*) from public.aanbreng_koppelingen k where k.code_id = c.id and not k.geblokkeerd and k.eerste_betaling_op is not null),
    'per_munt', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
       select b.munt,
              sum(b.commissie_centen) filter (where b.status = 'wacht') as wacht,
              sum(b.commissie_centen) filter (where b.status = 'vrij') as vrij,
              sum(b.commissie_centen) filter (where b.status = 'uitbetaald') as uitbetaald
         from public.aanbreng_betalingen b where b.code_id = c.id group by b.munt) x),
    'maanden', (select coalesce(jsonb_agg(x order by x.maand desc), '[]'::jsonb) from (
       select to_char(date_trunc('month', b.betaald_op), 'YYYY-MM') as maand, count(*) as betalingen,
              sum(b.commissie_centen) filter (where b.status <> 'vervallen') as commissie
         from public.aanbreng_betalingen b where b.code_id = c.id
        group by 1 order by 1 desc limit 12) x),
    'uitbetalingen', (select coalesce(jsonb_agg(jsonb_build_object('op', u.betaald_op, 'munt', u.munt, 'bedrag', u.bedrag_centen, 'kenmerk', u.kenmerk) order by u.betaald_op desc), '[]'::jsonb)
         from public.aanbreng_uitbetalingen u where u.code_id = c.id));
end;
$$;

create or replace function public.admin_aanbreng_overzicht()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return jsonb_build_object(
    'instellingen', (select to_jsonb(i) from public.aanbreng_instellingen i),
    'aanmeldingen', (select coalesce(jsonb_agg(to_jsonb(a) order by a.aangevraagd_op desc), '[]'::jsonb)
                       from public.aanbreng_aanmeldingen a where a.status = 'nieuw' or a.aangevraagd_op > now() - interval '90 days'),
    'partners', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'code', c.code, 'naam', c.partner_naam, 'email', c.partner_email, 'bedrijf', c.partner_bedrijf,
        'btw_nummer', c.btw_nummer, 'iban', c.iban, 'commissie_pct', c.commissie_pct, 'korting_centen', c.korting_centen, 'actief', c.actief, 'notitie', c.notitie,
        'aangemaakt_op', c.aangemaakt_op,
        'aangemeld', (select count(*) from public.aanbreng_koppelingen k where k.code_id = c.id),
        'betaald', (select count(*) from public.aanbreng_koppelingen k where k.code_id = c.id and k.eerste_betaling_op is not null),
        'per_munt', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
            select b.munt, sum(b.commissie_centen) filter (where b.status = 'wacht') as wacht,
                   sum(b.commissie_centen) filter (where b.status = 'vrij') as vrij,
                   sum(b.commissie_centen) filter (where b.status = 'uitbetaald') as uitbetaald
              from public.aanbreng_betalingen b where b.code_id = c.id group by b.munt) x)
      ) order by c.aangemaakt_op desc), '[]'::jsonb) from public.aanbreng_codes c where c.soort = 'partner'),
    'gezinnen', jsonb_build_object(
        'codes', (select count(*) from public.aanbreng_codes where soort = 'gezin'),
        'aangebracht', (select count(*) from public.aanbreng_koppelingen k join public.aanbreng_codes c on c.id = k.code_id where c.soort = 'gezin'),
        'betaald', (select count(*) from public.aanbreng_koppelingen k join public.aanbreng_codes c on c.id = k.code_id where c.soort = 'gezin' and k.eerste_betaling_op is not null),
        'geblokkeerd', (select count(*) from public.aanbreng_koppelingen where geblokkeerd)),
    'beloningen', (select coalesce(jsonb_object_agg(s, n), '{}'::jsonb) from (select status s, count(*) n from public.aanbreng_beloningen group by status) x),
    'handmatig', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'gezin', b.voor_family, 'vrij_op', b.vrij_op, 'hoe', b.hoe) order by b.vrij_op), '[]'::jsonb)
                    from public.aanbreng_beloningen b where b.status = 'handmatig'),
    'top_gezinnen', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
        select c.code, f.name as gezin, count(k.*) as aangebracht, count(k.*) filter (where k.eerste_betaling_op is not null) as betaald
          from public.aanbreng_codes c join public.families f on f.id = c.family_id
          join public.aanbreng_koppelingen k on k.code_id = c.id
         where c.soort = 'gezin' group by c.code, f.name order by 3 desc limit 20) x));
end;
$$;

drop function if exists public.admin_aanbreng_partner_maken(text, text, text, text, text, text, numeric, bigint);
drop function if exists public.admin_aanbreng_partner_bijwerken(uuid, text, text, text, text, text, numeric, boolean, text);

create or replace function public.admin_aanbreng_partner_maken(
  p_code text, p_naam text, p_email text, p_bedrijf text, p_btw_nummer text, p_iban text,
  p_commissie_pct numeric, p_aanmelding bigint, p_korting_centen integer default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t text := encode(extensions.gen_random_bytes(24), 'hex');
  c text := public.aanbreng_code_netjes(p_code);
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  if c !~ '^[A-Z0-9]{4,20}$' then raise exception 'Code: 4 tot 20 letters of cijfers'; end if;
  if exists (select 1 from public.aanbreng_codes where code = c) then raise exception 'Deze code bestaat al'; end if;
  insert into public.aanbreng_codes (code, soort, partner_naam, partner_email, partner_bedrijf, btw_nummer, iban, commissie_pct, korting_centen, token_hash)
  values (c, 'partner', nullif(btrim(p_naam), ''), nullif(btrim(p_email), ''), nullif(btrim(p_bedrijf), ''),
          nullif(btrim(p_btw_nummer), ''), nullif(upper(replace(p_iban, ' ', '')), ''), p_commissie_pct, p_korting_centen,
          encode(extensions.digest(t, 'sha256'), 'hex'));
  if p_aanmelding is not null then
    update public.aanbreng_aanmeldingen set status = 'goedgekeurd', status_at = now() where id = p_aanmelding;
  end if;
  return jsonb_build_object('code', c, 'token', t);
end;
$$;

create or replace function public.admin_aanbreng_partner_bijwerken(
  p_id uuid, p_naam text, p_email text, p_bedrijf text, p_btw_nummer text, p_iban text, p_commissie_pct numeric,
  p_actief boolean, p_notitie text, p_korting_centen integer default null
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  update public.aanbreng_codes set partner_naam = nullif(btrim(p_naam), ''), partner_email = nullif(btrim(p_email), ''),
    partner_bedrijf = nullif(btrim(p_bedrijf), ''), btw_nummer = nullif(btrim(p_btw_nummer), ''),
    iban = nullif(upper(replace(p_iban, ' ', '')), ''), commissie_pct = p_commissie_pct, korting_centen = p_korting_centen, actief = p_actief,
    notitie = nullif(btrim(p_notitie), '')
  where id = p_id and soort = 'partner';
end;
$$;

revoke all on function public.admin_aanbreng_partner_maken(text, text, text, text, text, text, numeric, bigint, integer) from public, anon;
grant execute on function public.admin_aanbreng_partner_maken(text, text, text, text, text, text, numeric, bigint, integer) to authenticated;
revoke all on function public.admin_aanbreng_partner_bijwerken(uuid, text, text, text, text, text, numeric, boolean, text, integer) from public, anon;
grant execute on function public.admin_aanbreng_partner_bijwerken(uuid, text, text, text, text, text, numeric, boolean, text, integer) to authenticated;
