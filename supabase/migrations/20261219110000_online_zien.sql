-- Online zien: opa/oma (en andere familie met een link of account) zien of een kleinkind nu in de app is,
-- zodat ze alleen bellen als het kan. Andersom zien de kinderen of opa/oma er is.
--
-- Privacy:
-- * Alleen tussen een kind en opa/oma bij wie de ouders "bellen" hebben aangezet, en alleen als de ouders
--   "online zien" niet hebben uitgezet (per kind en per opa/oma, staat standaard aan bij bellen).
-- * We bewaren per gezinslid alleen het laatste moment dat de app open was. Geen geschiedenis, geen plek,
--   niet wat het kind aan het doen is.
-- * Opa/oma zien "nu online", "aan het bellen" of "laatst gezien" (alleen de laatste 7 dagen).

alter table public.opa_oma_toegang add column online_zien boolean not null default true;

create table public.laatst_gezien (
  member_id uuid primary key references public.family_members (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  gezien_at timestamptz not null default now()
);
alter table public.laatst_gezien enable row level security;
-- Geen leesrechten voor de app: alleen via de functies hieronder.
grant select, insert, update, delete on public.laatst_gezien to service_role;

-- Status van een gezinslid zoals de ander die mag zien: online, bezet of weg (met het laatste moment).
create or replace function public.oo_online(p_member uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'status', case
      when exists (select 1 from public.gesprekken g where (g.kind_id = p_member or g.opa_id = p_member) and g.status in ('belt', 'bezig')) then 'bezet'
      when lg.gezien_at > now() - interval '30 seconds' then 'online'
      else 'weg' end,
    'laatst', case when lg.gezien_at > now() - interval '7 days' then lg.gezien_at end)
  from (select 1) x left join public.laatst_gezien lg on lg.member_id = p_member;
$$;
revoke all on function public.oo_online(uuid) from public, anon, authenticated;
grant execute on function public.oo_online(uuid) to service_role;

-- Overzicht (om de paar seconden): onthoudt meteen dat dit gezinslid er is, en geeft per contact de online-status
-- (alleen als bellen en online zien aanstaan).
create or replace function public.oo_overzicht(p_actor uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  m public.family_members;
  g public.gesprekken;
  contacten jsonb;
begin
  m := public.oo_lid(p_actor);
  insert into public.laatst_gezien (member_id, family_id, gezien_at) values (m.id, m.family_id, now())
  on conflict (member_id) do update set gezien_at = now();
  perform public.gesprekken_opruimen(m.family_id);
  if m.role = 'child' then
    select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'naam', o.display_name, 'avatar', o.avatar,
             'bellen', t.bellen, 'leren', t.leren,
             'online', case when t.bellen and t.online_zien then public.oo_online(o.id) end) order by o.created_at), '[]'::jsonb) into contacten
      from public.opa_oma_toegang t join public.family_members o on o.id = t.opa_id
     where t.kind_id = m.id and (t.bellen or t.leren);
  else
    select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'naam', k.display_name, 'avatar', k.avatar,
             'bellen', t.bellen, 'leren', t.leren,
             'online', case when t.bellen and t.online_zien then public.oo_online(k.id) end) order by k.created_at), '[]'::jsonb) into contacten
      from public.opa_oma_toegang t join public.family_members k on k.id = t.kind_id
     where t.opa_id = m.id and (t.bellen or t.leren);
  end if;
  select * into g from public.gesprekken
   where (kind_id = m.id or opa_id = m.id) and status in ('belt', 'bezig') order by created_at desc limit 1;
  return jsonb_build_object(
    'ik', jsonb_build_object('id', m.id, 'naam', m.display_name, 'avatar', m.avatar, 'rol', m.role),
    'contacten', contacten,
    'gesprek', public.oo_gesprek_info(m.id, g));
end $$;
revoke all on function public.oo_overzicht(uuid) from public, anon, authenticated;
grant execute on function public.oo_overzicht(uuid) to service_role;

-- Ouders: per opa/oma en per kind ook "online zien" aan of uit (leeg = laten zoals het is).
drop function if exists public.zet_opa_oma_toegang(uuid, uuid, boolean, boolean);
create or replace function public.zet_opa_oma_toegang(p_opa uuid, p_kind uuid, p_bellen boolean, p_leren boolean, p_online boolean default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare o public.family_members; k public.family_members;
begin
  select * into o from public.family_members where id = p_opa and role = 'grandparent';
  select * into k from public.family_members where id = p_kind and role = 'child';
  if o.id is null or k.id is null or o.family_id <> k.family_id or not public.is_family_parent(o.family_id) then
    raise exception 'geen_toegang';
  end if;
  insert into public.opa_oma_toegang (opa_id, kind_id, family_id, bellen, leren, online_zien)
  values (o.id, k.id, o.family_id, coalesce(p_bellen, false), coalesce(p_leren, false), coalesce(p_online, true))
  on conflict (opa_id, kind_id) do update set bellen = excluded.bellen, leren = excluded.leren,
    online_zien = coalesce(p_online, public.opa_oma_toegang.online_zien), updated_at = now();
  -- Bellen uitgezet: een lopend gesprek stopt meteen.
  if not coalesce(p_bellen, false) then
    update public.gesprekken set status = case when status = 'belt' then 'gemist' else 'klaar' end, klaar_at = now(), kamer_url = null
     where opa_id = o.id and kind_id = k.id and status in ('belt', 'bezig');
  end if;
end $$;
revoke all on function public.zet_opa_oma_toegang(uuid, uuid, boolean, boolean, boolean) from public, anon;
grant execute on function public.zet_opa_oma_toegang(uuid, uuid, boolean, boolean, boolean) to authenticated;

-- Beheer voor ouders: "online" per opa/oma en kind erbij.
create or replace function public.opa_oma_beheer()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare fam uuid;
begin
  select family_id into fam from public.family_members
   where user_id = auth.uid() and role in ('owner', 'parent') order by created_at limit 1;
  if fam is null then raise exception 'geen_toegang'; end if;
  perform public.gesprekken_opruimen(fam);
  return jsonb_build_object(
    'opas', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'naam', o.display_name, 'avatar', o.avatar,
               'account', o.user_id is not null,
               'link', exists (select 1 from public.voorlees_gastlinks l where l.member_id = o.id and l.ingetrokken_at is null and l.verloopt_at > now()))
               order by o.created_at), '[]'::jsonb)
             from public.family_members o where o.family_id = fam and o.role = 'grandparent'),
    'kinderen', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'naam', k.display_name, 'avatar', k.avatar,
               'speeltijd', coalesce(cs.opa_oma_speeltijd, 0)) order by k.created_at), '[]'::jsonb)
             from public.family_members k left join public.child_settings cs on cs.member_id = k.id
            where k.family_id = fam and k.role = 'child'),
    'toegang', (select coalesce(jsonb_agg(jsonb_build_object('opa', t.opa_id, 'kind', t.kind_id, 'bellen', t.bellen, 'leren', t.leren,
               'online', t.online_zien)), '[]'::jsonb)
             from public.opa_oma_toegang t where t.family_id = fam),
    'tegoed', public.video_tegoed(fam),
    'gesprekken', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
             select g.id, g.status, g.created_at, g.video_sec + g.geluid_sec as duur, g.geluid_sec,
                    k.display_name as kind, k.avatar as kind_avatar, o.display_name as opa, o.avatar as opa_avatar, g.beller = k.id as kind_belde
               from public.gesprekken g join public.family_members k on k.id = g.kind_id join public.family_members o on o.id = g.opa_id
              where g.family_id = fam order by g.created_at desc limit 20) x),
    'groeten', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
             select gr.soort, gr.minuten, gr.created_at, k.display_name as kind, o.display_name as opa, o.avatar as opa_avatar
               from public.opa_oma_groeten gr join public.family_members k on k.id = gr.kind_id join public.family_members o on o.id = gr.van_id
              where gr.family_id = fam and gr.created_at > now() - interval '7 days' order by gr.created_at desc limit 20) x));
end $$;
revoke all on function public.opa_oma_beheer() from public, anon;
grant execute on function public.opa_oma_beheer() to authenticated;
