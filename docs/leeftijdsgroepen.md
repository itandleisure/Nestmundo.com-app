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
