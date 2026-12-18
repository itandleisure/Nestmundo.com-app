-- Viertal: online spellen voor 2 tot 4 spelers, elk op een eigen tablet (eerst het kaartspel Kleurenstapel).
-- Eén gezamenlijke wachtruimte: wie begint nodigt broertjes, zusjes en goedgekeurde vriendjes uit, en wie er niet is
-- wordt aangevuld door Nesto, Lina en Kiko (computerspelers).
--
-- Privacy (zelfde regels als Samen spelen):
-- * Alleen kinderen die tegen elkaar mogen spelen (samen_mag): eigen gezin of een vriendje dat BEIDE ouders goedkeurden.
--   In een kamer met drie of vier kinderen moet ELK paar dat mogen, dus nooit een onbekend kind van een ander gezin.
-- * Andere kinderen zien alleen de vaste speelnaam (bijv. "Snelle Uil 42"), het eigen gezin ziet de echte naam.
-- * De spelstand (de kaarten in je hand) staat in een aparte tabel die alleen de server leest.
-- * Geen chat: alleen uitnodigen, meedoen en zetten.

create table public.viertal_kamers (
  id uuid primary key default gen_random_uuid(),
  spel text not null check (spel in ('kaart')),
  groep text not null check (groep in ('3-5','6-7','8-9','10-12')),
  gastheer uuid not null references public.family_members (id) on delete cascade,
  status text not null default 'wachten' check (status in ('wachten','bezig','klaar','gestopt','verlopen')),
  aanvullen boolean not null default true, -- aanvullen met Nesto, Lina en Kiko tot vier
  versie int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  klaar_op timestamptz
);
create index viertal_kamers_status_idx on public.viertal_kamers (status, updated_at);

create table public.viertal_spelers (
  kamer_id uuid not null references public.viertal_kamers (id) on delete cascade,
  member_id uuid not null references public.family_members (id) on delete cascade,
  plek smallint not null,          -- volgorde van uitnodigen (0 = wie begon)
  stoel smallint,                  -- plaats in het spel zodra het begint
  status text not null default 'uitgenodigd' check (status in ('uitgenodigd','binnen','geweigerd','weg')),
  updated_at timestamptz not null default now(),
  primary key (kamer_id, member_id)
);
create index viertal_spelers_member_idx on public.viertal_spelers (member_id, updated_at desc);

-- De volledige spelstand. Alleen de server leest dit (de kaarten van de anderen zijn geheim).
create table public.viertal_staat (
  kamer_id uuid primary key references public.viertal_kamers (id) on delete cascade,
  deelnemers jsonb not null, -- per stoel: {"member": uuid|null, "bot": "nesto"|"lina"|"kiko"|null}
  staat jsonb not null
);

alter table public.viertal_kamers enable row level security;
alter table public.viertal_spelers enable row level security;
alter table public.viertal_staat enable row level security;

-- Lezen (alleen voor live bijwerken): je eigen uitnodigingen en de kamers waarin je zelf zit.
create policy "eigen plekken lezen" on public.viertal_spelers for select to authenticated
  using (member_id in (select public.my_member_ids()));
create policy "eigen kamers lezen" on public.viertal_kamers for select to authenticated
  using (exists (select 1 from public.viertal_spelers s where s.kamer_id = viertal_kamers.id and s.member_id in (select public.my_member_ids())));
grant select on public.viertal_kamers, public.viertal_spelers to authenticated;
-- Schrijven doet alleen de serverfunctie viertal (die controleert elke zet).
grant select, insert, update, delete on public.viertal_kamers, public.viertal_spelers, public.viertal_staat to service_role;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.viertal_kamers;
    alter publication supabase_realtime add table public.viertal_spelers;
  end if;
end $$;

-- Hoe een kind een ander kind ziet: broertje/zusje bij naam, een vriendje met de naam die de eigen ouders gaven,
-- anders null (de app toont dan de speelnaam).
create or replace function public.viertal_naam(p_kijker uuid, p_member uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when p_kijker = p_member then m.display_name
    when m.family_id = (select family_id from public.family_members where id = p_kijker) then m.display_name
    else (select case when v.kind_a = p_kijker then v.label_a else v.label_b end from public.spel_vriendjes v
          where v.ok_b and ((v.kind_a = p_kijker and v.kind_b = p_member) or (v.kind_b = p_kijker and v.kind_a = p_member)) limit 1)
  end
  from public.family_members m where m.id = p_member;
$$;
revoke all on function public.viertal_naam(uuid, uuid) from public, anon, authenticated;
grant execute on function public.viertal_naam(uuid, uuid) to service_role;

-- Oude uitnodigingen en stilgevallen spellen opruimen.
create or replace function public.viertal_opruimen(p_member uuid)
returns void language sql volatile security definer set search_path = '' as $$
  update public.viertal_kamers k set status = 'verlopen', updated_at = now(), versie = versie + 1
  where exists (select 1 from public.viertal_spelers s where s.kamer_id = k.id and s.member_id = p_member)
    and ((k.status = 'wachten' and k.updated_at < now() - interval '2 hours')
      or (k.status = 'bezig' and k.updated_at < now() - interval '2 days'));
$$;
revoke all on function public.viertal_opruimen(uuid) from public, anon, authenticated;
grant execute on function public.viertal_opruimen(uuid) to service_role;

-- De spelers van een kamer zoals dit kind ze mag zien (voor de serverfunctie).
create or replace function public.viertal_info(p_kamer uuid, p_ik uuid)
returns json language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object(
      'member_id', s.member_id, 'plek', s.plek, 'stoel', s.stoel, 'status', s.status,
      'naam', public.viertal_naam(p_ik, s.member_id),
      'avatar', case when m.family_id = (select family_id from public.family_members where id = p_ik) then m.avatar end,
      'groep', m.age_band, 'bijnaam_a', p.bijnaam_a, 'bijnaam_b', p.bijnaam_b, 'nummer', p.nummer
    ) order by s.plek), '[]'::json)
  from public.viertal_spelers s
  join public.family_members m on m.id = s.member_id
  left join public.spel_profielen p on p.member_id = s.member_id
  where s.kamer_id = p_kamer;
$$;
revoke all on function public.viertal_info(uuid, uuid) from public, anon, authenticated;
grant execute on function public.viertal_info(uuid, uuid) to service_role;

-- Mijn kamers: uitnodigingen en spellen die nog bezig zijn (voor de lijst en het bolletje op de tegel).
create or replace function public.viertal_mijn_kamers(p_member uuid)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare uit json;
begin
  if not public.samen_is_ik(p_member) and not public.can_manage_member(p_member) then raise exception 'geen_toegang'; end if;
  perform public.viertal_opruimen(p_member);
  select coalesce(json_agg(x order by x.updated_at desc), '[]'::json) into uit from (
    select k.id, k.spel, k.groep, k.status, k.versie, k.updated_at, s.status as mijn_status,
      k.gastheer = p_member as ik_gastheer, k.gastheer as gastheer_id,
      public.viertal_naam(p_member, k.gastheer) as gastheer_naam,
      p.bijnaam_a as gastheer_a, p.bijnaam_b as gastheer_b, p.nummer as gastheer_nummer
    from public.viertal_spelers s
    join public.viertal_kamers k on k.id = s.kamer_id
    left join public.spel_profielen p on p.member_id = k.gastheer
    where s.member_id = p_member and s.status in ('uitgenodigd','binnen') and k.status in ('wachten','bezig')
  ) x;
  return uit;
end $$;
revoke all on function public.viertal_mijn_kamers(uuid) from public, anon;
grant execute on function public.viertal_mijn_kamers(uuid) to authenticated;
