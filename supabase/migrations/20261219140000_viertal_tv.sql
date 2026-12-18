-- Viertal op tv: het speelveld op de tv, en iedereen doet mee met de eigen telefoon of tablet.
--
-- * De tv opent nestmundo.com/tv (of krijgt die pagina via Chromecast) en toont een code van 6 cijfers.
--   Wie in de kamer zit, tikt "Op tv zetten" en vult die code in. De tv laat daarna alleen zien wat iedereen mag
--   zien: de stapel, wie aan de beurt is en hoeveel kaarten iedereen heeft. Nooit je eigen kaarten.
-- * Meedoen gaat met een QR-code (op de tv en in de wachtruimte) met een geheime link. Alleen wie is ingelogd en
--   mag meespelen kan meedoen: gezinsleden van wie het spel begon (ook ouders en opa/oma met een account), of een
--   vriendje dat met ELK kind in de kamer mag spelen. Volwassenen spelen alleen mee als iedereen uit hun eigen gezin komt.
-- * Een ouder kan ook zelf een spel beginnen (van de telefoon).

alter table public.viertal_kamers add column deel_token text not null default replace(gen_random_uuid()::text, '-', '');
alter table public.viertal_kamers add column gezin uuid references public.families (id) on delete cascade;
update public.viertal_kamers k set gezin = m.family_id from public.family_members m where m.id = k.gastheer and k.gezin is null;

create table public.viertal_tv (
  code text primary key check (code ~ '^[0-9]{6}$'),
  token text not null unique,
  kamer_id uuid references public.viertal_kamers (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.viertal_tv enable row level security;
grant select, insert, update, delete on public.viertal_tv to service_role;

-- Mogen deze twee samen in één spel? Zelfde gezin (ook ouders en opa/oma), of twee kinderen die samen mogen spelen.
create or replace function public.viertal_mag(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_a <> p_b and (
    (select family_id from public.family_members where id = p_a) = (select family_id from public.family_members where id = p_b)
    or public.samen_mag(p_a, p_b));
$$;
revoke all on function public.viertal_mag(uuid, uuid) from public, anon, authenticated;
grant execute on function public.viertal_mag(uuid, uuid) to service_role;

-- Oude tv-codes opruimen (een dag oud).
create or replace function public.viertal_tv_opruimen()
returns void language sql volatile security definer set search_path = '' as $$
  delete from public.viertal_tv where updated_at < now() - interval '1 day';
$$;
revoke all on function public.viertal_tv_opruimen() from public, anon, authenticated;
grant execute on function public.viertal_tv_opruimen() to service_role;
