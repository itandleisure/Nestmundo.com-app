-- Community: vragen volgen. Wie een vraag volgt, ziet op het ouderscherm een melding als er een nieuw antwoord is.
-- Heel bewust: alleen wie zelf op "Volgen" tikt (of de vraag zelf stelde) krijgt iets te zien. Andere gezinnen niets.
-- Volgen is per persoon, niet per gezin. Andere gezinnen zien niet wie een vraag volgt.

create table public.gids_volgers (
  user_id uuid not null references auth.users (id) on delete cascade,
  vraag_id uuid not null references public.gids_berichten (id) on delete cascade,
  gezien_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, vraag_id)
);
create index gids_volgers_vraag_idx on public.gids_volgers (vraag_id);
alter table public.gids_volgers enable row level security;
-- Geen policies: alleen via de functies hieronder.

-- Volgen of ontvolgen.
create or replace function public.volg_vraag(p_vraag_id uuid, p_volgen boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_any_family_adult() then raise exception 'Geen toegang'; end if;
  if not p_volgen then
    delete from public.gids_volgers where user_id = auth.uid() and vraag_id = p_vraag_id;
    return;
  end if;
  if not exists (select 1 from public.gids_berichten where id = p_vraag_id and vraag_id is null and status = 'zichtbaar') then
    raise exception 'Deze vraag bestaat niet meer';
  end if;
  if (select count(*) from public.gids_volgers where user_id = auth.uid()) >= 200 then
    raise exception 'Je volgt al heel veel vragen. Stop eerst met volgen bij een paar oude vragen.';
  end if;
  insert into public.gids_volgers (user_id, vraag_id) values (auth.uid(), p_vraag_id) on conflict do nothing;
end;
$$;

-- Gelezen: de antwoorden bij deze vragen zijn gezien.
create or replace function public.markeer_vragen_gezien(p_vraag_ids uuid[])
returns void
language sql security definer set search_path = ''
as $$
  update public.gids_volgers set gezien_at = now()
  where user_id = auth.uid() and vraag_id = any (p_vraag_ids);
$$;

-- Gevolgde vragen met nieuwe antwoorden (niet van jezelf), voor de melding op het ouderscherm.
create or replace function public.community_nieuwe_antwoorden(p_taal text default null)
returns table (vraag_id uuid, onderwerp text, vraag text, aantal int)
language sql stable security definer set search_path = ''
as $$
  select q.id, q.onderwerp,
         coalesce((select v.tekst from public.gids_bericht_vertalingen v where v.bericht_id = q.id and v.taal = p_taal), q.tekst),
         count(a.id)::int
  from public.gids_volgers f
  join public.gids_berichten q on q.id = f.vraag_id and q.status = 'zichtbaar'
  join public.gids_berichten a on a.vraag_id = q.id and a.status = 'zichtbaar'
       and a.created_at > f.gezien_at and a.geplaatst_door is distinct from auth.uid()
  where f.user_id = auth.uid()
  group by q.id, q.onderwerp, q.tekst
  order by max(a.created_at) desc
  limit 20;
$$;

-- community_berichten krijgt twee kolommen: volg_ik (bij vragen) en nieuw (bij antwoorden op een gevolgde vraag).
drop function if exists public.community_berichten(text, text);
create or replace function public.community_berichten(p_onderwerp text default null, p_taal text default null)
returns table (id uuid, vraag_id uuid, onderwerp text, tekst text, created_at timestamptz, van_ons boolean, status text,
               mag_terugzetten boolean, taal text, vertaling text, volg_ik boolean, nieuw boolean)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.vraag_id, b.onderwerp, b.tekst, b.created_at, public.is_family_adult(b.family_id), b.status,
         b.status = 'verborgen' and not b.door_gezin_teruggezet,
         b.taal,
         (select v.tekst from public.gids_bericht_vertalingen v where v.bericht_id = b.id and v.taal = p_taal),
         b.vraag_id is null and exists (select 1 from public.gids_volgers f where f.user_id = auth.uid() and f.vraag_id = b.id),
         b.vraag_id is not null and b.geplaatst_door is distinct from auth.uid() and exists (
           select 1 from public.gids_volgers f where f.user_id = auth.uid() and f.vraag_id = b.vraag_id and b.created_at > f.gezien_at)
  from public.gids_berichten b
  where (p_onderwerp is null or b.onderwerp = p_onderwerp)
    and public.is_any_family_adult()
    and (b.status = 'zichtbaar' or public.is_family_adult(b.family_id))
  order by b.created_at desc
  limit 400;
$$;

-- Wie een vraag stelt, volgt hem meteen (kan daarna uit).
create or replace function public.volg_eigen_vraag()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.vraag_id is null and new.geplaatst_door is not null then
    insert into public.gids_volgers (user_id, vraag_id) values (new.geplaatst_door, new.id) on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger gids_berichten_volg_eigen after insert on public.gids_berichten
  for each row execute function public.volg_eigen_vraag();

-- Bestaande vragen: de vraagsteller volgt ze.
insert into public.gids_volgers (user_id, vraag_id)
select geplaatst_door, id from public.gids_berichten where vraag_id is null and geplaatst_door is not null
on conflict do nothing;

revoke execute on function public.volg_vraag(uuid, boolean) from public, anon;
revoke execute on function public.markeer_vragen_gezien(uuid[]) from public, anon;
revoke execute on function public.community_nieuwe_antwoorden(text) from public, anon;
revoke execute on function public.community_berichten(text, text) from public, anon;
revoke execute on function public.volg_eigen_vraag() from public, anon, authenticated;
grant execute on function public.volg_vraag(uuid, boolean) to authenticated;
grant execute on function public.markeer_vragen_gezien(uuid[]) to authenticated;
grant execute on function public.community_nieuwe_antwoorden(text) to authenticated;
grant execute on function public.community_berichten(text, text) to authenticated;
