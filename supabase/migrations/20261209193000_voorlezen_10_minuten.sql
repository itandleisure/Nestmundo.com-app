-- Voorlezen: maximaal 10 minuten per opname (was 3) en bestanden tot 15 MB (was 5 MB).
-- De app neemt op met 64 kbit/s, dus 10 minuten is ongeveer 5 MB; 15 MB geeft ruimte voor toestellen
-- die dat getal negeren. Een groot boek spreek je in per hoofdstuk of bladzijde.
-- De duur (duur_ms) mocht al tot 10 minuten.
update storage.buckets set file_size_limit = 15728640 where id = 'voorlezen';
