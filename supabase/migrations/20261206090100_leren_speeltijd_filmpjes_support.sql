-- Leren met beloning, speeltijd per onderdeel, YouTube-kanalen, supporttickets
-- en overzichtsfuncties voor het beheer.

alter table public.families
  add column timezone text not null default 'Europe/Madrid';
grant update (timezone) on public.families to authenticated;

-- Datum van vandaag in de tijdzone van het gezin.
create or replace function public.family_today(fid uuid)
returns date
language sql stable security definer set search_path = ''
as $$
  select (now() at time zone coalesce((select timezone from public.families where id = fid), 'Europe/Madrid'))::date;
$$;

-- ---------------------------------------------------------------
-- Instellingen per kind
-- ---------------------------------------------------------------
create table public.child_settings (
  member_id uuid primary key references public.family_members (id) on delete cascade,
  -- Speeltijd die het kind elke dag zonder leren krijgt.
  daily_base_minutes int not null default 15 check (daily_base_minutes between 0 and 600),
  -- Maximaal te verdienen speeltijd per dag door te leren.
  max_earn_minutes int not null default 30 check (max_earn_minutes between 0 and 600),
  -- Minuten per verdiende sticker.
  minutes_per_sticker int not null default 5 check (minutes_per_sticker between 0 and 60),
  -- Filmpjes alleen van gekozen kanalen, zonder zoeken (YouTube Kids-stand).
  youtube_kids_mode boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Speeltijd en toegang per onderdeel (spelletjes, filmpjes, leren).
create table public.section_settings (
  member_id uuid not null references public.family_members (id) on delete cascade,
  section text not null check (section in ('games', 'videos', 'learn')),
  enabled boolean not null default true,
  -- Maximum minuten per dag voor dit onderdeel; leeg = geen apart maximum.
  daily_limit_minutes int check (daily_limit_minutes between 0 and 600),
  primary key (member_id, section)
);

-- Maak standaardinstellingen aan voor elk nieuw kind.
create or replace function public.handle_new_child()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role = 'child' then
    insert into public.child_settings (member_id) values (new.id) on conflict do nothing;
    insert into public.section_settings (member_id, section, enabled, daily_limit_minutes) values
      (new.id, 'learn', true, null),
      (new.id, 'games', true, null),
      (new.id, 'videos', true, 20)
    on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger on_family_member_created
  after insert on public.family_members
  for each row execute function public.handle_new_child();
revoke execute on function public.handle_new_child() from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Leren, stickers en speeltijd
-- ---------------------------------------------------------------
create table public.learn_sessions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members (id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 40),
  correct int not null check (correct >= 0),
  total int not null check (total > 0 and correct <= total),
  minutes_earned int not null default 0,
  day date not null,
  created_at timestamptz not null default now()
);
create index learn_sessions_member_day_idx on public.learn_sessions (member_id, day);

create table public.stickers (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members (id) on delete cascade,
  sticker_key text not null,
  subject text,
  earned_at timestamptz not null default now()
);
create index stickers_member_idx on public.stickers (member_id, earned_at desc);

create table public.playtime_usage (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.family_members (id) on delete cascade,
  section text not null check (section in ('games', 'videos')),
  day date not null,
  seconds int not null check (seconds between 1 and 300),
  created_at timestamptz not null default now()
);
create index playtime_usage_member_day_idx on public.playtime_usage (member_id, day);

create table public.playtime_bonus (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members (id) on delete cascade,
  day date not null,
  minutes int not null check (minutes between -600 and 600),
  reason text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index playtime_bonus_member_day_idx on public.playtime_bonus (member_id, day);

-- Stand van de speeltijdklok van vandaag.
create or replace function public.playtime_status(p_member_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  cs public.child_settings;
  d date;
  earned int;
  bonus int;
  used_games int;
  used_videos int;
  total_min int;
  used_total_sec int;
  result jsonb;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  select * into cs from public.child_settings where member_id = p_member_id;
  d := public.family_today(m.family_id);

  select coalesce(sum(minutes_earned), 0) into earned from public.learn_sessions where member_id = p_member_id and day = d;
  select coalesce(sum(minutes), 0) into bonus from public.playtime_bonus where member_id = p_member_id and day = d;
  select coalesce(sum(seconds) filter (where section = 'games'), 0),
         coalesce(sum(seconds) filter (where section = 'videos'), 0)
    into used_games, used_videos
    from public.playtime_usage where member_id = p_member_id and day = d;

  total_min := greatest(coalesce(cs.daily_base_minutes, 0) + least(earned, coalesce(cs.max_earn_minutes, 0)) + bonus, 0);
  used_total_sec := used_games + used_videos;

  select jsonb_build_object(
    'day', d,
    'base_minutes', coalesce(cs.daily_base_minutes, 0),
    'earned_minutes', least(earned, coalesce(cs.max_earn_minutes, 0)),
    'max_earn_minutes', coalesce(cs.max_earn_minutes, 0),
    'bonus_minutes', bonus,
    'total_minutes', total_min,
    'used_seconds', used_total_sec,
    'remaining_seconds', greatest(total_min * 60 - used_total_sec, 0),
    'youtube_kids_mode', coalesce(cs.youtube_kids_mode, true),
    'sections', coalesce(jsonb_object_agg(s.section, jsonb_build_object(
        'enabled', s.enabled,
        'daily_limit_minutes', s.daily_limit_minutes,
        'used_seconds', case s.section when 'games' then used_games when 'videos' then used_videos else 0 end,
        'remaining_seconds', case
          when not s.enabled then 0
          when s.section = 'learn' then null
          else least(
            greatest(total_min * 60 - used_total_sec, 0),
            coalesce(s.daily_limit_minutes * 60 - case s.section when 'games' then used_games else used_videos end, 2147483647)
          )
        end
      )), '{}'::jsonb)
  ) into result
  from public.section_settings s where s.member_id = p_member_id;

  return result;
end;
$$;

-- Leersessie opslaan. De beloning wordt op de server berekend, niet in de app.
-- Een sticker bij minstens 5 vragen en 70% goed.
create or replace function public.record_learning(p_member_id uuid, p_subject text, p_correct int, p_total int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  cs public.child_settings;
  d date;
  earned_today int;
  minutes int := 0;
  sticker text := null;
  stickers_today int;
  keys text[] := array['ster','raket','dolfijn','zon','regenboog','draak','vlinder','schildpad','eenhoorn','vuurtoren','ananas','robot','uil','walvis','paddenstoel','kameel'];
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  if p_total < 1 or p_correct < 0 or p_correct > p_total or p_total > 100 then
    raise exception 'ongeldige score';
  end if;
  select * into cs from public.child_settings where member_id = p_member_id;
  d := public.family_today(m.family_id);

  -- Niet meer dan 40 sessies per dag (tegen misbruik).
  select count(*) into stickers_today from public.learn_sessions where member_id = p_member_id and day = d;
  if stickers_today >= 40 then
    raise exception 'genoeg geleerd voor vandaag';
  end if;

  if p_total >= 5 and p_correct * 10 >= p_total * 7 then
    select coalesce(sum(minutes_earned), 0) into earned_today
      from public.learn_sessions where member_id = p_member_id and day = d;
    minutes := greatest(least(coalesce(cs.minutes_per_sticker, 5), coalesce(cs.max_earn_minutes, 30) - earned_today), 0);
    sticker := keys[1 + floor(random() * array_length(keys, 1))::int];
    insert into public.stickers (member_id, sticker_key, subject) values (p_member_id, sticker, p_subject);
  end if;

  insert into public.learn_sessions (member_id, subject, correct, total, minutes_earned, day)
  values (p_member_id, p_subject, p_correct, p_total, minutes, d);

  return jsonb_build_object('sticker', sticker, 'minutes_earned', minutes,
                            'status', public.playtime_status(p_member_id));
end;
$$;

-- Speeltijd verbruiken (de app meldt elke 30 tot 60 seconden).
create or replace function public.use_playtime(p_member_id uuid, p_section text, p_seconds int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  st jsonb;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  if p_section not in ('games', 'videos') then
    raise exception 'ongeldig onderdeel';
  end if;
  st := public.playtime_status(p_member_id);
  if coalesce((st -> 'sections' -> p_section ->> 'remaining_seconds')::int, 0) <= 0 then
    return st;
  end if;
  insert into public.playtime_usage (member_id, section, day, seconds)
  values (p_member_id, p_section, public.family_today(m.family_id), least(greatest(p_seconds, 1), 300));
  return public.playtime_status(p_member_id);
end;
$$;

-- Ouder geeft extra speeltijd (of haalt eraf) voor vandaag.
create or replace function public.grant_bonus(p_member_id uuid, p_minutes int, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
begin
  select * into m from public.family_members where id = p_member_id and role = 'child';
  if m.id is null or not public.is_family_parent(m.family_id) then
    raise exception 'alleen ouders kunnen speeltijd geven';
  end if;
  insert into public.playtime_bonus (member_id, day, minutes, reason, created_by)
  values (p_member_id, public.family_today(m.family_id), p_minutes, p_reason, auth.uid());
  return public.playtime_status(p_member_id);
end;
$$;

-- ---------------------------------------------------------------
-- YouTube-kanalen die ouders kiezen
-- ---------------------------------------------------------------
create table public.youtube_channels (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  channel_id text not null check (channel_id ~ '^UC[A-Za-z0-9_-]{22}$'),
  title text not null,
  thumbnail_url text,
  -- Leeg = voor alle kinderen; anders alleen voor deze kinderen.
  member_ids uuid[],
  added_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (family_id, channel_id)
);

-- ---------------------------------------------------------------
-- Supporttickets
-- ---------------------------------------------------------------
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  family_id uuid references public.families (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  subject text not null check (char_length(subject) between 1 and 140),
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_tickets_status_idx on public.support_tickets (status, updated_at desc);

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  from_staff boolean not null default false,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

-- Ticket aanmaken door een ouder.
create or replace function public.create_ticket(p_subject text, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  fid uuid;
  tid uuid;
begin
  select family_id into fid from public.family_members
   where user_id = auth.uid() and role in ('owner', 'parent') limit 1;
  if auth.uid() is null then
    raise exception 'niet ingelogd';
  end if;
  insert into public.support_tickets (family_id, created_by, subject)
  values (fid, auth.uid(), p_subject) returning id into tid;
  insert into public.support_messages (ticket_id, author_id, from_staff, body)
  values (tid, auth.uid(), false, p_body);
  return tid;
end;
$$;

-- Reageren op een ticket (gebruiker of beheerder).
create or replace function public.reply_ticket(p_ticket_id uuid, p_body text, p_status text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.support_tickets;
  staff boolean := public.is_platform_admin();
begin
  select * into t from public.support_tickets where id = p_ticket_id;
  if t.id is null or not (staff or t.created_by = auth.uid()) then
    raise exception 'niet toegestaan';
  end if;
  if p_body is not null and length(trim(p_body)) > 0 then
    insert into public.support_messages (ticket_id, author_id, from_staff, body)
    values (p_ticket_id, auth.uid(), staff, p_body);
  end if;
  update public.support_tickets
     set status = case
                    when p_status in ('open', 'answered', 'closed') and staff then p_status
                    when p_status = 'closed' then 'closed'
                    when staff then 'answered'
                    else 'open'
                  end,
         updated_at = now()
   where id = p_ticket_id;
end;
$$;

-- ---------------------------------------------------------------
-- Beheeroverzicht (alleen beheerders met MFA)
-- ---------------------------------------------------------------
create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'alleen voor beheerders (met tweestapsverificatie)';
  end if;
  return jsonb_build_object(
    'families', (select count(*) from public.families),
    'families_onboarded', (select count(*) from public.families where onboarded_at is not null),
    'families_new_7d', (select count(*) from public.families where created_at > now() - interval '7 days'),
    'members_by_role', (select coalesce(jsonb_object_agg(role, n), '{}'::jsonb)
                          from (select role, count(*) n from public.family_members group by role) x),
    'active_1d', (select count(*) from public.family_members where last_seen_at > now() - interval '1 day'),
    'active_7d', (select count(*) from public.family_members where last_seen_at > now() - interval '7 days'),
    'active_30d', (select count(*) from public.family_members where last_seen_at > now() - interval '30 days'),
    'learn_sessions_7d', (select count(*) from public.learn_sessions where created_at > now() - interval '7 days'),
    'tickets_open', (select count(*) from public.support_tickets where status = 'open'),
    'tickets_answered', (select count(*) from public.support_tickets where status = 'answered')
  );
end;
$$;

create or replace function public.admin_families(p_search text default null, p_limit int default 100)
returns table (
  id uuid, name text, language text, learn_language text, created_at timestamptz, onboarded_at timestamptz,
  owner_email text, parents int, children int, grandparents int, last_seen_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'alleen voor beheerders (met tweestapsverificatie)';
  end if;
  return query
  select f.id, f.name, f.language, f.learn_language, f.created_at, f.onboarded_at,
         (select u.email::text from public.family_members o join auth.users u on u.id = o.user_id
           where o.family_id = f.id and o.role = 'owner' limit 1),
         (select count(*)::int from public.family_members x where x.family_id = f.id and x.role in ('owner', 'parent')),
         (select count(*)::int from public.family_members x where x.family_id = f.id and x.role = 'child'),
         (select count(*)::int from public.family_members x where x.family_id = f.id and x.role = 'grandparent'),
         (select max(x.last_seen_at) from public.family_members x where x.family_id = f.id)
    from public.families f
   where p_search is null or f.name ilike '%' || p_search || '%'
      or exists (select 1 from public.family_members o join auth.users u on u.id = o.user_id
                  where o.family_id = f.id and u.email ilike '%' || p_search || '%')
   order by f.created_at desc
   limit least(coalesce(p_limit, 100), 500);
end;
$$;

-- Tickets met e-mailadres van de melder, voor het beheer.
create or replace function public.admin_tickets(p_status text default null)
returns table (
  id uuid, subject text, status text, created_at timestamptz, updated_at timestamptz,
  family_id uuid, family_name text, requester_email text, messages int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'alleen voor beheerders (met tweestapsverificatie)';
  end if;
  return query
  select t.id, t.subject, t.status, t.created_at, t.updated_at, t.family_id, f.name,
         (select u.email::text from auth.users u where u.id = t.created_by),
         (select count(*)::int from public.support_messages sm where sm.ticket_id = t.id)
    from public.support_tickets t
    left join public.families f on f.id = t.family_id
   where p_status is null or t.status = p_status
   order by (t.status = 'open') desc, t.updated_at desc
   limit 500;
end;
$$;

-- ---------------------------------------------------------------
-- Beveiligingsregels
-- ---------------------------------------------------------------
alter table public.child_settings enable row level security;
alter table public.section_settings enable row level security;
alter table public.learn_sessions enable row level security;
alter table public.stickers enable row level security;
alter table public.playtime_usage enable row level security;
alter table public.playtime_bonus enable row level security;
alter table public.youtube_channels enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;

-- Kind ziet eigen gegevens; ouders zien en beheren die van hun kinderen.
create policy "instellingen lezen" on public.child_settings
  for select to authenticated using (public.can_manage_member(member_id));
create policy "instellingen aanpassen als ouder" on public.child_settings
  for update to authenticated
  using (exists (select 1 from public.family_members m where m.id = member_id and public.is_family_parent(m.family_id)))
  with check (exists (select 1 from public.family_members m where m.id = member_id and public.is_family_parent(m.family_id)));

create policy "onderdelen lezen" on public.section_settings
  for select to authenticated using (public.can_manage_member(member_id));
create policy "onderdelen aanpassen als ouder" on public.section_settings
  for update to authenticated
  using (exists (select 1 from public.family_members m where m.id = member_id and public.is_family_parent(m.family_id)))
  with check (exists (select 1 from public.family_members m where m.id = member_id and public.is_family_parent(m.family_id)));

create policy "leersessies lezen" on public.learn_sessions
  for select to authenticated using (public.can_manage_member(member_id));
create policy "stickers lezen" on public.stickers
  for select to authenticated using (public.can_manage_member(member_id));
create policy "verbruik lezen" on public.playtime_usage
  for select to authenticated using (public.can_manage_member(member_id));
create policy "bonus lezen" on public.playtime_bonus
  for select to authenticated using (public.can_manage_member(member_id));

-- Kanalen: hele gezin leest (kinderen alleen hun kanalen), ouders beheren.
create policy "kanalen lezen" on public.youtube_channels
  for select to authenticated using (
    public.is_family_parent(family_id)
    or (public.is_family_member(family_id)
        and (member_ids is null or member_ids && array(select public.my_member_ids())))
  );
create policy "kanalen toevoegen als ouder" on public.youtube_channels
  for insert to authenticated with check (public.is_family_parent(family_id) and added_by = auth.uid());
create policy "kanalen aanpassen als ouder" on public.youtube_channels
  for update to authenticated using (public.is_family_parent(family_id)) with check (public.is_family_parent(family_id));
create policy "kanalen verwijderen als ouder" on public.youtube_channels
  for delete to authenticated using (public.is_family_parent(family_id));

-- Tickets: melder en beheerders.
create policy "tickets lezen" on public.support_tickets
  for select to authenticated using (created_by = auth.uid() or public.is_platform_admin());
create policy "ticketberichten lezen" on public.support_messages
  for select to authenticated using (
    exists (select 1 from public.support_tickets t where t.id = ticket_id
            and (t.created_by = auth.uid() or public.is_platform_admin()))
  );

-- ---------------------------------------------------------------
-- Rechten voor de API
-- ---------------------------------------------------------------
revoke all on public.child_settings, public.section_settings, public.learn_sessions, public.stickers,
  public.playtime_usage, public.playtime_bonus, public.youtube_channels,
  public.support_tickets, public.support_messages from anon, authenticated;

grant select on public.child_settings to authenticated;
grant update (daily_base_minutes, max_earn_minutes, minutes_per_sticker, youtube_kids_mode) on public.child_settings to authenticated;
grant select on public.section_settings to authenticated;
grant update (enabled, daily_limit_minutes) on public.section_settings to authenticated;
grant select on public.learn_sessions, public.stickers, public.playtime_usage, public.playtime_bonus to authenticated;
grant select, insert, delete on public.youtube_channels to authenticated;
grant update (title, thumbnail_url, member_ids) on public.youtube_channels to authenticated;
grant select on public.support_tickets, public.support_messages to authenticated;

do $$
declare f text;
begin
  foreach f in array array[
    'public.family_today(uuid)',
    'public.playtime_status(uuid)',
    'public.record_learning(uuid, text, int, int)',
    'public.use_playtime(uuid, text, int)',
    'public.grant_bonus(uuid, int, text)',
    'public.create_ticket(text, text)',
    'public.reply_ticket(uuid, text, text)',
    'public.admin_overview()',
    'public.admin_families(text, int)',
    'public.admin_tickets(text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- Hulpfuncties van de beveiligingsregels: niet voor anonieme bezoekers.
do $$
declare f text;
begin
  foreach f in array array[
    'public.my_role_in(uuid)', 'public.is_family_member(uuid)', 'public.is_family_parent(uuid)',
    'public.is_family_owner(uuid)', 'public.my_member_ids()', 'public.can_manage_member(uuid)',
    'public.is_platform_admin()'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
