-- Samen spelen online: meer spellen, en live bijwerken dat ook met heel veel gezinnen licht blijft.
--
-- 1. Meer spellen online: Paartjes Samen, Dam in het Nest en Koningsjacht (die bestonden al voor bellen met opa en oma).
--    Teken en Raad blijft alleen voor het bellen: dat speel je live samen.
alter table public.samen_partijen drop constraint if exists samen_partijen_spel_check;
alter table public.samen_partijen add constraint samen_partijen_spel_check
  check (spel in ('vier', 'zee', 'hokjes', 'drie', 'paar', 'dam', 'schaak'));

-- 2. Live bijwerken via Realtime Broadcast in plaats van luisteren naar tabelwijzigingen.
--    Na elke nieuwe uitnodiging of zet stuurt de database een seintje (alleen spel-id en versie, nooit de spelstand)
--    naar het privé kanaal "samen:<kind-id>" van beide spelers. Alleen het kind zelf mag op zijn kanaal meeluisteren.
--    Broadcast hoeft niet per luisteraar de database te vragen, dus dit schaalt naar duizenden tablets tegelijk.
drop policy if exists "samen: eigen kanaal ontvangen" on realtime.messages;
create policy "samen: eigen kanaal ontvangen" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and split_part(realtime.topic(), ':', 1) = 'samen'
    and exists (select 1 from public.my_member_ids() as m(id) where m.id::text = split_part(realtime.topic(), ':', 2))
  );

create or replace function public.samen_sein()
returns trigger language plpgsql security definer set search_path = '' as $$
declare payload jsonb := jsonb_build_object('id', new.id, 'versie', new.versie);
begin
  perform realtime.send(payload, 'partij', 'samen:' || new.speler_a, true);
  perform realtime.send(payload, 'partij', 'samen:' || new.speler_b, true);
  return null;
exception when others then
  return null; -- een seintje mag een zet nooit tegenhouden; de app ververst dan zelf
end $$;
revoke all on function public.samen_sein() from public, anon, authenticated;

drop trigger if exists samen_sein on public.samen_partijen;
create trigger samen_sein after insert or update on public.samen_partijen
  for each row execute function public.samen_sein();

-- De tabel hoeft niet meer in de Realtime-publicatie: niemand luistert er nog naar (scheelt werk bij elke zet).
do $$ begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'samen_partijen') then
    alter publication supabase_realtime drop table public.samen_partijen;
  end if;
end $$;
