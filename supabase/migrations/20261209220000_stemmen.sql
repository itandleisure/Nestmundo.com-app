-- Menselijke stemmen (ElevenLabs). De serverfunctie `stem` maakt een zin één keer en bewaart de mp3 in de openbare
-- bucket 'stemmen'; daarna hoort elk gezin dezelfde opname. Er staan alleen vaste app-teksten in (geen namen van
-- gezinsleden: die controleert de functie en laat ze door het toestel zelf voorlezen).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stemmen', 'stemmen', true, 2097152, array['audio/mpeg'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- Geen schrijfregels voor gebruikers: alleen de serverfunctie (service-sleutel) zet bestanden in deze bucket.

create table if not exists public.stem_opnames (
  sleutel text primary key,           -- sha1 van taal|tekst|stem|model
  taal text not null,
  karakter text not null,
  tekst text not null,
  stem text not null,
  model text not null,
  bestand text not null,              -- pad in de bucket 'stemmen'
  tekens int not null,
  created_at timestamptz not null default now()
);
alter table public.stem_opnames enable row level security;
-- Alleen de service-sleutel leest en schrijft (geen policies voor gebruikers).

-- Daglimiet op nieuwe opnames, zodat het ElevenLabs-tegoed niet ineens op kan.
create table if not exists public.stem_teller (
  dag date primary key,
  tekens int not null default 0
);
alter table public.stem_teller enable row level security;

-- Telt tekens op voor vandaag en geeft het nieuwe totaal terug (in één stap, ook bij veel tegelijk).
create or replace function public.stem_tel(p_tekens int)
returns int
language sql
security definer
set search_path = public
as $$
  insert into public.stem_teller (dag, tekens) values (current_date, p_tekens)
  on conflict (dag) do update set tekens = public.stem_teller.tekens + excluded.tekens
  returning tekens;
$$;
revoke all on function public.stem_tel(int) from public, anon, authenticated;
grant execute on function public.stem_tel(int) to service_role;
