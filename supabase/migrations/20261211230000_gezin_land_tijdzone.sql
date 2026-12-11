-- Land en tijdzone per gezin. De dag (speeltijd, klusjes, stickers) begint om middernacht in de tijdzone van het
-- gezin (family_today). Tot nu toe stond die voor iedereen op Europe/Madrid; nu kiest het gezin bij het aanmelden
-- (en in Beheer → Gezin) zijn land, en daarmee de tijdzone.

alter table public.families add column if not exists land text
  check (land is null or land ~ '^[A-Z]{2}$');
grant update (land) on public.families to authenticated;

-- Bestaande gezinnen stonden op Spaanse tijd en wonen (in de proef) in Spanje.
update public.families set land = 'ES' where land is null and timezone = 'Europe/Madrid';

-- Alleen echte tijdzones (zoals Europe/Amsterdam), zodat family_today nooit een fout geeft.
create or replace function public.families_tijdzone_controle()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Onbekende tijdzone: %', new.timezone;
  end if;
  return new;
end;
$$;
drop trigger if exists families_tijdzone_controle on public.families;
create trigger families_tijdzone_controle before insert or update of timezone on public.families
  for each row execute function public.families_tijdzone_controle();
