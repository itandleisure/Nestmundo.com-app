-- Kinderscherm: Stoppen-knop klein bovenin, even vasthouden. Teksten die al in de database staan blijven staan.
update public.taalpakketten set teksten = '{"ui.comp.stoppenknop.houd_vast": "Houd de knop vast om te stoppen."}'::jsonb || teksten where taal = 'nl';
update public.taalpakketten set teksten = '{"ui.comp.stoppenknop.houd_vast": "Hold the button down to stop."}'::jsonb || teksten where taal = 'en';
update public.taalpakketten set teksten = '{"ui.comp.stoppenknop.houd_vast": "Mantén pulsado el botón para salir."}'::jsonb || teksten where taal = 'es';
update public.taalpakketten set teksten = '{"ui.comp.stoppenknop.houd_vast": "Halte den Knopf gedrückt, um aufzuhören."}'::jsonb || teksten where taal = 'de';
