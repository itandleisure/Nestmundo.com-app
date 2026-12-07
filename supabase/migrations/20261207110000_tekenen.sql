-- Tekenen (onder Leren): het kind tekent stap voor stap na, maakt een foto van zijn tekening en stuurt
-- die naar papa of mama. Een ouder bekijkt de foto naast het voorbeeld en geeft extra speeltijd en/of sterren.
-- Beoordeelde tekeningen komen in het tekenboek van het gezin (alleen gezinsleden zien het).
-- Naar buiten delen kan alleen een ouder, bewust, via de deelknop van zijn eigen telefoon.
--
-- Privacy: de foto wordt op het toestel verkleind en opnieuw als JPEG opgeslagen (geen GPS of andere
-- EXIF-gegevens). Privé opslag; bestanden staan in '<gezin-id>/<kind-id>/<naam>.jpg'.

create table public.tekeningen (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  member_id uuid not null references public.family_members (id) on delete cascade,
  les text not null check (les ~ '^[a-z0-9-]{1,40}$'),
  leeftijd text not null check (leeftijd in ('3-5', '6-7', '8-9', '10-12')),
  bestand text not null,
  status text not null default 'nieuw' check (status in ('nieuw', 'beoordeeld')),
  minuten int not null default 0 check (minuten between 0 and 60),
  sterren int not null default 0 check (sterren between 0 and 30),
  bericht text check (char_length(bericht) <= 200),
  in_boek boolean not null default false,
  beoordeeld_door uuid references auth.users (id) on delete set null,
  beoordeeld_at timestamptz,
  created_at timestamptz not null default now()
);
create index tekeningen_gezin_idx on public.tekeningen (family_id, created_at desc);
create index tekeningen_kind_idx on public.tekeningen (member_id, created_at desc);

alter table public.tekeningen enable row level security;

-- Het kind zelf en de ouders zien alles van het kind; andere gezinsleden (broertjes, zusjes, opa en oma)
-- alleen wat in het tekenboek staat.
create policy "tekeningen lezen" on public.tekeningen
  for select to authenticated
  using (public.can_manage_member(member_id) or (in_boek and public.is_family_member(family_id)));

grant select on public.tekeningen to authenticated;

create or replace function public.mag_tekening_zien(p_bestand text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tekeningen t
    where t.bestand = p_bestand
      and (public.can_manage_member(t.member_id) or (t.in_boek and public.is_family_member(t.family_id)))
  );
$$;
revoke execute on function public.mag_tekening_zien(text) from public, anon;
grant execute on function public.mag_tekening_zien(text) to authenticated;

-- Uploaden mag alleen het kind zelf, in zijn eigen map.
create or replace function public.mag_tekening_uploaden(p_gezin text, p_kind text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.family_members m
    where m.id::text = p_kind and m.family_id::text = p_gezin
      and m.user_id = auth.uid() and m.role = 'child'
  );
$$;
revoke execute on function public.mag_tekening_uploaden(text, text) from public, anon;
grant execute on function public.mag_tekening_uploaden(text, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tekeningen', 'tekeningen', false, 3145728, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "tekening uploaden in eigen map" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'tekeningen'
              and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[a-z0-9-]{1,60}\.jpg$'
              and public.mag_tekening_uploaden((storage.foldername(name))[1], (storage.foldername(name))[2]));

-- Het kind ziet ook zijn eigen uploads (nodig om te controleren dat de upload gelukt is).
create policy "tekening bekijken" on storage.objects
  for select to authenticated
  using (bucket_id = 'tekeningen'
         and (public.mag_tekening_zien(name)
              or public.mag_tekening_uploaden((storage.foldername(name))[1], (storage.foldername(name))[2])));

create or replace function public.mag_tekening_wissen(p_gezin text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.family_members
    where family_id::text = p_gezin and user_id = auth.uid() and role in ('owner', 'parent')
  );
$$;
revoke execute on function public.mag_tekening_wissen(text) from public, anon;
grant execute on function public.mag_tekening_wissen(text) to authenticated;

create policy "tekening verwijderen door ouder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'tekeningen' and public.mag_tekening_wissen((storage.foldername(name))[1]));

-- Kind stuurt een tekening naar de ouders.
create or replace function public.stuur_tekening(p_member_id uuid, p_les text, p_leeftijd text, p_bestand text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  v_id uuid;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or m.user_id is distinct from auth.uid() then
    raise exception 'niet toegestaan';
  end if;
  if p_bestand not like m.family_id::text || '/' || m.id::text || '/%' then
    raise exception 'ongeldig bestand';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'tekeningen' and name = p_bestand) then
    raise exception 'foto niet gevonden';
  end if;
  if (select count(*) from public.tekeningen where member_id = p_member_id
        and created_at > now() - interval '1 day') >= 20 then
    raise exception 'genoeg tekeningen voor vandaag';
  end if;
  insert into public.tekeningen (family_id, member_id, les, leeftijd, bestand)
  values (m.family_id, m.id, p_les, p_leeftijd, p_bestand)
  returning id into v_id;
  return v_id;
end;
$$;

-- Ouder beoordeelt: extra speeltijd (vandaag) en/of sterren. Sterren tellen mee voor stickers,
-- net als bij leren; een volle sticker geeft ook de bijbehorende speeltijd.
create or replace function public.beoordeel_tekening(p_id uuid, p_minuten int, p_sterren int, p_bericht text default null,
                                                     p_in_boek boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tekeningen;
  cs public.child_settings;
  v_stars int;
  v_in_book int;
  v_books int;
  extra int := 0;
  sticker text;
  new_stickers text[] := '{}';
  keys text[] := array['ster','raket','dolfijn','zon','regenboog','draak','vlinder','schildpad','eenhoorn','vuurtoren','ananas','robot','uil','walvis','paddenstoel','kameel'];
begin
  select * into t from public.tekeningen where id = p_id for update;
  if t.id is null or not public.is_family_parent(t.family_id) then
    raise exception 'alleen ouders kunnen tekeningen beoordelen';
  end if;
  if t.status <> 'nieuw' then
    raise exception 'deze tekening is al beoordeeld';
  end if;
  if p_minuten not between 0 and 60 or p_sterren not between 0 and 30 then
    raise exception 'ongeldige beloning';
  end if;

  if p_sterren > 0 then
    insert into public.child_settings (member_id) values (t.member_id) on conflict do nothing;
    select * into cs from public.child_settings where member_id = t.member_id;
    v_stars := coalesce(cs.stars, 0) + p_sterren;
    v_in_book := coalesce(cs.stickers_in_book, 0);
    v_books := coalesce(cs.books_full, 0);
    while v_stars >= greatest(coalesce(cs.stars_per_sticker, 10), 1) loop
      v_stars := v_stars - greatest(coalesce(cs.stars_per_sticker, 10), 1);
      sticker := keys[1 + ((v_books * 5 + v_in_book) % array_length(keys, 1))];
      new_stickers := array_append(new_stickers, sticker);
      extra := extra + coalesce(cs.minutes_per_sticker, 5);
      v_in_book := v_in_book + 1;
      if v_in_book >= coalesce(cs.stickers_per_book, 8) then
        v_in_book := 0;
        v_books := v_books + 1;
        extra := extra + coalesce(cs.book_bonus_minutes, 15);
      end if;
    end loop;
    if array_length(new_stickers, 1) > 0 then
      insert into public.stickers (member_id, sticker_key, subject)
      select t.member_id, k, 'tekenen' from unnest(new_stickers) as k;
    end if;
    update public.child_settings set stars = v_stars, stickers_in_book = v_in_book, books_full = v_books
      where member_id = t.member_id;
  end if;

  if p_minuten + extra > 0 then
    insert into public.playtime_bonus (member_id, day, minutes, reason, created_by)
    values (t.member_id, public.family_today(t.family_id), least(p_minuten + extra, 600), 'tekening', auth.uid());
  end if;

  update public.tekeningen
     set status = 'beoordeeld', minuten = p_minuten, sterren = p_sterren,
         bericht = nullif(trim(left(coalesce(p_bericht, ''), 200)), ''),
         in_boek = coalesce(p_in_boek, true), beoordeeld_door = auth.uid(), beoordeeld_at = now()
   where id = p_id;

  return jsonb_build_object('stickers', to_jsonb(new_stickers), 'extra_minuten', extra);
end;
$$;

-- Ouder zet een tekening in of uit het tekenboek van het gezin.
create or replace function public.tekening_in_boek(p_id uuid, p_in_boek boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tekeningen;
begin
  select * into t from public.tekeningen where id = p_id;
  if t.id is null or not public.is_family_parent(t.family_id) then
    raise exception 'niet toegestaan';
  end if;
  update public.tekeningen set in_boek = p_in_boek where id = p_id;
end;
$$;

-- Ouder verwijdert een tekening (de app haalt eerst de foto uit de opslag weg).
create or replace function public.verwijder_tekening(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tekeningen;
begin
  select * into t from public.tekeningen where id = p_id;
  if t.id is null or not public.is_family_parent(t.family_id) then
    raise exception 'niet toegestaan';
  end if;
  delete from public.tekeningen where id = p_id;
end;
$$;

revoke execute on function public.stuur_tekening(uuid, text, text, text) from public, anon;
revoke execute on function public.beoordeel_tekening(uuid, int, int, text, boolean) from public, anon;
revoke execute on function public.tekening_in_boek(uuid, boolean) from public, anon;
revoke execute on function public.verwijder_tekening(uuid) from public, anon;
grant execute on function public.stuur_tekening(uuid, text, text, text) to authenticated;
grant execute on function public.beoordeel_tekening(uuid, int, int, text, boolean) to authenticated;
grant execute on function public.tekening_in_boek(uuid, boolean) to authenticated;
grant execute on function public.verwijder_tekening(uuid) to authenticated;

alter table public.family_members drop constraint if exists family_members_learn_subjects_check;
alter table public.family_members add constraint family_members_learn_subjects_check
  check (learn_subjects <@ array['sommen', 'woordjes', 'klok', 'kassa', 'tekenen']::text[]);

-- Tekenen staat aan voor kinderen bij wie de ouder al een eigen lijst vakken heeft gekozen.
update public.family_members
   set learn_subjects = array_append(learn_subjects, 'tekenen')
 where learn_subjects is not null and not ('tekenen' = any (learn_subjects));
