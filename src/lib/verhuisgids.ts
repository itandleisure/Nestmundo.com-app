// Verhuisgids: emigratie-checklist Nederland -> Spanje voor ouders.
// De inhoud staat hier in de app; in de database bewaren we alleen per gezin de vertrekdatum en wat bezig/klaar is.
// Regels veranderen: pas GECONTROLEERD aan als je de lijst nakijkt, en verwijs altijd naar de officiële bron.
// Een stap-id nooit hergebruiken voor iets anders (oude vinkjes blijven anders hangen).

export const GECONTROLEERD = "december 2026";

export type Fase = "voor" | "aankomst" | "later";
export const FASES: { id: Fase; label: string; uitleg: string }[] = [
  { id: "voor", label: "Voor vertrek", uitleg: "Het half jaar voordat jullie gaan." },
  { id: "aankomst", label: "Eerste maanden", uitleg: "De eerste drie maanden in Spanje." },
  { id: "later", label: "Jaar 1-2", uitleg: "Als jullie er eenmaal wonen." },
];

export type Stap = {
  id: string;
  fase: Fase;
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

export const STAPPEN: Stap[] = [
  // ---------------- Voor vertrek ----------------
  {
    id: "id-geldig", fase: "voor", dag: -180, titel: "Paspoorten en ID-kaarten verlengen",
    kort: "Van iedereen, ook als ze nog even geldig zijn",
    uitleg: "Voor bijna alles in Spanje heb je een geldig paspoort of ID-kaart nodig. Verlengen vanuit Spanje kan alleen via de ambassade of een consulaat, of door ervoor terug naar Nederland te gaan. Daar zit je vaak lang op te wachten.",
    tip: "Verleng ze nu al, ook als ze pas over een of twee jaar verlopen. Dan zijn jullie meteen weer lang klaar: 10 jaar voor volwassenen, 5 jaar voor kinderen. Doe het hele gezin op dezelfde dag. Dan verlopen ze op vaste momenten (die van de kinderen na 5 jaar, die van jullie na 10) en hoef je niet steeds voor één persoon apart terug.",
    bron: { naam: "rijksoverheid.nl", url: "https://www.rijksoverheid.nl/onderwerpen/paspoort-en-identiteitskaart" },
  },
  {
    id: "school-kiezen", fase: "voor", dag: -180, titel: "School kiezen en aanmelden",
    kort: "Openbare, concertada, internationale of tweetalige school",
    uitleg: "Aanmelden voor openbare scholen gaat per regio (comunidad autónoma) en heeft vaste periodes, vaak in het voorjaar. Vraag de school welke papieren ze nodig hebben (meestal empadronamiento en vaccinatieboekje).",
    tip: "Anders dan in Nederland kies je in Spanje niet zomaar elke school. Je kind wordt meestal ingedeeld bij een school in de buurt van jullie adres. Vaak is dat prima, maar wil je een andere school, bijvoorbeeld omdat die beter bekendstaat of handiger ligt, dan regel je dat niet bij de school zelf. Dat gaat via het onderwijskantoor van de provincie (Delegación de Educación) in de provinciehoofdstad. Woon je in de provincie Málaga, dan is dat in de stad Málaga. Begin hier dus op tijd mee.",
    bron: { naam: "educacionfpydeportes.gob.es", url: "https://www.educacionfpydeportes.gob.es/" },
  },
  {
    id: "spaans-kinderen", fase: "voor", dag: -180, titel: "Kinderen alvast Spaans laten oefenen",
    kort: "Zet de leertaal op Spaans",
    uitleg: "Kies bij elk kind in Beheer Spaans als taal die het leert. Dan oefent het met woordjes, klokkijken en het winkeltje alvast in het Spaans.",
    app: { label: "Naar Beheer", pad: "/beheer" },
  },
  {
    id: "nie", fase: "voor", dag: -180, titel: "NIE-nummer aanvragen",
    kort: "Zo vroeg mogelijk, het kost weinig",
    uitleg: "Het NIE is je Spaanse identificatienummer, een soort BSN. Vraag het aan bij het Spaanse consulaat in Nederland, of na aankomst bij de politie (Extranjería).",
    tip: "Vraag het NIE zo vroeg mogelijk aan. Dat kan altijd, het kost een klein bedrag en het verplicht je tot niets. Zonder dit nummer kun je in Spanje vaak geen bankrekening openen, geen telefoonabonnement afsluiten en geen gas, water en licht aanvragen. Twijfel je nog tussen landen? Dan kun je ook in meerdere landen alvast zo'n nummer aanvragen.",
    bron: { naam: "Spaanse politie (sede)", url: "https://sede.policia.gob.es/portalCiudadano/_es/tramites_extranjeria_tramite_certificadoregistro_ciudadanoue.php" },
  },
  {
    id: "akten", fase: "voor", dag: -120, titel: "Gezinspapieren regelen",
    kort: "Geboorte- en huwelijksakten, meertalig",
    uitleg: "Spaanse instanties vragen vaak om bewijs dat jullie een gezin zijn, bijvoorbeeld bij de inschrijving bij de gemeente, school en zorg. Vraag bij je gemeente een meertalig uittreksel van de geboorteakten van de kinderen en, als jullie getrouwd zijn, van de huwelijksakte. Zo'n uittreksel is ook in het Spaans en Engels leesbaar, dan hoef je meestal niets te laten vertalen.",
    tip: "Hebben jullie kinderen maar zijn jullie niet getrouwd? In Nederland is dat allemaal prima geregeld, maar in het buitenland is het minder gewoon en moet je vaak meer uitleggen en bewijzen. Sommige ouders trouwen daarom vlak voor vertrek nog even simpel op het gemeentehuis, puur voor de formaliteit. Met een huwelijksakte (in het Spaans of Engels) gaan inschrijven bij de gemeente en andere zaken een stuk makkelijker.",
    bron: { naam: "rijksoverheid.nl", url: "https://www.rijksoverheid.nl/" },
  },
  {
    id: "zorg-regelen", fase: "voor", dag: -90, titel: "Zorgverzekering in Spanje regelen",
    kort: "Begin 3 maanden van tevoren",
    uitleg: "Ga je in Spanje werken, dan val je meestal onder de Spaanse Seguridad Social. Anders heb je een private verzekering nodig (ook voor de inschrijving als EU-burger). Met een Nederlands pensioen of uitkering loopt het via het CAK.",
    bron: { naam: "hetcak.nl", url: "https://hetcak.nl/zorgverzekering-buitenland/pensioen-uitkering/emigreren" },
  },
  {
    id: "verhuizer", fase: "voor", dag: -90, titel: "Verhuizer boeken",
    kort: "Vraag 3 offertes en vergelijk",
    uitleg: "Je kunt een verhuizer uit je eigen woonplaats nemen, of een lokale verhuizer in Spanje. Vraag wat er wel en niet verzekerd is, hoe lang het transport duurt en welke diensten ze bieden.",
    tip: "Verhuizers hebben vaak meerdere pakketten. Laat je alles doen, dan is dat het duurst. Pak je zelf de dozen goed in en doe je veel voorwerk, dan zijn zij minder tijd kwijt en betaal je vooral nog het vervoer. Vraag andere gezinnen met welke verhuizer ze goede ervaringen hebben en wat het kostte.",
  },
  {
    id: "opruimen", fase: "voor", dag: -120, titel: "Opruimen: wat gaat er mee?",
    kort: "Verkopen of weggeven is vaak goedkoper dan meenemen",
    uitleg: "Loop het huis door en kijk per spullen wat je in Spanje echt nodig hebt. Hoe minder er mee gaat, hoe goedkoper de verhuizing.",
    tip: "Reken het even uit: vervoeren kost vaak meer dan verkopen of weggeven en daar opnieuw kopen. En denk aan de plek waar je gaat wonen. Een bakfiets meenemen naar een bergachtige streek? Daar heb je niks aan.",
  },
  {
    id: "huisdieren", fase: "voor", dag: -60, titel: "Huisdieren klaarmaken voor de reis",
    kort: "Chip, EU-dierenpaspoort en rabiësprik",
    uitleg: "Honden, katten en fretten hebben een chip, een EU-dierenpaspoort en een geldige rabiësvaccinatie nodig. De prik moet minstens 21 dagen voor vertrek gezet zijn.",
    bron: { naam: "nvwa.nl", url: "https://www.nvwa.nl/" },
  },
  {
    id: "leerplicht", fase: "voor", dag: -30, titel: "Kinderen afmelden bij school",
    kort: "School geeft het door aan de leerplichtambtenaar",
    uitleg: "Meld de kinderen af bij hun Nederlandse school en vraag een onderwijskundig rapport of uitschrijvingsbewijs. Handig voor de nieuwe school.",
    tip: "Gaan jullie maar een tijdje weg, bijvoorbeeld een paar maanden? Ook dan meld je het. Leg de leerplichtambtenaar uit naar welk land je gaat, voor hoe lang en dat je kind daar naar school gaat. Hoe soepel dat gaat, verschilt per gemeente en per ambtenaar. Neem dus op tijd contact op en zorg dat je het op papier hebt.",
    bron: { naam: "rijksoverheid.nl", url: "https://www.rijksoverheid.nl/onderwerpen/leerplicht" },
  },
  {
    id: "svb", fase: "voor", dag: -30, titel: "Kinderbijslag: verhuizing doorgeven aan de SVB",
    kort: "Ook bij pensioen of AOW",
    uitleg: "Geef je vertrek op tijd door. Of je kinderbijslag houdt, hangt af van waar je werkt en verzekerd bent. De SVB rekent dat voor je uit.",
    bron: { naam: "svb.nl", url: "https://www.svb.nl/" },
  },
  {
    id: "toeslagen", fase: "voor", dag: -30, titel: "Toeslagen stopzetten",
    kort: "Zorg-, huur- en kinderopvangtoeslag, kindgebonden budget",
    uitleg: "Na vertrek heb je meestal geen recht meer op Nederlandse toeslagen. Zet ze per je vertrekdatum stop, dan hoef je later niets terug te betalen.",
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/buitenland/content/emigreren-checklist" },
  },
  {
    id: "zorg-stoppen", fase: "voor", dag: -30, titel: "Nederlandse zorgverzekering stoppen",
    kort: "Per datum van uitschrijving",
    uitleg: "Je zorgverzekeraar stopt de verzekering als je je uitschrijft. Zorg dat de Spaanse verzekering dan al loopt, zodat je geen dag onverzekerd bent.",
    bron: { naam: "hetcak.nl", url: "https://hetcak.nl/zorgverzekering-buitenland/pensioen-uitkering/emigreren" },
  },
  {
    id: "auto-nl", fase: "voor", dag: -30, titel: "Auto: meenemen of verkopen",
    kort: "Bij meenemen later uitschrijven bij de RDW",
    uitleg: "Neem je de auto mee, dan schrijf je hem in Spanje in en meld je hem in Nederland af (export). Vraag ook je verzekeraar hoe lang je met Nederlands kenteken gedekt bent.",
    tip: "Exporteer je de auto, dan krijg je afhankelijk van het type auto misschien een deel van de BPM terug van de Belastingdienst. Dat kan zomaar een flink bedrag zijn, waardoor het juist interessant wordt om de auto zelf mee te nemen en in Spanje te laten inschrijven. Reken het vooraf uit. De volgorde: eerst de auto bij de RDW op 'export' zetten, dan de BPM terugvragen bij de Belastingdienst, en de auto binnen 13 weken in Spanje laten registreren. Het papierwerk moet precies kloppen, anders word je teruggestuurd. Laat je hierbij helpen door een gestor of fiscalist.",
    hulp: { naam: "Rekenhulp BPM-teruggave bij export (vwe.nl)", url: "https://vwe.nl/bpm-calculator-export/" },
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/bpm/content/teruggaaf-bpm-export-gebruikt-motorrijtuig" },
  },
  {
    id: "abonnementen", fase: "voor", dag: -30, titel: "Abonnementen opzeggen",
    kort: "Energie, internet, telefoon, sport, kranten",
    uitleg: "Let op opzegtermijnen. Houd een Nederlands telefoonnummer aan als je dat nodig hebt voor bank of DigiD (sms-codes).",
  },
  {
    id: "medisch", fase: "voor", dag: -30, titel: "Medische papieren verzamelen",
    kort: "Vaccinatieboekjes, recepten, dossier",
    uitleg: "Vraag bij de huisarts, tandarts en het consultatiebureau een samenvatting van het dossier. Neem vaccinatieboekjes mee: de Spaanse school en kinderarts vragen erom.",
  },
  {
    id: "digid", fase: "voor", dag: -14, titel: "DigiD houden",
    kort: "Ook vanuit het buitenland nodig",
    uitleg: "Met DigiD regel je later je Nederlandse belasting, pensioen en kinderbijslag. Zorg dat de DigiD app werkt voordat je vertrekt.",
    bron: { naam: "digid.nl", url: "https://www.digid.nl/" },
  },
  {
    id: "uitschrijven", fase: "voor", dag: -5, titel: "Uitschrijven bij de gemeente",
    kort: "Kort voor vertrek, vraag je gemeente naar de termijn",
    uitleg: "Meld bij je gemeente dat je naar het buitenland verhuist. Bewaar het bewijs van uitschrijving: verschillende instanties vragen erom.",
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/buitenland/content/emigreren-checklist" },
  },

  // ---------------- Eerste maanden ----------------
  {
    id: "empadronamiento", fase: "aankomst", dag: 7, titel: "Inschrijven bij de gemeente (empadronamiento)",
    kort: "Bij het ayuntamiento van je woonplaats",
    uitleg: "Met je huurcontract of koopakte en paspoort schrijf je het hele gezin in. Het bewijs (certificado de empadronamiento) heb je nodig voor school, zorg en de auto.",
  },
  {
    id: "bank-es", fase: "aankomst", dag: 14, titel: "Spaanse bankrekening openen",
    kort: "Meestal met NIE en paspoort",
    uitleg: "Veel Spaanse rekeningen (huur, school, nutsvoorzieningen) worden automatisch afgeschreven van een Spaanse rekening.",
    tip: "Ben je nog geen resident, dan betaal je bij veel Spaanse banken maandkosten voor de rekening. Zodra je resident bent, laat je de rekening omzetten naar een residentenrekening en vallen die kosten meestal weg. Lever je bewijs van inschrijving dus meteen in bij de bank.",
  },
  {
    id: "school-start", fase: "aankomst", dag: 14, titel: "School: inschrijving afronden",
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
    id: "registro-ue", fase: "aankomst", dag: 30, titel: "Registreren als EU-burger",
    kort: "Certificado de registro, binnen 3 maanden",
    uitleg: "Blijf je langer dan 3 maanden, dan schrijf je je in bij de Oficina de Extranjería of de politie. Maak snel een afspraak: die zijn vaak weken vol. Je hebt onder meer paspoort, formulier EX-18, betaalde leges en bewijs van werk of voldoende inkomen en zorgverzekering nodig.",
    bron: { naam: "Spaanse politie (sede)", url: "https://sede.policia.gob.es/portalCiudadano/_es/tramites_extranjeria_tramite_certificadoregistro_ciudadanoue.php" },
  },
  {
    id: "zorg-es", fase: "aankomst", dag: 30, titel: "Zorgkaart en huisarts regelen",
    kort: "Tarjeta sanitaria bij het centro de salud",
    uitleg: "Met je inschrijving bij de Seguridad Social (of je private polis) meld je het gezin aan bij het centro de salud in je wijk. Daar krijg je een huisarts en een kinderarts (pediatra).",
    bron: { naam: "seg-social.es", url: "https://www.seg-social.es/" },
  },
  {
    id: "auto-es", fase: "aankomst", dag: 30, titel: "Auto inschrijven in Spanje",
    kort: "Binnen 30 dagen na aankomst",
    uitleg: "Als inwoner mag je niet lang met een buitenlands kenteken rijden. Je hebt onder meer NIE en empadronamiento nodig. De belasting hangt af van de CO2-uitstoot. Een gestoría kan dit voor je doen.",
    bron: { naam: "agenciatributaria.gob.es", url: "https://sede.agenciatributaria.gob.es/Sede/en_gb/vehiculos-embarcaciones/importar-vehiculo/importar-vehiculo/circular-vehiculo-matricula-extranjera.html" },
  },
  {
    id: "adres-nl", fase: "aankomst", dag: 30, titel: "Spaans adres doorgeven in Nederland",
    kort: "SVB, Belastingdienst, pensioenfonds, bank",
    uitleg: "De gemeente geeft je nieuwe adres niet aan iedereen door. Controleer zelf of post van Nederlandse instanties op het goede adres komt.",
  },
  {
    id: "verzekeringen", fase: "aankomst", dag: 45, titel: "Verzekeringen in Spanje afsluiten",
    kort: "Woning, aansprakelijkheid, auto",
    uitleg: "Nederlandse verzekeringen dekken vaak niet meer als je in het buitenland woont. Vergelijk Spaanse polissen.",
    tip: "Een Spaanse autoverzekering betaal je meestal in één keer voor het hele jaar. Afhankelijk van dekking en eigen risico ben je zo een paar honderd euro kwijt (vaak 300 tot 600 euro), maar dan ben je ook een jaar klaar. Houd er rekening mee en zet de verlengdatum in je agenda. Neem je een hypotheek? Dan bieden banken vaak korting op de rente als je er een levensverzekering en een inboedelverzekering bij afsluit. Reken even na of die korting opweegt tegen wat de verzekeringen kosten.",
  },
  {
    id: "hypotheek", fase: "later", dag: 90, titel: "Huis kopen: hypotheek regelen",
    kort: "Als jullie in Spanje een huis willen kopen",
    uitleg: "Een Spaanse hypotheek kun je zelf aanvragen bij een bank of via een hypotheekadviseur (bróker). Banken zoals CaixaBank en Bankinter hebben er een eigen online portaal voor. Laat het koopcontract altijd nakijken, bijvoorbeeld door een notaris of advocaat.",
    tip: "Kom je vanuit Nederland, dan leent een Spaanse bank vaak maximaal zo'n 70% van de woningwaarde: de rest moet je zelf inbrengen, plus de koopkosten. Bij een hypotheek moet je meestal ook klant worden bij die bank, omdat de maandlasten van die rekening afgaan. Vraag ook naar korting op de rente als je er verzekeringen bij afsluit, en reken na of dat loont.",
  },
  {
    id: "gestoria", fase: "voor", dag: -90, titel: "Een gestor, fiscalist of notaris zoeken",
    kort: "Hulp bij papierwerk en belasting",
    uitleg: "Een gestor (gestoría) helpt met Spaanse formulieren, inschrijvingen en de auto. Een fiscalist met belasting in twee landen, een notaris bij het kopen van een huis. Vraag andere gezinnen wie ze kunnen aanraden.",
    tip: "Schakel ze vroeg in. In Spanje, en in veel andere landen, is veel bureaucratie en moeten documenten precies goed zijn. Klopt er iets niet, dan word je teruggestuurd en begin je opnieuw. Een goede gestor bespaart je veel tijd en gedoe.",
  },

  // ---------------- Jaar 1-2 ----------------
  {
    id: "m-formulier", fase: "later", dag: 120, titel: "Nederlandse aangifte over het vertrekjaar",
    kort: "Het M-formulier",
    uitleg: "Over het jaar dat je emigreert doe je in Nederland aangifte met het M-formulier (migratie). Je krijgt het vaak vanzelf; anders vraag je het aan.",
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/buitenland/content/emigreren-checklist" },
  },
  {
    id: "nederlands-bijhouden", fase: "later", dag: 120, titel: "Nederlands laten bijhouden",
    kort: "Gewoon hier in Nestmundo",
    uitleg: "Op een Spaanse school gaat het Spaans snel, maar het Nederlands kan wegzakken. Zet in Beheer bij je kind de taal die het leert op Nederlands: dan oefent het met woordjes, klokkijken en het winkeltje in het Nederlands en verdient het daarmee speeltijd. Wissel gerust af met Spaans. Zo blijft terugkeren of studeren in Nederland later open.",
    tip: "Wil je er ook les bij? Lessen Nederlandse Taal en Cultuur (NTC) op een NTC-school of online zijn een mooie aanvulling.",
    app: { label: "Leertaal kiezen in Beheer", pad: "/beheer" },
    bron: { naam: "stichtingnob.nl (NTC)", url: "https://www.stichtingnob.nl/" },
  },
  {
    id: "school-evaluatie", fase: "later", dag: 180, titel: "Hoe gaat het op school?",
    kort: "Gesprek met de juf of meester",
    uitleg: "Vraag na een paar maanden hoe het gaat met de taal en de vriendjes. Loopt het Spaans nog niet lekker, laat je kind dan in Nestmundo extra Spaans oefenen. Ook een taalmaatje kan helpen.",
    app: { label: "Leertaal kiezen in Beheer", pad: "/beheer" },
  },
  {
    id: "renta", fase: "later", dag: 365, titel: "Spaanse belastingaangifte (renta)",
    kort: "Ieder voorjaar, meestal april tot eind juni",
    uitleg: "Ben je fiscaal inwoner van Spanje, dan doe je daar jaarlijks aangifte over je wereldinkomen. Bezit in het buitenland boven bepaalde bedragen meld je apart. Laat je hierover adviseren.",
    bron: { naam: "agenciatributaria.gob.es", url: "https://sede.agenciatributaria.gob.es/" },
  },
  {
    id: "rijbewijs", fase: "later", dag: 365, titel: "Rijbewijs: verlengen in Spanje",
    kort: "Als je Nederlandse rijbewijs verloopt",
    uitleg: "Een Nederlands rijbewijs blijft in Spanje geldig. Woon je er, dan verleng of wissel je het in Spanje bij de DGT, zonder nieuw examen. Dat kan lang duren: begin op tijd.",
    bron: { naam: "nederlandwereldwijd.nl", url: "https://www.nederlandwereldwijd.nl/rijbewijs-buitenland/verlengen-spanje" },
  },
  {
    id: "paspoort-buitenland", fase: "later", dag: 365, titel: "Paspoort verlengen vanuit Spanje",
    kort: "Via de ambassade of een balie in Nederland",
    uitleg: "Kijk een half jaar voor het verloopt hoe je het paspoort of de ID-kaart verlengt. Voor kinderen moeten beide ouders toestemming geven.",
    tip: "Combineer het met een bezoek aan Nederland en doe het hele gezin tegelijk, dan lopen de datums weer gelijk.",
    bron: { naam: "nederlandwereldwijd.nl", url: "https://www.nederlandwereldwijd.nl/" },
  },
];

export type StapStatus = "bezig" | "klaar";
export type Voortgang = Record<string, StapStatus>;

export function datumVanStap(vertrek: string | null, stap: Stap): Date | null {
  if (!vertrek) return null;
  const d = new Date(vertrek + "T12:00:00");
  d.setDate(d.getDate() + stap.dag);
  return d;
}

export const dagenTot = (d: Date) => Math.round((d.getTime() - Date.now()) / 86400000);

export function telling(v: Voortgang) {
  const ids = new Set(STAPPEN.map((s) => s.id));
  let klaar = 0, bezig = 0;
  for (const [id, st] of Object.entries(v)) {
    if (!ids.has(id)) continue;
    if (st === "klaar") klaar++; else if (st === "bezig") bezig++;
  }
  return { klaar, bezig, totaal: STAPPEN.length };
}

// In welke fase zit het gezin nu, op basis van de vertrekdatum?
export function huidigeFase(vertrek: string | null): Fase {
  if (!vertrek) return "voor";
  const dagen = dagenTot(new Date(vertrek + "T12:00:00"));
  if (dagen > 0) return "voor";
  return dagen > -100 ? "aankomst" : "later";
}
