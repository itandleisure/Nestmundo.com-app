// Verhuisgids: emigratie-checklist voor ouders, per land van vertrek en land van bestemming.
// De inhoud staat hier in de app; in de database bewaren we alleen per gezin de route, de vertrekdatum en wat bezig/klaar is.
// Regels veranderen: pas GECONTROLEERD aan als je de lijst nakijkt, en verwijs altijd naar de officiële bron.
// Een stap-id nooit hergebruiken voor iets anders (oude vinkjes blijven anders hangen).
//
// Een land toevoegen:
// 1. Zet het in LANDEN (naam, taal, vlag).
// 2. Schrijf stappen met naar: ["XX"] (aankomst daar) en eventueel van: ["XX"] (vertrek daaruit). Begin de id met de landcode.
// 3. Zet het onderwerp van nieuwe stappen in PER_STAP in src/lib/community.ts.
// Stappen zonder van/naar gelden voor elke route. In teksten wordt {naar}, {van} en {taal} ingevuld.

export const GECONTROLEERD = "december 2026";

export type Land = "NL" | "ES" | "IT";
export type Vertrekland = Land | "anders";
export const LANDEN: Record<Land, { naam: string; taal: string; vlag: string }> = {
  NL: { naam: "Nederland", taal: "Nederlands", vlag: "🇳🇱" },
  ES: { naam: "Spanje", taal: "Spaans", vlag: "🇪🇸" },
  IT: { naam: "Italië", taal: "Italiaans", vlag: "🇮🇹" },
};
export const BESTEMMINGEN = Object.keys(LANDEN) as Land[];
export const VERTREKLANDEN: Vertrekland[] = [...BESTEMMINGEN, "anders"];
export const landNaam = (l: Vertrekland) => (l === "anders" ? "een ander land" : LANDEN[l].naam);
export const landVlag = (l: Vertrekland) => (l === "anders" ? "🌍" : LANDEN[l].vlag);
export type Route = { van: Vertrekland; naar: Land };
export const STANDAARD_ROUTE: Route = { van: "NL", naar: "ES" };

export type Fase = "voor" | "aankomst" | "later";
const FASES_BASIS: { id: Fase; label: string; uitleg: string }[] = [
  { id: "voor", label: "Voor vertrek", uitleg: "Het half jaar voordat jullie gaan." },
  { id: "aankomst", label: "Eerste maanden", uitleg: "De eerste drie maanden in {naar}." },
  { id: "later", label: "Jaar 1-2", uitleg: "Als jullie er eenmaal wonen." },
];

export type Stap = {
  id: string;
  fase: Fase;
  // Alleen bij vertrek uit deze landen / aankomst in deze landen. Leeg = altijd.
  van?: Vertrekland[];
  naar?: Land[];
  titel: string;
  kort: string;
  uitleg: string;
  // Praktische tip van ouders die het zelf deden; komt opvallend in beeld.
  tip?: string;
  // Handige externe rekenhulp of tool bij de tip.
  hulp?: { naam: string; url: string };
  // Dagen ten opzichte van de vertrekdatum (negatief = ervoor). Bepaalt volgorde en "Binnenkort".
  dag: number;
  bron?: { naam: string; url: string };
  // Link naar een onderdeel van de app zelf.
  app?: { label: string; pad: string };
};

const ALLE_STAPPEN: Stap[] = [
  // ---------------- Voor vertrek ----------------
  {
    id: "id-geldig", van: ["NL"], fase: "voor", dag: -180, titel: "Paspoorten en ID-kaarten verlengen",
    kort: "Van iedereen, ook als ze nog even geldig zijn",
    uitleg: "Voor bijna alles in {naar} heb je een geldig paspoort of ID-kaart nodig. Verlengen vanuit het buitenland kan alleen via de ambassade of een consulaat, of door ervoor terug naar Nederland te gaan. Daar zit je vaak lang op te wachten.",
    tip: "Verleng ze nu al, ook als ze pas over een of twee jaar verlopen. Dan zijn jullie meteen weer lang klaar: 10 jaar voor volwassenen, 5 jaar voor kinderen. Doe het hele gezin op dezelfde dag. Dan verlopen ze op vaste momenten (die van de kinderen na 5 jaar, die van jullie na 10) en hoef je niet steeds voor één persoon apart terug.",
    bron: { naam: "rijksoverheid.nl", url: "https://www.rijksoverheid.nl/onderwerpen/paspoort-en-identiteitskaart" },
  },
  {
    id: "school-kiezen", naar: ["ES"], fase: "voor", dag: -180, titel: "School kiezen en aanmelden",
    kort: "Openbare, concertada, internationale of tweetalige school",
    uitleg: "Aanmelden voor openbare scholen gaat per regio (comunidad autónoma) en heeft vaste periodes, vaak in het voorjaar. Vraag de school welke papieren ze nodig hebben (meestal empadronamiento en vaccinatieboekje).",
    tip: "Anders dan in Nederland en veel andere landen kies je in Spanje niet zomaar elke school. Je kind wordt meestal ingedeeld bij een school in de buurt van jullie adres. Vaak is dat prima, maar wil je een andere school, bijvoorbeeld omdat die beter bekendstaat of handiger ligt, dan regel je dat niet bij de school zelf. Dat gaat via het onderwijskantoor van de provincie (Delegación de Educación) in de provinciehoofdstad. Woon je in de provincie Málaga, dan is dat in de stad Málaga. Begin hier dus op tijd mee.",
    bron: { naam: "educacionfpydeportes.gob.es", url: "https://www.educacionfpydeportes.gob.es/" },
  },
  {
    id: "spaans-kinderen", naar: ["ES"], fase: "voor", dag: -180, titel: "Kinderen alvast Spaans laten oefenen",
    kort: "Zet de leertaal op Spaans",
    uitleg: "Kies bij elk kind in Beheer Spaans als taal die het leert. Dan oefent het met woordjes, klokkijken en het winkeltje alvast in het Spaans.",
    app: { label: "Naar Beheer", pad: "/beheer" },
  },
  {
    id: "nie", naar: ["ES"], fase: "voor", dag: -180, titel: "NIE-nummer aanvragen",
    kort: "Zo vroeg mogelijk, het kost weinig",
    uitleg: "Het NIE is je Spaanse identificatienummer, een soort BSN. Vraag het aan bij het Spaanse consulaat in {van}, of na aankomst bij de politie (Extranjería).",
    tip: "Vraag het NIE zo vroeg mogelijk aan. Dat kan altijd, het kost een klein bedrag en het verplicht je tot niets. Zonder dit nummer kun je in Spanje vaak geen bankrekening openen, geen telefoonabonnement afsluiten en geen gas, water en licht aanvragen. Twijfel je nog tussen landen? Dan kun je ook in meerdere landen alvast zo'n nummer aanvragen.",
    bron: { naam: "Spaanse politie (sede)", url: "https://sede.policia.gob.es/portalCiudadano/_es/tramites_extranjeria_tramite_certificadoregistro_ciudadanoue.php" },
  },
  {
    id: "akten", van: ["NL"], fase: "voor", dag: -120, titel: "Gezinspapieren regelen",
    kort: "Geboorte- en huwelijksakten, meertalig",
    uitleg: "Instanties in {naar} vragen vaak om bewijs dat jullie een gezin zijn, bijvoorbeeld bij de inschrijving bij de gemeente, school en zorg. Vraag bij je gemeente een meertalig uittreksel van de geboorteakten van de kinderen en, als jullie getrouwd zijn, van de huwelijksakte. Zo'n uittreksel is in meerdere talen leesbaar, dan hoef je meestal niets te laten vertalen.",
    tip: "Hebben jullie kinderen maar zijn jullie niet getrouwd? In Nederland is dat allemaal prima geregeld, maar in het buitenland is het minder gewoon en moet je vaak meer uitleggen en bewijzen. Sommige ouders trouwen daarom vlak voor vertrek nog even simpel op het gemeentehuis, puur voor de formaliteit. Met een (meertalige) huwelijksakte gaan inschrijven bij de gemeente en andere zaken een stuk makkelijker.",
    bron: { naam: "rijksoverheid.nl", url: "https://www.rijksoverheid.nl/" },
  },
  {
    id: "zorg-regelen", naar: ["ES"], fase: "voor", dag: -90, titel: "Zorgverzekering in Spanje regelen",
    kort: "Begin 3 maanden van tevoren",
    uitleg: "Ga je in Spanje werken, dan val je meestal onder de Spaanse Seguridad Social. Anders heb je een private verzekering nodig (ook voor de inschrijving als EU-burger). Met een pensioen of uitkering uit een ander EU-land loopt het vaak via formulier S1 (vanuit Nederland via het CAK).",
    bron: { naam: "hetcak.nl", url: "https://hetcak.nl/zorgverzekering-buitenland/pensioen-uitkering/emigreren" },
  },
  {
    id: "verhuizer", fase: "voor", dag: -90, titel: "Verhuizer boeken",
    kort: "Vraag 3 offertes en vergelijk",
    uitleg: "Je kunt een verhuizer uit je eigen woonplaats nemen, of een lokale verhuizer in {naar}. Vraag wat er wel en niet verzekerd is, hoe lang het transport duurt en welke diensten ze bieden.",
    tip: "Verhuizers hebben vaak meerdere pakketten. Laat je alles doen, dan is dat het duurst. Pak je zelf de dozen goed in en doe je veel voorwerk, dan zijn zij minder tijd kwijt en betaal je vooral nog het vervoer. Vraag andere gezinnen met welke verhuizer ze goede ervaringen hebben en wat het kostte.",
  },
  {
    id: "opruimen", fase: "voor", dag: -120, titel: "Opruimen: wat gaat er mee?",
    kort: "Verkopen of weggeven is vaak goedkoper dan meenemen",
    uitleg: "Loop het huis door en kijk per spullen wat je in {naar} echt nodig hebt. Hoe minder er mee gaat, hoe goedkoper de verhuizing.",
    tip: "Reken het even uit: vervoeren kost vaak meer dan verkopen of weggeven en daar opnieuw kopen. En denk aan de plek waar je gaat wonen. Een bakfiets meenemen naar een bergachtige streek? Daar heb je niks aan.",
  },
  {
    id: "huisdieren", fase: "voor", dag: -60, titel: "Huisdieren klaarmaken voor de reis",
    kort: "Chip, EU-dierenpaspoort en rabiësprik",
    uitleg: "Honden, katten en fretten hebben een chip, een EU-dierenpaspoort en een geldige rabiësvaccinatie nodig. De prik moet minstens 21 dagen voor vertrek gezet zijn.",
    bron: { naam: "nvwa.nl", url: "https://www.nvwa.nl/" },
  },
  {
    id: "leerplicht", van: ["NL"], fase: "voor", dag: -30, titel: "Kinderen afmelden bij school",
    kort: "School geeft het door aan de leerplichtambtenaar",
    uitleg: "Meld de kinderen af bij hun Nederlandse school en vraag een onderwijskundig rapport of uitschrijvingsbewijs. Handig voor de nieuwe school.",
    tip: "Gaan jullie maar een tijdje weg, bijvoorbeeld een paar maanden? Ook dan meld je het. Leg de leerplichtambtenaar uit naar welk land je gaat, voor hoe lang en dat je kind daar naar school gaat. Hoe soepel dat gaat, verschilt per gemeente en per ambtenaar. Neem dus op tijd contact op en zorg dat je het op papier hebt.",
    bron: { naam: "rijksoverheid.nl", url: "https://www.rijksoverheid.nl/onderwerpen/leerplicht" },
  },
  {
    id: "svb", van: ["NL"], fase: "voor", dag: -30, titel: "Kinderbijslag: verhuizing doorgeven aan de SVB",
    kort: "Ook bij pensioen of AOW",
    uitleg: "Geef je vertrek op tijd door. Of je kinderbijslag houdt, hangt af van waar je werkt en verzekerd bent. De SVB rekent dat voor je uit.",
    bron: { naam: "svb.nl", url: "https://www.svb.nl/" },
  },
  {
    id: "toeslagen", van: ["NL"], fase: "voor", dag: -30, titel: "Toeslagen stopzetten",
    kort: "Zorg-, huur- en kinderopvangtoeslag, kindgebonden budget",
    uitleg: "Na vertrek heb je meestal geen recht meer op Nederlandse toeslagen. Zet ze per je vertrekdatum stop, dan hoef je later niets terug te betalen.",
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/buitenland/content/emigreren-checklist" },
  },
  {
    id: "zorg-stoppen", van: ["NL"], fase: "voor", dag: -30, titel: "Nederlandse zorgverzekering stoppen",
    kort: "Per datum van uitschrijving",
    uitleg: "Je zorgverzekeraar stopt de verzekering als je je uitschrijft. Zorg dat de verzekering in {naar} dan al loopt, zodat je geen dag onverzekerd bent.",
    bron: { naam: "hetcak.nl", url: "https://hetcak.nl/zorgverzekering-buitenland/pensioen-uitkering/emigreren" },
  },
  {
    id: "auto-nl", van: ["NL"], fase: "voor", dag: -30, titel: "Auto: meenemen of verkopen",
    kort: "Bij meenemen later uitschrijven bij de RDW",
    uitleg: "Neem je de auto mee, dan schrijf je hem in {naar} in en meld je hem in Nederland af (export). Vraag ook je verzekeraar hoe lang je met Nederlands kenteken gedekt bent.",
    tip: "Exporteer je de auto, dan krijg je afhankelijk van het type auto misschien een deel van de BPM terug van de Belastingdienst. Dat kan zomaar een flink bedrag zijn, waardoor het juist interessant wordt om de auto zelf mee te nemen en in {naar} te laten inschrijven. Reken het vooraf uit. De volgorde: eerst de auto bij de RDW op 'export' zetten, dan de BPM terugvragen bij de Belastingdienst, en de auto binnen 13 weken in {naar} laten registreren. Het papierwerk moet precies kloppen, anders word je teruggestuurd. Laat je hierbij helpen door een expert, zoals een fiscalist.",
    hulp: { naam: "Rekenhulp BPM-teruggave bij export (vwe.nl)", url: "https://vwe.nl/bpm-calculator-export/" },
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/bpm/content/teruggaaf-bpm-export-gebruikt-motorrijtuig" },
  },
  {
    id: "abonnementen", fase: "voor", dag: -30, titel: "Abonnementen opzeggen",
    kort: "Energie, internet, telefoon, sport, kranten",
    uitleg: "Let op opzegtermijnen. Houd je oude telefoonnummer aan als je dat nodig hebt voor bank of inlogcodes per sms.",
  },
  {
    id: "medisch", fase: "voor", dag: -30, titel: "Medische papieren verzamelen",
    kort: "Vaccinatieboekjes, recepten, dossier",
    uitleg: "Vraag bij de huisarts, tandarts en kinderarts een samenvatting van het dossier. Neem vaccinatieboekjes mee: de nieuwe school en kinderarts vragen erom.",
  },
  {
    id: "digid", van: ["NL"], fase: "voor", dag: -14, titel: "DigiD houden",
    kort: "Ook vanuit het buitenland nodig",
    uitleg: "Met DigiD regel je later je Nederlandse belasting, pensioen en kinderbijslag. Zorg dat de DigiD app werkt voordat je vertrekt.",
    bron: { naam: "digid.nl", url: "https://www.digid.nl/" },
  },
  {
    id: "uitschrijven", van: ["NL"], fase: "voor", dag: -5, titel: "Uitschrijven bij de gemeente",
    kort: "Kort voor vertrek, vraag je gemeente naar de termijn",
    uitleg: "Meld bij je gemeente dat je naar het buitenland verhuist. Bewaar het bewijs van uitschrijving: verschillende instanties vragen erom.",
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/buitenland/content/emigreren-checklist" },
  },

  // ---------------- Eerste maanden ----------------
  {
    id: "empadronamiento", naar: ["ES"], fase: "aankomst", dag: 7, titel: "Inschrijven bij de gemeente (empadronamiento)",
    kort: "Bij het ayuntamiento van je woonplaats",
    uitleg: "Met je huurcontract of koopakte en paspoort schrijf je het hele gezin in. Het bewijs (certificado de empadronamiento) heb je nodig voor school, zorg en de auto.",
  },
  {
    id: "bank-es", naar: ["ES"], fase: "aankomst", dag: 14, titel: "Spaanse bankrekening openen",
    kort: "Meestal met NIE en paspoort",
    uitleg: "Veel Spaanse rekeningen (huur, school, nutsvoorzieningen) worden automatisch afgeschreven van een Spaanse rekening.",
    tip: "Ben je nog geen resident, dan betaal je bij veel Spaanse banken maandkosten voor de rekening. Zodra je resident bent, laat je de rekening omzetten naar een residentenrekening en vallen die kosten meestal weg. Lever je bewijs van inschrijving dus meteen in bij de bank.",
  },
  {
    id: "school-start", naar: ["ES"], fase: "aankomst", dag: 14, titel: "School: inschrijving afronden",
    kort: "Uniform, boeken, overblijven (comedor)",
    uitleg: "Lever de laatste papieren in en vraag naar boekenlijst, uniform, comedor en buitenschoolse activiteiten.",
  },
  {
    id: "buurt", fase: "aankomst", dag: 14, titel: "De buurt leren kennen",
    kort: "Speeltuinen, zwembaden, parken",
    uitleg: "Bekijk wat andere gezinnen in de buurt aanraden en zet je eigen favorieten erbij.",
    app: { label: "Naar Uitjes", pad: "/uitjes" },
  },
  {
    id: "registro-ue", naar: ["ES"], fase: "aankomst", dag: 30, titel: "Registreren als EU-burger",
    kort: "Certificado de registro, binnen 3 maanden",
    uitleg: "Blijf je langer dan 3 maanden, dan schrijf je je in bij de Oficina de Extranjería of de politie. Maak snel een afspraak: die zijn vaak weken vol. Je hebt onder meer paspoort, formulier EX-18, betaalde leges en bewijs van werk of voldoende inkomen en zorgverzekering nodig.",
    bron: { naam: "Spaanse politie (sede)", url: "https://sede.policia.gob.es/portalCiudadano/_es/tramites_extranjeria_tramite_certificadoregistro_ciudadanoue.php" },
  },
  {
    id: "zorg-es", naar: ["ES"], fase: "aankomst", dag: 30, titel: "Zorgkaart en huisarts regelen",
    kort: "Tarjeta sanitaria bij het centro de salud",
    uitleg: "Met je inschrijving bij de Seguridad Social (of je private polis) meld je het gezin aan bij het centro de salud in je wijk. Daar krijg je een huisarts en een kinderarts (pediatra).",
    bron: { naam: "seg-social.es", url: "https://www.seg-social.es/" },
  },
  {
    id: "auto-es", naar: ["ES"], fase: "aankomst", dag: 30, titel: "Auto inschrijven in Spanje",
    kort: "Binnen 30 dagen na aankomst",
    uitleg: "Als inwoner mag je niet lang met een buitenlands kenteken rijden. Je hebt onder meer NIE en empadronamiento nodig. De belasting hangt af van de CO2-uitstoot. Een gestoría kan dit voor je doen.",
    bron: { naam: "agenciatributaria.gob.es", url: "https://sede.agenciatributaria.gob.es/Sede/en_gb/vehiculos-embarcaciones/importar-vehiculo/importar-vehiculo/circular-vehiculo-matricula-extranjera.html" },
  },
  {
    id: "adres-nl", van: ["NL"], fase: "aankomst", dag: 30, titel: "Nieuw adres doorgeven in Nederland",
    kort: "SVB, Belastingdienst, pensioenfonds, bank",
    uitleg: "De gemeente geeft je nieuwe adres niet aan iedereen door. Controleer zelf of post van Nederlandse instanties op het goede adres komt.",
  },
  {
    id: "verzekeringen", naar: ["ES"], fase: "aankomst", dag: 45, titel: "Verzekeringen in Spanje afsluiten",
    kort: "Woning, aansprakelijkheid, auto",
    uitleg: "Verzekeringen uit {van} dekken vaak niet meer als je in het buitenland woont. Vergelijk Spaanse polissen.",
    tip: "Een Spaanse autoverzekering betaal je meestal in één keer voor het hele jaar. Afhankelijk van dekking en eigen risico ben je zo een paar honderd euro kwijt (vaak 300 tot 600 euro), maar dan ben je ook een jaar klaar. Houd er rekening mee en zet de verlengdatum in je agenda. Neem je een hypotheek? Dan bieden banken vaak korting op de rente als je er een levensverzekering en een inboedelverzekering bij afsluit. Reken even na of die korting opweegt tegen wat de verzekeringen kosten.",
  },
  {
    id: "hypotheek", naar: ["ES"], fase: "later", dag: 90, titel: "Huis kopen: hypotheek regelen",
    kort: "Als jullie in Spanje een huis willen kopen",
    uitleg: "Een Spaanse hypotheek kun je zelf aanvragen bij een bank of via een hypotheekadviseur (bróker). Banken zoals CaixaBank en Bankinter hebben er een eigen online portaal voor. Laat het koopcontract altijd nakijken, bijvoorbeeld door een notaris of advocaat.",
    tip: "Ben je nog geen inwoner van Spanje, dan leent een Spaanse bank vaak maximaal zo'n 70% van de woningwaarde: de rest moet je zelf inbrengen, plus de koopkosten. Bij een hypotheek moet je meestal ook klant worden bij die bank, omdat de maandlasten van die rekening afgaan. Vraag ook naar korting op de rente als je er verzekeringen bij afsluit, en reken na of dat loont.",
  },
  {
    id: "gestoria", naar: ["ES"], fase: "voor", dag: -90, titel: "Een gestor, fiscalist of notaris zoeken",
    kort: "Hulp bij papierwerk en belasting",
    uitleg: "Een gestor (gestoría) helpt met Spaanse formulieren, inschrijvingen en de auto. Een fiscalist met belasting in twee landen, een notaris bij het kopen van een huis. Vraag andere gezinnen wie ze kunnen aanraden.",
    tip: "Schakel ze vroeg in. In Spanje, en in veel andere landen, is veel bureaucratie en moeten documenten precies goed zijn. Klopt er iets niet, dan word je teruggestuurd en begin je opnieuw. Een goede gestor bespaart je veel tijd en gedoe.",
  },

  // ---------------- Jaar 1-2 ----------------
  {
    id: "m-formulier", van: ["NL"], fase: "later", dag: 120, titel: "Nederlandse aangifte over het vertrekjaar",
    kort: "Het M-formulier",
    uitleg: "Over het jaar dat je emigreert doe je in Nederland aangifte met het M-formulier (migratie). Je krijgt het vaak vanzelf; anders vraag je het aan.",
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/buitenland/content/emigreren-checklist" },
  },
  {
    id: "nederlands-bijhouden", van: ["NL"], fase: "later", dag: 120, titel: "Nederlands laten bijhouden",
    kort: "Gewoon hier in Nestmundo",
    uitleg: "Op school in {naar} gaat de nieuwe taal snel, maar het Nederlands kan wegzakken. Zet in Beheer bij je kind de taal die het leert op Nederlands: dan oefent het met woordjes, klokkijken en het winkeltje in het Nederlands en verdient het daarmee speeltijd. Wissel gerust af met de nieuwe taal. Zo blijft terugkeren of studeren in Nederland later open.",
    tip: "Wil je er ook les bij? Lessen Nederlandse Taal en Cultuur (NTC) op een NTC-school of online zijn een mooie aanvulling.",
    app: { label: "Leertaal kiezen in Beheer", pad: "/beheer" },
    bron: { naam: "stichtingnob.nl (NTC)", url: "https://www.stichtingnob.nl/" },
  },
  {
    id: "school-evaluatie", fase: "later", dag: 180, titel: "Hoe gaat het op school?",
    kort: "Gesprek met de juf of meester",
    uitleg: "Vraag na een paar maanden hoe het gaat met de taal en de vriendjes. Loopt het {taal} nog niet lekker? Een taalcoach of taalmaatje kan helpen.",
    app: { label: "Leertaal kiezen in Beheer", pad: "/beheer" },
  },
  {
    id: "renta", naar: ["ES"], fase: "later", dag: 365, titel: "Spaanse belastingaangifte (renta)",
    kort: "Ieder voorjaar, meestal april tot eind juni",
    uitleg: "Ben je fiscaal inwoner van Spanje, dan doe je daar jaarlijks aangifte over je wereldinkomen. Bezit in het buitenland boven bepaalde bedragen meld je apart. Laat je hierover adviseren.",
    bron: { naam: "agenciatributaria.gob.es", url: "https://sede.agenciatributaria.gob.es/" },
  },
  {
    id: "rijbewijs", naar: ["ES"], fase: "later", dag: 365, titel: "Rijbewijs: verlengen in Spanje",
    kort: "Als je Nederlandse rijbewijs verloopt",
    uitleg: "Een rijbewijs uit een EU-land, zoals het Nederlandse, blijft in Spanje geldig. Woon je er, dan verleng of wissel je het in Spanje bij de DGT, zonder nieuw examen. Dat kan lang duren: begin op tijd.",
    bron: { naam: "nederlandwereldwijd.nl", url: "https://www.nederlandwereldwijd.nl/rijbewijs-buitenland/verlengen-spanje" },
  },
  {
    id: "paspoort-buitenland", van: ["NL"], fase: "later", dag: 365, titel: "Paspoort verlengen vanuit {naar}",
    kort: "Via de ambassade of een balie in Nederland",
    uitleg: "Kijk een half jaar voor het verloopt hoe je het paspoort of de ID-kaart verlengt. Voor kinderen moeten beide ouders toestemming geven.",
    tip: "Combineer het met een bezoek aan Nederland en doe het hele gezin tegelijk, dan lopen de datums weer gelijk.",
    bron: { naam: "nederlandwereldwijd.nl", url: "https://www.nederlandwereldwijd.nl/" },
  },
  // ================= Vertrek uit een ander land (algemeen) =================
  {
    id: "anders-id-geldig", van: ["anders", "ES", "IT"], fase: "voor", dag: -180, titel: "Paspoorten en ID-kaarten nakijken",
    kort: "Verleng ze nu, ook als ze nog even geldig zijn",
    uitleg: "Voor bijna alles in {naar} heb je een geldig paspoort of ID-kaart nodig. Verlengen vanuit het buitenland gaat via een ambassade of consulaat van je eigen land en duurt vaak lang.",
    tip: "Doe het hele gezin op dezelfde dag, dan verlopen ze op vaste momenten en hoef je niet steeds voor één persoon apart.",
  },
  {
    id: "anders-akten", van: ["anders", "ES", "IT"], fase: "voor", dag: -120, titel: "Gezinspapieren regelen",
    kort: "Geboorte- en huwelijksakten, liefst meertalig",
    uitleg: "Instanties in {naar} vragen vaak om bewijs dat jullie een gezin zijn, bijvoorbeeld bij de inschrijving bij de gemeente, school en zorg. Binnen de EU kun je bij je gemeente vaak een meertalig uittreksel krijgen, dan hoef je niets te laten vertalen. Anders heb je soms een beëdigde vertaling en een apostille nodig.",
  },
  {
    id: "anders-afmelden", van: ["anders"], fase: "voor", dag: -14, titel: "Afmelden bij gemeente, school en zorg",
    kort: "Vraag wat er in je huidige land nodig is",
    uitleg: "In de meeste landen meld je je vertrek bij de gemeente, schrijf je de kinderen uit op school en stop je de zorgverzekering per vertrekdatum. Zorg dat de verzekering in {naar} dan al loopt. Vraag van alles een bewijs: instanties in {naar} vragen er soms om.",
  },
  {
    id: "anders-belasting", van: ["anders"], fase: "later", dag: 120, titel: "Belasting over het vertrekjaar",
    kort: "Vaak nog één aangifte in je oude land",
    uitleg: "Over het jaar waarin je verhuist doe je vaak nog aangifte in je oude land, en vanaf dan in {naar}. Laat je adviseren door iemand die beide landen kent.",
  },

  // ================= Vertrek uit Spanje =================
  {
    id: "es-school-baja", van: ["ES"], fase: "voor", dag: -30, titel: "Kinderen afmelden bij de Spaanse school",
    kort: "Vraag een bewijs van de gevolgde klassen",
    uitleg: "Meld de kinderen af bij de school en vraag een verklaring van de gevolgde schooljaren en cijfers (certificado de escolaridad of historial académico). De nieuwe school in {naar} gebruikt dat om de juiste klas te kiezen.",
  },
  {
    id: "es-auto-uit", van: ["ES"], fase: "voor", dag: -30, titel: "Auto: meenemen of verkopen",
    kort: "Meenemen = in {naar} inschrijven en in Spanje afmelden",
    uitleg: "Neem je de auto mee, dan schrijf je hem in {naar} in en meld je hem daarna bij de DGT af voor export (baja por exportación). Vraag je verzekeraar hoe lang je met een Spaans kenteken gedekt bent. Een gestoría kan het papierwerk doen.",
    bron: { naam: "dgt.es", url: "https://www.dgt.es/" },
  },
  {
    id: "es-hacienda", van: ["ES"], fase: "voor", dag: -14, titel: "Vertrek doorgeven aan de Spaanse belastingdienst",
    kort: "Nieuw adres en vertrekdatum aan Hacienda",
    uitleg: "Geef je nieuwe adres in het buitenland door aan de Agencia Tributaria, meestal met formulier 030. Over het jaar van vertrek doe je in Spanje vaak nog aangifte (renta). Of je nog fiscaal inwoner bent, hangt af van hoeveel dagen je in Spanje was. Laat je daarover adviseren.",
    bron: { naam: "agenciatributaria.gob.es", url: "https://sede.agenciatributaria.gob.es/" },
  },
  {
    id: "es-suministros", van: ["ES"], fase: "voor", dag: -14, titel: "Gas, water, licht en internet opzeggen",
    kort: "Ook de automatische afschrijvingen van je bank",
    uitleg: "Zeg de contracten op per je vertrekdatum en laat de meterstanden opnemen. Houd je Spaanse rekening nog even aan voor de laatste afschrijvingen en een eventuele borg van de huur.",
  },
  {
    id: "es-padron-baja", van: ["ES"], fase: "voor", dag: -5, titel: "Uitschrijven bij het ayuntamiento",
    kort: "Baja del padrón bij vertrek naar het buitenland",
    uitleg: "Meld bij het ayuntamiento dat je naar het buitenland verhuist. Spanjaarden regelen dit via de inschrijving bij het Spaanse consulaat in het nieuwe land; die geeft het door aan de gemeente. Bewaar het bewijs: instanties in {naar} vragen er soms om.",
    bron: { naam: "exteriores.gob.es", url: "https://www.exteriores.gob.es/" },
  },

  // ================= Vertrek uit Italië =================
  {
    id: "it-scuola-uit", van: ["IT"], fase: "voor", dag: -30, titel: "Kinderen afmelden bij de Italiaanse school",
    kort: "Vraag een nulla osta en de pagella",
    uitleg: "Meld de kinderen af bij de school en vraag een verklaring (nulla osta) en het laatste rapport (pagella). De nieuwe school in {naar} gebruikt dat om de juiste klas te kiezen.",
  },
  {
    id: "it-aire", van: ["IT"], fase: "voor", dag: -5, titel: "Uitschrijven bij de comune of inschrijven bij AIRE",
    kort: "Italianen via het consulaat, anderen bij de comune",
    uitleg: "Heb je de Italiaanse nationaliteit, dan schrijf je je binnen 90 dagen na aankomst in bij AIRE (Italianen in het buitenland) via het Italiaanse consulaat in {naar}; de comune schrijft je dan uit. Heb je een andere nationaliteit, dan meld je je vertrek bij de anagrafe van de comune.",
    bron: { naam: "esteri.it", url: "https://www.esteri.it/" },
  },

  // ================= Aankomst in Italië =================
  {
    id: "it-taal-kinderen", naar: ["IT"], fase: "voor", dag: -180, titel: "Kinderen laten wennen aan het Italiaans",
    kort: "Liedjes, boekjes en een taalcoach",
    uitleg: "Italiaans zit nog niet in de leerspellen van Nestmundo. Begin met Italiaanse liedjes, prentenboeken en tekenfilms, en kijk of een taalcoach past. Hoe meer de kinderen al herkennen, hoe makkelijker de eerste schooldagen gaan.",
    app: { label: "Naar Taalcoaches", pad: "/taalcoaches" },
  },
  {
    id: "it-codice-fiscale", naar: ["IT"], fase: "voor", dag: -150, titel: "Codice fiscale aanvragen",
    kort: "Het Italiaanse belastingnummer, voor iedereen in het gezin",
    uitleg: "De codice fiscale is je Italiaanse persoonsnummer voor belasting, een soort BSN. Je hebt hem nodig voor huur, bank, telefoon, school en zorg. Als EU-burger vraag je hem aan bij een kantoor van de Agenzia delle Entrate (formulier AA4/8). Vanuit het buitenland kan het soms via het Italiaanse consulaat in {van}: kijk op de site van dat consulaat.",
    tip: "Vraag hem voor het hele gezin aan, ook voor de kinderen. Zonder codice fiscale lukt online inschrijven bij school niet.",
    bron: { naam: "esteri.it (codice fiscale)", url: "https://www.esteri.it/it/servizi-consolari-e-visti/italiani-all-estero/codice_fiscale/" },
  },
  {
    id: "it-scuola", naar: ["IT"], fase: "voor", dag: -120, titel: "School kiezen en aanmelden",
    kort: "Inschrijven kan het hele jaar door",
    uitleg: "In Italië zijn kinderen van 6 tot 16 leerplichtig. Kinderen die uit het buitenland komen, kun je op elk moment van het schooljaar inschrijven, meestal in de klas die past bij hun leeftijd. Voor het begin van een nieuw schooljaar gaat aanmelden bij openbare scholen online, in de winter ervoor. Neem het laatste rapport en de vaccinatiegegevens mee.",
    bron: { naam: "mim.gov.it (ministerie van onderwijs)", url: "https://www.mim.gov.it/" },
  },
  {
    id: "it-zorg-regelen", naar: ["IT"], fase: "voor", dag: -90, titel: "Zorgverzekering voor Italië regelen",
    kort: "Nodig voor de inschrijving als inwoner",
    uitleg: "Ga je in Italië werken, dan val je onder de openbare zorg (SSN). Werk je er niet, dan moet je voor de inschrijving bij de comune laten zien dat je verzekerd bent en genoeg inkomen hebt. Met een pensioen of uitkering uit een ander EU-land loopt het vaak via formulier S1 (vanuit Nederland via het CAK).",
  },
  {
    id: "it-hulp", naar: ["IT"], fase: "voor", dag: -90, titel: "Een commercialista of patronato zoeken",
    kort: "Hulp bij papierwerk en belasting",
    uitleg: "Een commercialista helpt met belasting, een patronato of CAF met formulieren en uitkeringen (vaak gratis of goedkoop). Voor het kopen van een huis heb je een notaio nodig. Vraag andere gezinnen wie ze aanraden.",
  },
  {
    id: "it-residenza", naar: ["IT"], fase: "aankomst", dag: 7, titel: "Inschrijven bij de comune (residenza)",
    kort: "Verplicht als je langer dan 3 maanden blijft",
    uitleg: "Schrijf het gezin in bij de anagrafe van de comune waar jullie wonen. Neem paspoorten, codice fiscale, huurcontract of koopakte, gezinspapieren en bewijs van werk of van genoeg inkomen en een zorgverzekering mee. Vaak komt de gemeentepolitie (vigili) daarna langs om te kijken of je echt op dat adres woont.",
    tip: "Je krijgt eerst een bewijs dat je de inschrijving hebt aangevraagd, en pas na de controle het echte bewijs (attestazione di soggiorno). Bewaar allebei.",
    bron: { naam: "Polizia di Stato", url: "https://www.poliziadistato.it/" },
  },
  {
    id: "it-banca", naar: ["IT"], fase: "aankomst", dag: 14, titel: "Italiaanse bankrekening openen",
    kort: "Met codice fiscale en paspoort",
    uitleg: "Huur, school, energie en belasting gaan in Italië vaak via een Italiaanse rekening (conto corrente). Vergelijk de maandkosten: die verschillen flink per bank.",
  },
  {
    id: "it-ssn", naar: ["IT"], fase: "aankomst", dag: 30, titel: "Inschrijven bij de zorg (SSN) en huisarts kiezen",
    kort: "Bij de ASL, met je bewijs van inschrijving",
    uitleg: "Met je inschrijving bij de comune meld je het gezin aan bij de ASL in je regio. Daar kies je een huisarts (medico di base) en voor de kinderen een kinderarts (pediatra di libera scelta). Iedereen krijgt een tessera sanitaria.",
    bron: { naam: "salute.gov.it", url: "https://www.salute.gov.it/" },
  },
  {
    id: "it-auto", naar: ["IT"], fase: "aankomst", dag: 60, titel: "Auto inschrijven in Italië",
    kort: "Binnen 3 maanden na je inschrijving als inwoner",
    uitleg: "Ben je inwoner van Italië, dan mag je na drie maanden niet meer rijden in je eigen auto met een buitenlands kenteken. De boetes zijn hoog. Je laat de auto inschrijven via de Motorizzazione of een autobureau (agenzia pratiche auto). Neem je de auto niet mee, dan is verkopen vaak makkelijker.",
    bron: { naam: "aci.it", url: "https://www.aci.it/" },
  },
  {
    id: "it-buurt-taal", naar: ["IT"], fase: "aankomst", dag: 30, titel: "Italiaans voor jezelf",
    kort: "Cursus bij de comune of een CPIA",
    uitleg: "Veel gemeenten en de CPIA (scholen voor volwassenen) geven goedkope Italiaanse les. Handig voor gesprekken op school en bij de dokter.",
  },
  {
    id: "it-tasse", naar: ["IT"], fase: "later", dag: 365, titel: "Italiaanse belastingaangifte",
    kort: "Elk jaar, met hulp van een CAF of commercialista",
    uitleg: "Ben je fiscaal inwoner van Italië, dan doe je daar elk jaar aangifte over je inkomen uit de hele wereld (modello 730 of Redditi). Bezit in het buitenland meld je apart. Laat je adviseren door iemand die beide landen kent.",
    bron: { naam: "agenziaentrate.gov.it", url: "https://www.agenziaentrate.gov.it/" },
  },
  {
    id: "it-rijbewijs", naar: ["IT"], fase: "later", dag: 365, titel: "Rijbewijs: verlengen in Italië",
    kort: "Als je EU-rijbewijs verloopt",
    uitleg: "Een rijbewijs uit een EU-land blijft in Italië geldig. Woon je er en verloopt het, dan verleng je het in Italië, zonder nieuw examen. Daar hoort een korte medische keuring bij.",
  },

  // ================= Aankomst in Nederland =================
  {
    id: "nl-taal-kinderen", naar: ["NL"], fase: "voor", dag: -180, titel: "Kinderen alvast Nederlands laten oefenen",
    kort: "Zet de leertaal op Nederlands",
    uitleg: "Kies bij elk kind in Beheer Nederlands als taal die het leert. Dan oefent het met woordjes, klokkijken en het winkeltje alvast in het Nederlands.",
    app: { label: "Naar Beheer", pad: "/beheer" },
  },
  {
    id: "nl-school", naar: ["NL"], fase: "voor", dag: -90, titel: "School kiezen en aanmelden",
    kort: "Je kiest zelf een school; vanaf 5 jaar leerplichtig",
    uitleg: "In Nederland kies je zelf een basisschool en meld je je kind daar aan. Kinderen mogen vanaf 4 jaar naar school en zijn vanaf 5 jaar leerplichtig. In sommige steden gaat aanmelden centraal, met vaste data: vraag het de gemeente. Voor kinderen die nog geen Nederlands spreken, zijn er vaak taalklassen (nieuwkomersonderwijs).",
    bron: { naam: "rijksoverheid.nl (leerplicht)", url: "https://www.rijksoverheid.nl/onderwerpen/leerplicht" },
  },
  {
    id: "nl-inschrijven", naar: ["NL"], fase: "aankomst", dag: 3, titel: "Inschrijven bij de gemeente en BSN krijgen",
    kort: "Binnen 5 dagen na aankomst, maak vooraf een afspraak",
    uitleg: "Blijf je langer dan 4 maanden, dan schrijf je het gezin binnen 5 dagen na aankomst persoonlijk in bij de gemeente waar jullie wonen. Neem paspoorten, je huurcontract of koopakte en gezinspapieren mee (geboorte- en huwelijksakten, soms met apostille of vertaling). Bij de inschrijving krijgt iedereen een burgerservicenummer (BSN).",
    tip: "Maak de afspraak al voor je aankomt: de wachttijden kunnen lang zijn. Zonder BSN kun je geen zorgverzekering, bankrekening of DigiD regelen.",
    bron: { naam: "nederlandwereldwijd.nl", url: "https://www.nederlandwereldwijd.nl/wonen-werken/basisregistratie-personen/inschrijven-in-de-brp/wanneer-moet-ik-me-inschrijven-bij-een-nederlandse-gemeente" },
  },
  {
    id: "nl-zorgverzekering", naar: ["NL"], fase: "aankomst", dag: 14, titel: "Zorgverzekering afsluiten",
    kort: "Verplicht; kinderen tot 18 zijn gratis meeverzekerd",
    uitleg: "Woon of werk je in Nederland, dan ben je verplicht een basisverzekering af te sluiten. Doe je dat binnen 4 maanden, dan loopt hij terug tot de dag van aankomst. Kinderen tot 18 jaar verzeker je gratis mee op de polis van een ouder.",
    bron: { naam: "rijksoverheid.nl (zorgverzekering)", url: "https://www.rijksoverheid.nl/onderwerpen/zorgverzekering" },
  },
  {
    id: "nl-bank", naar: ["NL"], fase: "aankomst", dag: 14, titel: "Nederlandse bankrekening openen",
    kort: "Met paspoort en BSN",
    uitleg: "Huur, zorgverzekering en toeslagen gaan in Nederland meestal via een Nederlandse rekening. In winkels betaal je bijna overal met je pinpas.",
  },
  {
    id: "nl-digid", naar: ["NL"], fase: "aankomst", dag: 21, titel: "DigiD aanvragen",
    kort: "Inloggen bij de overheid",
    uitleg: "Met DigiD regel je online je belasting, toeslagen, kinderbijslag en zaken bij de gemeente. Je vraagt het aan op digid.nl met je BSN; de activeringscode komt per post.",
    bron: { naam: "digid.nl", url: "https://www.digid.nl/" },
  },
  {
    id: "nl-huisarts", naar: ["NL"], fase: "aankomst", dag: 21, titel: "Huisarts, tandarts en consultatiebureau",
    kort: "Inschrijven bij een huisarts in je buurt",
    uitleg: "In Nederland ga je bij ziekte eerst naar de huisarts; die verwijst door naar het ziekenhuis. Schrijf het gezin in bij een huisarts en tandarts dicht bij huis. Voor kinderen tot 18 is er gratis jeugdgezondheidszorg (consultatiebureau en schoolarts) voor groei, ontwikkeling en vaccinaties.",
  },
  {
    id: "nl-kinderbijslag", naar: ["NL"], fase: "aankomst", dag: 30, titel: "Kinderbijslag aanvragen bij de SVB",
    kort: "Per kwartaal, voor kinderen tot 18",
    uitleg: "Woon of werk je in Nederland, dan heb je meestal recht op kinderbijslag. Vraag het aan bij de SVB met je DigiD.",
    bron: { naam: "svb.nl", url: "https://www.svb.nl/" },
  },
  {
    id: "nl-toeslagen", naar: ["NL"], fase: "aankomst", dag: 30, titel: "Toeslagen nakijken",
    kort: "Zorg-, huur- en kinderopvangtoeslag, kindgebonden budget",
    uitleg: "Afhankelijk van je inkomen kun je toeslagen krijgen. Kijk met de proefberekening van Dienst Toeslagen wat bij jullie past en vraag het aan met DigiD.",
    bron: { naam: "belastingdienst.nl (toeslagen)", url: "https://www.belastingdienst.nl/" },
  },
  {
    id: "nl-auto", naar: ["NL"], fase: "aankomst", dag: 30, titel: "Auto inschrijven in Nederland",
    kort: "Keuring bij de RDW en BPM betalen",
    uitleg: "Neem je je auto mee, dan laat je hem keuren en registreren bij de RDW en doe je aangifte BPM bij de Belastingdienst. Als inwoner mag je niet lang met een buitenlands kenteken rijden. Reken de BPM vooraf uit: soms is verkopen voordeliger.",
    bron: { naam: "rdw.nl", url: "https://www.rdw.nl/" },
  },
  {
    id: "nl-aangifte", naar: ["NL"], fase: "later", dag: 120, titel: "Belastingaangifte over het jaar van aankomst",
    kort: "Het M-formulier",
    uitleg: "Over het jaar dat je naar Nederland verhuist doe je aangifte met het M-formulier (migratie). Vanaf het jaar erna gaat het met de gewone aangifte. Mogelijk moet je in je vorige land ook nog aangifte doen.",
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/" },
  },
  {
    id: "nl-rijbewijs", naar: ["NL"], fase: "later", dag: 365, titel: "Rijbewijs: verlengen in Nederland",
    kort: "Als je EU-rijbewijs verloopt",
    uitleg: "Een rijbewijs uit een EU-land blijft in Nederland geldig. Verloopt het, dan vraag je een Nederlands rijbewijs aan bij je gemeente. Een rijbewijs van buiten de EU moet je vaak binnen een bepaalde tijd omwisselen: kijk bij de RDW.",
    bron: { naam: "rdw.nl", url: "https://www.rdw.nl/" },
  },
];

export type StapStatus = "bezig" | "klaar";
export type Voortgang = Record<string, StapStatus>;

function vulIn(t: string, r: Route) {
  const naar = LANDEN[r.naar];
  return t.replaceAll("{naar}", naar.naam).replaceAll("{taal}", naar.taal)
    .replaceAll("{van}", r.van === "anders" ? "je huidige land" : LANDEN[r.van].naam);
}

// De stappen die bij deze route horen, met de landnamen ingevuld.
export function stappenVoor(r: Route): Stap[] {
  return ALLE_STAPPEN
    .filter((s) => (!s.van || s.van.includes(r.van)) && (!s.naar || s.naar.includes(r.naar)))
    .map((s) => ({ ...s, titel: vulIn(s.titel, r), kort: vulIn(s.kort, r), uitleg: vulIn(s.uitleg, r), tip: s.tip && vulIn(s.tip, r) }));
}

export const fasesVoor = (r: Route) => FASES_BASIS.map((f) => ({ ...f, uitleg: vulIn(f.uitleg, r) }));

export function datumVanStap(vertrek: string | null, stap: Stap): Date | null {
  if (!vertrek) return null;
  const d = new Date(vertrek + "T12:00:00");
  d.setDate(d.getDate() + stap.dag);
  return d;
}

export const dagenTot = (d: Date) => Math.round((d.getTime() - Date.now()) / 86400000);

export function telling(v: Voortgang, stappen: Stap[]) {
  const ids = new Set(stappen.map((s) => s.id));
  let klaar = 0, bezig = 0;
  for (const [id, st] of Object.entries(v)) {
    if (!ids.has(id)) continue;
    if (st === "klaar") klaar++; else if (st === "bezig") bezig++;
  }
  return { klaar, bezig, totaal: stappen.length };
}

// In welke fase zit het gezin nu, op basis van de vertrekdatum?
export function huidigeFase(vertrek: string | null): Fase {
  if (!vertrek) return "voor";
  const dagen = dagenTot(new Date(vertrek + "T12:00:00"));
  if (dagen > 0) return "voor";
  return dagen > -100 ? "aankomst" : "later";
}
