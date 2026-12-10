// Verhuisverhaal voor kinderen: 18 hoofdstukken die opengaan naar de vertrekdatum uit de verhuisgids.
// Het verhaal bereidt kinderen voor op de verhuizing: wat er gaat gebeuren, wie en wat ze gaan missen,
// gevoelens, afscheid nemen en contact houden. Het is geen stampwerk en geeft geen speeltijd of sterren:
// een kind krijgt een stempel op zijn eigen verhaalpad.
//
// De inhoud staat hier; in de database staan alleen de keuzes en teksten van het kind (verhuisverhaal_antwoord).
// Een hoofdstuk-id nooit hergebruiken voor iets anders (oude antwoorden blijven anders hangen).
//
// Twee taalniveaus: "jong" (3-7 jaar, verteld door Teo, alles wordt voorgelezen) en "oud" (8-12 jaar, verteld door Mila).
// In teksten wordt ingevuld: {naam} {land} {van} {taal} {buur} {school} {juf} {hallo} {nachtjes}.

import type { AgeBand } from "./ageBands";
import type { Land, Vertrekland } from "./verhuisgids";
import { LANDEN } from "./verhuisgids";
import { spreek } from "./stem";

export type { Karakter as Figuur } from "../huisstijl/karakters";
import type { Karakter as Figuur } from "../huisstijl/karakters";

export interface Optie { id: string; emoji: string; label: string }

export type Opdracht =
  | { soort: "kies"; key: string; vraag: string; vraagOud?: string; opties: Optie[]; max?: number }
  | { soort: "gevoel"; vraag: string }
  // Schrijven kan vanaf 8 jaar. Jongere kinderen krijgen dan de vraag om het te tekenen.
  | { soort: "dagboek"; vraag: string; vraag1012?: string }
  | { soort: "teken"; vraag: string }
  | { soort: "dag"; vraag: string }
  | { soort: "route" }
  | { soort: "weetjes" }
  | { soort: "woordjes" }
  | { soort: "aftellen" }
  | { soort: "reisdag" };

export interface Hoofdstuk {
  id: string;
  titel: string;
  icoon: string;
  // Dagen ten opzichte van de vertrekdatum (negatief = ervoor). Bij een kortere aanloop komen ze dichter op elkaar.
  dag: number;
  // Wie vertelt (standaard Teo voor jong, Mila voor oud).
  wie?: { jong?: Figuur; oud?: Figuur };
  // Wie er nog meer in beeld staan (standaard gekozen bij de verteller, zie erbijVan).
  ook?: Figuur[];
  jong: string[];
  oud: string[];
  opdrachten: Opdracht[];
  ouder: {
    // Wat het hoofdstuk doet en hoe je je kind begeleidt (de vooraankondiging, de dag ervoor).
    vooraf: string;
    // Vragen voor aan tafel.
    praat: string[];
    link?: { label: string; pad: string };
  };
}

const GEVOEL_OPTIES: Optie[] = [
  { id: "blij", emoji: "😃", label: "blij" },
  { id: "verdrietig", emoji: "😢", label: "verdrietig" },
  { id: "spannend", emoji: "😬", label: "spannend" },
  { id: "boos", emoji: "😠", label: "boos" },
  { id: "rustig", emoji: "😌", label: "rustig" },
  { id: "weetniet", emoji: "🤔", label: "ik weet het niet" },
];
export const GEVOELENS = GEVOEL_OPTIES;

export const HOOFDSTUKKEN: Hoofdstuk[] = [
  {
    id: "groot", titel: "Er komt iets groots", icoon: "🗺️", dag: -180,
    jong: [
      "Hoi {naam}! Ik ben Teo. Weet je wat? Wij gaan verhuizen. Naar {land}!",
      "Verhuizen betekent: we gaan in een ander huis wonen. Ver weg, in een ander land.",
      "Papa, mama, Kiko en al mijn knuffels gaan mee. Jouw gezin gaat ook samen. Kijk maar waar het is.",
    ],
    oud: [
      "Hoi {naam}, ik ben Mila. Toen mijn ouders zeiden dat we naar {land} gingen verhuizen, moest ik even slikken.",
      "Emigreren heet dat: je gaat in een ander land wonen, niet voor een vakantie maar echt.",
      "In dit verhaal neem ik je mee, stap voor stap, tot we er zijn. Eerst: waar gaan we eigenlijk heen?",
    ],
    opdrachten: [{ soort: "route" }, { soort: "gevoel", vraag: "Hoe voel jij je als je aan de verhuizing denkt?" }],
    ouder: {
      vooraf: "Het verhaal begint. Teo of Mila vertelt dat ze gaan verhuizen en laat op een kaartje zien waar het nieuwe land ligt. Daarna kiest je kind hoe het zich voelt. Fijn als je er even bij zit: het is het eerste moment dat het echt over de verhuizing gaat.",
      praat: ["Weet je nog waar we heen gaan? Kun je het op de kaart aanwijzen?", "Wat denk jij dat er anders wordt?"],
    },
  },
  {
    id: "waarom", titel: "Waarom gaan we?", icoon: "🤔", dag: -170,
    jong: [
      "Ik vroeg aan papa en mama: waarom gaan we eigenlijk verhuizen?",
      "Ze vertelden het me. Grote mensen hebben daar goede redenen voor. Vraag het jouw papa en mama ook maar!",
    ],
    oud: [
      "Ik vond het eerst oneerlijk. Niemand had míj gevraagd of ik wilde verhuizen.",
      "Toen heb ik het gewoon aan mijn ouders gevraagd: waarom? Ze legden het uit, en ik mocht zeggen wat ik ervan vond.",
      "Wat denk jij? Waarom gaan jullie?",
    ],
    opdrachten: [
      { soort: "kies", key: "waarom", vraag: "Waarom gaan we, denk jij?", max: 3, opties: [
        { id: "werk", emoji: "💼", label: "werk van papa of mama" },
        { id: "zon", emoji: "☀️", label: "lekker weer" },
        { id: "avontuur", emoji: "🧭", label: "een avontuur" },
        { id: "familie", emoji: "👨‍👩‍👧", label: "dichter bij familie" },
        { id: "huis", emoji: "🏡", label: "een fijn huis" },
        { id: "weetniet", emoji: "❓", label: "weet ik niet" },
      ] },
      { soort: "dagboek", vraag: "Schrijf een vraag op die je aan papa of mama wilt stellen over de verhuizing.",
        vraag1012: "Wat vind jij er eerlijk gezegd van dat jullie gaan? Schrijf het op, alleen jij en je ouders lezen het." },
    ],
    ouder: {
      vooraf: "Morgen vraagt het verhaal waarom jullie verhuizen, en het kind wordt aangemoedigd het aan jullie te vragen. Bedenk alvast een uitleg die past bij de leeftijd. Kinderen hoeven het niet eens te zijn, maar willen wel gehoord worden.",
      praat: ["Waarom denk jij dat we gaan?", "Is er iets wat je ons nog nooit durfde te vragen over de verhuizing?"],
    },
  },
  {
    id: "nieuwland", titel: "Het nieuwe land", icoon: "☀️", dag: -160,
    jong: [
      "In {land} is veel net een beetje anders. Ander eten, andere woorden, ander weer.",
      "Maar er zijn ook dingen hetzelfde: spelen, lachen, een bed om in te slapen. Kijk eens wat ik ontdekte!",
    ],
    oud: [
      "Ik ben gaan opzoeken hoe het is in {land}. Sommige dingen zijn echt anders dan in {van}.",
      "Hier zijn een paar weetjes. Welke wist jij al?",
    ],
    opdrachten: [
      { soort: "weetjes" },
      { soort: "kies", key: "uitkijken", vraag: "Waar kijk jij naar uit?", max: 4, opties: [
        { id: "weer", emoji: "☀️", label: "het weer" },
        { id: "strand", emoji: "🏖️", label: "het strand" },
        { id: "kamer", emoji: "🛏️", label: "mijn nieuwe kamer" },
        { id: "eten", emoji: "🍽️", label: "ander eten" },
        { id: "vriendjes", emoji: "🧒", label: "nieuwe vriendjes" },
        { id: "taal", emoji: "🗣️", label: "een nieuwe taal" },
        { id: "dieren", emoji: "🦎", label: "andere dieren" },
        { id: "niks", emoji: "🤷", label: "nog niks" },
      ] },
    ],
    ouder: {
      vooraf: "Morgen gaat het over het nieuwe land: een paar weetjes en de vraag waar je kind naar uitkijkt. 'Nog niks' mag ook gekozen worden. Dat is een eerlijk antwoord en niets om te verbeteren.",
      praat: ["Waar kijk jij het meest naar uit?", "Wat wil je als eerste zien als we er zijn?"],
    },
  },
  {
    id: "buur", titel: "{buur} uit de buurt", icoon: "👋", dag: -150,
    wie: { jong: "lina", oud: "lina" },
    jong: [
      "{hallo}! Ik ben {buur}. Ik woon in {land}, vlak bij jullie nieuwe huis.",
      "Ik praat {taal}. Zullen we samen een paar woordjes zeggen? Tik erop en zeg ze na!",
    ],
    oud: [
      "{hallo}! Ik ben {buur}, ik woon naast jullie nieuwe huis in {land}.",
      "Mila en ik leren elkaar onze taal. Met deze woorden kom je de eerste dag al een heel eind.",
    ],
    opdrachten: [{ soort: "woordjes" }, { soort: "gevoel", vraag: "Hoe vind je het om een nieuwe taal te leren?" }],
    ouder: {
      vooraf: "Morgen maakt je kind kennis met {buur}, een buurkind in het nieuwe land, en leert het de eerste woorden: hallo, dank je, ik heet, doei. Oefen ze samen, bijvoorbeeld aan tafel. In Leren kan je kind daarna verder met woordjes.",
      praat: ["Hoe zeg je hallo in het {taal}?", "Wat zou je {buur} als eerste willen laten zien?"],
      link: { label: "Leertaal instellen in Beheer", pad: "/beheer?tab=leerstof" },
    },
  },
  {
    id: "missen", titel: "Wie ga ik missen?", icoon: "💛", dag: -140,
    jong: [
      "Ik ga {juf} missen. En mijn vriendje Daan.",
      "Missen is als je aan iemand denkt en het een beetje pijn doet in je buik. Dat is normaal.",
      "Wie ga jij missen? Tik ze maar aan!",
    ],
    oud: [
      "Gisteren lag ik in bed en bedacht ik wie ik allemaal ga missen. Het werd een lange lijst.",
      "Mijn beste vriendin Noor. Oma Rosa. Mijn trainer van hockey. Zelfs de buurpoes.",
      "Wie staan er op jouw lijst?",
    ],
    opdrachten: [
      { soort: "kies", key: "missen", vraag: "Wie ga jij missen?", opties: [
        { id: "opaoma", emoji: "👵", label: "opa en oma" },
        { id: "juf", emoji: "👩‍🏫", label: "{juf}" },
        { id: "vriendjes", emoji: "🧒", label: "vriendjes" },
        { id: "familie", emoji: "👨‍👩‍👦", label: "ooms, tantes, neefjes" },
        { id: "buren", emoji: "🏠", label: "de buren" },
        { id: "club", emoji: "⚽", label: "mijn club" },
        { id: "oppas", emoji: "🧑", label: "de oppas" },
        { id: "dier", emoji: "🐱", label: "een dier" },
      ] },
      { soort: "dagboek", vraag: "Wie ga je het meest missen, en waarom?",
        vraag1012: "Wie ga je het meest missen? Wat zou je diegene nog willen zeggen voordat je gaat?" },
    ],
    ouder: {
      vooraf: "Morgen staat 'Wie ga ik missen?' klaar. Je kind tikt aan wie het gaat missen. Dit kan verdriet geven, en dat is goed. Zeg gerust wie jij zelf gaat missen: dan voelt je kind dat het mag.",
      praat: ["Wie ga je het meest missen?", "Wat zou je samen met die persoon nog willen doen voordat we gaan?"],
    },
  },
  {
    id: "gevoelens", titel: "Twee gevoelens tegelijk", icoon: "🌈", dag: -128,
    jong: [
      "Soms ben ik blij dat we gaan. En soms ben ik verdrietig. Op dezelfde dag!",
      "Nesto zegt: dat mag. Je kunt twee gevoelens tegelijk hebben. Hoe is dat bij jou?",
    ],
    oud: [
      "Gisteren vertelde ik het aan Noor. We moesten allebei huilen. En toch kijk ik ook uit naar het strand en naar {buur}.",
      "Kan dat eigenlijk, verdrietig én blij tegelijk? Nesto zegt van wel. Hoe voel jij je?",
    ],
    opdrachten: [{ soort: "gevoel", vraag: "Hoe voel jij je als je aan de verhuizing denkt? Je mag er meer kiezen." },
      { soort: "dagboek", vraag: "Wanneer voel je je blij over de verhuizing, en wanneer verdrietig?" }],
    ouder: {
      vooraf: "Morgen gaat het over gemengde gevoelens: blij en verdrietig tegelijk. Je ziet daarna wat je kind kiest. Probeer niet meteen op te lossen of op te vrolijken. 'Dat snap ik' is vaak genoeg.",
      praat: ["Wanneer voel je je blij als je aan de verhuizing denkt? En wanneer niet?", "Ik voel me ook weleens allebei. Zal ik vertellen wanneer?"],
    },
  },
  {
    id: "helpt", titel: "Wat helpt als het moeilijk is?", icoon: "🧸", dag: -116,
    wie: { jong: "teo", oud: "mila" },
    jong: [
      "Soms ben ik verdrietig. Dan pak ik mijn knuffel. En dan knuffel ik Kiko.",
      "Wat helpt jou als je verdrietig bent? Kies maar wat jij fijn vindt.",
    ],
    oud: [
      "Als ik me rot voel over de verhuizing, ga ik tekenen of een stuk fietsen. Of ik praat met mijn moeder.",
      "Iedereen heeft andere dingen die helpen. Wat werkt voor jou?",
    ],
    opdrachten: [
      { soort: "kies", key: "helpt", vraag: "Wat helpt jou?", opties: [
        { id: "knuffel", emoji: "🧸", label: "een knuffel" },
        { id: "praten", emoji: "💬", label: "praten met papa of mama" },
        { id: "tekenen", emoji: "🎨", label: "tekenen" },
        { id: "bewegen", emoji: "🚲", label: "buiten spelen" },
        { id: "muziek", emoji: "🎵", label: "muziek" },
        { id: "huilen", emoji: "💧", label: "even huilen" },
        { id: "dier", emoji: "🐶", label: "een dier aaien" },
        { id: "alleen", emoji: "🛋️", label: "even alleen zijn" },
      ] },
    ],
    ouder: {
      vooraf: "Morgen kiest je kind wat helpt als het moeilijk is. Daarna zie je de keuzes. Handig om te weten voor de drukke weken rond de verhuizing.",
      praat: ["Wat helpt jou als je verdrietig bent?", "Hoe kan ik je helpen als je het moeilijk vindt?"],
    },
  },
  {
    id: "nieuwhuis", titel: "Ons nieuwe huis", icoon: "🏠", dag: -104,
    jong: [
      "In {land} krijgen we een nieuw huis. Ik krijg ook een kamer!",
      "Wat moet er in jouw kamer? Kies maar.",
    ],
    oud: [
      "Mijn ouders lieten foto's zien van het nieuwe huis. Ik mag mijn kamer zelf inrichten.",
      "Hoe wil jij je kamer? Kies wat erin moet.",
    ],
    opdrachten: [
      { soort: "kies", key: "kamer", vraag: "Wat moet er in jouw kamer?", max: 5, opties: [
        { id: "bed", emoji: "🛏️", label: "mijn eigen bed" },
        { id: "knuffels", emoji: "🧸", label: "mijn knuffels" },
        { id: "boeken", emoji: "📚", label: "boeken" },
        { id: "lampje", emoji: "💡", label: "een nachtlampje" },
        { id: "fotos", emoji: "🖼️", label: "foto's van thuis" },
        { id: "speelgoed", emoji: "🧩", label: "speelgoed" },
        { id: "bureau", emoji: "✏️", label: "een bureau" },
        { id: "plant", emoji: "🪴", label: "een plant" },
      ] },
      { soort: "teken", vraag: "Teken hoe jouw nieuwe kamer eruit gaat zien." },
    ],
    ouder: {
      vooraf: "Morgen richt je kind in gedachten zijn nieuwe kamer in. Heb je foto's of een plattegrond van het nieuwe huis? Laat ze erbij zien. Dat maakt het echt.",
      praat: ["Wat wil jij in je nieuwe kamer?", "Welke kleur moet je kamer worden?"],
    },
  },
  {
    id: "school", titel: "Een nieuwe {school}", icoon: "🎒", dag: -92,
    jong: [
      "In {land} ga ik naar een nieuwe {school}. Daar praten ze {taal}.",
      "Eerst snap ik ze misschien niet. Maar spelen kan altijd: met een bal hoef je niks te zeggen!",
    ],
    oud: [
      "Mijn nieuwe school in {land} is anders. Andere tijden, andere vakken, en de les is in het {taal}.",
      "De eerste weken versta je misschien weinig. Dat is normaal. Wat zou jou helpen?",
    ],
    opdrachten: [
      { soort: "kies", key: "school", vraag: "Wat wil je weten over je nieuwe {school}?", max: 4, opties: [
        { id: "juf", emoji: "👩‍🏫", label: "wie de juf is" },
        { id: "spelen", emoji: "🛝", label: "waar ik kan spelen" },
        { id: "eten", emoji: "🥪", label: "wat ik eet" },
        { id: "kinderen", emoji: "🧒", label: "wie er in mijn klas zitten" },
        { id: "praten", emoji: "🗣️", label: "hoe ik moet praten" },
        { id: "tijden", emoji: "🕘", label: "hoe laat het begint" },
      ] },
      { soort: "dagboek", vraag: "Wat vind je spannend aan een nieuwe school?",
        vraag1012: "Wat vind je spannend aan je nieuwe school? En wat zou je de eerste dag tegen je klasgenoten willen zeggen?" },
    ],
    ouder: {
      vooraf: "Morgen gaat het over de nieuwe school of opvang. Je kind kiest wat het wil weten. Heb je al een school? Zoek samen de website of foto's op. Dat neemt veel spanning weg.",
      praat: ["Wat wil je weten over je nieuwe school?", "Zullen we samen kijken hoe de school eruitziet?"],
      link: { label: "Naar de verhuisgids (school kiezen)", pad: "/verhuisgids" },
    },
  },
  {
    id: "herinneringen", titel: "Mijn herinneringen-doos", icoon: "📦", dag: -80,
    jong: [
      "Ik maak een herinneringen-doos. Daar doe ik dingen in die ik niet wil vergeten.",
      "Een tekening van Daan. Een foto van mijn klas. Wat gaat er in jouw doos?",
    ],
    oud: [
      "Ik ben een herinneringen-doos begonnen. Kaartjes, foto's, een armbandje van Noor.",
      "Later in {land} kan ik hem openmaken als ik iets mis. Wat stop jij erin?",
    ],
    opdrachten: [
      { soort: "kies", key: "doos", vraag: "Wat gaat er in jouw herinneringen-doos?", opties: [
        { id: "fotoklas", emoji: "📷", label: "foto van de klas" },
        { id: "tekening", emoji: "🎨", label: "tekening van een vriendje" },
        { id: "kaart", emoji: "💌", label: "kaartjes en briefjes" },
        { id: "stem", emoji: "🎙️", label: "de stem van opa en oma" },
        { id: "adres", emoji: "📮", label: "adressen" },
        { id: "schelp", emoji: "🐚", label: "iets van buiten" },
        { id: "shirt", emoji: "👕", label: "shirt van de club" },
      ] },
      { soort: "teken", vraag: "Teken iets wat je nooit wilt vergeten." },
    ],
    ouder: {
      vooraf: "Morgen begint je kind een herinneringen-doos. Een echte schoenendoos om samen te vullen is een mooie aanvulling. Tip: laat opa en oma een verhaaltje inspreken in Voorlezen. Zo gaat hun stem mee.",
      praat: ["Wat wil jij in je doos doen?", "Van wie zou je nog een tekening of briefje willen?"],
      link: { label: "Opa en oma laten inspreken", pad: "/voorlezen" },
    },
  },
  {
    id: "plekjes", titel: "Mijn lievelingsplekjes", icoon: "📸", dag: -68,
    jong: [
      "Ik heb lievelingsplekjes. De speeltuin. De bakker met de koekjes. Het bos met de grote boom.",
      "Ik ga er nog één keer naartoe en zwaai: dag speeltuin! Welke plekjes zijn van jou?",
    ],
    oud: [
      "Ik maak een afscheidsrondje langs mijn lievelingsplekken. Bij elke plek maak ik een foto.",
      "Welke plekken zijn voor jou belangrijk?",
    ],
    opdrachten: [
      { soort: "kies", key: "plekjes", vraag: "Wat zijn jouw lievelingsplekjes?", opties: [
        { id: "speeltuin", emoji: "🛝", label: "de speeltuin" },
        { id: "bos", emoji: "🌳", label: "het bos of park" },
        { id: "zwembad", emoji: "🏊", label: "het zwembad" },
        { id: "winkel", emoji: "🥐", label: "een winkel" },
        { id: "opa", emoji: "🏡", label: "het huis van opa en oma" },
        { id: "school", emoji: "🏫", label: "{school}" },
        { id: "kamer", emoji: "🛏️", label: "mijn kamer" },
        { id: "club", emoji: "⚽", label: "het veld van de club" },
      ] },
      { soort: "teken", vraag: "Teken je allerliefste plekje." },
    ],
    ouder: {
      vooraf: "Morgen kiest je kind zijn lievelingsplekjes. Plan een afscheidsrondje: langs elke plek, met een foto. Die foto's kunnen in het fotoalbum of de herinneringen-doos.",
      praat: ["Welk plekje wil je nog één keer bezoeken?", "Wat doe je daar het liefst?"],
    },
  },
  {
    id: "opaoma", titel: "Opa en oma", icoon: "👵", dag: -56,
    wie: { jong: "oma", oud: "oma" },
    jong: [
      "Hallo lieverd, ik ben Oma Rosa. Opa Max en ik blijven in {van} wonen.",
      "Ik ga je missen. Maar weet je wat? We kunnen elkaar zien op de tablet. En ik kom op bezoek!",
    ],
    oud: [
      "Hallo {naam}, ik ben Oma Rosa. Ik vind het moeilijk dat Mila en Teo zo ver weg gaan.",
      "Maar we hebben afspraken gemaakt: elke week bellen, en in de zomer komen Opa Max en ik logeren. Wat wil jij met jouw opa en oma afspreken?",
    ],
    opdrachten: [
      { soort: "kies", key: "opaoma", vraag: "Wat wil je met opa en oma doen voordat je gaat?", max: 4, opties: [
        { id: "logeren", emoji: "🛌", label: "logeren" },
        { id: "koken", emoji: "🍪", label: "koekjes bakken" },
        { id: "foto", emoji: "📷", label: "een foto maken" },
        { id: "uitje", emoji: "🎡", label: "een uitje" },
        { id: "verhaal", emoji: "📖", label: "een verhaal lezen" },
        { id: "spel", emoji: "🎲", label: "een spelletje" },
      ] },
      { soort: "dagboek", vraag: "Wat wil je opa en oma nog vertellen?",
        vraag1012: "Wat wil je opa en oma nog vertellen? En wat wil je dat zij doen als je weg bent?" },
    ],
    ouder: {
      vooraf: "Morgen vertelt Oma Rosa dat zij in het oude land blijft. Je kind kiest wat het met zijn eigen opa en oma wil doen voordat jullie gaan. Een goed moment om opa en oma te bellen en iets te plannen.",
      praat: ["Wat wil je nog met opa en oma doen?", "Hoe vaak wil je opa en oma zien als we daar wonen?"],
      link: { label: "Opa en oma uitnodigen", pad: "/uitnodigen" },
    },
  },
  {
    id: "koffer", titel: "Mijn koffer", icoon: "🧳", dag: -44,
    jong: [
      "Ik mag mijn eigen koffer inpakken! Maar hij is klein. Er passen maar vijf dingen in.",
      "De rest komt later met de grote verhuiswagen. Wat neem jij zelf mee?",
    ],
    oud: [
      "De verhuiswagen neemt bijna alles mee, maar de eerste weken heb ik alleen mijn eigen koffer.",
      "Er passen maar vijf belangrijke dingen in. Kiezen is lastig. Wat neem jij?",
    ],
    opdrachten: [
      { soort: "kies", key: "koffer", vraag: "Wat gaat er in jouw koffer? Er passen er 5 in.", max: 5, opties: [
        { id: "knuffel", emoji: "🧸", label: "lievelingsknuffel" },
        { id: "boek", emoji: "📕", label: "lievelingsboek" },
        { id: "deken", emoji: "🧣", label: "mijn dekentje" },
        { id: "foto", emoji: "🖼️", label: "foto van opa en oma" },
        { id: "spel", emoji: "🎲", label: "een spelletje" },
        { id: "kleuren", emoji: "🖍️", label: "kleurpotloden" },
        { id: "bal", emoji: "⚽", label: "een bal" },
        { id: "doos", emoji: "📦", label: "herinneringen-doos" },
        { id: "kussen", emoji: "🛏️", label: "mijn kussen" },
      ] },
      { soort: "dagboek", vraag: "Is er iets wat je hier laat of weggeeft?" },
    ],
    ouder: {
      vooraf: "Morgen pakt je kind in gedachten zijn eigen koffer in: vijf dingen. Zo weet je wat in de eerste dagen echt bij de hand moet zijn. Zet die vijf dingen apart en pak ze niet in de verhuisdozen.",
      praat: ["Wat moet echt in je eigen koffer?", "Is er speelgoed dat je wilt weggeven aan een vriendje?"],
    },
  },
  {
    id: "afscheid", titel: "Afscheid nemen", icoon: "🎈", dag: -30,
    jong: [
      "Over een paar weken nemen we afscheid. Dat is een beetje verdrietig, maar het kan ook een feestje zijn!",
      "Hoe wil jij dag zeggen tegen je vriendjes en {juf}?",
    ],
    oud: [
      "Ik geef een afscheidsfeestje. Noor helpt me. We maken een boekje waar iedereen in schrijft.",
      "Hoe wil jij afscheid nemen?",
    ],
    opdrachten: [
      { soort: "kies", key: "afscheid", vraag: "Hoe wil jij afscheid nemen?", max: 4, opties: [
        { id: "feest", emoji: "🎉", label: "een feestje" },
        { id: "traktatie", emoji: "🧁", label: "trakteren in de klas" },
        { id: "boekje", emoji: "📒", label: "een afscheidsboekje" },
        { id: "foto", emoji: "📸", label: "een foto met iedereen" },
        { id: "tekening", emoji: "🎨", label: "een tekening geven" },
        { id: "adres", emoji: "📮", label: "adressen ruilen" },
        { id: "rustig", emoji: "🤫", label: "liever rustig" },
      ] },
      { soort: "gevoel", vraag: "Hoe voel je je als je aan het afscheid denkt?" },
    ],
    ouder: {
      vooraf: "Morgen kiest je kind hoe het afscheid wil nemen. Overleg met de school of opvang wat kan, zoals trakteren, een afscheidsboekje of een kringmoment. 'Liever rustig' is ook een goede keuze.",
      praat: ["Hoe wil je afscheid nemen van je klas?", "Wie wil je zeker nog zien voordat we gaan?"],
    },
  },
  {
    id: "contact", titel: "Zo houden we contact", icoon: "📞", dag: -18,
    wie: { jong: "oma", oud: "oma" },
    jong: [
      "Elke week bellen we op de tablet. Dan zie ik jou en jij mij!",
      "Welke dag zullen we bellen? En hoe kun je mij nog meer iets laten weten?",
    ],
    oud: [
      "Ik heb met Mila een vaste belafspraak gemaakt. Zo hoeven we niet steeds te zoeken naar een moment.",
      "Kies jij ook een dag? En hoe houd jij contact met je vrienden?",
    ],
    opdrachten: [
      { soort: "dag", vraag: "Op welke dag bellen we met opa en oma?" },
      { soort: "kies", key: "contact", vraag: "Hoe houd jij contact?", max: 4, opties: [
        { id: "bellen", emoji: "📱", label: "videobellen" },
        { id: "tekening", emoji: "🎨", label: "tekeningen sturen" },
        { id: "inspreken", emoji: "🎙️", label: "berichtjes inspreken" },
        { id: "kaart", emoji: "💌", label: "kaartjes sturen" },
        { id: "bezoek", emoji: "✈️", label: "op bezoek" },
        { id: "spelen", emoji: "🎮", label: "samen online spelen" },
      ] },
    ],
    ouder: {
      vooraf: "Morgen kiest je kind een vaste beldag met opa en oma en hoe het contact wil houden. Spreek die dag ook echt af met opa en oma. Contact met vriendjes gaat via jullie: je kind stuurt alleen iets naar mensen die jullie zelf hebben toegevoegd.",
      praat: ["Welke dag gaan we opa en oma bellen?", "Met welke vriendjes wil je contact houden? Zullen we hun ouders om een adres vragen?"],
      link: { label: "Opa en oma uitnodigen", pad: "/uitnodigen" },
    },
  },
  {
    id: "reis", titel: "De reis", icoon: "✈️", dag: -7,
    jong: [
      "Nog maar {nachtjes} nachtjes slapen! Dan gaan we op reis.",
      "Kijk, zo gaat het op de reisdag.",
    ],
    oud: [
      "Nog {nachtjes} nachten. Ons huis staat vol dozen en het klinkt hol als je praat.",
      "Zo ziet de reisdag eruit. Wat neem jij mee voor onderweg?",
    ],
    opdrachten: [
      { soort: "aftellen" },
      { soort: "reisdag" },
      { soort: "kies", key: "onderweg", vraag: "Wat neem je mee voor onderweg?", max: 4, opties: [
        { id: "knuffel", emoji: "🧸", label: "knuffel" },
        { id: "snoep", emoji: "🍬", label: "iets lekkers" },
        { id: "boek", emoji: "📕", label: "een boek" },
        { id: "muziek", emoji: "🎧", label: "muziek" },
        { id: "kussen", emoji: "😴", label: "een kussentje" },
        { id: "spel", emoji: "🧩", label: "een spelletje" },
      ] },
      { soort: "gevoel", vraag: "Hoe voel je je nu de reis bijna begint?" },
    ],
    ouder: {
      vooraf: "Morgen telt het verhaal af en laat het zien hoe de reisdag gaat. Vertel je kind hoe jullie reis precies gaat (auto, vliegtuig, waar jullie slapen). Spelletjes en voorlezen werken ook zonder internet, handig voor onderweg.",
      praat: ["Wat wil je doen in de auto of het vliegtuig?", "Wat is het eerste wat je wilt doen in het nieuwe huis?"],
    },
  },
  {
    id: "nieuwnest", titel: "Ons nieuwe nest", icoon: "🏡", dag: 2,
    wie: { jong: "lina", oud: "lina" },
    jong: [
      "{hallo} {naam}! Jullie zijn er! Welkom in {land}.",
      "Alles is nieuw. Het huis, de straat, de geluiden. Wat vind jij het gekste?",
    ],
    oud: [
      "{hallo} {naam}, welkom! Ik zag de verhuiswagen al staan.",
      "De eerste dagen is alles vreemd. Zelfs de kraan doet anders. Wat valt jou op?",
    ],
    opdrachten: [
      { soort: "kies", key: "nieuw", vraag: "Wat is nieuw of gek?", opties: [
        { id: "warm", emoji: "🌡️", label: "het weer" },
        { id: "huis", emoji: "🏠", label: "het huis" },
        { id: "eten", emoji: "🍽️", label: "het eten" },
        { id: "praten", emoji: "🗣️", label: "hoe mensen praten" },
        { id: "geluiden", emoji: "👂", label: "de geluiden" },
        { id: "slapen", emoji: "🌙", label: "slapen in een nieuw bed" },
      ] },
      { soort: "gevoel", vraag: "Hoe voel je je in het nieuwe huis?" },
      { soort: "teken", vraag: "Teken je nieuwe huis voor opa en oma." },
    ],
    ouder: {
      vooraf: "Jullie zijn er! Morgen verwelkomt {buur} je kind in het nieuwe land en vraagt wat er anders is. De tekening die je kind maakt komt in jullie tekenboek. Stuur hem door naar opa en oma.",
      praat: ["Wat is hier het gekste?", "Wat mis je nu al van ons oude huis?"],
    },
  },
  {
    id: "eerste-weken", titel: "Mijn eerste weken", icoon: "🌱", dag: 14,
    jong: [
      "Ik woon nu al twee weken in {land}. Ik ken al drie woordjes en een jongen in mijn klas heet Mateo.",
      "Soms mis ik Daan nog. Dan bel ik hem. Hoe gaat het met jou?",
    ],
    oud: [
      "Twee weken in {land}. Ik versta al meer dan ik dacht, en {buur} en ik voetballen elke middag.",
      "Ik mis Noor nog steeds, maar minder vaak. Kijk eens terug: wat ging beter dan je dacht?",
    ],
    opdrachten: [
      { soort: "kies", key: "gelukt", vraag: "Wat is al gelukt?", opties: [
        { id: "vriendje", emoji: "🧒", label: "een nieuw vriendje" },
        { id: "woordjes", emoji: "🗣️", label: "woordjes zeggen" },
        { id: "school", emoji: "🎒", label: "naar {school}" },
        { id: "buiten", emoji: "🛝", label: "buiten spelen" },
        { id: "bellen", emoji: "📱", label: "opa en oma gebeld" },
        { id: "slapen", emoji: "🌙", label: "lekker slapen" },
      ] },
      { soort: "gevoel", vraag: "Hoe voel je je nu?" },
      { soort: "dagboek", vraag: "Wat ging beter dan je dacht? En wat is nog moeilijk?" },
    ],
    ouder: {
      vooraf: "Het laatste hoofdstuk: je kind kijkt terug op de eerste weken. Vier wat al gelukt is. Is iets nog moeilijk, dan hoort dat er ook bij. Wennen duurt vaak een paar maanden.",
      praat: ["Wat ging beter dan je dacht?", "Wat vind je nog moeilijk, en hoe kan ik helpen?"],
    },
  },
];

// ---------------- Per land ----------------

// Het buurkind heet in elk land Lina (vaste karakters, zie src/huisstijl/karakters.ts).
const BUUR: Record<Land, string> = { ES: "Lina", IT: "Lina", NL: "Lina" };
const WOORDJES: Record<Land, { stem: string; woorden: { emoji: string; nl: string; vreemd: string }[] }> = {
  ES: { stem: "es-ES", woorden: [
    { emoji: "👋", nl: "hallo", vreemd: "hola" }, { emoji: "🙏", nl: "dank je", vreemd: "gracias" },
    { emoji: "🙋", nl: "ik heet …", vreemd: "me llamo …" }, { emoji: "🤝", nl: "doei", vreemd: "adiós" },
  ] },
  IT: { stem: "it-IT", woorden: [
    { emoji: "👋", nl: "hallo", vreemd: "ciao" }, { emoji: "🙏", nl: "dank je", vreemd: "grazie" },
    { emoji: "🙋", nl: "ik heet …", vreemd: "mi chiamo …" }, { emoji: "🤝", nl: "doei", vreemd: "arrivederci" },
  ] },
  NL: { stem: "nl-NL", woorden: [
    { emoji: "👋", nl: "hallo", vreemd: "hallo" }, { emoji: "🙏", nl: "dank je", vreemd: "dank je wel" },
    { emoji: "🙋", nl: "ik heet …", vreemd: "ik heet …" }, { emoji: "🤝", nl: "doei", vreemd: "doei" },
  ] },
};
const WEETJES: Record<Land, { emoji: string; tekst: string }[]> = {
  ES: [
    { emoji: "🌙", tekst: "In Spanje eten mensen 's avonds vaak laat, soms pas om negen uur." },
    { emoji: "😘", tekst: "Als je iemand begroet, geef je vaak twee kusjes, één op elke wang." },
    { emoji: "👑", tekst: "Op 6 januari brengen de Drie Koningen cadeautjes voor de kinderen." },
    { emoji: "☀️", tekst: "In de zomer is het 's middags zo warm dat veel mensen dan binnen blijven." },
  ],
  IT: [
    { emoji: "🍝", tekst: "In Italië eten mensen vaak eerst pasta, en daarna nog een tweede gerecht." },
    { emoji: "🧹", tekst: "Op 6 januari brengt de heks Befana snoep voor kinderen die lief waren." },
    { emoji: "🏖️", tekst: "De zomervakantie van school duurt in Italië bijna drie maanden." },
    { emoji: "👋", tekst: "Met 'ciao' zeg je hallo, maar ook doei." },
  ],
  NL: [
    { emoji: "🚲", tekst: "In Nederland fietsen veel kinderen zelf naar school." },
    { emoji: "🎁", tekst: "Op 5 december vieren veel gezinnen Sinterklaas, met cadeautjes en gedichten." },
    { emoji: "🥪", tekst: "Bij de lunch eten veel mensen een boterham, bijvoorbeeld met kaas." },
    { emoji: "🏊", tekst: "Er is veel water, dus bijna alle kinderen halen een zwemdiploma." },
  ],
};
export const woordjesVoor = (l: Land) => WOORDJES[l];
export const weetjesVoor = (l: Land) => WEETJES[l];
export const buurNaam = (l: Land) => BUUR[l];

export function spreekIn(tekst: string, stem: string) {
  void spreek(tekst.replace(/…/g, ""), stem.slice(0, 2), { snelheid: 0.85 });
}

// ---------------- Wie, wat en wanneer ----------------

export const isJong = (b: AgeBand) => b === "3-5" || b === "6-7";
export const kanSchrijven = (b: AgeBand) => b === "8-9" || b === "10-12";

export function vertellerVan(h: Hoofdstuk, b: AgeBand): Figuur {
  return isJong(b) ? h.wie?.jong ?? "teo" : h.wie?.oud ?? "mila";
}

// De vaste figuren die naast de verteller in beeld staan, zodat het hele gezin uit het verhaal meedoet.
export function erbijVan(h: Hoofdstuk, b: AgeBand): Figuur[] {
  if (h.ook) return h.ook;
  const wie = vertellerVan(h, b);
  if (wie === "oma") return ["opa", "kiko"];
  if (wie === "lina") return ["mila", "teo", "kiko"];
  return wie === "teo" ? ["mila", "kiko"] : ["teo", "kiko"];
}

export interface Context {
  naam: string;
  band: AgeBand;
  geboortejaar?: number | null;
  route: { van: Vertrekland; naar: Land };
  vertrek: Date | null;
}

// Voor de stem: dezelfde zin zonder de naam van het kind. Zo kan elke zin één keer voor iedereen worden ingesproken
// (Daantje via ElevenLabs) en gaat er geen naam van een kind naar buiten. Op het scherm staat de naam er wel.
export const vulStem = (tekst: string, c: Context) => vul(tekst.replace(/\s*\{naam\}/g, ""), c);

export function vul(tekst: string, c: Context): string {
  const peuter = c.band === "3-5" && !!c.geboortejaar && new Date().getFullYear() - c.geboortejaar < 4;
  const nachtjes = c.vertrek ? Math.max(0, dagenTussen(vandaag(), c.vertrek)) : 0;
  return tekst
    .replaceAll("{naam}", c.naam)
    .replaceAll("{land}", LANDEN[c.route.naar].naam)
    .replaceAll("{van}", c.route.van === "anders" ? "ons oude land" : LANDEN[c.route.van].naam)
    .replaceAll("{taal}", LANDEN[c.route.naar].taal)
    .replaceAll("{buur}", BUUR[c.route.naar])
    .replaceAll("{hallo}", cap(WOORDJES[c.route.naar].woorden[0].vreemd))
    .replaceAll("{school}", peuter ? "opvang" : "school")
    .replaceAll("{juf}", peuter ? "de juffen van de opvang" : "de juf of meester")
    .replaceAll("{nachtjes}", String(nachtjes));
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const vandaag = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
export const datum = (iso: string) => new Date(iso + "T12:00:00");
export const dagenTussen = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000);
const plus = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

// Wanneer een hoofdstuk opengaat. Bij een lange aanloop (een half jaar) volgen we de vaste dagen.
// Is de aanloop korter, dan verdelen we de hoofdstukken voor vertrek eerlijk over de tijd die er is,
// zodat er niet ineens tien tegelijk openstaan.
export function openDatum(h: Hoofdstuk, vertrek: Date, start: Date | null): Date {
  const vast = plus(vertrek, h.dag);
  if (h.dag >= 0) return vast;
  const voor = HOOFDSTUKKEN.filter((x) => x.dag < 0);
  const i = voor.findIndex((x) => x.id === h.id);
  const s = start ?? vandaag();
  const ruimte = dagenTussen(s, vertrek) - 2; // de laatste dagen voor vertrek zijn te druk
  if (ruimte <= 0) return vast < s ? vast : s;
  const verdeeld = plus(s, Math.floor((i * ruimte) / voor.length));
  return vast > verdeeld ? vast : verdeeld;
}

export interface Planning { hoofdstuk: Hoofdstuk; open: Date; isOpen: boolean; eerderOpen: boolean }

export function planning(vertrek: Date, start: Date | null, extraOpen: string[]): Planning[] {
  const nu = vandaag();
  return HOOFDSTUKKEN.map((h) => {
    const open = openDatum(h, vertrek, start);
    const opTijd = open.getTime() <= nu.getTime() + 3600000;
    return { hoofdstuk: h, open, isOpen: opTijd || extraOpen.includes(h.id), eerderOpen: !opTijd && extraOpen.includes(h.id) };
  });
}

export const opdrachtVraag = (o: Opdracht, b: AgeBand) =>
  o.soort === "dagboek" ? (b === "10-12" && o.vraag1012 ? o.vraag1012 : o.vraag)
    : o.soort === "kies" ? (!isJong(b) && o.vraagOud ? o.vraagOud : o.vraag)
    : "vraag" in o ? o.vraag : "";

export const DAGEN = [
  { id: "ma", label: "ma", lang: "maandag" }, { id: "di", label: "di", lang: "dinsdag" },
  { id: "wo", label: "wo", lang: "woensdag" }, { id: "do", label: "do", lang: "donderdag" },
  { id: "vr", label: "vr", lang: "vrijdag" }, { id: "za", label: "za", lang: "zaterdag" },
  { id: "zo", label: "zo", lang: "zondag" },
];

export type Antwoord = Record<string, string[] | string> & { _klaar?: string };
