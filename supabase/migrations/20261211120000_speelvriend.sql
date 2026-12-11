-- Gratis speelvriendje: een gezin MET abonnement kan een vriendje uitnodigen waarvan de ouders geen abonnement hebben.
-- Die ouders maken via de link een gratis "speelvriend"-gezin aan; hun kind kan alleen Samen spelen, en alleen
-- tegen kinderen van gezinnen met een abonnement (twee gratis gezinnen spelen niet samen, ook broertjes en zusjes niet).
-- Beide ouders keuren goed: de ene door de link te maken en te sturen, de andere door hem aan te nemen.
-- Het klassement van het land is alleen voor gezinnen met een abonnement.
-- Let op voor de betaalmuur (Stripe): gezinnen met soort 'speelvriend' horen alleen Samen spelen te zien.

alter table public.families
  add column soort text not null default 'volledig' check (soort in ('volledig', 'speelvriend'));

create table public.speelvriend_uitnodigingen (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade, -- gezin met abonnement dat uitnodigt
  kind_id uuid not null references public.family_members (id) on delete cascade, -- kind dat een vriendje uitnodigt
  token_hash text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '30 days',
  aangenomen_op timestamptz,
  aangenomen_door uuid references public.families (id) on delete set null,
  created_at timestamptz not null default now()
);
create index speelvriend_uitnodigingen_family_idx on public.speelvriend_uitnodigingen (family_id, created_at desc);
alter table public.speelvriend_uitnodigingen enable row level security;

-- Is dit kind van een gratis speelvriend-gezin?
create or replace function public.samen_gratis(p_member uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select f.soort = 'speelvriend' from public.family_members m join public.families f on f.id = m.family_id
                   where m.id = p_member), false);
$$;

-- Mogen deze twee kinderen tegen elkaar spelen?
create or replace function public.samen_mag(p_a uuid, p_b uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select p_a <> p_b
    and exists (select 1 from public.family_members where id = p_a and role = 'child')
    and exists (select 1 from public.family_members where id = p_b and role = 'child')
    and coalesce((select online from public.spel_profielen where member_id = p_a), true)
    and coalesce((select online from public.spel_profielen where member_id = p_b), true)
    -- Er moet altijd een gezin met abonnement bij zijn: twee gratis speelvriend-gezinnen spelen niet samen.
    and not (public.samen_gratis(p_a) and public.samen_gratis(p_b))
    and (
      (select family_id from public.family_members where id = p_a) = (select family_id from public.family_members where id = p_b)
      or exists (
        select 1 from public.spel_vriendjes v
        where v.ok_b and ((v.kind_a = p_a and v.kind_b = p_b) or (v.kind_a = p_b and v.kind_b = p_a))
      )
    );
$$;

-- Ouder van p_member vult de vriendcode van een ander kind in. Heeft de andere ouder dit paar al gevraagd,
-- dan zijn ze meteen vriendjes; anders moet de andere ouder nog goedkeuren.
create or replace function public.samen_vriend_vragen(p_member uuid, p_code text, p_label text default null)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  fam uuid;
  ander public.spel_profielen;
  bestaand public.spel_vriendjes;
  code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  select family_id into fam from public.family_members where id = p_member and role = 'child';
  if fam is null or not public.is_family_parent(fam) then raise exception 'geen_toegang'; end if;
  if (select count(*) from public.spel_code_pogingen where family_id = fam and created_at > now() - interval '1 day') >= 30 then
    raise exception 'te_vaak';
  end if;
  insert into public.spel_code_pogingen (family_id) values (fam);
  perform public.samen_profiel(p_member);
  select * into ander from public.spel_profielen where vriendcode = code;
  if not found then raise exception 'code_onbekend'; end if;
  if ander.family_id = fam then raise exception 'eigen_gezin'; end if;
  if public.samen_gratis(p_member) and public.samen_gratis(ander.member_id) then raise exception 'beide_gratis'; end if;

  select * into bestaand from public.spel_vriendjes
  where (kind_a = p_member and kind_b = ander.member_id) or (kind_a = ander.member_id and kind_b = p_member);
  if found then
    if bestaand.ok_b then return 'al_vriendjes'; end if;
    if bestaand.kind_b = p_member then
      update public.spel_vriendjes set ok_b = true, goedgekeurd_op = now(), label_b = coalesce(nullif(trim(p_label), ''), label_b)
      where id = bestaand.id;
      return 'vriendjes';
    end if;
    return 'wacht';
  end if;
  if (select count(*) from public.spel_vriendjes where gezin_a = fam and not ok_b) >= 20 then raise exception 'te_veel_open'; end if;
  insert into public.spel_vriendjes (kind_a, kind_b, gezin_a, gezin_b, label_a)
  values (p_member, ander.member_id, fam, ander.family_id, nullif(left(trim(coalesce(p_label, '')), 40), ''));
  return 'gevraagd';
end $$;

create or replace function public.samen_instellen(p_member uuid, p_online boolean, p_openbaar boolean, p_land text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare fam uuid;
begin
  select family_id into fam from public.family_members where id = p_member and role = 'child';
  if fam is null or not public.is_family_parent(fam) then raise exception 'geen_toegang'; end if;
  perform public.samen_profiel(p_member);
  if p_openbaar and public.samen_gratis(p_member) then raise exception 'alleen_abonnement'; end if;
  update public.spel_profielen
  set online = coalesce(p_online, online), openbaar = coalesce(p_openbaar, openbaar),
      land = coalesce(p_land, land), updated_at = now()
  where member_id = p_member;
  if p_online = false then
    update public.samen_partijen set status = 'gestopt', updated_at = now(), versie = versie + 1
    where (speler_a = p_member or speler_b = p_member) and status in ('uitnodiging', 'bezig');
  end if;
end $$;

-- Ouder (gezin met abonnement) maakt een uitnodigingslink voor een vriendje zonder Nestmundo.
create or replace function public.speelvriend_link_maken(p_member uuid)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare fam uuid; t text;
begin
  select family_id into fam from public.family_members where id = p_member and role = 'child';
  if fam is null or not public.is_family_parent(fam) then raise exception 'geen_toegang'; end if;
  if (select soort from public.families where id = fam) <> 'volledig' then raise exception 'alleen_abonnement'; end if;
  if (select count(*) from public.speelvriend_uitnodigingen where family_id = fam and created_at > now() - interval '1 day') >= 20 then
    raise exception 'te_veel_links';
  end if;
  t := encode(extensions.gen_random_bytes(18), 'base64');
  t := translate(t, '+/=', '-_');
  insert into public.speelvriend_uitnodigingen (family_id, kind_id, token_hash, created_by)
  values (fam, p_member, encode(extensions.digest(t, 'sha256'), 'hex'), auth.uid());
  return t;
end $$;

create or replace function public.speelvriend_zoek(p_token text)
returns public.speelvriend_uitnodigingen
language sql stable security definer set search_path = '' as $$
  select * from public.speelvriend_uitnodigingen
  where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and aangenomen_op is null and expires_at > now();
$$;
revoke all on function public.speelvriend_zoek(text) from public, anon, authenticated;

-- Wat staat er in de link? (ook zonder account, voor de uitlegpagina). Alleen gezinsnaam en speelnaam van het kind.
create or replace function public.speelvriend_info(p_token text)
returns json
language plpgsql stable security definer set search_path = '' as $$
declare u public.speelvriend_uitnodigingen; p public.spel_profielen;
begin
  u := public.speelvriend_zoek(p_token);
  if u.id is null then return null; end if;
  select * into p from public.spel_profielen where member_id = u.kind_id;
  return json_build_object('gezin', (select name from public.families where id = u.family_id),
    'bijnaam_a', p.bijnaam_a, 'bijnaam_b', p.bijnaam_b, 'nummer', p.nummer);
end $$;

-- Nieuwe ouder zonder gezin: maak een gratis speelvriend-gezin (meteen klaar, geen keuzehulp).
create or replace function public.speelvriend_gezin(p_token text, p_gezin_naam text, p_ouder_naam text, p_taal text default 'nl')
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare u public.speelvriend_uitnodigingen; fid uuid;
begin
  if auth.uid() is null then raise exception 'niet ingelogd'; end if;
  u := public.speelvriend_zoek(p_token);
  if u.id is null then raise exception 'link_ongeldig'; end if;
  if exists (select 1 from public.family_members where user_id = auth.uid()) then raise exception 'je hoort al bij een gezin'; end if;
  insert into public.families (name, language, learn_language, goals, created_by, soort, onboarded_at)
  values (left(coalesce(nullif(trim(p_gezin_naam), ''), 'Ons gezin'), 80),
          case when p_taal in ('nl','es','en') then p_taal else 'nl' end, null, '{}', auth.uid(), 'speelvriend', now())
  returning id into fid;
  insert into public.family_members (family_id, user_id, role, display_name, avatar)
  values (fid, auth.uid(), 'owner', left(coalesce(nullif(trim(p_ouder_naam), ''), 'Ouder'), 40), '🧑');
  return fid;
end $$;

-- Ouder neemt de uitnodiging aan voor een eigen kind: de kinderen zijn meteen vriendjes (beide ouders deden mee).
create or replace function public.speelvriend_aannemen(p_token text, p_kind uuid)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare u public.speelvriend_uitnodigingen; fam uuid;
begin
  u := public.speelvriend_zoek(p_token);
  if u.id is null then raise exception 'link_ongeldig'; end if;
  select family_id into fam from public.family_members where id = p_kind and role = 'child';
  if fam is null or not public.is_family_parent(fam) then raise exception 'geen_toegang'; end if;
  if fam = u.family_id then raise exception 'eigen_gezin'; end if;
  perform public.samen_profiel(p_kind);
  perform public.samen_profiel(u.kind_id);
  if exists (select 1 from public.spel_vriendjes
             where (kind_a = u.kind_id and kind_b = p_kind) or (kind_a = p_kind and kind_b = u.kind_id)) then
    update public.spel_vriendjes set ok_b = true, goedgekeurd_op = coalesce(goedgekeurd_op, now())
    where (kind_a = u.kind_id and kind_b = p_kind) or (kind_a = p_kind and kind_b = u.kind_id);
  else
    insert into public.spel_vriendjes (kind_a, kind_b, gezin_a, gezin_b, ok_b, goedgekeurd_op)
    values (u.kind_id, p_kind, u.family_id, fam, true, now());
  end if;
  update public.speelvriend_uitnodigingen set aangenomen_op = now(), aangenomen_door = fam where id = u.id;
  return 'vriendjes';
end $$;

revoke all on function public.samen_gratis(uuid) from public, anon, authenticated;
grant execute on function public.samen_gratis(uuid) to service_role;
grant execute on function public.speelvriend_link_maken(uuid), public.speelvriend_gezin(text, text, text, text),
  public.speelvriend_aannemen(text, uuid) to authenticated;
grant execute on function public.speelvriend_info(text) to anon, authenticated;
revoke execute on function public.speelvriend_link_maken(uuid), public.speelvriend_gezin(text, text, text, text),
  public.speelvriend_aannemen(text, uuid) from anon, public;

-- Tegenstanders: alleen wie ook echt mag (twee gratis gezinnen, of broertjes en zusjes in een gratis gezin, niet).
create or replace function public.samen_tegenstanders(p_member uuid)
returns table (member_id uuid, soort text, naam text, avatar text, bijnaam_a text, bijnaam_b text, nummer smallint)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  ik public.family_members;
begin
  if not public.samen_is_ik(p_member) and not public.can_manage_member(p_member) then raise exception 'geen_toegang'; end if;
  select * into ik from public.family_members where id = p_member;
  if ik.role <> 'child' then return; end if;
  if not coalesce((public.samen_profiel(p_member)).online, true) then return; end if;
  perform public.samen_profiel(m.id) from public.family_members m where m.family_id = ik.family_id and m.role = 'child';
  return query
    select t.* from (
      select m.id, 'gezin'::text, m.display_name, m.avatar, p.bijnaam_a, p.bijnaam_b, p.nummer
      from public.family_members m join public.spel_profielen p on p.member_id = m.id
      where m.family_id = ik.family_id and m.role = 'child' and m.id <> p_member and p.online
      union all
      select p.member_id, 'vriend'::text,
        case when v.kind_a = p_member then v.label_a else v.label_b end,
        null::text, p.bijnaam_a, p.bijnaam_b, p.nummer
      from public.spel_vriendjes v
      join public.spel_profielen p on p.member_id = case when v.kind_a = p_member then v.kind_b else v.kind_a end
      where v.ok_b and (v.kind_a = p_member or v.kind_b = p_member) and p.online
    ) t (member_id, soort, naam, avatar, bijnaam_a, bijnaam_b, nummer)
    where public.samen_mag(p_member, t.member_id);
end $$;
