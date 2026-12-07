-- YouTube-kanalen: standaard voor niemand aan; een ouder zet een kanaal per persoon aan
-- (kinderen én ouders). Geldt voor alle gezinnen.

-- Bestaande kanalen met "leeg = alle kinderen" krijgen de kinderen van nu expliciet,
-- zodat niemand iets kwijtraakt.
update public.youtube_channels c
   set member_ids = coalesce((select array_agg(m.id) from public.family_members m
                               where m.family_id = c.family_id and m.role = 'child'), '{}')
 where c.member_ids is null;

alter table public.youtube_channels alter column member_ids set default '{}';
alter table public.youtube_channels alter column member_ids set not null;
comment on column public.youtube_channels.member_ids is 'Voor wie dit kanaal aan staat (kinderen en ouders). Leeg = voor niemand.';

-- Kinderen zien alleen kanalen die voor hen aan staan; ouders zien alle kanalen (om te beheren).
drop policy if exists "kanalen lezen" on public.youtube_channels;
create policy "kanalen lezen" on public.youtube_channels
  for select to authenticated using (
    public.is_family_parent(family_id)
    or (public.is_family_member(family_id) and member_ids && array(select public.my_member_ids()))
  );
