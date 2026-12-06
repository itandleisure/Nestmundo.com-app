-- Talen per persoon. Leeg = de taal van het gezin (families.language / families.learn_language).
-- language: de taal waarin iemand de app gebruikt en hoort voorlezen.
-- learn_language: de taal die iemand leert (woordjes, winkeltje).
alter table public.family_members
  add column language text check (language in ('nl', 'es', 'en')),
  add column learn_language text check (learn_language in ('es', 'en', 'nl'));

grant select (language, learn_language) on public.family_members to authenticated;
grant update (language, learn_language) on public.family_members to authenticated;
