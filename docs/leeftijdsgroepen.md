# Leeftijdsgroepen

Alle leer- en spelonderdelen van Nestmundo gebruiken dezelfde vier leeftijdsgroepen.
Ouders kiezen de groep per kind (bij het toevoegen en later bij de instellingen van het kind).
Een geboortejaar is niet nodig.

| Groep | Wie | Wat past erbij |
| --- | --- | --- |
| **3-5** | Kleuters | Nog niet lezen: alles met plaatjes en voorgelezen, tellen tot 5-6, samen tellen met plaatjes |
| **6-7** | Beginnende lezers | Tellen en rekenen tot 20, eerste woordjes (horen en plaatje kiezen) |
| **8-9** | Lezen gaat vlot | Tafels, rekenen tot 100, rekenen met geld en centen, woordjes ook lezen |
| **10-12** | Meer uitdaging | Delen, grotere getallen, procenten, budgetteren, wereldkennis |

## Niveau binnen de groep

Binnen elke groep heeft elk onderdeel een niveau van 1 tot en met 5 (tabel `learn_levels`).
Na elke leerronde past de server het niveau aan (`record_learning`):

- 90% of meer goed: één niveau omhoog
- minder dan 50% goed: één niveau omlaag
- daartussen: blijft gelijk

Als ouders de groep wijzigen, begint het niveau weer bij 1.

## Voor ontwikkelaars

- Database: `family_members.age_band` (`'3-5' | '6-7' | '8-9' | '10-12'`).
- Code: `src/lib/ageBands.ts` (groepen en omschrijving), `src/lib/ageLevel.ts` (`memberAgeLevel(member)` voor spelletjes),
  `src/lib/questions.ts` (sommen en woordjes per groep en niveau).
- Nieuwe spelletjes krijgen de groep via `memberAgeLevel(member)` en sluiten daarop aan.
- Spelletjes houden hun niveau bij met `record_game_level(p_member_id, p_subject, p_result)`:
  `p_subject` begint met `spel-` (bijv. `spel-poetsen`), `p_result` is `up`, `same` of `down`.
  Dit geeft géén sticker of speeltijd: alleen leren (`record_learning`) levert speeltijd op.

## Kassaspel (Winkeltje spelen)

Onder Leren. Per groep: **3-5** scannen, tellen en één munt per product; **6-7** hele euro's, betalen en wisselgeld;
**8-9** prijzen met centen; **10-12** aanbiedingen, korting, budget en "wat is voordeliger".
Uitslag via `record_learning` met subject `kassa-<groep>` (bijv. `kassa-8-9`), dus sticker, speeltijd en niveau 1-5 werken
zoals bij sommen en woordjes. Offline gespeelde diensten worden op het apparaat bewaard (alleen kind-id en score)
en doorgestuurd zodra er weer internet is.

## Sudoku en Woordzoeker

Onder Spelletjes. Beide maken elke keer een nieuwe puzzel op het apparaat (offline, zonder reclame) en houden het
niveau bij met `record_game_level` (subject `spel-sudoku` en `spel-woordzoeker`). Code: `src/lib/gameLevel.ts`
(`useGameLevel`) en `src/pages/kind/games/sudoku/` en `.../woordzoeker/`.

| Groep | Sudoku | Woordzoeker |
| --- | --- | --- |
| **3-5** | 4x4 met plaatjes, fout plaatje springt terug, wordt voorgelezen | 5x5-6x6, 3-5 korte woorden met plaatje, alleen naar rechts, woorden worden voorgelezen |
| **6-7** | 4x4 met cijfers, fout cijfer springt terug | 6x6-8x8, 4-8 woorden, naar rechts en naar beneden (vanaf niveau 4 ook schuin) |
| **8-9** | 6x6 (vakken van 3x2), fout cijfer wordt rood | 8x8-10x10, rooster vol woorden, ook schuin; overgebleven letters vormen het oplossingswoord |
| **10-12** | 9x9 met potloodstreepjes, controleren met een knop | 10x10-12x12, alle acht richtingen (ook achterstevoren), met oplossingswoord |

Binnen de groep maakt het niveau het iets moeilijker (meer lege vakjes, groter rooster). Niveau omhoog bij een foutloze
puzzel zonder tips, omlaag bij veel fouten of tips. De woordzoeker heeft vijf thema's (dieren, eten en drinken, strand
en zee, op reis, natuur en weer) in Nederlands, Spaans en Engels; het kind kiest zelf de taal.
