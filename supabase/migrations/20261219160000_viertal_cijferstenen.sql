-- Cijferstenen: het tegelspel met getallenrijen komt erbij als derde spel in de wachtruimte voor 2 tot 4 spelers (Viertal).
alter table public.viertal_kamers drop constraint if exists viertal_kamers_spel_check;
alter table public.viertal_kamers add constraint viertal_kamers_spel_check check (spel in ('kaart', 'pad', 'tegel'));
