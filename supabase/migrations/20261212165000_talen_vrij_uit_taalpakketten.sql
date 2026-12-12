-- Een taal = een taalpakket. De vaste lijst ('nl', 'es', 'en') in de controles hield Duits (en elke volgende taal) tegen.
-- Nu: elke taalcode van twee kleine letters; welke talen er zijn, bepalen de taalpakketten.
alter table public.profiles drop constraint if exists profiles_locale_check;
alter table public.profiles add constraint profiles_locale_check check (locale ~ '^[a-z]{2}$');

alter table public.families drop constraint if exists families_language_check;
alter table public.families add constraint families_language_check check (language ~ '^[a-z]{2}$');
alter table public.families drop constraint if exists families_learn_language_check;
alter table public.families add constraint families_learn_language_check check (learn_language ~ '^[a-z]{2}$');

alter table public.family_members drop constraint if exists family_members_language_check;
alter table public.family_members add constraint family_members_language_check check (language ~ '^[a-z]{2}$');
alter table public.family_members drop constraint if exists family_members_learn_language_check;
alter table public.family_members add constraint family_members_learn_language_check check (learn_language ~ '^[a-z]{2}$');
