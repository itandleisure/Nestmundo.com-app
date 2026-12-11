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

## Klokkijken

Onder Leren (`src/pages/kind/klok/`). Uitslag via `record_learning` met subject `klok-<groep>` (bijv. `klok-6-7`), dus
sticker, speeltijd en niveau 1-5 werken zoals bij sommen en woordjes. Het kind kiest zelf de taal met de vlaggetjes
(Nederlands, Spaans of Engels): de tijden worden in die taal gezegd en voorgelezen ("half vier", "las tres y media",
"half past three"). Alle vragen worden op het apparaat gemaakt; offline gespeelde rondes gaan via dezelfde wachtrij als
het Kassaspel naar de server zodra er weer internet is.

| Groep | Niveau 1-2 | Niveau 3-4 | Niveau 5 |
| --- | --- | --- | --- |
| **3-5** | Kies de klok bij een heel uur (voorgelezen, 2-3 klokjes) en dagritme met plaatjes (ochtend, middag, avond, nacht) | Kleine wijzer zelf zetten op hele uren, halve uren herkennen | Halve uren herkennen en zetten |
| **6-7** | Hele uren, daarna ook halve uren lezen en kiezen | Wijzers slepen op hele en halve uren, dan kwart over en kwart voor | Kwartieren en de digitale klok koppelen |
| **8-9** | Kwartieren, daarna per 5 minuten en van wijzerklok naar digitaal | Per 5 minuten zetten en zeggen, daarna per minuut | Per minuut en "hoe laat is het over een kwartier?" |
| **10-12** | 24-uursklok ("kwart over drie 's middags" = 15:15), daarna tijdsduur in hele en halve uren | Hoe lang duurt het, hoe laat kom je aan, minuten omrekenen naar uren | Rekenen over middernacht heen |

Foute antwoorden zijn fouten die kinderen echt maken: wijzers verwisseld, "half drie" in plaats van "half vier",
kwart over en kwart voor omgedraaid, of tijd aftrekken alsof een uur 100 minuten heeft.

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

## Puzzels

Onder Spelletjes staat de tegel **Puzzels** (`src/pages/kind/games/puzzels/Puzzels.tsx`) met Sudoku, Woordzoeker en de
denkpuzzels hieronder. Alle puzzels zijn eigen versies met een eigen naam en ontwerp, worden op het apparaat gemaakt
(offline, zonder reclame) en hebben elk een eigen niveau via `record_game_level` (`spel-kamers`, `spel-zonmaan`,
`spel-tentjes`, `spel-bruggen`). Kleuters krijgen stippen of plaatjes in plaats van cijfers en de uitleg wordt voorgelezen.

| Puzzel | 3-5 | 6-7 | 8-9 | 10-12 |
| --- | --- | --- | --- | --- |
| **Cijferkamers** (kamers met 1 t/m grootte, gelijke cijfers raken elkaar niet) | 4x2-4x3 met stippen | 4x4 | 5x5 | 6x6-7x7, controleren met een knop |
| **Zon en Maan** (nooit drie op een rij, evenveel zon als maan) | 4x4 | 4x4-6x6 | 6x6 | 8x8-10x10, ook geen gelijke rijen |
| **Tentjes** (bij elke boom een tent, tenten raken niet) | 4x4 zonder getallen | 5x5 met getallen | 6x6-7x7 | 8x8-9x9 |
| **Eilandbruggen** (bruggen volgens het getal, alles verbonden) | 4x4, stippen, enkele bruggen | 5x5 | 7x7 | 8x8-9x9 |

Sudoku, Cijferkamers en Zon en Maan hebben altijd precies één oplossing. Tentjes en Eilandbruggen keuren elke
oplossing goed die aan de regels voldoet.

### Kijk- en tekenpuzzels

| Puzzel | 3-5 | 6-7 | 8-9 | 10-12 |
| --- | --- | --- | --- | --- |
| **Doolhof** (`spel-doolhof`) | 3x3-5x5, dier naar zijn eten | 6x6-10x10 | 10x10-14x14 met extra wegen, vanaf niveau 3 sleutel onderweg | 13x13-21x21, sleutel op een zijweg zonder heen-en-terug, veel extra wegen, inzoomen met kaartje |
| **Verbind de stippen** (`spel-verbind`) | 5-10 stippen, getallen worden voorgelezen | 10-20 stippen | 16-28, vanaf niveau 3 in sprongen van 2, 5 of 10 | 22-40, sprongen van 3 t/m 9, vanaf niveau 4 terugtellen |
| **Zoek de verschillen** (`spel-verschillen`) | 3 verschillen: iets weg of iets anders | 4-6, ook gespiegeld en groter/kleiner | 6-8, ook andere kleur | 8-12, ook een klein stukje verschoven |

De doolhoven, tekeningen (eigen figuren in `verbind.ts`) en plaatjes (park, strand, boerderij, ruimte) worden elke keer
nieuw samengesteld. Het niveau gaat omhoog bij weinig omwegen, fouten of tips.

### Woord- en cijferpuzzels

Rebus, Kruiswoord en Tegenpolen werken in Nederlands, Spaans en Engels (het kind kiest met de vlaggetjes). Rebus en
Kruiswoord gebruiken de gedeelde woordenschat (`puzzels/lexicon.ts`: woordzoeker-thema's en leerwoordjes met plaatje).

| Puzzel | 3-5 | 6-7 | 8-9 | 10-12 |
| --- | --- | --- | --- | --- |
| **Rebus** (`spel-rebus`) | voorgelezen (PEER, P=B), kies het plaatje | idem, ook letter weg of erbij | typen | ook twee letters tegelijk |
| **Kruiswoord** (`spel-kruiswoord`) | 2-3 woorden met plaatje, kies uit drie letters | 3-5 woorden, kies uit drie | 5-10 woorden, typen | 8-13 woorden, omschrijving in een andere taal (vertalen) |
| **Tegenpolen** (`spel-tegenpolen`) | plaatje kiezen (groot → klein) | woord kiezen | ladder typen, gekleurde kolom vormt een woord | moeilijker woorden, cijfercode (zelfde getal = zelfde letter) |
| **Cijferleggen** (`spel-cijferleggen`) | 3-4 getallen van 2 cijfers, voorgelezen | 4-6 getallen van 2-3 cijfers | 9-13 getallen van 3-4 cijfers | 13-17 getallen van 3-5 cijfers |

## Pixelnest (kleuren op nummer)

Onder Spelletjes (`src/pages/kind/games/pixels/`). Een eigen variant van kleuren op nummer.
Niveau 1-5 via `record_game_level` met subject `spel-pixels`: weinig foutjes (≤ 3%) = omhoog, meer dan 20% = omlaag.

- **3-5**: 16 eenvoudige plaatjes uit vormen (`plaatjes.ts`), 8 tot 12 vakjes breed. Kleur op kleur: een zachte tint en
  een vormpje (● ▲ ■ ★) in elk vakje, kleurnaam wordt voorgelezen.
- **6-12**: 11 eigen illustraties (`kunst/*.svg`: draak, astronaut, haai, robot, tijger, dino, papegaai, kasteel,
  octopus, raceauto, uil). Ze zitten als tekst in de app (werkt offline) en worden op het apparaat omgezet naar vakjes
  (`illustratie.ts`): k-means op de kleuren, per vakje de meest voorkomende tint, de donkere omlijning staat er al.

| Groep | Raster (niveau 1 → 5) | Tinten | In de vakjes |
| --- | --- | --- | --- |
| **6-7** | 36 → 48 | 9 → 12 | Cijfers, of Rekenkleuren: sommen tot 20 op de potjes |
| **8-9** | 44 → 60 | 11 → 15 | Rekenkleuren met tafels (later ook delen). Nacht-stijl. |
| **10-12** | 52 → 64 | 14 → 18 | Delen, kwadraten, procenten, optellen tot 100. Nacht-stijl. |

Nog niet gekleurde vakjes tonen een lichte grijze versie van het plaatje. Vanaf 6 jaar is het plaatje een verrassing
(alleen grijs te zien) tot het af is. Bediening: één vinger kleurt (slepen kleurt alleen de goede vakjes), twee vingers
knijpen en schuiven; zijn de vakjes te klein, dan zoomt een tik eerst in. Extra's zonder reclame: 🔍 laat zien waar de
kleur nog moet, 🪣 verfemmer vult een heel vlak (1 bij de start, +1 per 40 goede vakjes, max 3).
Eigen foto of tekening (vanaf 6 jaar): wordt op het apparaat omgezet naar 32-48 vakjes met 8-12 kleuren. De foto zelf
wordt niet verstuurd en niet bewaard; alleen het raster staat in de browser (max 6). Voortgang staat ook alleen op het apparaat.

## Schoolvakken (Aardrijkskunde, Topografie, Geschiedenis, Natuur en techniek)

Onder Leren. De leeftijdsgroepen volgen de groepen van de basisschool:

| Groep app | Basisschool | Bouw |
| --- | --- | --- |
| 3-5 | groep 1-2 | onderbouw (kleuters) |
| 6-7 | groep 3-4 | onderbouw |
| 8-9 | groep 5-6 | middenbouw |
| 10-12 | groep 7-8 | bovenbouw |

Uitslag via `record_learning` met subject `<vak>-<groep>` (bijv. `geschiedenis-10-12`). De vragen staan in
`src/pages/kind/vakken/` als vraagbank: `[niveau, vraag, antwoorden (eerste is goed), uitleg]`. Een ronde kiest vooral
vragen van het huidige niveau en het niveau eronder; vragen van de laatste rondes komen pas later terug.
Nieuwe vragen toevoegen kan zonder iets anders te veranderen. Leerlijn per groep: `vakken.ts`.

## Klusjes en zakgeld

Onder Klusjes op het startscherm van het kind (`src/pages/kind/klusjes/`). Geen niveau 1-5: het kind leert met echt
(zak)geld. De klusjes zelf zijn voor elke groep hetzelfde (groot pictogram, tik = voorlezen, groen vinkje = klaar).

| Groep | Beloning bij een klusje | Spaarpot |
| --- | --- | --- |
| **3-5** | Muntjes en een klokje, zonder bedragen | Muntjes tellen (één gouden munt per euro, een koperen voor de centen), voorgelezen |
| **6-7** | Muntjes met "1" en het bedrag in hele euro's ("1 euro en 50 cent") | Ook het bedrag; spaardoel tot 20 euro als rondjes om te vullen |
| **8-9** | Bedrag met komma (€ 0,50) | Spaardoel zelf kiezen, "nog € 4,50 · nog 2 weken sparen", wat erbij kwam |
| **10-12** | Bedrag met komma | Drie potjes (uitgeven, sparen, geven), eigen verdeling in procenten, geld verplaatsen, afschrift, % van het spaardoel |

Ouders kunnen per kind de vorm zelf kiezen; de tabel hierboven is dan alleen de standaard. **Muntjes**: kleuters zonder
bedragen, oudere kinderen muntjes met getallen (zoals 6-7). **Euro's en centen**: bedragen met komma (zoals 8-9; 10-12
houdt de potjes). **Alleen speeltijd**: klusjes leveren alleen extra speeltijd op, geen zakgeld en geen spaarpot-tegel.

**Geldwijs** (in de spaarpot): **8-9** ouderbank-rente en de grafiek "Het 8e wereldwonder" (rente op rente, tot 20 jaar);
**10-12** ook tot 40 jaar, de regel van 72 en het oefenspel "Sparen of beleggen?". Niet bij muntjes of alleen speeltijd.
De rente van de ouderbank (per maand, ingesteld door ouders) werkt voor elke leeftijd; kleuters horen alleen dat er "een beetje bij komt".
