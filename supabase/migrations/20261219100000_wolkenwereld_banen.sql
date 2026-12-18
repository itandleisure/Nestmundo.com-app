-- Wolkenwereld: zelf een wereld bouwen (blokken, springkussens, lava, vlaggetjes, munten, bomen, de ster) en die
-- delen met het eigen gezin. Alleen gezinsleden kunnen een gedeelde wereld zien en spelen: geen vreemden, geen chat.
-- De wereld zelf is een lijstje van wat waar staat (data), zonder foto's of andere persoonlijke gegevens.
-- Op het toestel staat altijd een kopie, zodat bouwen en spelen ook zonder internet werkt.

create table public.wolkenwereld_banen (
  id uuid primary key,
  family_id uuid not null references public.families (id) on delete cascade,
  member_id uuid not null references public.family_members (id) on delete cascade,
  naam text not null check (char_length(naam) between 1 and 40),
  data jsonb not null check (jsonb_typeof(data) = 'array' and octet_length(data::text) <= 60000),
  gedeeld boolean not null default false,
  updated_at timestamptz not null default now()
);
create index wolkenwereld_banen_gezin_idx on public.wolkenwereld_banen (family_id, updated_at desc);

alter table public.wolkenwereld_banen enable row level security;

-- Zien: je eigen werelden (ouders ook die van hun kinderen), en de werelden die een gezinslid heeft gedeeld.
create policy "wolkenwereld lezen" on public.wolkenwereld_banen
  for select to authenticated
  using (public.can_manage_member(member_id) or (gedeeld and public.is_family_member(family_id)));

-- Maken, veranderen en weggooien: alleen je eigen werelden (of een ouder voor zijn kind), altijd in het eigen gezin.
create policy "wolkenwereld maken" on public.wolkenwereld_banen
  for insert to authenticated
  with check (public.can_manage_member(member_id)
              and exists (select 1 from public.family_members m where m.id = member_id and m.family_id = wolkenwereld_banen.family_id));
create policy "wolkenwereld veranderen" on public.wolkenwereld_banen
  for update to authenticated
  using (public.can_manage_member(member_id))
  with check (public.can_manage_member(member_id)
              and exists (select 1 from public.family_members m where m.id = member_id and m.family_id = wolkenwereld_banen.family_id));
create policy "wolkenwereld weggooien" on public.wolkenwereld_banen
  for delete to authenticated
  using (public.can_manage_member(member_id));

grant select, insert, update, delete on public.wolkenwereld_banen to authenticated;
