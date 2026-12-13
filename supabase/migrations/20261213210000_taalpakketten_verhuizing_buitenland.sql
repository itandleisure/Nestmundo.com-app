-- Onboarding-doel generiek: "verhuizing naar het buitenland" in plaats van "naar Spanje".
update public.taalpakketten set teksten = teksten || '{"ui.ouder.onboarding.hulp_bij_de_verhuizing_naar": "Hulp bij de verhuizing naar het buitenland"}'::jsonb where taal = 'nl';
update public.taalpakketten set teksten = teksten || '{"ui.ouder.onboarding.hulp_bij_de_verhuizing_naar": "Help with moving abroad"}'::jsonb where taal = 'en';
update public.taalpakketten set teksten = teksten || '{"ui.ouder.onboarding.hulp_bij_de_verhuizing_naar": "Hilfe beim Umzug ins Ausland"}'::jsonb where taal = 'de';
update public.taalpakketten set teksten = teksten || '{"ui.ouder.onboarding.hulp_bij_de_verhuizing_naar": "Ayuda con la mudanza al extranjero"}'::jsonb where taal = 'es';
