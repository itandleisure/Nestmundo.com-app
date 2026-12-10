# Luisterverhalen: elke dag een verhaal met onze figuren

Overgenomen uit het eerdere plan "luisterboek-add-on" (december 2026), zonder de add-on en zonder de add-on-kosten:
de luisterverhalen zijn een **standaard onderdeel** van Nestmundo, voor elk gezin, zonder reclame.

## Het idee
- Elk kind krijgt **elke dag één luisterverhaal** van ongeveer 1 tot 2 minuten, voor 's ochtends of 's avonds.
- De verhalen spelen met de **vaste figuren**: Nesto, Mila, Teo, Kiko, Oma Rosa, Opa Max en Lina (zie `huisstijl.md`).
  Zo gaan de figuren leven en kunnen we er heel veel verhalen mee maken.
- Elk verhaal is **uitgeschreven met plaatjes** (met code getekend, werkt zonder internet) en wordt **voorgelezen met
  de stem van Nestmundo** (ElevenLabs: Daantje in het Nederlands, Lydia in het Spaans).
- **Eerst Nederlands, daarna Spaans.** De verhalen zijn zo opgezet dat per verhaal een Spaanse tekst erbij kan.
- **Zelf inspreken blijft ernaast**: ouders en opa/oma spreken voorleesboekjes in (Leren → Voorlezen, inspreeklink voor
  opa/oma). Het dagelijkse verhaal komt daarbovenop, standaard van ons.
- Per leeftijdsgroep een eigen reeks: 3-5 (korte zinnen, alles voorgelezen), 6-7 (eerste lezers), 8-9 (tafels, geld met
  centen), 10-12 (budget, wereldkennis, meer verhaal).

## Hoe het nu gebouwd is
- Verhalen: `src/pages/kind/luisteren/verhalen.ts` (7 per leeftijdsgroep om mee te beginnen).
- Scherm: startscherm kind → tegel **Verhaal van vandaag** (`/kind/verhaal`), met een "Nieuw"-label zolang het verhaal
  van vandaag nog niet beluisterd is. Gehoorde verhalen blijven op de plank om nog eens te luisteren.
- Iedereen in dezelfde leeftijdsgroep hoort op dezelfde dag hetzelfde verhaal. Daardoor wordt elke zin maar **één keer**
  ingesproken en daarna voor alle gezinnen hergebruikt (serverfunctie `stem`, bucket `stemmen`).
- Het toestel haalt de stem van het verhaal van vandaag alvast op en bewaart hem, zodat het ook offline klinkt.
  Zonder internet en zonder opname leest de stem van het toestel voor.

## Uitgangspunten
- **Eén gedeelde verhaallijn per dag**, voor alle gezinnen hetzelfde.
- **Vaste, fictieve figuren.** Geen portretten die op echte kinderen lijken.
- **Zelfde stemkwaliteit als nu**: de ElevenLabs-stemmen die al in de app zitten.
- **Geen namen van kinderen in de audio.** Namen van gezinsleden gaan niet naar ElevenLabs (privacy staat voorop).
  Mocht persoonlijke naamgeving later toch gewenst zijn: alleen de voornaam, alleen een paar losse zinnen per naam,
  verwerkersovereenkomst met ElevenLabs en vermelding in de privacyverklaring.

## Risico's en maatregelen
| Risico | Wat er mis kan gaan | Maatregel |
|---|---|---|
| Rechten op de stem | Daantje is een gedeelde stem uit de Voice Library; de eigenaar kan stoppen met delen (opzegtermijn 30 dagen tot 2 jaar). | Al gemaakte opnames mag je blijven gebruiken. Opzegtermijn van de stem controleren en een reservestem kiezen. |
| Inhoud | Een verhaal bevat iets ongepasts of engs. | Elk verhaal wordt door een mens gelezen en beluisterd voordat het erin gaat. Ruim vooruit werken. |
| Werkdruk | 365 verhalen per jaar is veel schrijf- en nakijkwerk. | In reeksen van een week werken, met vaste figuren. Verhalen mogen herhalen (de reeks draait rond). |
| Daglimiet stem | De serverfunctie maakt maximaal `STEM_DAGLIMIET` nieuwe tekens per dag (standaard 5000). Vier nieuwe verhalen per dag (één per groep) zijn samen 3.000 tot 4.000 tekens. | Zo nodig de daglimiet in Supabase verhogen; wat niet lukt leest het toestel voor en komt de volgende keer alsnog. |

## Vervolgstappen
1. Verhalen nalezen en beluisteren (Frans), en bijschrijven: liefst een maand voorraad per groep.
2. Spaanse versie: per verhaal het veld `es` invullen (titel en tekst per bladzijde).
3. Stem vastleggen: opzegtermijn van Daantje opzoeken in de Voice Library, reservestem kiezen.
4. Juridisch: ElevenLabs-voorwaarden voor app-gebruik nakijken en de verwerkersovereenkomst regelen.
5. Meten hoeveel kinderen echt dagelijks luisteren (zonder volgsoftware, alleen tellen op eigen server).

## Bronnen
- ElevenLabs API-voorwaarden: https://elevenlabs.io/elevenapi-terms
- Mag ik gegenereerde content publiceren?: https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform
- Voice Library Addendum (EU): https://elevenlabs.io/vlaeu en opzegtermijn: https://elevenlabs.io/docs/help-center/product/voices/voice-library/what-is-a-notice-period
