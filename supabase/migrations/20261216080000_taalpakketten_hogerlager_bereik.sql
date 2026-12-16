-- Hoger of lager: boven de kaarten staat hoe hoog de kaarten gaan.
update public.taalpakketten set teksten = teksten || '{"spel.hogerlager.bereik": "Kaarten van 1 tot {max}"}'::jsonb where taal = 'nl';
update public.taalpakketten set teksten = teksten || '{"spel.hogerlager.bereik": "Cards from 1 to {max}"}'::jsonb where taal = 'en';
update public.taalpakketten set teksten = teksten || '{"spel.hogerlager.bereik": "Karten von 1 bis {max}"}'::jsonb where taal = 'de';
update public.taalpakketten set teksten = teksten || '{"spel.hogerlager.bereik": "Cartas del 1 al {max}"}'::jsonb where taal = 'es';
