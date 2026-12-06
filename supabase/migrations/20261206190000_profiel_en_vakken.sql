-- Eigen profiel en aan/uit-vinkjes.
-- * Ouders en opa/oma passen hun eigen naam en plaatje aan (kinderen niet zelf; dat doet een ouder).
-- * home_sections: welke tegels een ouder op zijn eigen startscherm wil zien (leeg = alles).
-- * learn_subjects: welke vakken iemand in Leren ziet (leeg = alles). Voor kinderen zet een ouder dit.

alter table public.family_members
  add column home_sections text[] check (home_sections <@ array['games', 'videos', 'learn', 'stickers']::text[]),
  add column learn_subjects text[] check (learn_subjects <@ array['sommen', 'woordjes', 'klok', 'kassa']::text[]);

grant select (home_sections, learn_subjects) on public.family_members to authenticated;
grant update (home_sections, learn_subjects) on public.family_members to authenticated;

create policy "eigen profiel aanpassen" on public.family_members
  for update to authenticated
  using (user_id = auth.uid() and role <> 'child')
  with check (user_id = auth.uid() and role <> 'child');
