-- Stem: twee dingen.
--
-- 1. Rechten voor de serverfunctie `stem`. De service-sleutel mocht stem_opnames en stem_uitspraak niet lezen of
--    schrijven (403). Gevolg: een opname werd nooit als "al gemaakt" onthouden (elke nieuwe vraag liet ElevenLabs
--    hem opnieuw maken), en een verbeterde uitspraak uit de taalcontrole werd nooit gebruikt.
--    Alleen de service-rol krijgt rechten; gebruikers blijven er niet bij (geen policies, RLS staat aan).
grant select, insert on public.stem_opnames to service_role;
grant select on public.stem_uitspraak to service_role;

-- De opnames die al in de bucket staan alsnog registreren kan niet (de bucket weet de tekst niet); die worden de
-- eerstvolgende keer één keer opnieuw gemaakt en daarna onthouden.

-- 2. "Knap gedaan!" klonk als "nap gedaan": aan het begin van de zin is de k zacht (alleen een zuchtje), en op een
--    tablet valt het allereerste stukje geluid vaak weg. Midden in een zin, na een korte stilte, klinkt de k wel
--    duidelijk. Daarom leest de stem "Hé, knap gedaan!" (alleen wat je hoort; op het scherm blijft "Knap gedaan!").
--    Versie 2 = een nieuwe opname; de app vergeet de oude op elk toestel (zie stem_gewijzigd).
--    Alleen Nederlands: in de andere talen begint geen compliment met "kn".
insert into public.stem_uitspraak (taal, tekst, spreektekst, versie, bijgewerkt_op) values
  ('nl', 'Knap gedaan!', 'Hé, knap gedaan!', 2, now()),
  ('nl', 'Knap gedaan! De puzzel is af!', 'Hé, knap gedaan! De puzzel is af!', 2, now()),
  ('nl', 'Knap gedaan, ik ben trots op je!', 'Hé, knap gedaan, ik ben trots op je!', 2, now())
on conflict (taal, tekst) do update
  set spreektekst = excluded.spreektekst,
      versie = greatest(public.stem_uitspraak.versie + 1, excluded.versie),
      bijgewerkt_op = now();
