-- Ranglijsten voor spellen (eerst Landjepik): top 10 van het gezin, van het land en van de hele wereld.
-- Privacy: binnen het gezin zie je naam en plaatje. Buiten het gezin staat een kind in de lijst tenzij een ouder
-- dat heeft uitgezet (child_settings.ranglijst_openbaar, standaard aan), en dan alleen met een bijnaam (vogel + nummer) en de vlag
-- van het land van het gezin. Nooit de echte naam, het gezin of andere gegevens.

alter table public.child_settings add column if not exists ranglijst_openbaar boolean not null default true;
grant update (ranglijst_openbaar) on public.child_settings to authenticated;

create table if not exists public.spel_scores (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.family_members (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  spel text not null check (spel ~ '^[a-z0-9-]{1,30}$'),
  score numeric(6, 1) not null check (score >= 0 and score <= 100),
  niveau smallint not null check (niveau between 0 and 9),
  aantal smallint not null check (aantal between 0 and 9),
  created_at timestamptz not null default now()
);
create index if not exists spel_scores_spel_idx on public.spel_scores (spel, niveau, score desc);
create index if not exists spel_scores_gezin_idx on public.spel_scores (family_id, spel, niveau, score desc);
create index if not exists spel_scores_lid_idx on public.spel_scores (member_id, spel, created_at desc);

alter table public.spel_scores enable row level security;
create policy "scores van het eigen gezin lezen" on public.spel_scores
  for select to authenticated using (public.is_family_member(family_id));
grant select on public.spel_scores to authenticated;
-- Toevoegen alleen via bewaar_spel_score (controle op kind, gezin en tempo).

create or replace function public.bewaar_spel_score(p_member_id uuid, p_spel text, p_score numeric, p_niveau int, p_aantal int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.family_members;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or m.role <> 'child' or not public.can_manage_member(p_member_id) then
    raise exception 'niet toegestaan';
  end if;
  if p_spel is null or p_spel !~ '^[a-z0-9-]{1,30}$' then raise exception 'onbekend spel'; end if;
  if p_score is null or p_score < 0 or p_score > 100 then raise exception 'score klopt niet'; end if;
  if p_niveau is null or p_niveau not between 0 and 9 or p_aantal is null or p_aantal not between 0 and 9 then raise exception 'keuze klopt niet'; end if;
  -- Een ronde duurt minuten: meer dan één score per 30 seconden kan niet kloppen.
  if exists (select 1 from public.spel_scores where member_id = p_member_id and spel = p_spel and created_at > now() - interval '30 seconds') then
    return;
  end if;
  insert into public.spel_scores (member_id, family_id, spel, score, niveau, aantal)
  values (p_member_id, m.family_id, p_spel, round(p_score, 1), p_niveau, p_aantal);
end;
$$;
revoke execute on function public.bewaar_spel_score(uuid, text, numeric, int, int) from public, anon;
grant execute on function public.bewaar_spel_score(uuid, text, numeric, int, int) to authenticated;

-- Top 10 voor een kind. p_bereik: 'gezin', 'land' of 'wereld'.
-- Gezin: de tien beste rondes van het gezin, met naam en plaatje.
-- Land en wereld: de beste ronde per kind, niet als een ouder het heeft uitgezet, met bijnaam.
create or replace function public.spel_ranglijst(p_member_id uuid, p_spel text, p_niveau int, p_bereik text)
returns table (plek int, naam text, avatar text, vogel int, nummer int, land text, score numeric, aantal int, eigen boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m public.family_members;
  mijn_land text;
begin
  select * into m from public.family_members where id = p_member_id;
  if m.id is null or not public.is_family_member(m.family_id) then
    raise exception 'niet toegestaan';
  end if;
  if p_bereik = 'gezin' then
    return query
      select (row_number() over (order by s.score desc, s.created_at))::int, fm.display_name, fm.avatar, null::int, null::int, null::text,
             s.score, s.aantal::int, s.member_id = p_member_id
      from public.spel_scores s join public.family_members fm on fm.id = s.member_id
      where s.family_id = m.family_id and s.spel = p_spel and s.niveau = p_niveau
      order by s.score desc, s.created_at
      limit 10;
  elsif p_bereik in ('land', 'wereld') then
    select f.land into mijn_land from public.families f where f.id = m.family_id;
    if p_bereik = 'land' and mijn_land is null then return; end if;
    return query
      with beste as (
        select distinct on (s.member_id) s.member_id, s.score, s.aantal, s.created_at, f.land
        from public.spel_scores s
        join public.child_settings c on c.member_id = s.member_id and c.ranglijst_openbaar
        join public.families f on f.id = s.family_id
        where s.spel = p_spel and s.niveau = p_niveau and (p_bereik = 'wereld' or f.land = mijn_land)
        order by s.member_id, s.score desc, s.created_at
      )
      select (row_number() over (order by b.score desc, b.created_at))::int, null::text, null::text,
             (abs(hashtext(b.member_id::text)) % 12)::int, (abs(hashtext(b.member_id::text || ':nr')) % 900 + 100)::int, b.land,
             b.score, b.aantal::int, b.member_id = p_member_id
      from beste b
      order by b.score desc, b.created_at
      limit 10;
  else
    raise exception 'onbekend bereik';
  end if;
end;
$$;
revoke execute on function public.spel_ranglijst(uuid, text, int, text) from public, anon;
grant execute on function public.spel_ranglijst(uuid, text, int, text) to authenticated;
