# Luisterverhalen: elke dag een verhaal met onze figuren

Standaard onderdeel van Nestmundo, voor elk gezin, zonder reclame en zonder add-on of meerprijs.
(Overgenomen uit het eerdere plan "luisterboek-add-on", december 2026, zonder de add-on-kosten.)

## Het idee
- **Elke dag één luisterverhaal van 3 tot 5 minuten.** Even lekker in een verhaal zitten, en de volgende dag weer een nieuw.
- **Eén verhaallijn voor alle kinderen** (ongeveer 3 tot 10 jaar, ook leuk tot 12). Geen aparte reeksen per leeftijdsgroep.
- **Met de vaste figuren**: Nesto, Mila, Teo, Kiko, Oma Rosa, Opa Max en Lina (zie `huisstijl.md`). Zo gaan de figuren leven.
- **Rijke, getekende plaatjes per stuk** in een vaste "tekenfilm-realistische" stijl (3D-animatie, warm licht).
  De referentieplaat met alle figuren staat in `docs/figuren-verhaalstijl.webp`.
- **Voorgelezen met de stem van Nestmundo** (ElevenLabs, Daantje). Later meerstemmig: de verteller blijft Daantje en
  de figuren krijgen hun eigen stem zodra die gekozen zijn.
- **Meelezen**: het woord dat wordt voorgelezen licht op (de tijden per woord komen van ElevenLabs).
- **Eerst Nederlands, daarna Spaans** (Lydia), met dezelfde plaatjes.
- **Zelf inspreken blijft ernaast**: ouders en opa/oma spreken voorleesboekjes in bij Leren → Voorlezen. Het dagelijkse verhaal komt daar standaard bovenop.
- Werkt **offline**: het verhaal van vandaag wordt op het toestel bewaard zodra het kind het scherm opent.

## Hoe het in de app zit
- Tegel **Verhaal van vandaag** op het startscherm van het kind (`/kind/verhaal`), met "Nieuw" zolang het nog niet beluisterd is.
- Speler (`src/pages/kind/luisteren/Speler.tsx`): groot plaatje dat per stuk overvloeit, balk om te spoelen, 15 seconden terug,
  pauze, volgend stuk, en de tekst eronder. Op een liggende tablet staan plaatje en tekst naast elkaar.
- Verhalen: `src/pages/kind/luisteren/luisterverhalen.ts` (lijst) + per verhaal een JSON in `./verhalen/` + bestanden in `public/verhalen/<id>/`.
- Gehoorde verhalen blijven op de plank om nog eens te luisteren (bijgehouden op het toestel).

## Zo maken we een nieuw verhaal (werkwijze)
1. **Schrijven**: 3 tot 5 minuten (600 tot 800 woorden), 8 tot 10 stukken. Korte zinnen, veel geluiden en herhaling
   (leuk voor kleuters), een klein probleem en een warm einde. Alleen de vaste figuren; Kiko zegt alleen "Waf!".
2. **Nalezen** door Frans (of een andere volwassene) voordat er stem en plaatjes van gemaakt worden.
3. **Plaatjes**: per stuk één plaatje met de referentieplaat als voorbeeld (ElevenLabs, model Gemini 3 Pro Image, 16:9).
   Tip: noem in de opdracht alleen de figuren die in het stuk zitten, anders zet het model er soms extra figuren bij.
4. **Inspreken**: per stuk met Daantje (Eleven v4). ElevenLabs geeft de tijden per woord mee.
5. **In de app zetten**: plaatjes naar webp (1280 breed), audio aan elkaar met 0,8 s stilte (mp3 64 kbps mono),
   JSON met tekst en woordtijden, verhaal achteraan de lijst.
6. **Beluisteren** in de app voordat het live gaat. Ruim vooruit werken: liefst een paar weken voorraad.

Kosten van het voorbeeldverhaal (ter indicatie): ongeveer 16.000 ElevenLabs-credits voor 9 plaatjes en ongeveer 3.700 voor de stem.

## Meerdere stemmen (volgende stap, na de stemkeuze)
- De verteller blijft Daantje; zinnen tussen aanhalingstekens krijgen de stem van het figuur dat spreekt.
- Daarvoor krijgt elk stuk een lijst regels met wie spreekt (`verteller`, `mila`, `opa`, ...). Elke regel wordt apart
  ingesproken en daarna aan elkaar gezet; de speler en het meelezen blijven hetzelfde werken.
- Eerst de stemmen per figuur kiezen en vastleggen (luistertest).

## Uitgangspunten
- Eén gedeelde verhaallijn per dag, voor alle gezinnen hetzelfde: één keer maken, voor iedereen.
- Vaste, fictieve figuren. Geen portretten die op echte kinderen lijken.
- Geen namen van kinderen in de audio. Namen van gezinsleden gaan niet naar ElevenLabs (privacy staat voorop).

## Risico's en maatregelen
| Risico | Wat er mis kan gaan | Maatregel |
|---|---|---|
| Rechten op de stem | Daantje is een gedeelde stem uit de Voice Library; de eigenaar kan stoppen met delen (opzegtermijn 30 dagen tot 2 jaar). | Al gemaakte opnames mag je blijven gebruiken. Opzegtermijn controleren en een reservestem kiezen. |
| Inhoud | Een verhaal of plaatje bevat iets ongepasts of engs. | Elk verhaal en elk plaatje wordt door een mens bekeken en beluisterd voordat het erin gaat. |
| Werkdruk | 365 verhalen per jaar is veel werk. | In reeksen van een week werken; verhalen mogen na een tijd terugkomen (de lijst draait rond). |
| Opslag | Een verhaal is ongeveer 2,7 MB (plaatjes en audio). | Nu in de app zelf; bij tientallen verhalen naar een openbare opslagmap in Supabase. |

## Vervolgstappen
1. Voorbeeldverhaal "Een huisje voor Nesto" beluisteren en bekijken (Frans).
2. Stemmen per figuur kiezen, daarna meerstemmig inspreken.
3. Voorraad opbouwen: liefst een maand verhalen voordat het verhaal echt elke dag wisselt.
4. Spaanse versie (Lydia).
5. Juridisch: ElevenLabs-voorwaarden voor app-gebruik nakijken en de verwerkersovereenkomst regelen.

## Bronnen
- ElevenLabs API-voorwaarden: https://elevenlabs.io/elevenapi-terms
- Mag ik gegenereerde content publiceren?: https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform
- Voice Library Addendum (EU): https://elevenlabs.io/vlaeu en opzegtermijn: https://elevenlabs.io/docs/help-center/product/voices/voice-library/what-is-a-notice-period
