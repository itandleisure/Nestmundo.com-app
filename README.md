# Nestmundo app (app.nestmundo.com)

De gezinsapp van Nestmundo: ouders richten het gezin in, kinderen leren en verdienen daarmee speeltijd
voor spelletjes en filmpjes.

## Wat zit erin (eerste versie)

- **Inloggen**: ouders met e-mail en wachtwoord. Kinderen met een plaatjescode, alleen op een
  apparaat dat een ouder heeft klaargezet (de gezinstablet). Opa/oma en een tweede ouder via een uitnodigingslink.
- **Tablet vastzetten** (een keuze, geen kernfunctie; standaard uit; Beheer → Tablet): ouders zetten een vinkje aan (`families.tablet_vastzetten`)
  en krijgen dan een stappenplan voor hun toestel (Android: App vastzetten, Samsung: Vensters vastmaken, iPad: Begeleide
  toegang), met eerst "Nestmundo als app op de tablet zetten". Staat het vinkje aan bij het klaarzetten van de tablet, dan
  toont het kinderscherm eerst dat stappenplan. Een web-app kan zichzelf niet vastzetten; dat doet het toestel zelf.
- **Keuzehulp** bij de eerste keer: taal, taal die de kinderen leren, doelen, gezinsnaam, kinderen.
- **Rollen**: hoofdouder, ouder, kind, opa/oma. Platformrollen: beheerder (en later moderator).
- **Leren met beloning**: sommen en woordjes (de app spreekt het woord uit, het kind kiest het plaatje).
  Ook klokkijken (NL/ES/EN) en het kassaspel. Elk goed antwoord is een ster; elke 10 sterren een sticker; een vol stickerboek (8 stickers) geeft extra speeltijd
  (standaard 30 minuten). Ouders stellen alle drie per kind in. Losse stickers geven geen speeltijd.
  **Speeltijd is één pot** voor spelletjes en filmpjes samen (Beheer → profiel → ⏱️ Speeltijd: basis + verdiend met leren + extra).
  Per onderdeel kan een ouder daar alleen een deel begrenzen ("hooguit"). Extra minuten (+10) tellen voor allebei, ook boven dat
  maximum. Aan/uit staat bij het onderdeel zelf: Spelletjes (met de ranglijsten), Filmpjes (met de YouTube Kids-stand) en Leren
  (`OnderdeelAan.tsx`). Leren telt nooit van de speeltijd af. Ook een klusje (0 tot 3 stickers)
  en opa en oma (1 sticker per dag) kunnen een sticker geven. De beloning wordt op de server berekend.
- **Tekenen** (Leren → 🎨 Tekenen, telt niet van de speeltijd af): de app tekent stap voor stap voor (vis, beer, huis, vogel, kat, hond,
  schildpad, slak, vlinder, raket, auto, sneeuwpop, bloem; dinosaurus en landschap vanaf 8 jaar) en leest voor wat je moet doen; het kind tekent na op papier en drukt op "Klaar". Hoe ouder, hoe meer
  stappen en details. Aan het eind maakt het kind een foto; die wordt op het toestel verkleind en zonder GPS/EXIF opgeslagen in een
  privé opslag en gaat naar de ouders. De tekening komt tot leven: hij wordt losgeknipt van het papier en de vis zwemt in de zee, de
  beer wandelt door het bos, het huis staat in een tuin met rook uit de schoorsteen, de vogel vliegt. Ouders zien bij **Tekeningen**
  (`/tekeningen`, melding op het ouderscherm) de foto naast het voorbeeld en geven extra speeltijd en/of sterren met een berichtje.
  Daarna staat de tekening in het **Tekenboek** van het gezin (`/tekenboek`, ook via het stickerboek); alleen gezinsleden zien het.
  Naar buiten delen kan alleen een ouder, met de deelknop van de telefoon.
- **Hulpgesprek met NestMundo** (vooral voor testgezinnen): een beheerder belt vanuit het beheer (Testgezinnen → 📞 Bellen) een ouder
  die al heeft ingelogd. De ouder ziet in de app een oproep met Nesto (`src/components/HulpGesprek.tsx`, op elke pagina) en een
  pushbericht, en kiest zelf of die opneemt. Video via Whereby (geen opnames), kamer gemaakt door serverfunctie `hulp-bellen`.
  Het gesprek kan klein in de hoek, zodat de ouder door de app loopt en laat zien waar het misgaat; de beheerder ziet alleen het
  adres van de pagina (geen inhoud of invoer). Op een computer kan de ouder het scherm delen. Tabel `hulpgesprekken`; na het
  ophangen worden kamerlinks en paginalijst gewist. Een beheerder kan niet als een gezin inloggen of de app op afstand bedienen.
- **Hulp en vragen stap voor stap** (Beheer → Hulp en `/hulp`, mobiel eerst, Nesto helpt): een nieuwe vraag gaat in stappen:
  onderdeel (spelletjes, leren, filmpjes, profielen, speeltijd, klusjes, uitjes, tablet, abonnement, iets anders), voor welke
  kinderen (één, meer, alle of weet niet), welk spelletje of vak, en wat er mis gaat (foutmelding, werkt niet, ziet er niet goed
  uit, te moeilijk/makkelijk, vraag, idee). Daarna vertellen, tot 3 foto's of schermafbeeldingen (zonder locatiegegevens) en
  op welk toestel. Bij "deze telefoon" gaan app-versie, soort toestel, browser en schermgrootte mee (geen toestelnaam of nummer).
  De keuzes staan in `support_tickets.details` (alleen id's van kinderen, door `create_ticket` gecontroleerd); het beheer ziet ze
  als labels met de voornamen via `admin_tickets`. Migratie `20261219190000_hulpvraag_stap_voor_stap.sql`.
- **Pushberichten voor ouders** (Beheer → Meldingen, en één keer een vraag op het ouderscherm): een berichtje op de telefoon
  zodra een kind een tekening heeft gemaakt of een klusje klaar heeft. Web push (browser of web-app op het beginscherm;
  iPhone alleen via "Zet op beginscherm", iOS 16.4+). In de Android-app zelf nog niet (daar draait geen service worker; dat
  vraagt Firebase). De kindertablet roept serverfunctie `ouder-melding` aan na het versturen; die meldt alleen wat nog niet
  gemeld is (`gemeld_at` op `tekeningen` en `klus_meldingen`) en stuurt alleen de voornaam en wat er klaarstaat, in de taal
  van de ouder (taalpakketten). Abonnementen in `ouder_push_abonnementen`, sleutels gedeeld met beheer (`admin_push_sleutel`).
  Op het ouderscherm staan wachtende tekeningen en klusjes nu met Teo/Mila en een duwtje bovenaan, plus een getal op het app-icoon.
- **Wat doen de kinderen?** (`/inzicht`, tegel bij Kinderen op het ouderscherm en een knop bij elk kind onder "Vandaag", alleen ouders,
  mobile first, Nesto legt uit): per kind voor vandaag, 7 dagen of 4 weken de speeltijd (spelletjes en filmpjes, per dag een staafje),
  welke spelletjes en hoe lang, welke kanalen en welke filmpjes, en wat er geleerd is (rondes, % goed, niveau en plek op het leerpad,
  laatste rondes), plus verdiende minuten, stickers, tekeningen en extra minuten. `use_playtime` bewaart daarvoor bij elke minuut ook
  het spel of het kanaal (`playtime_usage.wat`) en de titel van het filmpje (`titel`); zonder internet onthoudt de tablet dat ook.
  Serverfunctie `kind_overzicht` (alleen ouders van het eigen gezin). Na 35 dagen gaan spel, kanaal en titel weg, de minuten blijven
  (`speeltijd_details_opruimen`, elke nacht). Migratie `20261219180000_kind_overzicht_ouders.sql`.
- **Voorlezen** (Leren → 📖 Voorlezen, telt niet van de speeltijd af): eigen voorleesboekjes van Nestmundo (zelf geschreven, eigen
  figuren, met code getekend, werkt zonder internet) voor elke leeftijdsgroep, in `src/pages/kind/voorlezen/boekjes.ts`. Elke bladzijde
  heeft een bewegend plaatje en tekst; als de stem klaar is, slaat de bladzijde vanzelf om. Ouders en opa/oma spreken een boekje in
  bij **Voorlezen** (`/voorlezen`, tegel op het ouderscherm en bij opa/oma; mobile first), bladzijde voor bladzijde. Het kind kiest
  daarna wie er voorleest ("Oma leest voor"); zonder opname leest de voorleesstem van het toestel voor en licht het woord op dat
  wordt gelezen. Vanaf 6 jaar "Zelf lezen": tik op een woord om het te horen. Opnames: privé opslag `voorlezen`, tabel
  `voorlees_opnames`, alleen het eigen gezin hoort ze; op de tablet bewaard voor gebruik zonder internet, weg bij uitloggen.
  **Op je eigen manier**: per bladzijde kan wie inspreekt de tekst aanpassen of vrij vertellen; het kind ziet dan die tekst
  (of alleen het plaatje) bij die stem. **Opa/oma zonder account**: een ouder maakt bij Voorlezen een inspreeklink (gezinslid
  opa/oma zonder inlog, link 60 dagen geldig, in te trekken) en stuurt hem via WhatsApp, met korte uitleg. De link opent
  `/opname/<link>` en werkt alleen via serverfunctie `voorlees-gast`: alleen de eigen opnames maken, beluisteren en weghalen,
  niets anders van het gezin. In de database staat alleen een hash van de link. Opa/oma verwijderen haalt ook alle opnames weg.
  De inspreeklink blijft werken zolang hij gebruikt wordt (elke keer openen: weer 90 dagen). **Stemmen bewaren** (ouders):
  een ingesproken boekje als één WAV-bestand op de telefoon zetten, gemaakt op het toestel zelf.
  Geen bestaande boeken: die mogen niet zonder licentie van de uitgever aan andere gezinnen worden aangeboden.
  **Boekenkast (6 tot 12 jaar)**: vanaf 6 jaar geen plaatjestegels maar een boekenkast (`Boekenkast.tsx`) met echte omslagen
  (kleur, soort verhaal, titel, aantal hoofdstukken en leestijd), een rij "Verder lezen" en een bladwijzer per boek (op het toestel).
  Oma Rosa staat klein bovenaan. Vanaf 8 jaar staan de kleuterboekjes er niet meer tussen. Boeken met hoofdstukken (8-12) staan
  in `boekjes.ts` (`hoofdstukkenBoek`), de teksten in de taalpakketten (`ui.kind.voorlezen.boekjes.<boek>.h<n>.p<m>`).
  Het leesscherm voor 8-12 is in boekstijl: rustig plaatje bovenaan, tekst in een boekletter, lettergrootte instelbaar,
  hoofdstuktitels en "Stoppen na dit hoofdstuk" (voor het slapengaan; morgen verder bij de bladwijzer).
- **Verhaal van vandaag** (startscherm kind, `/kind/verhaal`, standaard voor elk gezin, telt niet van de speeltijd af):
  elke dag één luisterverhaal van 3 tot 5 minuten, voor alle kinderen hetzelfde, met de vaste figuren (Nesto, Mila, Teo,
  Kiko, Oma Rosa, Opa Max, Lina). Getekende plaatjes per stuk, vooraf ingesproken door Daantje (ElevenLabs), het woord
  dat klinkt licht op. Werkt offline (bewaard in de cache `nestmundo-verhalen`). Gehoorde verhalen blijven staan.
  Verhalen in `src/pages/kind/luisteren/` en `public/verhalen/`; plan en werkwijze in `docs/luisterverhalen-plan.md`.
  Zelf inspreken door ouders en opa/oma blijft bij Voorlezen.
- **Schoolvakken** (Leren → Aardrijkskunde, Topografie, Geschiedenis, Natuur en techniek; route `/kind/leren/vak/<vak>`):
  per vak een leerlijn zoals op de basisschool: 3-5 = groep 1-2, 6-7 = groep 3-4 (onderbouw), 8-9 = groep 5-6 (middenbouw),
  10-12 = groep 7-8 (bovenbouw). Binnen elke groep 5 niveaus via `record_learning` met subject `<vak>-<groep>`
  (bijv. `topografie-8-9`), dus sticker, speeltijd en niveau werken zoals bij sommen. Het kind begint in zijn eigen groep en
  kan een andere groep kiezen. Eigen vragen van Nestmundo in `src/pages/kind/vakken/` (een vraagbank per vak), voor kleuters
  alles met plaatjes en voorgelezen. Topografie werkt met landkaarten in de app (tikken op de kaart of het gele gebied
  benoemen): werelddelen, provincies en hoofdsteden, regio's en steden van Spanje, landen en hoofdsteden van Europa.
  Kaarten met code gemaakt uit Natural Earth (publiek domein) en CBS/PDOK (provincies, CC BY 4.0) met
  `scripts/kaarten/maak.py`; werkt zonder internet. Ouders zetten de vakken aan of uit en zien de leerlijn bij **Leerstof**.
- **Leerpad** (Leren → een vak): de lessen op volgorde als een slingerend pad van het nest naar de bergtop, 5 stukken (= niveau 1-5)
  met elk 10 stops: 6 lessen, een snelle ronde, een herhaalronde en een kroonronde. Geen klassement. Het kind ziet wat er komt ("nog 2 lessen tot de snelle ronde"). Alles goed =
  een les overslaan, veel fout = dezelfde les iets makkelijker. Voortgang op het toestel (werkt offline) en in `learn_path`
  (via `leerpad_stap`); sterren, stickers en speeltijd blijven via `record_learning`. Kinderen die al een niveau hadden, beginnen op dat stuk.
- **Prikbord** (`/prikbord`, tegel op het ouderscherm, alleen ouders, mobile first): voor nu één prikbord per land: Spanje, Nederland,
  Duitsland en Engeland (later op te splitsen per streek). Een hulpvraag, een tip, samen iets doen, spullen te geef of te koop, of lenen,
  met een plaatsnaam. Andere ouders zien alleen je voornaam als je dat wilt, anders "Een gezin". Nummers, e-mail, links en namen
  uit je gezin gaan uit openbare berichten; je nummer delen kan alleen in een privéreactie (alleen jullie twee zien die, en die gaat
  niet naar de vertaaldienst). Openbare berichten worden vertaald (DeepL via `vertaal-tips`). Eén melding verbergt een bericht,
  beheer bekijkt het. Berichten verlopen na 60 dagen; "geregeld" sluit een bericht. Nieuwe reacties: bolletje op de tegel.
  Database: `prikbord_berichten` (berichten en reacties), migratie `20261211090000_prikbord.sql`.
- **Speeltijdklok** per kind per dag, instelbaar per onderdeel (spelletjes, filmpjes), plus extra minuten van ouders.
- **Extra minuten met de ouderpincode, ook zonder internet** (bijv. in het vliegtuig): is de speeltijd op, dan staat er
  "Voor ouders: extra minuten" op het scherm. De ouder kiest 10/20/30/60 minuten en tikt de ouderpincode in. Met internet
  controleert de server de pincode (`device_grant_bonus`). Zonder internet controleert de tablet hem met de versleutelde
  kopie (bcrypt, via `device_parent_pin_hash`, ververst bij elk online bezoek aan het kinderscherm en bij het klaarzetten)
  en telt de minuten meteen mee; later stuurt de tablet ze door (`device_offline_bonus`: alleen vandaag, max. 120 min
  per kind per dag, nooit dubbel). Ouders zien ze terug als extra minuten. Op het ouderscherm staat bij elk kind ook
  een knop "+10 min extra". Een ouderpincode is nu nodig bij het klaarzetten van elke tablet (niet alleen in de app).
- **Feestspel** (Spelletjes → Feestspel): korte minigames voor 1 tot 4 spelers op één tablet, elk met een eigen vak onderaan
  (grote knop, keuzeknoppen of links/rechts). Alleen spelen? Dan spelen Mila, Teo en Lina mee als computer; hun niveau
  groeit mee (`spel-feest`, 1-5). Elf minigames, voor alle leeftijdsgroepen (kleuters met plaatjes en voorlezen). Na elke
  minigame punten, na de laatste wint wie de meeste punten heeft de kroon. Offline, geen reclame. Lijst: `docs/spellenlijst.md`.
- **Wolkenwereld** (Spelletjes → Wolkenwereld, `src/pages/kind/games/wolkenwereld/`): eigen 3D-avonturenwereld (soort spel:
  avonturenwerelden met hindernisbanen, maar eigen naam, figuren en ontwerp). Het kind kleedt een eigen poppetje aan (huid, haar,
  kleding, iets op het hoofd; alleen op het toestel bewaard) en kiest een avontuur: **Hindernisbaan** (van eiland naar eiland naar
  de gouden ster, met vlaggetjes als checkpoint, trapjes, springkussens, lava, schuivende wolken en vallende planken),
  **Muntjesjacht** (munten zoeken op een zwevend eiland, kleuters zonder tijd) en **Wiebeltegels** (tegels vallen weg, blijf staan).
  Nesto vliegt mee en vangt je op als je valt, Lina wacht bij de finish of speelt mee. Lopen met een joystick onder de duim, een
  grote springknop, rechts slepen om rond te kijken. 3D met three.js (in de app meegebouwd, dus offline), geen chat, geen andere
  spelers, geen reclame. Per avontuur een eigen niveau (`spel-wolkenwereld-baan`, `-munten`, `-tegels`, 1-5 binnen de leeftijdsgroep).
  **Zelf bouwen**: op een grasveld in de wolken tik je blokken (8 kleuren), springkussens, lava, vlaggetjes, de ster, munten,
  bomen en je beginplek neer (op het gras, bovenop of naast een blok); gum, ongedaan maken, draaien, zoomen. Kleuters krijgen
  een eenvoudige versie (4 kleuren, boom, munt, ster, gum, grote knoppen, alles voorgelezen). Je speelt je eigen wereld in 3D.
  Bewaren gebeurt op het toestel en (met internet) in `wolkenwereld_banen`; delen kan alleen binnen het eigen gezin
  (beveiligingsregels: alleen je eigen werelden en wat een gezinslid gedeeld heeft). Eigen stijl: afgeronde blokken,
  zwevende eilanden met rotsen, gras met bloemetjes, echte schaduwen, en een eigen muziekje (met code gespeeld, aan/uit).
- **Spellen uit de kast** (elk een eigen tegel onder Spelletjes; vroeger samen achter de tegel Spellenkast): bekende soorten spellen met een eigen naam en eigen ontwerp, elk in 4 leeftijdsgroepen
  met niveau 1-5 (`src/pages/kind/games/kast/`): Drie op een tak, Vier in het nest (tegen de vogels van Nesto), Vogelzang (kleurenreeks
  nazingen), Kiekeboe-mollen, Schuifplaatje, Lantaarntjes, Kronkelworm, Nestjes stapelen, Schelpenstrand en Raad het woord (NL/ES/EN).
  Ook Bellenschieter, Blokkenkist, Bessenketting, Heuvelcrosser (Lina op de crossfiets, salto's vanaf 8 jaar) en Koppenduel
  (Lina tegen de Uil, voetbal of basketbal); bij deze spellen juicht Lina mee aan het eind (`maatje` in `Kader`).
  Alles met code getekend, offline, geen reclame. De lijst met de top 100 en wat er nog komt: `docs/spellenlijst.md`.
- **Spelletjes**: Memory, Ballonnen prikken en Tanden poetsen (volgt de leeftijdsgroep van het kind, met niveau 1-5; werkt zonder internet).
  Actiespellen in eigen ontwerp (`src/pages/kind/games/actie/`, alles met code getekend op een canvas, geen plaatjes, geen reclame, offline):
  **Hup Pakkie!** (een sappakje springt met een salto van meubel naar meubel; 3-7 tikken als de meter in het groen staat, 8-12 kracht opbouwen
  en loslaten, bewegende meubels), **Oogstmeester** (met de Kevermaaier velden maaien, oogst verkopen bij de schuur en de maaier verbeteren;
  3-7 munten, 8-9 euro's met centen en een klok, 10-12 een spaardoel en diesel die geld kost) en **Landjepik** (land veroveren door een lijn
  te trekken en terug te komen in je eigen land, tegen de vogels uit het nest; 3-7 kan niets misgaan, 8-12 ben je af als je lijn wordt geraakt).
  Vanaf 8 jaar een stoerder, donker ontwerp. Het niveau 1-5 staat in `learn_levels` (`spel-salto`, `spel-oogst`, `spel-landjepik`).
- **Samen spelen** (spellen voor 2 spelers, `src/pages/kind/games/samen/`): **Vier in het Nest** (eitjes op een rij; 3-5 jaar klein rek en 3 op een rij),
  **Zeezoeker** (bootjes zoeken in elkaars zee; raak = nog een keer), **Hokjespik** (streepjes trekken en hokjes pikken) en **Drie op een Tak**
  (3-7 jaar). Eigen namen en ontwerp. Zeezoeker en Hokjespik hebben een eigen tegel (tegen de Uil, offline, niveau 1-5 via `spel-<id>`, of samen op één tablet);
  Vier in het Nest en Drie op een Tak tegen de computer hebben ook een eigen tegel. Alle vier kunnen **online** in Samen spelen: tegen broertjes en zusjes, of tegen een vriendje dat **beide ouders** hebben goedgekeurd (ouder A vult de vriendcode van
  kind B in, ouder B keurt goed; ouders: `/samenspelen`, mobile first, melding op het ouderscherm). Andere kinderen zien alleen een
  speelnaam van vaste woorden ("Dappere Vos 17", tabel `spel_profielen`); ouders kunnen een vriendje een eigen naam geven die alleen
  zij zien. **Geen chat** en geen privékanaal: na afloop van een potje kan een kind de ander alleen één van zes vaste
  emoticons sturen (👍 🎉 👏 😄 🤝 😮, `reactie_a`/`reactie_b`, actie `reactie` in `samenspelen`), geen eigen tekst. **Klassement**: vriendjes (met de namen die je kent) en per land per leeftijdsgroep (alleen als een ouder het
  aanzet, standaard uit; alleen speelnaam en punten). Punten: winnen 3, gelijk 2, meedoen 1, opgeven 0; na 10 spellen per dag tussen
  hetzelfde paar tellen ze niet meer. De serverfunctie `samenspelen` is de scheidsrechter: dezelfde spelregels als de app
  (`supabase/functions/_shared/samen/`), controleert elke zet en geeft geheime delen (bootjes) niet aan de ander. Spelstand in
  `samen_staat` (alleen server), partijen in `samen_partijen` (live via Realtime). Ouder haalt vriendje weg of zet samen spelen uit =
  lopende spellen stoppen meteen. Uitnodigingen verlopen na 3 dagen, stilgevallen spellen na 14 dagen.
- **Abonnement** (Beheer → ⭐ Abonnement, ook `/abonnement`; mobile first): NestMundo Pro voor het hele gezin. Kopen kan nu
  in de Android-app via Google Play, met RevenueCat ertussen (`@revenuecat/purchases-capacitor`, `src/lib/abonnement.ts`).
  RevenueCat kent het gezin alleen als gezins-id (geen naam of e-mail). Het aanbod (maand, jaar, later founders) en de prijzen
  komen uit RevenueCat en Google Play, dus prijzen staan niet in de code. De server hoort wijzigingen via de serverfunctie
  `revenuecat-webhook` en bewaart de stand in `gezin_abonnement` (lezen: ouders van het gezin; `gezin_heeft_abonnement()`
  voor de betaalmuur later). In te stellen: openbare Android-sleutel van RevenueCat (`goog_...`) in `src/lib/abonnement.ts`
  of als `VITE_REVENUECAT_ANDROID_KEY`; geheimen `REVENUECAT_WEBHOOK_AUTH` en `REVENUECAT_SECRET_KEY` (V1) in Supabase;
  webhook in RevenueCat naar `.../functions/v1/revenuecat-webhook`. Een nieuwe plugin betekent een nieuwe versie in Google Play
  (een update via de website is niet genoeg).
- **Abonnement via de website (Stripe)**: in de browser (app.nestmundo.com/abonnement, niet in de Android-app) kiest een ouder
  per jaar, per maand of founder (zolang er van de 250 plekken over zijn). De serverfunctie `abonnement-stripe` maakt een
  Stripe-klant met alleen het gezins-id (`metadata.app_user_id`) en een Stripe Checkout met 14 dagen proef (alleen de eerste keer),
  btw via Stripe Tax (prijzen inclusief btw) en het klantportaal om op te zeggen. RevenueCat leest `app_user_id` uit de metadata
  en stuurt het daarna via `revenuecat-webhook` naar `gezin_abonnement`, dus één abonnement geldt ook in de app. Prijzen staan in
  Stripe (lookup keys `nestmundo_jaar`, `nestmundo_maand`, `nestmundo_founder`, en alvast `nestmundo_extra_kind_jaar|maand`);
  ze worden vanzelf aangemaakt de eerste keer dat het abonnementsscherm in de browser opengaat. De website linkt naar `/abonnement?plan=jaar|maand|founder`.
  In te stellen: geheim `STRIPE_SECRET_KEY` in Supabase; in Stripe het klantportaal; in RevenueCat de Stripe-app koppelen,
  de drie producten aan het recht NestMundo Pro hangen en bij Stripe-instellingen als metadata-sleutel `app_user_id` invullen.
  Founder: `founder_tot` (3 jaar na start) staat in de metadata van het Stripe-abonnement; daarna de prijs handmatig omzetten.
- **Aanbrengen / vrienden uitnodigen** (Beheer → 🎁 Vrienden uitnodigen; mobile first): elk gezin heeft een eigen code
  (7 willekeurige tekens, geen naam) en een link naar de landingspagina `www.nestmundo.com/uitgenodigd/?ref=CODE`
  (per taal; knoppen naar de browser en Google Play). In de Android-app leest `DoorverwijzingPlugin` (Play Install Referrer) de
  code uit de Google Play-link; bij het aanmaken van het gezin (keuzehulp) kan de ouder de code ook zelf invullen. Partners (bloggers, scholen, makelaars,
  relocatiebureaus) melden zich aan op `www.nestmundo.com/partners/`; beheer keurt goed en maakt een partnercode met een geheime
  link naar hun overzicht (`/partner/<link>`, alleen aantallen en bedragen, nooit welk gezin). Het nieuwe gezin vult de code in
  bij Abonnement (of opent de link: `?ref=` wordt onthouden en na het aanmaken van het gezin gekoppeld) en krijgt korting op het
  eerste jaar van het jaarabonnement (standaard €10: €69 i.p.v. €79). Wie aanbrengt: een gezin krijgt een maand gratis per
  betalend gezin (max 12 per jaar; website: Stripe-tegoed, Google Play: volgende betaling 30 dagen later via RevenueCat),
  een partner 20% commissie over de eerste 12 maanden (excl. btw en winkelkosten), alleen voor bedrijven die factureren.
  Alles pas na 30 dagen wachttijd; terugbetaald = vervallen. Fraude: eigen code werkt niet, alleen gezinnen die nooit een
  abonnement hadden, zelfde betaalkaart als het aanbrengende gezin = geblokkeerd, beheer kan codes uitzetten.
  Database: migratie `20261213070000_aanbrengen.sql` (instellingen aan te passen in beheer). Serverfuncties: `stripe-webhook`
  (`invoice.paid`, `charge.refunded`), `revenuecat-webhook` (Play-betalingen), `abonnement-stripe` (kortingsbon
  `nestmundo_aanbreng_<centen>` bij afrekenen), `aanbreng` (beheer: beloningen nu geven), gedeelde code in `_shared/aanbreng.ts`.
  In te stellen: in Stripe bij de webhook de gebeurtenissen `invoice.paid` en `charge.refunded` aanzetten; in de Play Console
  bij het jaarabonnement een aanbieding met de tags `aanbreng` en `rc-ignore-offer`, geschiktheid "Door ontwikkelaar bepaald",
  eerst de gratis proefperiode en daarna één betaling met korting voor een jaar (€69). Zonder die aanbieding noemt de Android-app geen korting.
  Per partner kan beheer een eigen korting en commissie instellen (leeg = standaard). Een afwijkende korting werkt in de
  Android-app alleen met een eigen aanbieding met de tag `aanbreng-<centen>` (bijv. `aanbreng-1500`); op de website werkt hij meteen.
- **Gratis speelvriendje**: een gezin met abonnement kan bij `/samenspelen` per kind een uitnodigingslink maken
  (`speelvriend_link_maken`, één keer te gebruiken, 30 dagen geldig, max 20 per dag) voor een vriendje zonder Nestmundo. De andere ouder
  opent `/speelvriend/<link>`, maakt een gratis account, een gezin (`families.soort = 'speelvriend'`) en een kind, en de kinderen zijn
  meteen vriendjes. Zo'n gezin kan alleen Samen spelen (en Zeezoeker/Hokjespik); de rest is te zien maar grijs met een slotje
  (`VakTegel slot`): een kind krijgt "Vraag papa of mama" (geen koopknop), de ouder een korte uitleg met link naar nestmundo.com. Regel:
  ook gratis gezinnen kunnen een vriendje uitnodigen (olievlek). Twee kinderen die **allebei** een gratis account hebben (ook
  broertjes en zusjes in een gratis gezin) spelen **max 3 potjes per dag** samen (`samen_gratis_vandaag`, grens in `samenspelen`);
  met een kind van een gezin met abonnement onbeperkt. Geen klassement van het land voor gratis gezinnen.
  Voor de betaalmuur (Stripe): gezinnen met `soort = 'speelvriend'` hoeven niet te betalen maar krijgen alleen Samen spelen;
  stopt een gezin met betalen, laat `samen_gratis` dan ook voor dat gezin `true` geven, dan geldt de grens van 3 potjes per dag.
- **Klusjes en zakgeld** (ouders: `/klusjes`, tegel "Klusjes en zakgeld" en een melding op het ouderscherm, mobile first;
  kind: tegel "Klusjes" op het startscherm zodra er iets is klaargezet, `/kind/klusjes` en `/kind/spaarpot`, alleen online):
  ouders maken klusjes met een eigen getekend pictogram (bed opmaken, tafel dekken, huisdier eten geven … 19 stuks,
  `src/huisstijl/KlusPicto.tsx`), kiezen voor welke kinderen, welke dagen (of één keer) en een beloning: zakgeld
  (tot € 20), extra speeltijd voor die dag (tot 60 min) of allebei. Het kind tikt op het plaatje om het te horen en op het groene
  vinkje als het klaar is; een ouder keurt goed (met een berichtje, beloning eventueel aanpassen) of vraagt "nog een keer".
  Pas bij goedkeuren komt de beloning erbij; dat rekent de server uit. Een eigen naam van een klusje leest het toestel voor
  (gaat niet naar de gedeelde stem). **Spaarpot** per kind: vast zakgeld per week op een gekozen dag (komt er vanzelf bij,
  hooguit 8 weken terug), en ouders boeken "geld erbij" of "uitgegeven" (het echte geld blijft bij de ouders).
  Per leeftijdsgroep: **3-5** muntjes en plaatjes zonder bedragen, alles voorgelezen; **6-7** hele euro's en muntjes tellen,
  spaardoel tot 20 euro als rondjes; **8-9** euro's met centen, zelf een spaardoel kiezen en zien hoeveel weken het nog duurt;
  **10-12** budgetteren met drie potjes (uitgeven, sparen, geven), een eigen verdeling van wat binnenkomt, geld verplaatsen
  en een afschrift. Ouders kunnen per kind zelf de vorm kiezen (Zakgeld → "Beloning voor …"): volgens leeftijd (standaard),
  muntjes, euro's met centen, of alleen speeltijd (dan leveren klusjes geen zakgeld op). Kolom `zakgeld.vorm`, functie `zakgeld_vorm`.
  **Geldwijs** (spaarpot, 8-12 jaar): de **ouderbank** geeft rente per maand (0-10%, met een maximum per maand, ingesteld door ouders;
  functie `zakgeld_rente`), op de 1e van de maand over het spaargeld (10-12: potje Sparen), dus ook rente over rente.
  **Het 8e wereldwonder**: grafiek rente op rente met schuifjes (inleg per week, rente, jaren) en de regel van 72.
  **Sparen of beleggen?** (10-12): oefenspel met oefengeld, sparen 2% vast tegen beleggen met schommelingen; geen echt geld. Database: `klusjes`, `klus_meldingen`, `zakgeld`, `zakgeld_boekingen`; schrijven alleen via functies
  (`klus_klaar`, `klus_beoordelen`, `klus_opslaan`, `zakgeld_status`, `zakgeld_weekgeld`, `zakgeld_boeken`,
  `zakgeld_verplaatsen`, `zakgeld_plan`). Speeltijd gaat via `playtime_bonus` (reden `klusje`).
- **Filmpjes**: alleen YouTube-kanalen die ouders kiezen, in de officiële speler (youtube-nocookie.com).
  Logo en advertenties van YouTube worden niet afgedekt.
- **Uitjes** (`/uitjes`, vroeger Inspiratiekaart; `/kaart` stuurt door; tegel op het ouderscherm en bij opa/oma; niet voor kinderen): één gedeelde kaart met
  leuke plekken van alle gezinnen, per soort een eigen pictogram (speeltuin, pretpark, dierentuin, zwembad, strand,
  restaurant met speelhoek, minigolf, bowling …). Mobile first: de kaart vult het scherm; knop **Filter** opent een venster met grote tegels per soort (meerdere kiezen kan), gekozen soorten staan als chips bovenaan en zijn met ✕ weg te halen. Kaart of Lijst (op afstand als je "Bij mij in de buurt" tikt),
  👍 duimpjes, Route, en per plek foto's. Plek toevoegen: tik op de kaart, 📍 Waar ik nu sta of plak een kaartlink, en vink
  aan dat het een openbare plek is (geen woonhuis). Andere gezinnen zien niet wie een plek of duimpje gaf. Eén melding is
  genoeg om een plek van een gezin te verbergen; plekken van Nestmundo zelf gaan naar de beheerder. Startplekken rond
  Málaga (pretparken, dierenparken, restaurants met speelhoek) staan in de migratie zonder speld: de app zoekt ze één keer
  op naam op (OpenStreetMap) en een beheerder die de kaart opent zet de speld vast. Speeltuinen, minigolf- en bowlingbanen uit OpenStreetMap komen
  er vanzelf bij als je ver inzoomt (aan/uit onder de kaart). Kaarttegels: OpenStreetMap; voor grotere aantallen een
  eigen aanbieder instellen met `VITE_KAART_TEGELS` en `VITE_KAART_BRON`. Je locatie blijft op het toestel.
- **Notities en tips bij plekken**: op elke plekpagina een eigen gezinsnotitie (alleen jullie gezin ziet hem) en
  "Tips van gezinnen" (max. 500 tekens) die alle gezinnen zien, zonder naam ("Een gezin" of "Jullie"). Eén melding
  verbergt een tip meteen; het gezin mag één keer terugzetten, daarna beslist de beheerder (tabblad in het beheer).
  Tips worden automatisch vertaald naar de taal van de lezer (serverfunctie `vertaal-tips`, DeepL), met "Toon origineel".
  Elke tip wordt per taal één keer vertaald en bewaard. Naar DeepL gaat alleen de tekst van de tip.
- **Foto's bij plekken op de inspiratiekaart** (`/plek/<plek-ref>`): ouders en opa/oma zien eerst een waarschuwing
  (andere gezinnen zien de foto, geen kinderen of mensen herkenbaar, geen kentekens of huisnummers) en kunnen pas plaatsen
  na het vinkje "Ik heb gecontroleerd dat er niemand herkenbaar op staat". Gezichten worden op het toestel zelf gevonden
  en vervaagd (MediaPipe-model in `public/gezichten/`, niets gaat naar een externe dienst), je kunt zelf extra stukjes
  vervagen, en GPS- en toestelgegevens verdwijnen omdat de foto opnieuw wordt opgeslagen. Andere gezinnen zien niet wie
  de foto plaatste. Eén melding is genoeg om een foto te verbergen; het gezin kan hem één keer terugzetten, daarna
  beslist de beheerder. Overzicht voor het gezin: `/plekfotos`.
- **Verhuisgids** (`/verhuisgids`, ook `/checklist`; tegel op het ouderscherm met de voortgang; alleen ouders):
  emigratie-checklist per route: het gezin kiest waar het nu woont (Nederland, Spanje, Italië of een ander land) en waar het
  heen gaat (Spanje, Italië of Nederland). Zonder keuze is het Nederland → Spanje. De lijst bestaat uit algemene stappen, stappen
  voor vertrek uit het ene land en stappen voor aankomst in het andere, in drie fases (Voor vertrek, Eerste maanden, Jaar 1-2) op een tijdlijn. Ouders vullen
  (ongeveer) hun vertrekdatum in; dan staat bij elke stap wanneer hij aan de beurt is en wat "Binnenkort" is. Per stap: uitleg,
  link naar de officiële bron, "Hier ben ik mee bezig" en een vinkje "Klaar". Bovenaan staat waar het gezin mee bezig is.
  De stappen staan in `src/lib/verhuisgids.ts` (met de datum van laatste controle); in de database (`verhuisgids`) staat alleen
  per gezin de route (`van_land`, `naar_land`), de vertrekdatum en welke stappen bezig/klaar zijn. Een land toevoegen: zie de
  uitleg bovenin `src/lib/verhuisgids.ts`. Werkt zonder internet met de laatst bewaarde stand.
- **Verhuisverhaal** (kind: `/kind/verhuizen`, tegel "Ons verhuisavontuur" zodra er een vertrekdatum is; ouders: `/verhuisverhaal`):
  18 korte hoofdstukken die kinderen voorbereiden op de verhuizing (waarom we gaan, het nieuwe land, wie ga ik missen, gevoelens,
  herinneringen-doos, koffer, afscheid, contact houden, de reis, de eerste weken). Ze gaan vanzelf open naar de vertrekdatum uit de
  verhuisgids, ongeveer één per tien dagen in het half jaar ervoor; bij een kortere aanloop worden ze eerlijk over de tijd verdeeld.
  Twee taalniveaus: 3-7 jaar (Bram vertelt, alles voorgelezen, kiezen met plaatjes, tekenen in plaats van schrijven) en 8-12 jaar
  (Lotte vertelt, met dagboekvragen; 10-12 krijgt diepere vragen). Geen speeltijd of sterren: een stempel op het eigen pad.
  Ouders zien per hoofdstuk wat elk kind koos en schreef, krijgen een praatkaartje voor aan tafel, en de dag ervoor een
  vooraankondiging (melding op het ouderstartscherm) met uitleg hoe ze hun kind kunnen begeleiden. Ouders kunnen een hoofdstuk
  eerder openzetten. Inhoud: `src/lib/verhuisverhaal.ts`; figuren (voorlopige schetsen): `src/huisstijl/Figuurtje.tsx`.
  Database: `verhuisverhaal_antwoord` (per kind) en `verhaal_start`/`verhaal_open` in `verhuisgids`. Werkt zonder internet.
  Stem: alles wordt voorgelezen met de stem van Nestmundo (Daantje); de verteller wordt als karakter meegegeven, zodat een
  eigen stem per figuur vanzelf klinkt. De naam van het kind wordt niet uitgesproken (staat wel op het scherm), zodat elke zin
  één keer voor iedereen wordt ingesproken. Bij het openen van het pad haalt het toestel de stem van de open hoofdstukken en het
  volgende hoofdstuk alvast op, zodat het verhaal ook zonder internet klinkt.
- **Vragen van gezinnen in de Verhuisgids**: bij elke stap kunnen ouders een vraag stellen en antwoorden (`gids_berichten`).
  Andere gezinnen zien geen naam ("Een gezin" / "Jullie"). Bij het plaatsen haalt de database telefoonnummers, e-mailadressen,
  links en de namen van het eigen gezin (gezinsleden en gezinsnaam) uit de tekst. Eén melding verbergt een bericht meteen; het
  gezin mag één keer terugzetten, daarna beslist de beheerder (beheer-app). Berichten worden vertaald naar de taal van de lezer
  via `vertaal-tips` (parameter `stap`), met "Toon origineel".
- **Spaans voor jou** (`/zinnen`, tegel op het ouderscherm; alleen ouders; mobile first; werkt zonder internet): geen cursus maar
  gerichte Spaanse zinnen per situatie (eerste hulp bij Spaans, huisarts en apotheek, school, gemeente en papieren, bank, huis en huur,
  winkel, restaurant, buren en andere ouders, noodgeval, bellen, auto). Per zin: Spaans, uitspraak zoals een Nederlander het leest,
  betekenis, 🔊 luisteren (stem Lydia via `stem`), 🐢 langzaam, 📣 groot laten zien aan de ander, ☆ bewaren in "Mijn zinnen" (alleen op
  het toestel). Invulplekken met vaste woorden ("Me duele {la cabeza}", mijn zoon/dochter), zodat de zin klopt en de opname voor alle
  gezinnen gelijk blijft; geen vrije tekst, dus geen namen of adressen naar de stemdienst. Per situatie "Wat je misschien hoort".
  Gericht: "Voor jullie nu" volgt de fase uit de Verhuisgids, zinnen voor de leeftijd van de eigen kinderen staan vooraan, en stappen
  in de Verhuisgids (naar Spanje) linken naar de passende zinnen. Inhoud: `src/lib/zinnen.ts`.
- **Taalcoaches** (`/taalcoaches`, tegel op het ouderscherm; coaches via `/coach`): gezinnen boeken online taalles (Spaans, Nederlands,
  Engels) bij gescreende coaches, voor kinderen en voor ouders. Alleen ouders boeken en betalen (mobile first). Eerst een gratis kennismaking
  van 15 minuten, daarna een losse les of 10 lessen met 2 euro korting per les. Een les duurt 60 minuten (voor iedereen). NestMundo houdt 20% commissie in. Kosteloos annuleren tot 24 uur vooraf.
  - **Binnenkort en wachtlijst**: zolang er geen coach zichtbaar is, toont /taalcoaches een verkooppagina (pijnpunt, meekijken,
    hoe het werkt, veiligheid) met een wachtlijst (talen en voor wie, per gezin). De tegel op het startscherm toont "Binnenkort".
    Zodra de eerste coach is goedgekeurd, verschijnt vanzelf de lijst met coaches. Beheer ziet de wachtlijst in de tab Taalcoaches.
  - **Bedenktijd (14 dagen)**: bij betalen vinkt de ouder aan dat de lessen binnen de bedenktijd mogen beginnen (tijdstip wordt
    bewaard). Onder "Onze lessen" staat een herroepingsknop voor aankopen van de afgelopen 14 dagen: een losse les die nog niet begonnen
    is gaat volledig terug, bij een pakket komt het geld voor de niet-gegeven lessen terug (gedeeltelijke terugbetaling in Stripe).
    Stripe maakt bij elke betaling een factuur (0,4%, max. $2 per factuur) en toont de betaalmethoden die in het Stripe-dashboard
    aan staan (zet daar iDEAL en Bizum aan). Bedrijfsnaam op de factuur: secret `FACTUUR_BEDRIJF` (standaard Fransieee B.V.).
  - **Veiligheid**: een coach is pas zichtbaar als de beheerder identiteit, gesprek/proefles en (voor kinderen) een bewijs van goed gedrag
    (VOG of Spaans Certificado de Delitos de Naturaleza Sexual, max. een jaar oud) heeft vastgelegd en de coach heeft goedgekeurd.
    De coach ziet alleen voornaam, leeftijdsgroep en het doel. Lessen alleen via het leslokaal in de app. Een kind kan zelf de les in;
    meekijken is niet verplicht. **Meekijken**: een ouder kan altijd op de eigen telefoon meekijken als stille kijker (geen microfoon
    of camera); de coach ziet dat er een ouder meekijkt. Meldknop voor kind (één tik) en ouder: de coach gaat meteen op pauze.
  - **Rooster** (coachpagina): weekrooster met een vakje per uur (6:00-22:00) om aan of uit te tikken, een standaardweek die je
    met één knop vrijgeeft voor de komende 8 weken of in een week invult, en een week kopiëren naar de volgende 1-8 weken.
  - **Leslokaal** (`/les/<id>`): video via Whereby Embedded (Europees, geen opnames), serverfunctie `coach-leslokaal`.
  - **Betalen** via Stripe Connect (serverfuncties `coach-stripe` en `stripe-webhook`): het geld komt bij NestMundo binnen; na het
    lesverslag van de coach gaat het deel van de coach naar de coach. Annuleren van een betaalde losse les = geld terug.
  - **Kinderscherm**: banner met de les van vandaag en het huiswerk dat de coach koos (bestaande oefeningen in Leren).
  - **Nog in te stellen** (geheimen in Supabase → Edge Functions): `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
    (en eventueel `STRIPE_CONNECT_WEBHOOK_SECRET`), `WHEREBY_API_KEY`. Stripe-webhook naar `.../functions/v1/stripe-webhook` met
    `checkout.session.completed`, `checkout.session.async_payment_succeeded` en `account.updated`. Zonder deze sleutels werken
    aanmelden, screenen, kennismaken boeken en lessen plannen al wel; betalen en het leslokaal geven dan een nette melding.
- **Community** (`/community`, tegel op het ouderscherm; alleen ouders): ouders kiezen eerst het land (Spanje, Nederland, Duitsland, Engeland; kolom `gids_berichten.land`), daarna het onderwerp (tegels), en stellen elkaar vragen per onderwerp
  (Papieren, Verhuizen, Wonen, School, Zorg, Geld en belasting, Auto, Taal, Overig) en antwoorden erop (`gids_berichten`).
  Staat los van de Verhuisgids: elke stap linkt naar zijn onderwerp (`src/lib/community.ts`), dus de checklist kan veranderen
  zonder dat vragen zoekraken. Meldingen alleen voor wat je volgt: je eigen vraag volg je automatisch, andere vragen met
  "🔕 Volgen" (`gids_volgers`). Een nieuw antwoord van een ander gezin geeft een bolletje op de Community-tegel en een kaart op
  het ouderscherm (`community_nieuwe_antwoorden`); na openen is het gezien (`markeer_vragen_gezien`). Geen pushberichten. Wie de vraag stelde, kan hem op "✅ Opgelost" zetten (`zet_vraag_opgelost`):
  daarna kan niemand meer antwoorden, de antwoorden blijven leesbaar en het gezin kan hem weer openen.
  Andere gezinnen zien geen naam ("Een gezin" / "Jullie"). Bij het plaatsen haalt de database
  telefoonnummers, e-mailadressen, links en de namen van het eigen gezin uit de tekst. Eén melding verbergt een bericht meteen;
  het gezin mag één keer terugzetten, daarna beslist de beheerder (beheer-app). Berichten worden vertaald naar de taal van de
  lezer via `vertaal-tips` (parameter `onderwerp`), met "Toon origineel".
- **Partners van NestMundo** (`/bedrijven`, tegel "Gestor, advocaat, accountant" op het ouderscherm; alleen ouders; mobile first;
  laatste lijst ook zonder internet): per land en regio een paar betaalde partners die NestMundo zelf kiest (gestor, advocaat,
  accountant), meestal één per soort per regio. Alleen de beheerder voegt ze toe, past ze aan of zet ze uit (beheer-app, tab
  "Partners"); gezinnen kunnen niets toevoegen, aanraden of melden en er is geen ranglijst. Elke partner staat er met het label
  "Betaalde partner". Per partner: korte tekst per taal (geschreven door de beheerder), talen, bellen, mailen, website en route.
  Er gaat niets van het gezin naar de partner; het gezin neemt zelf contact op. Een partner is zichtbaar zolang hij actief is en
  "betaald tot" niet voorbij is. Stappen in de Verhuisgids linken naar de passende soort (`src/lib/bedrijven.ts`).
  Database: `partners` (migratie `20261213010000_partners.sql`). De oude open gids met aanbevelingen van gezinnen
  (`gids_bedrijven`, `gids_aanbevelingen`, migratie `20261211100000_aanbevolen_bedrijven.sql`) staat nog in de database maar
  wordt niet meer gebruikt.
- **Gezin opheffen** (Beheer → Gezin, alleen de hoofdouder): na het overtypen van de gezinsnaam verwijdert serverfunctie
  `gezin-opheffen` alle bestanden (tekeningen, voorlezen, plekfoto's, supportfoto's), het gezin met alles wat eraan hangt en de
  inlogs van de gezinsleden (niet als iemand ook coach, beheerder of lid van een ander gezin is). Openbare plekken op de kaart
  blijven staan zonder gezin. Kan niet zolang er een taalles gepland staat of nog met een coach wordt afgerekend.
- **Familie en vrienden** (voorheen "Opa en oma"; ouders: `/opa-oma`, tegel op het ouderscherm, mobile first): opa en oma, maar ook
  een oom, tante, peetoom of vriend van de familie, met een eigen naam en plaatje (intern rol `grandparent`). Ouders zetten per persoon en per kind aan wat mag
  (alles staat eerst uit): **📞 bellen** en/of **⭐ zien wat het kind leert en iets sturen**, plus hoeveel extra speeltijd opa en oma
  samen per dag mogen geven (standaard tot 10 min, `child_settings.opa_oma_speeltijd`). Werkt voor opa/oma met een account
  (startscherm opa/oma) én zonder account met een opa/oma-link (`/opa/<link>`, dezelfde link als bij Voorlezen; aan te maken op
  `/opa-oma` of bij Voorlezen). **Videobellen met een spelletje erbij**: het kind belt vanaf de tegel "Bel …" (of opa/oma
  belt het kind: "Oma belt!" over het hele scherm met een belletje); naast de video kiezen ze met een plaatje een spelletje
  (Vier in het Nest, Drie op een Tak, Paartjes Samen, Teken en Raad, Zeezoeker, Hokjespik, Dam in het Nest, Koningsjacht vanaf 6 jaar)
  en spelen ieder op het eigen scherm. Regels in `supabase/functions/_shared/samen/` (`paar.ts`, `dam.ts`, `schaak.ts`, `teken.ts`, `BEL_REGELS`);
  Teken en Raad is samen (geen winnaar). Op de telefoon en een staande tablet staan video en spel samen in beeld zonder scrollen. Video via Whereby Embedded
  (Europees, geen opnames, geen chat), serverfunctie `opa-oma` (scheidsrechter met de spelregels van Samen spelen; geen
  klassement). **5 uur video per gezin per maand** zit in het abonnement (`video_tegoed`); daarna gaat het gesprek door met
  alleen geluid (de camera mag dan niet meer). De beltijd telt alleen als allebei aan de lijn zijn. Niet opgenomen na 45 seconden =
  gemist. Ouders zien wie wanneer belde en hoe lang (niet wat er gezegd is). **Zien wat ze leren**: per kleinkind de vakken van deze
  week met het aantal rondjes en sterren, en de stickers; geen antwoorden of fouten. **Iets sturen**: 👍 ❤️ ⭐ 🤗 of extra speeltijd
  (+5/+10/+15 binnen wat de ouders toestaan). Het kind ziet het als kaart op het startscherm en hoort het voorgelezen.
  Tabellen `opa_oma_toegang`, `gesprekken`, `opa_oma_groeten`. Geheim: `WHEREBY_API_KEY` (dezelfde als voor het leslokaal).
- **Hulp en vragen**: supporttickets, beantwoord vanuit het beheer.

Privacy: alleen het e-mailadres van ouders is verplicht. Van kinderen bewaren we een naam of bijnaam,
een plaatje en optioneel het geboortejaar. Geen locatie.

## Hoe het in elkaar zit

- `src/` – de webapp (React + Vite).
- `supabase/migrations/` – de database. Wordt automatisch toegepast op Supabase zodra een wijziging op `main` komt.
- `supabase/functions/` – serverfuncties: `child-login` (inloggen met plaatjescode), `samenspelen` (online spellen), `voorlees-gast` (inspreken met een link) en `youtube-lookup`
  (kanaal opzoeken). Ook automatisch uitgerold vanaf `main`.

## Taalpakketten (meer talen)

Alle teksten van één taal staan in één taalpakket: `src/taal/nl.json`, `es.json`, `en.json`. De code kent alleen vaste
sleutels (`woord.hond`, `kassa.appel`, `woordzoeker.dieren.hond`, `kleur.rood`, `plaatje.vis`), zie `src/lib/taalpakket.ts`.
Op pakketten: de woordjes, het winkeltje, de woordzoeker, Pixelnest, klokkijken (`klok.*`, ook hoe je een tijd zegt:
per stuk van het uur een zinnetje met invulplekken, zie `src/pages/kind/klok/tijd.ts`), de zinnen voor ouders (`zin.*`;
uitspraak, tips en uitleg staan in het pakket van wie leest: uitspraakhulp is er voor Nederlandse en Duitse lezers; een zin die
per lezer anders moet, zoals "Somos alemanes", staat als `zin.<id>.lezer.<taal>` in het pakket van de doeltaal) en de knoppen en uitleg van de spelletjes
(`spel.*`, `app.samen.*`). Een tekst met invulplekken gebruikt `vertaaldMet("sleutel", { a: … })`.
Datums en tijden volgen de taal van wie leest: gebruik `toLocaleDateString(datumTaal())`, nooit een vaste `"nl-NL"`.
Ook op pakketten: het verhuisverhaal (`verhaal.*`, de opbouw staat in `src/lib/verhuisverhaal.ts`), taalnamen
(`taal.<code>`, ook voor talen zonder eigen pakket, via `taalnaam()`), Oma/Opa (`karakter.*`) en de voorleesstem
(veld `stem` van het pakket). Ook alle schermteksten (knoppen, uitleg, meldingen, leerstof) staan in de pakketten, onder `ui.<scherm>.*`, en komen
via `ui("sleutel")` of `uiv("sleutel", { n })` (met invulplekken) uit het pakket van wie leest (nu Nederlands; om te zetten
met `zetLeesTaal`). Spelletjes die al drie talen hadden gebruiken `tekstenPerTaal("spel.<naam>", [...])`.
Regel voor nieuw werk: geen zichtbare tekst vast in de code, altijd een sleutel in `src/taal/nl.json` (en de andere talen).

**Taalcontrole** (beheer, admin.nestmundo.com): taalcontroleurs beoordelen per taal elke tekst en de opname van de stem.
Bij "niet goed" kan de controleur de tekst verbeteren (komt meteen in het taalpakket; de oude tekst staat in `taalcontrole_historie`)
en/of opgeven hoe het moet klinken (`stem_uitspraak.spreektekst`, alleen voor de stem). Elke afkeuring verhoogt `stem_uitspraak.versie`,
waardoor de functie `stem` een nieuwe opname maakt. Nieuwe of gewijzigde teksten staan vanzelf weer bij "te doen".
Zie migratie `20261213120000_taalcontrole.sql` en functie `taalcontroleur` (account maken voor een controleur).

- **Database**: tabel `taalpakketten` (migratie `20261212100000_taalpakketten.sql`). Lezen mag iedereen, wijzigen alleen
  de beheerder. Elke wijziging krijgt vanzelf een nieuwe `versie`; de app haalt bij het opstarten alleen nieuwere pakketten op
  en bewaart ze op het toestel, dus alles werkt ook zonder internet. De database wint van de ingebouwde tekst.
- **Nieuwe taal**: een rij toevoegen met `taal` (bijv. `pt`), `naam`, `naam_nl`, `vlag`, `stem` (bijv. `pt-PT`) en de
  `teksten` met dezelfde sleutels. De taal staat dan meteen in de keuzes bij Talen. Ontbrekende teksten vallen terug op
  Engels en daarna Nederlands; bij de woordjes overhoort de app alleen woorden die echt vertaald zijn.
- **Nieuwe sleutels in de app**: toevoegen in `src/taal/*.json` en daarna
  `node scripts/taalpakketten/naar-sql.mjs > supabase/migrations/<tijd>_taalpakketten_bijwerken.sql`.
  Nieuwe sleutels komen erbij; verbeteringen die al in de database staan blijven staan.

## Duitse versie (Duits naar Spaans)

Voor Duitse gezinnen die naar Spanje verhuizen (vooral Mallorca en de Canarische Eilanden). Kies bij de keuzehulp Deutsch als
taal en Spaans als leertaal: alle schermen, de ouderkant, de leerstof-uitleg en de verhuisgids zijn dan in het Duits; de
Spaanse leerstof is dezelfde als voor Nederlandse gezinnen.
- **Zinnen voor ouders**: uitspraakhulp geschreven zoals een Duitser leest (`MU-tschas GRA-thjas`), en zinnen die bij Duitsers
  passen ("Somos alemanes", overmaken naar Duitsland).
- **Verhuisgids**: zonder gekozen route begint een Duitstalig gezin op Duitsland naar Spanje (`standaardRoute()`). Stappen kunnen
  per vertrekland een eigen tekst of bron hebben (`perVan`), bijv. het S1-formulier via de Krankenkasse en het Duitse rijbewijs.
  Eigen stappen bij vertrek uit Duitsland: school, auto, Krankenkasse, Familienkasse, contracten, Abmeldung, Rentenversicherung,
  online toegang (ELSTER, Online-Ausweis), post nasturen, belasting over het vertrekjaar, Duits bijhouden en paspoort vanuit het buitenland.
- **Nog niet in het Duits**: het Verhaal van vandaag (ingesproken in het Nederlands) en de schoolvakken Aardrijkskunde en
  Geschiedenis (volgen de Nederlandse leerlijn).

## Menselijke stemmen (ElevenLabs)
Voorlezen in Leren, de spelletjes, tekenen en het verhuisverhaal gaat via `spreek()` in `src/lib/stem.ts`:
1. De serverfunctie `stem` laat een zin één keer inspreken door ElevenLabs (model Eleven v4; Daantje voor Nederlands
   en Engels, Lydia voor Spaans) en bewaart de mp3 in de openbare bucket `stemmen`. Daarna hoort elk gezin dezelfde opname,
   dus elke zin kost maar één keer tegoed.
2. Lukt dat niet (geen internet, daglimiet, geen sleutel), dan de stem van het toestel.
3. **Vooraf opnemen**: nieuwe vaste teksten (bijv. nieuwe lesvragen) kan de beheerder alvast laten inspreken met
   `node scripts/stemmen-vooraf.mjs <sleutel-begin> [--zonder=a1,a2,a3] [--droog]` (tijdelijke beheersleutel in kop `x-stem-vooraf`;
   alleen de SHA-256 staat met een einddatum in tabel `stem_vooraf`). Alleen teksten uit de taalpakketten; wat al is opgenomen kost niets. `--droog` telt eerst de tekens.
   Nieuwe teksten in de database zetten zonder SQL: `node scripts/taalpakket-import.mjs <sleutel-begin>` (functie
   `taalpakket-import`, zelfde tijdelijke beheersleutel; de database wint). Node: zet `NODE_USE_ENV_PROXY=1` achter een proxy.

Privacy: een zin met de naam van een gezinslid gaat nooit naar ElevenLabs; die leest het toestel zelf voor. Naar ElevenLabs
gaat alleen de zin, zonder gebruiker of gezin. Beluisterde opnames blijven op het toestel bewaard, zodat ze ook offline klinken.

Stemmen per karakter staan in `supabase/functions/stem/index.ts` (`STEMMEN`). Nesto spreekt met Daantje (NL, EN) en
Lydia (ES); Mila, Teo, Lina, Oma Rosa en Opa Max houden in alle drie de talen hun eigen stem. Kiko blaft alleen en heeft geen stem.
De voorleesboekjes (met meelezende woorden) gebruiken nog de stem van het toestel of een opname van opa en oma.

## Instellingen

| Waar | Naam | Waarde |
| --- | --- | --- |
| Vercel (omgevingsvariabele) | `VITE_SUPABASE_URL` | `https://pnudjevqmhnqdcarcuor.supabase.co` |
| Vercel (omgevingsvariabele) | `VITE_SUPABASE_PUBLISHABLE_KEY` | de publishable key (openbaar) |
| Supabase, Edge Functions, Secrets | `YOUTUBE_API_KEY` | sleutel van de YouTube Data API (optioneel; zonder sleutel plakken ouders de kanaal-link met `/channel/UC…`) |
| Supabase, Edge Functions, Secrets | `DEEPL_API_KEY` | sleutel van DeepL API Pro (aanbevolen: dan bewaart DeepL de teksten niet; een Free-sleutel eindigt op `:fx` en werkt ook). Zonder sleutel blijven tips onvertaald. |
| Supabase, Edge Functions, Secrets | `GSC_OAUTH_CLIENT_ID` en `GSC_OAUTH_CLIENT_SECRET` | OAuth-client (Webapplicatie) uit Google Cloud, voor de knop "Koppel met Google" bij de zoekstatistieken in het beheer. Doorverwijs-URI: `https://pnudjevqmhnqdcarcuor.supabase.co/functions/v1/search-console`. Gaat voor op het serviceaccount hieronder. |
| Supabase, Edge Functions, Secrets | `GSC_SERVICE_ACCOUNT` | de hele JSON-sleutel van een Google-serviceaccount dat in Search Console (www.nestmundo.com) als gebruiker met beperkte rechten is toegevoegd. Voor de zoekstatistieken in het beheer. Optioneel `GSC_SITE` (standaard `https://www.nestmundo.com/`). |
| Supabase, Edge Functions, Secrets | `ALLOWED_ORIGINS` | `https://app.nestmundo.com` (optioneel, dit is de standaard) |
| Supabase, Edge Functions, Secrets | `ELEVENLABS_API_KEY` | sleutel van ElevenLabs (Developers → API Keys, rechten *Text to Speech* en *Voices* lezen; zet er een maandlimiet op). Zonder sleutel leest het toestel zelf voor. |
| Supabase, Edge Functions, Secrets | `STEM_DAGLIMIET` | hoeveel tekens per dag de app hooguit nieuw laat inspreken (optioneel, standaard 100000) |

## Lokaal draaien

```bash
npm install
npm run dev
```

## Versienummers
Onderaan het ouderscherm en in Beheer staat "Nestmundo · versie N · Zoek naar updates" en het nummer per onderdeel.
Bij elke wijziging die live gaat: in `src/version.ts` `APP_VERSIE` met 1 ophogen, plus het nummer van elk onderdeel dat veranderd is.
Bij het bouwen komt dit in `/version.json`. De app kijkt bij openen en bij terugkomen (hooguit eens per 10 minuten) of er een hoger
nummer is en herlaadt dan één keer via `?v=<nummer>`, zodat een telefoon niet de oude pagina uit zijn geheugen pakt.
