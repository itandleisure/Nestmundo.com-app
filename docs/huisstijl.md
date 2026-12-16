# Huisstijl voor kinderschermen

Eén vaste stijl voor alles wat kinderen zien (leren, spelletjes, stickerboek). Code: `src/huisstijl/`.
Nooit de stijl van Squla, Duolingo of andere merken nadoen: eigen figuren, eigen kleuren, eigen vormen.

## Kleuren (uit het logo)
| Naam | Kleur | Gebruik |
|---|---|---|
| navy | `#1f4e79` | tekst, avondlucht |
| diep | `#163a5b` | donkerste tekst, lijntjes in iconen |
| terra | `#c8643b` | het nest, warme accenten |
| perzik | `#eba07a` | glimlijn op het nest, zachte accenten |
| honing | `#efc56b` | sterren, zon, beloning |
| blad | `#3aa66a` | Nesto, heuvels, "goed" |
| lucht | `#3d8fd1` | lucht, de wereldbol |

Geen andere kleuren toevoegen; lichtere en donkere tinten (in `kleuren.ts`) alleen voor licht en schaduw.

## Twee sferen
- **Dag** (3-7 jaar, `nest-dag`): lichte lucht, zon, wolkjes.
- **Avond** (8-12 jaar, `nest-avond`): donkerblauwe lucht, maan en sterretjes. Stoerder, net als de actiespellen.
Kies met `nestThema(leeftijdsgroep)`.

## Nesto, de mascotte (vroeger Pip)
De groene vogel uit het logo, altijd in zijn terracotta nest. Hij begroet het kind (`stemming="zwaai"`),
springt bij goed werk (`"blij"`) en zit rustig als het minder ging (`"rustig"`). Nesto is nooit boos of verdrietig.
Tik op Nesto: hij leest de tekst in zijn ballon voor (voor kinderen die nog niet lezen).

## Iconen
- Vlak getekend op een raster van 96 bij 96, alleen de logokleuren.
- Ronde lijnuiteinden, lijndikte 4-6, geen zwarte omlijning.
- Eén witte of lichte "glimlijn" per icoon (zoals de streep op het nest).
- Elk vak heeft een vaste kleur en een vast icoon (`VAK_STIJL` in `kleuren.ts`), overal hetzelfde.
- Nieuw vak? Voeg een icoon toe in `Iconen.tsx` en een regel in `VAK_STIJL`.

## Tegels
`<VakTegel>`: wit kaartje met een gekleurd vlak (stippen, wit rondje met het icoon), naam eronder en
eventueel het niveau als 5 sterren. Dikke onderrand in de donkere tint, zodat hij "indrukbaar" voelt.

## Beweging
- Tegels ploppen één voor één binnen (veer-effect), wiebelen bij aanraken, zakken in bij indrukken.
- Nesto knippert, dobbert en zwaait. Wolkjes drijven, sterretjes twinkelen.
- Goed antwoord: knop veert. Fout: knop schudt kort. Ronde goed: confetti in de logokleuren.
- Kort en vrolijk (onder 0,6 s), nooit flitsend. Vraagt het toestel om minder beweging, dan staat alles stil.

## Techniek
Alles met code getekend (SVG en CSS): geen plaatjes van internet, werkt zonder internet en blijft scherp op elke tablet.
Later kan een illustrator Nesto en de iconen verfijnen; de namen en kleuren in `src/huisstijl/` blijven dan hetzelfde.

## Overal in de kinderschermen
`KindSfeer` (in `App.tsx` om elk kinderscherm) zet de dag- of avondsfeer. Oude `.tile`-tegels, kaarten, knoppen en het
stickerboek krijgen daardoor vanzelf de huisstijl. Elk menu begint met `<Welkom>` (Nesto met tekstballon) en een
`nest-terug`-knop. Spelletjes hebben ook een vaste kleur en een eigen icoon in `VAK_STIJL`.
Avond: links en tegels houden donkere tekst op wit; alleen tekst direct op de achtergrond is wit.

## Leerpad
Elk vak in Leren (rekenen, woordjes en de schoolvakken) heeft een slingerend pad van het nest naar de bergtop
(`src/huisstijl/Leerpad.tsx`, logica in `src/lib/leerpad.ts`). Vijf stukken (Het nest, De bloemenwei, De rivier, Het bos,
De bergtop) zijn de niveaus 1 t/m 5; elk stuk heeft tien stops: les, les, les, snelle ronde (honingbalk), les, les, herhaalronde, les, les, kroonronde.
Geen klassement of ranglijst: kinderen gaan alleen hun eigen pad af.
Bovenaan staat wat er komt ("Nog 2 lessen tot de snelle ronde!") en de verdiende kroontjes. Nesto zit bij de les waar je bent.
Alles goed bij een gewone les = sprong (volgende gewone les overslaan); minder dan de helft goed = dezelfde les iets makkelijker.
Eigen vorm: stapstenen op een zandpad door een landschap, geen kopie van andere apps.

## Karakters
Vaste groep (gekozen door Frans), in `src/huisstijl/karakters.ts` en getekend in `Figuurtje.tsx`:
Nesto (de nestvogel), Mila (8, grote zus), Teo (5, kleine broer), Kiko (de hond, alleen blafjes),
Oma Rosa en Opa Max (in het oude land) en Lina (9, buurmeisje in het nieuwe land). Later erbij: Samir (11).
In plaatjes van verhalen staat een figuur als `{ t: "figuur", v: "mila" }` (zie `Plaatje.tsx`).
Namen klinken in elke taal hetzelfde. Alleen opa en oma krijgen per taal een aanspreekwoord (`karakterNaam(k, taal)`:
Oma/Abuela/Nonna/Grandma Rosa, Opa/Abuelo Max). Gebruik altijd deze figuren en namen, nooit nieuwe kinderen of dieren erbij verzinnen.
Echte ouders zijn geen karakter: die rol heeft het eigen gezin.

## Startscherm van ouders en opa/oma
Volle tegels in de logokleuren (verloop, dikke onderrand), witte naam en een eigen icoon in een wit rondje (`HomeIcoon`).
Snelkoppelingen naar instellingen blijven wit, zodat ze opvallen als "eigen" tegel. Mobile first: 2 kolommen op de telefoon.

## Spelletjes en puzzels
Elk spel gebruikt dezelfde onderdelen uit `src/huisstijl/Spel.tsx` (stijl in `spel.css`):
- `SpelKop`: gekleurd rondje met het eigen icoon van het spel (`VAK_STIJL`), de naam en het niveau als 5 sterren.
- `SpelUitleg`: Nesto met een tekstballon met de spelregels. Tik op Nesto of de ballon om het te laten voorlezen.
- `SpelKlaar`: het feestje aan het eind (confetti, Nesto springt, sterren, knoppen "Nog een keer" en "Sluiten").
  Met `rustig` (verloren) geen confetti en zit Nesto rustig. Feestgeluid alleen als alles goed ging.
Elke puzzel heeft een eigen getekend icoon in `Iconen.tsx` en het puzzelmenu gebruikt `<Welkom>` en `<VakTegel>`, net als het spelletjesmenu.
Borden zijn wit met een rand in navy en een zachte schaduw; toetsen en keuzes zijn dik en indrukbaar (geen dunne randjes).
Plaatjes in spellen (zon en maan, ballonnen) worden met code getekend in de logokleuren, geen emoji.
Nieuw spel? Voeg een icoon en een regel in `VAK_STIJL` toe en gebruik `SpelKop`, `SpelUitleg` en `SpelKlaar`.
Computerspelers zijn altijd onze eigen figuren, nooit naamloze vogels of emoji. Eén tegenstander (bordspellen, Samen spelen) is Nesto,
met `NestoBeurt` uit `kast/bord.tsx` naast het bord. Meer tegenstanders (Landjepik, Vlieg Uit!, Kiezels) komen uit `COMPUTER_SPELERS`
(Mila, Teo, Lina, Kiko, Nesto). Op een canvas teken je ze met `figuurBeeld(naam)` uit `Figuurtje.tsx`.

### De familie helpt mee (`Maatje.tsx`)
Nesto blijft de gids; naast hem staat een "maatje" uit de familie. Bij leren heeft elk vak een vast maatje (`leerMaatje`):
lezen en taal Lina, rekenen Mila (bij kleuters telt Teo mee), klokkijken oma Rosa, winkeltje opa Max, tekenen Teo,
voorlezen oma Rosa, aardrijkskunde Mila, topografie Lina, geschiedenis opa Max, natuur Kiko.
- `Welkom maatje="…"`: het maatje staat rechts op de heuvel van de kop. Beginschermen wisselen per dag (`dagMaatje`).
- `Meeleer`: tijdens een les springt het maatje bij een goed antwoord en moedigt aan bij een fout (Kiko blaft alleen).
- `Feedback maatje="…"`: het maatje reageert in plaats van het emoji-plaatje. `NestoMetMaatje`: feestje na een les.
- Ouders: `FamilieGroet` (figuur met korte ballon) op het startscherm en in beheer; bij Uitjes staan Mila en Kiko in de kop.
