-- Bijdragen aan de community blijven bewaard als een gezin stopt, zonder naam of gezin ("een oud-lid").
-- Het gaat om wat al openbaar zichtbaar was: foto's bij uitjes, reacties bij uitjes, vragen en antwoorden in de
-- community en aanbevelingen in de bedrijvengids. Bij het opheffen kan de hoofdouder kiezen om ook dat allemaal te
-- wissen. Privé blijft altijd privé en gaat altijd weg: tekeningen, voorleesopnames, notities, prikbordberichten,
-- verborgen (gemelde) bijdragen, kinderprofielen enzovoort.
--
-- Publiek staat er geen naam bij. Intern (alleen voor beheer) onthouden we in oud_leden welk gezin het was:
-- gezinsnaam en e-mail van de hoofdouder, voor meldingen en misbruik. Een oud-lid kan vragen dat te wissen; dan
-- gaat de rij uit oud_leden weg en zijn de bijdragen echt anoniem (oud_lid_id wordt leeg).
-- Zonder gezin kan niemand de bijdrage nog bewerken.
-- De foto's verhuist de serverfunctie gezin-opheffen eerst naar de map oud-lid/ in de opslag, zodat er geen
-- gezins-id meer in het pad staat.

create table if not exists public.oud_leden (
  id uuid primary key default gen_random_uuid(),
  gezinsnaam text not null,
  email text,
  opgeheven_at timestamptz not null default now()
);
alter table public.oud_leden enable row level security;  -- geen policies: alleen via beheerfuncties
revoke all on public.oud_leden from public, anon, authenticated;

alter table public.plek_fotos alter column family_id drop not null;
alter table public.plek_fotos add column if not exists oud_lid_id uuid references public.oud_leden (id) on delete set null;
alter table public.plek_reacties alter column family_id drop not null;
alter table public.plek_reacties add column if not exists oud_lid_id uuid references public.oud_leden (id) on delete set null;
alter table public.gids_berichten alter column family_id drop not null;
alter table public.gids_berichten add column if not exists oud_lid_id uuid references public.oud_leden (id) on delete set null;
alter table public.gids_aanbevelingen alter column family_id drop not null;
alter table public.gids_aanbevelingen add column if not exists oud_lid_id uuid references public.oud_leden (id) on delete set null;

drop function if exists public.gezin_opheffen_uitvoeren(uuid);

-- Alles van het gezin weg (de bestanden zijn dan al verwijderd of verhuisd door de serverfunctie).
-- p_bewaren = true: zichtbare bijdragen blijven staan zonder gezin en zonder inlog.
create or replace function public.gezin_opheffen_uitvoeren(p_family_id uuid, p_bewaren boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_oud uuid;
begin
  if p_bewaren then
    insert into public.oud_leden (gezinsnaam, email)
    select f.name, (select u.email from public.family_members m join auth.users u on u.id = m.user_id
                     where m.family_id = f.id and m.role = 'owner' order by m.created_at limit 1)
      from public.families f where f.id = p_family_id
    returning id into v_oud;
    update public.plek_fotos
       set family_id = null, geplaatst_door = null, oud_lid_id = v_oud, bestand = 'oud-lid/' || split_part(bestand, '/', 2)
     where family_id = p_family_id and status = 'zichtbaar';
    update public.plek_reacties set family_id = null, geplaatst_door = null, oud_lid_id = v_oud
     where family_id = p_family_id and status = 'zichtbaar';
    update public.gids_berichten set family_id = null, geplaatst_door = null, oud_lid_id = v_oud
     where family_id = p_family_id and status = 'zichtbaar';
    update public.gids_aanbevelingen set family_id = null, geplaatst_door = null, oud_lid_id = v_oud
     where family_id = p_family_id and status = 'zichtbaar';
  end if;
  update public.gids_bedrijven set toegevoegd_door_gezin = null where toegevoegd_door_gezin = p_family_id;
  update public.plekken set family_id = null where family_id = p_family_id;
  delete from public.support_tickets where family_id = p_family_id;
  delete from public.families where id = p_family_id;
end;
$$;
revoke execute on function public.gezin_opheffen_uitvoeren(uuid, boolean) from public, anon, authenticated;
grant execute on function public.gezin_opheffen_uitvoeren(uuid, boolean) to service_role;

-- Hieronder: dezelfde functies als eerder, maar ze werken nu ook met bijdragen zonder gezin.
create or replace function public.admin_plek_fotos_gemeld()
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
         f.gezichten_vervaagd, coalesce(fa.name, 'Oud-lid: ' || ol.gezinsnaam || coalesce(' (' || ol.email || ')', ''), 'Oud-lid'),
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.plek_foto_meldingen m
                   where m.foto_id = f.id and m.afgehandeld_at is null), '[]'::jsonb),
         f.nummer
  from public.plek_fotos f
  left join public.families fa on fa.id = f.family_id
  left join public.oud_leden ol on ol.id = f.oud_lid_id
  where f.status = 'verborgen'
  order by f.verborgen_at nulls last;
end;
$$;

create or replace function public.admin_plek_reacties_gemeld()
returns table (
  id uuid, plek_ref text, plek_naam text, tekst text, created_at timestamptz, verborgen_at timestamptz,
  door_gezin_teruggezet boolean, family_name text, meldingen jsonb
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query
  select r.id, r.plek_ref,
         (select p.naam from public.plekken p where r.plek_ref = 'plek:' || p.id::text),
         r.tekst, r.created_at, r.verborgen_at, r.door_gezin_teruggezet, coalesce(fa.name, 'Oud-lid: ' || ol.gezinsnaam || coalesce(' (' || ol.email || ')', ''), 'Oud-lid'),
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.plek_reactie_meldingen m where m.reactie_id = r.id and m.afgehandeld_at is null), '[]'::jsonb)
  from public.plek_reacties r
  left join public.families fa on fa.id = r.family_id
  left join public.oud_leden ol on ol.id = r.oud_lid_id
  where r.status = 'verborgen'
  order by r.verborgen_at nulls last;
end;
$$;

create or replace function public.admin_gids_berichten_gemeld()
returns table (
  id uuid, onderwerp text, is_antwoord boolean, tekst text, created_at timestamptz, verborgen_at timestamptz,
  door_gezin_teruggezet boolean, family_name text, meldingen jsonb
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query
  select b.id, b.onderwerp, b.vraag_id is not null, b.tekst, b.created_at, b.verborgen_at, b.door_gezin_teruggezet, coalesce(fa.name, 'Oud-lid: ' || ol.gezinsnaam || coalesce(' (' || ol.email || ')', ''), 'Oud-lid'),
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.gids_bericht_meldingen m where m.bericht_id = b.id and m.afgehandeld_at is null), '[]'::jsonb)
  from public.gids_berichten b
  left join public.families fa on fa.id = b.family_id
  left join public.oud_leden ol on ol.id = b.oud_lid_id
  where b.status = 'verborgen'
  order by b.verborgen_at nulls last;
end;
$$;

create or replace function public.admin_gids_aanbevelingen_gemeld()
returns table (
  id uuid, bedrijf_naam text, bedrijf_plaats text, tekst text, created_at timestamptz, verborgen_at timestamptz,
  door_gezin_teruggezet boolean, family_name text, meldingen jsonb
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  return query
  select a.id, b.naam, b.plaats, a.tekst, a.created_at, a.verborgen_at, a.door_gezin_teruggezet, coalesce(fa.name, 'Oud-lid: ' || ol.gezinsnaam || coalesce(' (' || ol.email || ')', ''), 'Oud-lid'),
         coalesce((select jsonb_agg(jsonb_build_object('reden', m.reden, 'toelichting', m.toelichting,
                                                       'created_at', m.created_at) order by m.created_at)
                   from public.gids_aanbeveling_meldingen m where m.aanbeveling_id = a.id and m.afgehandeld_at is null), '[]'::jsonb)
  from public.gids_aanbevelingen a
  join public.gids_bedrijven b on b.id = a.bedrijf_id
  left join public.families fa on fa.id = a.family_id
  left join public.oud_leden ol on ol.id = a.oud_lid_id
  where a.status = 'verborgen'
  order by a.verborgen_at nulls last;
end;
$$;

create or replace function public.community_hulp_gevraagd()
returns table (land text, aantal int, nieuw int)
language sql stable security definer set search_path = ''
as $$
  select q.land, count(*)::int,
         count(*) filter (where q.created_at > coalesce(
           (select c.vragen_gezien_at from public.community_kenners c where c.user_id = auth.uid()), now() - interval '14 days'))::int
  from public.gids_berichten q
  where q.vraag_id is null and q.status = 'zichtbaar' and q.opgelost_at is null
    and q.created_at > now() - interval '60 days'
    and not public.is_family_adult(q.family_id)
    and q.land in (select k.land from public.mijn_landkennis() k)
    and not exists (select 1 from public.gids_berichten a
                    where a.vraag_id = q.id and a.status = 'zichtbaar' and a.family_id is distinct from q.family_id)
  group by q.land;
$$;

create or replace function public.community_berichten(p_onderwerp text default null, p_taal text default null, p_land text default null)
returns table (id uuid, vraag_id uuid, onderwerp text, tekst text, created_at timestamptz, van_ons boolean, status text,
               mag_terugzetten boolean, taal text, vertaling text, volg_ik boolean, nieuw boolean, opgelost boolean, land text,
               kenner text, heeft_antwoord boolean)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.vraag_id, b.onderwerp, b.tekst, b.created_at, public.is_family_adult(b.family_id), b.status,
         b.status = 'verborgen' and not b.door_gezin_teruggezet,
         b.taal,
         (select v.tekst from public.gids_bericht_vertalingen v where v.bericht_id = b.id and v.taal = p_taal),
         b.vraag_id is null and exists (select 1 from public.gids_volgers f where f.user_id = auth.uid() and f.vraag_id = b.id),
         b.vraag_id is not null and b.geplaatst_door is distinct from auth.uid() and exists (
           select 1 from public.gids_volgers f where f.user_id = auth.uid() and f.vraag_id = b.vraag_id and b.created_at > f.gezien_at),
         b.opgelost_at is not null,
         b.land,
         b.kenner,
         b.vraag_id is null and exists (select 1 from public.gids_berichten a
                                        where a.vraag_id = b.id and a.status = 'zichtbaar' and a.family_id is distinct from b.family_id)
  from public.gids_berichten b
  where (p_onderwerp is null or b.onderwerp = p_onderwerp)
    and (p_land is null or b.land = p_land)
    and public.is_any_family_adult()
    and (b.status = 'zichtbaar' or public.is_family_adult(b.family_id))
  order by b.created_at desc
  limit 400;
$$;

create or replace function public.plek_verwijderen(p_id uuid)
returns text[]
language plpgsql security definer set search_path = ''
as $$
declare
  v_family uuid;
  v_ref text := 'plek:' || p_id::text;
  v_bestanden text[];
begin
  select family_id into v_family from public.plekken where id = p_id;
  if not found then raise exception 'Plek niet gevonden'; end if;
  if not public.is_platform_admin() then
    if v_family is null or not public.is_family_adult(v_family) then
      raise exception 'Alleen het gezin dat de plek plaatste kan hem verwijderen';
    end if;
    if exists (select 1 from public.plek_fotos where plek_ref = v_ref and family_id is distinct from v_family) then
      raise exception 'Andere gezinnen hebben hier foto''s bij gezet. Meld de plek als hij weg moet.';
    end if;
  end if;
  select coalesce(array_agg(bestand), '{}') into v_bestanden from public.plek_fotos where plek_ref = v_ref;
  delete from public.plek_fotos where plek_ref = v_ref;
  delete from public.plekken where id = p_id;
  return v_bestanden;
end;
$$;


-- Beheer: een oud-lid vraagt om de koppeling te wissen. Zoek op e-mail of gezinsnaam; daarna zijn de bijdragen anoniem.
create or replace function public.admin_oud_lid_wissen(p_zoek text)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  n int;
begin
  if not public.is_platform_admin() then raise exception 'Alleen voor beheerders'; end if;
  delete from public.oud_leden
   where lower(email) = lower(trim(p_zoek)) or lower(gezinsnaam) = lower(trim(p_zoek));
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.admin_oud_lid_wissen(text) from public, anon;
grant execute on function public.admin_oud_lid_wissen(text) to authenticated;
