-- Een sticker als beloning, naast speeltijd en geld.
--
-- Ouders kunnen bij een klusje stickers voor het stickerboek geven (naast of in plaats van
-- zakgeld en speeltijd), en opa en oma kunnen een sticker geven (één per kind per dag, samen).
-- Een sticker gaat direct in het stickerboek. Is het boek daarmee vol, dan krijgt het kind de
-- extra speeltijd voor een vol boek (zoals de ouders die hebben ingesteld) en begint er een nieuw boek.

-- ---------------------------------------------------------------
-- Gedeeld: hele stickers in het stickerboek plakken (alleen vanuit andere functies)
-- ---------------------------------------------------------------
create or replace function public.stickers_erbij(p_member_id uuid, p_aantal int, p_bron text, p_reden text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  cs public.child_settings;
  v_in_book int;
  v_books int;
  v_min int := 0;
  sticker text;
  new_stickers text[] := '{}';
  book_full boolean := false;
  keys text[] := array['ster','raket','dolfijn','zon','regenboog','draak','vlinder','schildpad','eenhoorn','vuurtoren','ananas','robot','uil','walvis','paddenstoel','kameel'];
begin
  if coalesce(p_aantal, 0) < 1 then
    return jsonb_build_object('stickers', '[]'::jsonb, 'book_full', false, 'minutes_earned', 0);
  end if;
  select * into m from public.family_members where id = p_member_id;
  insert into public.child_settings (member_id) values (p_member_id) on conflict do nothing;
  select * into cs from public.child_settings where member_id = p_member_id for update;
  v_in_book := coalesce(cs.stickers_in_book, 0);
  v_books := coalesce(cs.books_full, 0);
  for i in 1 .. least(p_aantal, 16) loop
    sticker := keys[1 + ((v_books * 5 + v_in_book) % array_length(keys, 1))];
    new_stickers := array_append(new_stickers, sticker);
    v_in_book := v_in_book + 1;
    if v_in_book >= coalesce(cs.stickers_per_book, 8) then
      v_in_book := 0;
      v_books := v_books + 1;
      book_full := true;
      v_min := v_min + coalesce(cs.book_bonus_minutes, 30);
    end if;
  end loop;
  insert into public.stickers (member_id, sticker_key, subject)
  select p_member_id, k, p_bron from unnest(new_stickers) as k;
  update public.child_settings set stickers_in_book = v_in_book, books_full = v_books where member_id = p_member_id;
  if v_min > 0 and m.role = 'child' then
    insert into public.playtime_bonus (member_id, day, minutes, reason, created_by)
    values (p_member_id, public.family_today(m.family_id), least(v_min, 600), p_reden, auth.uid());
  end if;
  return jsonb_build_object('stickers', to_jsonb(new_stickers), 'book_full', book_full, 'minutes_earned', v_min,
                            'stickers_in_book', v_in_book, 'stickers_per_book', coalesce(cs.stickers_per_book, 8));
end;
$$;
revoke execute on function public.stickers_erbij(uuid, int, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Klusjes: stickers als beloning
-- ---------------------------------------------------------------
alter table public.klusjes add column stickers int not null default 0 check (stickers between 0 and 3);
alter table public.klus_meldingen add column stickers int not null default 0 check (stickers between 0 and 3);

drop function public.klus_beoordelen(uuid, boolean, text, int, int);
create function public.klus_beoordelen(p_melding_id uuid, p_goed boolean, p_bericht text default null,
                                       p_bedrag_cent int default null, p_minuten int default null,
                                       p_stickers int default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  km public.klus_meldingen;
  k public.klusjes;
  v_cent int;
  v_min int;
  v_st int;
  v_boek jsonb := null;
begin
  select * into km from public.klus_meldingen where id = p_melding_id for update;
  if km.id is null or not public.is_family_parent(km.family_id) then
    raise exception 'alleen ouders kunnen klusjes goedkeuren';
  end if;
  if km.status <> 'wacht' then
    raise exception 'dit klusje is al bekeken';
  end if;
  select * into k from public.klusjes where id = km.klus_id;
  if not p_goed then
    update public.klus_meldingen
       set status = 'opnieuw', bericht = nullif(trim(left(coalesce(p_bericht, ''), 200)), ''),
           beoordeeld_door = auth.uid(), beoordeeld_at = now()
     where id = km.id;
    return jsonb_build_object('status', 'opnieuw');
  end if;
  v_cent := coalesce(p_bedrag_cent, k.bedrag_cent);
  -- Ouders kozen "alleen speeltijd" voor dit kind: geen zakgeld.
  if (select vorm from public.zakgeld where member_id = km.member_id) = 'speeltijd' then
    v_cent := 0;
  end if;
  v_min := coalesce(p_minuten, k.minuten);
  v_st := coalesce(p_stickers, k.stickers);
  if v_cent not between 0 and 2000 or v_min not between 0 and 60 or v_st not between 0 and 3 then
    raise exception 'ongeldige beloning';
  end if;
  if v_cent > 0 then
    perform public.zakgeld_erbij(km.member_id, v_cent, 'klus', left(k.titel, 80), km.id);
  end if;
  if v_min > 0 then
    insert into public.playtime_bonus (member_id, day, minutes, reason, created_by)
    values (km.member_id, public.family_today(km.family_id), v_min, 'klusje', auth.uid());
  end if;
  if v_st > 0 then
    v_boek := public.stickers_erbij(km.member_id, v_st, 'klusje', 'stickerboek vol');
  end if;
  update public.klus_meldingen
     set status = 'goed', bedrag_cent = v_cent, minuten = v_min, stickers = v_st,
         bericht = nullif(trim(left(coalesce(p_bericht, ''), 200)), ''),
         beoordeeld_door = auth.uid(), beoordeeld_at = now()
   where id = km.id;
  if k.eenmalig then
    update public.klusjes set actief = false where id = k.id;
  end if;
  return jsonb_build_object('status', 'goed', 'bedrag_cent', v_cent, 'minuten', v_min, 'stickers', v_st, 'stickerboek', v_boek);
end;
$$;
revoke execute on function public.klus_beoordelen(uuid, boolean, text, int, int, int) from public, anon;
grant execute on function public.klus_beoordelen(uuid, boolean, text, int, int, int) to authenticated;

-- Klusje opslaan: nu ook met stickers.
drop function public.klus_opslaan(uuid, uuid, text, text, boolean, uuid[], smallint[], boolean, int, int, boolean);
create function public.klus_opslaan(p_family_id uuid, p_id uuid, p_picto text, p_titel text, p_eigen_titel boolean,
                                               p_member_ids uuid[], p_dagen smallint[], p_eenmalig boolean,
                                               p_bedrag_cent int, p_minuten int, p_actief boolean default true,
                                       p_stickers int default 0)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_ids uuid[];
begin
  if not public.is_family_parent(p_family_id) then
    raise exception 'alleen ouders kunnen klusjes maken';
  end if;
  -- Alleen kinderen van dit gezin; een lege lijst = alle kinderen.
  select array_agg(id) into v_ids from public.family_members
   where family_id = p_family_id and role = 'child' and id = any (coalesce(p_member_ids, '{}'));
  if p_id is null then
    if (select count(*) from public.klusjes where family_id = p_family_id) >= 100 then
      raise exception 'je hebt al 100 klusjes';
    end if;
    insert into public.klusjes (family_id, picto, titel, eigen_titel, member_ids, dagen, eenmalig, bedrag_cent, minuten, stickers, actief, created_by)
    values (p_family_id, p_picto, trim(p_titel), coalesce(p_eigen_titel, false), v_ids,
            case when cardinality(p_dagen) = 7 then null else nullif(p_dagen, '{}') end,
            coalesce(p_eenmalig, false), coalesce(p_bedrag_cent, 0), coalesce(p_minuten, 0),
            least(greatest(coalesce(p_stickers, 0), 0), 3), coalesce(p_actief, true), auth.uid())
    returning id into v_id;
  else
    update public.klusjes
       set picto = p_picto, titel = trim(p_titel), eigen_titel = coalesce(p_eigen_titel, false), member_ids = v_ids,
           dagen = case when cardinality(p_dagen) = 7 then null else nullif(p_dagen, '{}') end,
           eenmalig = coalesce(p_eenmalig, false), bedrag_cent = coalesce(p_bedrag_cent, 0),
           minuten = coalesce(p_minuten, 0), stickers = least(greatest(coalesce(p_stickers, 0), 0), 3), actief = coalesce(p_actief, true)
     where id = p_id and family_id = p_family_id
    returning id into v_id;
    if v_id is null then raise exception 'klusje niet gevonden'; end if;
  end if;
  return v_id;
end;
$$;
revoke execute on function public.klus_opslaan(uuid, uuid, text, text, boolean, uuid[], smallint[], boolean, int, int, boolean, int) from public, anon;
grant execute on function public.klus_opslaan(uuid, uuid, text, text, boolean, uuid[], smallint[], boolean, int, int, boolean, int) to authenticated;

-- Klusjes van vandaag: nu ook met stickers.
create or replace function public.klusjes_vandaag(p_member_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  d date;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  d := public.family_today(m.family_id);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', k.id, 'picto', k.picto, 'titel', k.titel, 'eigen_titel', k.eigen_titel,
        'bedrag_cent', k.bedrag_cent, 'minuten', k.minuten, 'eenmalig', k.eenmalig,
        'status', km.status, 'bericht', km.bericht,
        'kreeg_cent', km.bedrag_cent, 'kreeg_minuten', km.minuten,
        'stickers', k.stickers, 'kreeg_stickers', km.stickers)
      order by (km.status = 'goed') nulls first, k.created_at)
      from public.klusjes k
      left join public.klus_meldingen km on km.klus_id = k.id and km.member_id = p_member_id and km.dag = d
     where k.family_id = m.family_id
       and (k.member_ids is null or p_member_id = any (k.member_ids))
       and (k.dagen is null or extract(isodow from d)::smallint = any (k.dagen))
       and (k.actief or km.id is not null)
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------
-- Opa en oma: een sticker voor het stickerboek
-- ---------------------------------------------------------------
alter table public.opa_oma_groeten drop constraint opa_oma_groeten_soort_check;
alter table public.opa_oma_groeten add constraint opa_oma_groeten_soort_check
  check (soort in ('duim', 'hart', 'ster', 'knuffel', 'speeltijd', 'sticker'));

-- Opa/oma geeft iets: nu ook een sticker.
create or replace function public.oo_geef(p_actor uuid, p_kind uuid, p_soort text, p_minuten int default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  m public.family_members;
  k public.family_members;
  d date;
  max_min int;
  gegeven int;
begin
  m := public.oo_lid(p_actor);
  if m.role <> 'grandparent' then raise exception 'geen_toegang'; end if;
  select * into k from public.family_members where id = p_kind and family_id = m.family_id and role = 'child';
  if k.id is null or not exists (select 1 from public.opa_oma_toegang where opa_id = m.id and kind_id = k.id and leren) then
    raise exception 'geen_toegang';
  end if;
  if p_soort not in ('duim', 'hart', 'ster', 'knuffel', 'speeltijd', 'sticker') then raise exception 'bad_request'; end if;
  d := public.family_today(k.family_id);
  if (select count(*) from public.opa_oma_groeten where kind_id = k.id and van_id = m.id and dag = d) >= 20 then
    raise exception 'Voor vandaag is het genoeg. Morgen kan het weer!';
  end if;
  if p_soort = 'speeltijd' then
    select coalesce(opa_oma_speeltijd, 0) into max_min from public.child_settings where member_id = k.id;
    select coalesce(sum(minuten), 0) into gegeven from public.opa_oma_groeten where kind_id = k.id and soort = 'speeltijd' and dag = d;
    if coalesce(p_minuten, 0) not in (5, 10, 15) then raise exception 'bad_request'; end if;
    if coalesce(max_min, 0) - gegeven < p_minuten then
      raise exception 'Vandaag kan er niet meer speeltijd bij. Papa en mama bepalen hoeveel.';
    end if;
    insert into public.playtime_bonus (member_id, day, minutes, reason, created_by)
    values (k.id, d, p_minuten, 'Van ' || m.display_name, null);
  elsif p_soort = 'sticker' then
    -- Eén sticker per kind per dag, van opa en oma samen.
    if exists (select 1 from public.opa_oma_groeten where kind_id = k.id and soort = 'sticker' and dag = d) then
      raise exception 'Vandaag heeft % al een sticker gekregen. Morgen kan het weer!', k.display_name;
    end if;
    p_minuten := null;
    perform public.stickers_erbij(k.id, 1, 'opa-oma', 'stickerboek vol (sticker van ' || m.display_name || ')');
  else
    p_minuten := null;
  end if;
  insert into public.opa_oma_groeten (family_id, kind_id, van_id, soort, minuten, dag)
  values (k.family_id, k.id, m.id, p_soort, p_minuten, d);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.oo_geef(uuid, uuid, text, int) from public, anon, authenticated;
grant execute on function public.oo_geef(uuid, uuid, text, int) to service_role;
