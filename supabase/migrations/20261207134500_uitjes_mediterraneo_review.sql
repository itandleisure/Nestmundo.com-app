-- Uitjes: de ervaring van de oprichter bij Parque del Mediterráneo (met toestemming overgenomen uit het familieportaal).
update public.plekken
   set omschrijving = omschrijving || E'\n\nOnze ervaring (5 sterren): ideaal! Skatepark, groot klimgedeelte en veel glijbanen. Picknicktafels, je kunt er iets bestellen en er zijn toiletten.',
       updated_at = now()
 where id = '6e570005-0000-4000-8000-000000000001'
   and omschrijving not like '%Onze ervaring%';
