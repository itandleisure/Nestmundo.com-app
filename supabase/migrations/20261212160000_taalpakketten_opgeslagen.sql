-- Melding "Opgeslagen." komt voortaan uit het taalpakket. De database wint als er al een tekst staat.
update public.taalpakketten set teksten = '{"ui.comp.opgeslagen": "Opgeslagen."}'::jsonb || teksten where taal = 'nl';
update public.taalpakketten set teksten = '{"ui.comp.opgeslagen": "Saved."}'::jsonb || teksten where taal = 'en';
