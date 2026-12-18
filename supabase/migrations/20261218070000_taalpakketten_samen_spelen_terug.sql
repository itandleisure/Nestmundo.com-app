-- Samen spelen (ouder): terugknop naar het beginscherm.
-- Teksten die al in de database staan blijven staan.
update public.taalpakketten set teksten = '{"ui.ouder.samenspelenouder.terug": "← Terug"}'::jsonb || teksten where taal = 'nl';
update public.taalpakketten set teksten = '{"ui.ouder.samenspelenouder.terug": "← Back"}'::jsonb || teksten where taal = 'en';
update public.taalpakketten set teksten = '{"ui.ouder.samenspelenouder.terug": "← Zurück"}'::jsonb || teksten where taal = 'de';
update public.taalpakketten set teksten = '{"ui.ouder.samenspelenouder.terug": "← Volver"}'::jsonb || teksten where taal = 'es';
