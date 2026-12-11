// Spaans voor ouders: gerichte zinnen per situatie (huisarts, school, gemeente ...) in plaats van een algemene cursus.
// Alles staat hier in de app: werkt zonder internet, er gaat niets over het gezin naar een server.
// De stem (Lydia, ElevenLabs) maakt elke zin één keer voor iedereen; zie src/lib/stem.ts.
//
// Een zin kan invulplekken hebben, zoals {kind} of {waar}. De ouder kiest uit vaste woorden, zodat de zin
// klopt (lidwoorden, mannelijk/vrouwelijk) en de opname voor alle gezinnen hetzelfde blijft. Geen vrije tekst:
// dan zouden namen of adressen naar de stemdienst kunnen gaan.
// Uitspraak: geschreven zoals een Nederlander het leest. HOOFDLETTERS = klemtoon. Uitleg in UITSPRAAK_UITLEG.
// Een zin-id nooit hergebruiken voor iets anders (bewaarde zinnen staan op id).

import type { AgeBand } from "./ageBands";

export type Optie = { es: string; nl: string; uit: string };
export type Zin = {
  id: string;
  es: string;
  nl: string;
  uit: string;
  plekken?: Record<string, Optie[]>;
  // Alleen voor gezinnen met kinderen in deze leeftijdsgroepen vooraan; anders onder "Meer zinnen".
  leeftijd?: AgeBand[];
  tip?: string;
};
export type Hoor = { es: string; nl: string };
export type Situatie = { id: string; titel: string; icoon: string; uitleg: string; zinnen: Zin[]; hoor: Hoor[] };

export const UITSPRAAK_UITLEG =
  "Lees de uitspraak zoals je Nederlands leest. HOOFDLETTERS = daar ligt de klemtoon. " +
  "ch = de g van 'gaan', tsj = de tsj van 'tsjilpen', th = de th van het Engelse 'think', g = de g van het Engelse 'go', rr = een rollende r.";

// Vaste invulwoorden die vaker terugkomen.
const KIND: Optie[] = [
  { es: "mi hijo", nl: "mijn zoon", uit: "mi I-cho" },
  { es: "mi hija", nl: "mijn dochter", uit: "mi I-cha" },
];
const UUR: Optie[] = [
  { es: "nueve", nl: "9 uur", uit: "NWE-be" },
  { es: "diez", nl: "10 uur", uit: "djeth" },
  { es: "once", nl: "11 uur", uit: "ON-the" },
  { es: "doce", nl: "12 uur", uit: "DO-the" },
  { es: "cuatro", nl: "4 uur ('s middags)", uit: "KWA-tro" },
  { es: "cinco", nl: "5 uur ('s middags)", uit: "THIEN-ko" },
];
const LEEFTIJD: Optie[] = [
  { es: "tres", nl: "3", uit: "tres" },
  { es: "cuatro", nl: "4", uit: "KWA-tro" },
  { es: "cinco", nl: "5", uit: "THIEN-ko" },
  { es: "seis", nl: "6", uit: "seis" },
  { es: "siete", nl: "7", uit: "SJE-te" },
  { es: "ocho", nl: "8", uit: "O-tsjo" },
  { es: "nueve", nl: "9", uit: "NWE-be" },
  { es: "diez", nl: "10", uit: "djeth" },
  { es: "once", nl: "11", uit: "ON-the" },
  { es: "doce", nl: "12", uit: "DO-the" },
];
const ALLERGIE_WIE: Optie[] = [
  { es: "tengo", nl: "ik ben", uit: "TEN-go" },
  { es: "mi hijo tiene", nl: "mijn zoon is", uit: "mi I-cho TJE-ne" },
  { es: "mi hija tiene", nl: "mijn dochter is", uit: "mi I-cha TJE-ne" },
];
const ALLERGIE_ETEN: Optie[] = [
  { es: "a los frutos secos", nl: "noten", uit: "a los FROE-tos SE-kos" },
  { es: "a la leche", nl: "melk", uit: "a la LE-tsje" },
  { es: "al gluten", nl: "gluten", uit: "al GLOE-ten" },
  { es: "al huevo", nl: "ei", uit: "al WE-bo" },
  { es: "al marisco", nl: "schaaldieren", uit: "al ma-RIS-ko" },
];

export const SITUATIES: Situatie[] = [
  {
    id: "basis", titel: "Eerste hulp bij Spaans", icoon: "🆘",
    uitleg: "Zinnen die je overal nodig hebt als je het even niet verstaat. Bij de dokter, de gemeente en in winkels zeg je usted (u): dat doen de zinnen in deze app ook.",
    zinnen: [
      { id: "basis-hola", es: "Hola, buenos días.", nl: "Hallo, goedemorgen.", uit: "O-la, BWE-nos DI-as",
        tip: "Na de lunch (vanaf ongeveer 14 uur) zeg je buenas tardes: BWE-nas TAR-des." },
      { id: "basis-niet-goed", es: "Perdone, no hablo bien español.", nl: "Sorry, ik spreek niet goed Spaans.", uit: "per-DO-ne, no A-blo bjen es-pa-NJOL" },
      { id: "basis-langzaam", es: "¿Puede hablar más despacio, por favor?", nl: "Kunt u langzamer praten, alstublieft?", uit: "PWE-de a-BLAR mas des-PA-thjo, por fa-BOR" },
      { id: "basis-herhalen", es: "¿Me lo puede repetir?", nl: "Kunt u dat herhalen?", uit: "me lo PWE-de rre-pe-TIER" },
      { id: "basis-snap-niet", es: "No lo entiendo.", nl: "Ik begrijp het niet.", uit: "no lo en-TJEN-do" },
      { id: "basis-opschrijven", es: "¿Me lo puede escribir?", nl: "Kunt u het voor me opschrijven?", uit: "me lo PWE-de es-kri-BIER",
        tip: "Opgeschreven kun je het daarna rustig vertalen op je telefoon." },
      { id: "basis-engels", es: "¿Habla inglés?", nl: "Spreekt u Engels?", uit: "A-bla ien-GLES" },
      { id: "basis-moment", es: "Un momento, lo busco en el móvil.", nl: "Een momentje, ik zoek het op in mijn telefoon.", uit: "oen mo-MEN-to, lo BOES-ko en el MO-biel" },
      { id: "basis-nieuw", es: "Somos holandeses, acabamos de llegar.", nl: "We zijn Nederlanders, we zijn hier net komen wonen.", uit: "SO-mos o-lan-DE-ses, a-ka-BA-mos de je-GAR" },
      { id: "basis-dank", es: "Muchas gracias, muy amable.", nl: "Hartelijk dank, heel vriendelijk.", uit: "MOE-tsjas GRA-thjas, moei a-MA-ble" },
    ],
    hoor: [
      { es: "¿En qué le puedo ayudar?", nl: "Waarmee kan ik u helpen?" },
      { es: "¿Me entiende?", nl: "Begrijpt u mij?" },
      { es: "Espere un momento.", nl: "Wacht u even." },
      { es: "No le he entendido.", nl: "Ik heb u niet begrepen." },
    ],
  },
  {
    id: "huisarts", titel: "Huisarts en apotheek", icoon: "🩺",
    uitleg: "Je gaat naar het centro de salud (gezondheidscentrum). Kinderen tot ongeveer 14 jaar gaan daar naar de pediatra (kinderarts). Een afspraak maak je vaak in de app van je regio of telefonisch.",
    zinnen: [
      { id: "arts-afspraak", es: "Quería pedir cita con el médico.", nl: "Ik wil graag een afspraak maken met de huisarts.", uit: "ke-RI-a pe-DIER THI-ta kon el ME-di-ko" },
      { id: "arts-kinderarts", es: "Quería pedir cita con el pediatra para {kind}.", nl: "Ik wil graag een afspraak met de kinderarts voor {kind}.",
        uit: "ke-RI-a pe-DIER THI-ta kon el pe-DJA-tra PA-ra {kind}", plekken: { kind: KIND } },
      { id: "arts-ik-heb-afspraak", es: "Tengo cita a las {uur}.", nl: "Ik heb een afspraak om {uur}.", uit: "TEN-go THI-ta a las {uur}", plekken: { uur: UUR } },
      { id: "arts-pijn", es: "Me duele {waar}.", nl: "Ik heb pijn aan {waar}.", uit: "me DWE-le {waar}", plekken: { waar: [
        { es: "la cabeza", nl: "mijn hoofd", uit: "la ka-BE-tha" },
        { es: "la barriga", nl: "mijn buik", uit: "la ba-RRI-ga" },
        { es: "la garganta", nl: "mijn keel", uit: "la gar-GAN-ta" },
        { es: "el oído", nl: "mijn oor", uit: "el o-I-do" },
        { es: "la espalda", nl: "mijn rug", uit: "la es-PAL-da" },
        { es: "la muela", nl: "mijn kies", uit: "la MWE-la" },
      ] } },
      { id: "arts-pijn-kind", es: "A {kind} le duele {waar}.", nl: "{kind} heeft pijn aan {waar}.", uit: "a {kind} le DWE-le {waar}", plekken: { kind: KIND, waar: [
        { es: "la cabeza", nl: "het hoofd", uit: "la ka-BE-tha" },
        { es: "la barriga", nl: "de buik", uit: "la ba-RRI-ga" },
        { es: "la garganta", nl: "de keel", uit: "la gar-GAN-ta" },
        { es: "el oído", nl: "het oor", uit: "el o-I-do" },
      ] } },
      { id: "arts-koorts", es: "{kind} tiene fiebre {sinds}.", nl: "{kind} heeft koorts {sinds}.", uit: "{kind} TJE-ne FJE-bre {sinds}", plekken: { kind: KIND, sinds: [
        { es: "desde ayer", nl: "sinds gisteren", uit: "DES-de a-JER" },
        { es: "desde anoche", nl: "sinds gisteravond", uit: "DES-de a-NO-tsje" },
        { es: "desde esta mañana", nl: "sinds vanochtend", uit: "DES-de ES-ta ma-NJA-na" },
        { es: "desde hace dos días", nl: "al twee dagen", uit: "DES-de A-the dos DI-as" },
      ] } },
      { id: "arts-allergie", es: "{wie} alergia {stof}.", nl: "{wie} allergisch voor {stof}.", uit: "{wie} a-LER-chja {stof}", plekken: { wie: ALLERGIE_WIE, stof: [
        { es: "a la penicilina", nl: "penicilline", uit: "a la pe-ni-thi-LI-na" }, ...ALLERGIE_ETEN,
      ] } },
      { id: "arts-geen-pas", es: "Todavía no tenemos tarjeta sanitaria.", nl: "We hebben nog geen zorgpas.", uit: "to-da-BI-a no te-NE-mos tar-CHE-ta sa-ni-TA-rja" },
      { id: "apo-recept", es: "¿Necesito receta para esto?", nl: "Heb ik hiervoor een recept nodig?", uit: "ne-the-SI-to rre-THE-ta PA-ra ES-to" },
      { id: "apo-koorts-kind", es: "¿Tiene algo para la fiebre para niños?", nl: "Heeft u iets tegen koorts voor kinderen?", uit: "TJE-ne AL-go PA-ra la FJE-bre PA-ra NI-njos" },
      { id: "apo-hoe-vaak", es: "¿Cuántas veces al día hay que tomarlo?", nl: "Hoe vaak per dag moet je het innemen?", uit: "KWAN-tas BE-thes al DI-a ai ke to-MAR-lo" },
    ],
    hoor: [
      { es: "¿Tiene la tarjeta sanitaria?", nl: "Heeft u de zorgpas?" },
      { es: "¿Desde cuándo le pasa?", nl: "Sinds wanneer heeft u dit?" },
      { es: "¿Toma algún medicamento?", nl: "Neemt u medicijnen?" },
      { es: "Cada ocho horas.", nl: "Elke acht uur." },
      { es: "Con las comidas.", nl: "Bij het eten." },
      { es: "Pida cita en la aplicación.", nl: "Maak een afspraak in de app." },
    ],
  },
  {
    id: "school", titel: "School en opvang", icoon: "🎒",
    uitleg: "De basisschool heet colegio, de middelbare school instituto (vanaf 12 jaar). Kleuters gaan vanaf 3 jaar naar infantil op het colegio. De juf of meester van de klas heet tutor of tutora.",
    zinnen: [
      { id: "school-inschrijven", es: "Quería matricular a {kind} en el colegio.", nl: "Ik wil {kind} inschrijven op school.", uit: "ke-RI-a ma-tri-koe-LAR a {kind} en el ko-LE-chjo", plekken: { kind: KIND } },
      { id: "school-leeftijd", es: "{kind} tiene {jaar} años.", nl: "{kind} is {jaar} jaar.", uit: "{kind} TJE-ne {jaar} A-njos", plekken: { kind: KIND, jaar: LEEFTIJD } },
      { id: "school-geen-spaans", es: "Todavía no habla español.", nl: "Hij of zij spreekt nog geen Spaans.", uit: "to-da-BI-a no A-bla es-pa-NJOL" },
      { id: "school-hulp-taal", es: "¿Hay apoyo para niños que aprenden español?", nl: "Is er extra hulp voor kinderen die Spaans leren?", uit: "ai a-PO-jo PA-ra NI-njos ke a-PREN-den es-pa-NJOL" },
      { id: "school-tijden", es: "¿A qué hora es la entrada y la salida?", nl: "Hoe laat begint en eindigt de school?", uit: "a ke O-ra es la en-TRA-da i la sa-LI-da" },
      { id: "school-comedor", es: "¿Hay comedor?", nl: "Kunnen ze op school lunchen (overblijven)?", uit: "ai ko-me-DOR" },
      { id: "school-ziek", es: "{ziek} y hoy no va a clase.", nl: "{ziek} en gaat vandaag niet naar school.", uit: "{ziek} i oi no ba a KLA-se", plekken: { ziek: [
        { es: "mi hijo está enfermo", nl: "mijn zoon is ziek", uit: "mi I-cho es-TA en-FER-mo" },
        { es: "mi hija está enferma", nl: "mijn dochter is ziek", uit: "mi I-cha es-TA en-FER-ma" },
      ] } },
      { id: "school-juf", es: "¿Puedo hablar con el tutor o la tutora?", nl: "Kan ik de juf of meester spreken?", uit: "PWE-do a-BLAR kon el toe-TOR o la toe-TO-ra" },
      { id: "school-hoe-gaat", es: "¿Cómo le va en clase?", nl: "Hoe gaat het in de klas?", uit: "KO-mo le ba en KLA-se" },
      { id: "school-meenemen", es: "¿Qué tiene que traer?", nl: "Wat moet hij of zij meenemen?", uit: "ke TJE-ne ke tra-ER" },
      { id: "school-eerste-jaar", es: "Es su primer año en el colegio.", nl: "Het is zijn of haar eerste jaar op school.", uit: "es soe pri-MER A-njo en el ko-LE-chjo", leeftijd: ["3-5"] },
      { id: "school-bata", es: "¿Tiene que llevar bata?", nl: "Moet hij of zij een schortje aan?", uit: "TJE-ne ke je-BAR BA-ta", leeftijd: ["3-5"],
        tip: "Op veel Spaanse scholen dragen kleuters een schortje (bata) met hun naam erop." },
      { id: "school-reservekleren", es: "¿Hay que traer una muda de ropa?", nl: "Moeten we reservekleren meegeven?", uit: "ai ke tra-ER OE-na MOE-da de RRO-pa", leeftijd: ["3-5"] },
      { id: "school-huiswerk", es: "¿Cuántos deberes tienen al día?", nl: "Hoeveel huiswerk hebben ze per dag?", uit: "KWAN-tos de-BE-res TJE-nen al DI-a", leeftijd: ["8-9", "10-12"] },
      { id: "school-instituto", es: "¿Cómo funciona el paso al instituto?", nl: "Hoe werkt de overstap naar de middelbare school?", uit: "KO-mo foen-THJO-na el PA-so al iens-ti-TOE-to", leeftijd: ["10-12"] },
    ],
    hoor: [
      { es: "Traiga el certificado de empadronamiento.", nl: "Neem het bewijs van inschrijving bij de gemeente mee." },
      { es: "Hay reunión de padres.", nl: "Er is een ouderavond." },
      { es: "Mañana hay excursión.", nl: "Morgen is er een schoolreisje of uitstapje." },
      { es: "Le mandamos un mensaje por la aplicación.", nl: "We sturen u een bericht via de app." },
      { es: "Se ha portado muy bien.", nl: "Hij of zij heeft zich heel goed gedragen." },
    ],
  },
  {
    id: "gemeente", titel: "Gemeente en papieren", icoon: "📄",
    uitleg: "Bij het ayuntamiento (gemeente) schrijf je je in in het padrón. Het NIE en het EU-registratiecertificaat regel je bij de politie of extranjería. Bijna overal heb je een cita previa (afspraak) nodig.",
    zinnen: [
      { id: "gem-padron", es: "Quería empadronarme.", nl: "Ik wil me inschrijven bij de gemeente.", uit: "ke-RI-a em-pa-dro-NAR-me" },
      { id: "gem-padron-gezin", es: "Queremos empadronarnos toda la familia.", nl: "We willen ons met het hele gezin inschrijven.", uit: "ke-RE-mos em-pa-dro-NAR-nos TO-da la fa-MI-lja" },
      { id: "gem-documenten", es: "¿Qué documentos necesito?", nl: "Welke documenten heb ik nodig?", uit: "ke do-koe-MEN-tos ne-the-SI-to" },
      { id: "gem-afspraak", es: "Tengo cita previa a las {uur}.", nl: "Ik heb een afspraak om {uur}.", uit: "TEN-go THI-ta PRE-bja a las {uur}", plekken: { uur: UUR } },
      { id: "gem-nie", es: "¿Dónde se pide el NIE?", nl: "Waar vraag je het NIE aan?", uit: "DON-de se PI-de el E-ne i E" },
      { id: "gem-registro", es: "Vengo por el certificado de registro de la Unión Europea.", nl: "Ik kom voor het registratiecertificaat als EU-burger.",
        uit: "BEN-go por el ther-ti-fi-KA-do de rre-CHIS-tro de la oe-NJON e-oe-ro-PE-a" },
      { id: "gem-paspoort", es: "Aquí tiene mi pasaporte.", nl: "Alstublieft, mijn paspoort.", uit: "a-KI TJE-ne mi pa-sa-POR-te" },
      { id: "gem-huurcontract", es: "Aquí está el contrato de alquiler.", nl: "Hier is het huurcontract.", uit: "a-KI es-TA el kon-TRA-to de al-ki-LER" },
      { id: "gem-tekenen", es: "¿Dónde tengo que firmar?", nl: "Waar moet ik tekenen?", uit: "DON-de TEN-go ke fier-MAR" },
      { id: "gem-kosten", es: "¿Hay que pagar una tasa?", nl: "Moet je ervoor betalen?", uit: "ai ke pa-GAR OE-na TA-sa" },
      { id: "gem-bewijs", es: "¿Me puede dar un justificante?", nl: "Kunt u me een bewijsje geven?", uit: "me PWE-de dar oen choes-ti-fi-KAN-te" },
    ],
    hoor: [
      { es: "Necesita cita previa.", nl: "U heeft een afspraak nodig." },
      { es: "Falta un documento.", nl: "Er ontbreekt een document." },
      { es: "Rellene este formulario.", nl: "Vul dit formulier in." },
      { es: "Coja número y espere.", nl: "Pak een nummertje en wacht." },
      { es: "Tiene que pagar la tasa en el banco.", nl: "U moet de kosten bij de bank betalen." },
      { es: "Vuelva la semana que viene.", nl: "Kom volgende week terug." },
    ],
  },
  {
    id: "bank", titel: "Bank", icoon: "🏦",
    uitleg: "Voor een rekening vraagt de bank meestal je paspoort en NIE. Bizum is de Spaanse manier om elkaar snel geld te sturen, zoals Tikkie.",
    zinnen: [
      { id: "bank-openen", es: "Quería abrir una cuenta.", nl: "Ik wil een rekening openen.", uit: "ke-RI-a a-BRIER OE-na KWEN-ta" },
      { id: "bank-kosten", es: "¿La cuenta tiene comisiones?", nl: "Kost de rekening geld?", uit: "la KWEN-ta TJE-ne ko-mi-SJO-nes" },
      { id: "bank-geen-nie", es: "Todavía no tengo el NIE.", nl: "Ik heb nog geen NIE.", uit: "to-da-BI-a no TEN-go el E-ne i E" },
      { id: "bank-incasso", es: "Quiero domiciliar el recibo {wat}.", nl: "Ik wil de rekening {wat} automatisch laten afschrijven.", uit: "KJE-ro do-mi-thi-LJAR el rre-THI-bo {wat}", plekken: { wat: [
        { es: "de la luz", nl: "van de stroom", uit: "de la loeth" },
        { es: "del agua", nl: "van het water", uit: "del A-gwa" },
        { es: "de internet", nl: "van internet", uit: "de ien-ter-NET" },
      ] } },
      { id: "bank-pas-kapot", es: "Mi tarjeta no funciona.", nl: "Mijn pas werkt niet.", uit: "mi tar-CHE-ta no foen-THJO-na" },
      { id: "bank-bewijs", es: "Necesito un certificado de titularidad de la cuenta.", nl: "Ik heb een bewijs nodig dat de rekening op mijn naam staat.",
        uit: "ne-the-SI-to oen ther-ti-fi-KA-do de ti-toe-la-ri-DAD de la KWEN-ta" },
      { id: "bank-bizum", es: "¿Puedo usar Bizum con esta cuenta?", nl: "Kan ik met deze rekening Bizum gebruiken?", uit: "PWE-do oe-SAR BI-thoem kon ES-ta KWEN-ta" },
      { id: "bank-overmaken", es: "Quiero hacer una transferencia a Holanda.", nl: "Ik wil geld overmaken naar Nederland.", uit: "KJE-ro a-THER OE-na trans-fe-REN-thja a o-LAN-da" },
    ],
    hoor: [
      { es: "¿Tiene NIE?", nl: "Heeft u een NIE?" },
      { es: "Necesitamos un justificante de ingresos.", nl: "We hebben een bewijs van inkomen nodig." },
      { es: "Firme aquí, por favor.", nl: "Teken hier, alstublieft." },
      { es: "La tarjeta le llega por correo.", nl: "De pas komt met de post." },
    ],
  },
  {
    id: "huis", titel: "Huis en huur", icoon: "🏠",
    uitleg: "Huren heet alquilar. Gastos zijn de vaste lasten, de fianza is de borg en de comunidad zijn de servicekosten van het gebouw.",
    zinnen: [
      { id: "huis-zoeken", es: "Estamos buscando un piso de alquiler.", nl: "We zoeken een appartement om te huren.", uit: "es-TA-mos boes-KAN-do oen PI-so de al-ki-LER" },
      { id: "huis-kamers", es: "¿Cuántas habitaciones tiene?", nl: "Hoeveel slaapkamers heeft het?", uit: "KWAN-tas a-bi-ta-THJO-nes TJE-ne" },
      { id: "huis-lasten", es: "¿Los gastos están incluidos?", nl: "Zijn de vaste lasten inbegrepen?", uit: "los GAS-tos es-TAN ien-kloe-I-dos" },
      { id: "huis-borg", es: "¿Cuánto es la fianza?", nl: "Hoeveel is de borg?", uit: "KWAN-to es la FJAN-tha" },
      { id: "huis-dieren", es: "¿Se admiten mascotas?", nl: "Mogen er huisdieren komen?", uit: "se ad-MI-ten mas-KO-tas" },
      { id: "huis-kapot", es: "{wat} no funciona.", nl: "{wat} doet het niet.", uit: "{wat} no foen-THJO-na", plekken: { wat: [
        { es: "la calefacción", nl: "de verwarming", uit: "la ka-le-fak-THJON" },
        { es: "el aire acondicionado", nl: "de airco", uit: "el AI-re a-kon-di-thjo-NA-do" },
        { es: "la lavadora", nl: "de wasmachine", uit: "la la-ba-DO-ra" },
        { es: "la nevera", nl: "de koelkast", uit: "la ne-BE-ra" },
        { es: "el horno", nl: "de oven", uit: "el OR-no" },
      ] } },
      { id: "huis-lek", es: "Hay una fuga de agua.", nl: "Er is een waterlek.", uit: "ai OE-na FOE-ga de A-gwa" },
      { id: "huis-monteur", es: "¿Cuándo puede venir el técnico?", nl: "Wanneer kan de monteur komen?", uit: "KWAN-do PWE-de be-NIER el TEK-ni-ko" },
      { id: "huis-stroom", es: "Quería poner la luz a mi nombre.", nl: "Ik wil de stroom op mijn naam zetten.", uit: "ke-RI-a po-NER la loeth a mi NOM-bre" },
    ],
    hoor: [
      { es: "El contrato es de un año.", nl: "Het contract is voor een jaar." },
      { es: "Son dos meses de fianza.", nl: "De borg is twee maanden huur." },
      { es: "La comunidad está incluida.", nl: "De servicekosten van het gebouw zijn inbegrepen." },
      { es: "Necesito una nómina o un aval.", nl: "Ik heb een loonstrook of een borgsteller nodig." },
    ],
  },
  {
    id: "winkel", titel: "Winkel en markt", icoon: "🛒",
    uitleg: "Op de markt en bij de bakker vraag je eerst wie de laatste is in de rij. Na die persoon ben jij aan de beurt.",
    zinnen: [
      { id: "winkel-laatste", es: "¿Quién es el último?", nl: "Wie is de laatste (in de rij)?", uit: "kjen es el OEL-ti-mo" },
      { id: "winkel-prijs", es: "¿Cuánto cuesta?", nl: "Hoeveel kost het?", uit: "KWAN-to KWES-ta" },
      { id: "winkel-graag", es: "Póngame {hoeveel} {wat}, por favor.", nl: "Doet u mij {hoeveel} {wat}, alstublieft.", uit: "PON-ga-me {hoeveel} {wat}, por fa-BOR", plekken: {
        hoeveel: [
          { es: "medio kilo de", nl: "een pond", uit: "ME-djo KI-lo de" },
          { es: "un kilo de", nl: "een kilo", uit: "oen KI-lo de" },
          { es: "cien gramos de", nl: "100 gram", uit: "thjen GRA-mos de" },
          { es: "doscientos gramos de", nl: "200 gram", uit: "dos-THJEN-tos GRA-mos de" },
        ],
        wat: [
          { es: "tomates", nl: "tomaten", uit: "to-MA-tes" },
          { es: "naranjas", nl: "sinaasappels", uit: "na-RAN-chas" },
          { es: "uvas", nl: "druiven", uit: "OE-bas" },
          { es: "queso", nl: "kaas", uit: "KE-so" },
          { es: "jamón", nl: "ham", uit: "cha-MON" },
        ],
      } },
      { id: "winkel-waar", es: "¿Dónde está {wat}?", nl: "Waar is {wat}?", uit: "DON-de es-TA {wat}", plekken: { wat: [
        { es: "la leche", nl: "de melk", uit: "la LE-tsje" },
        { es: "el pan", nl: "het brood", uit: "el pan" },
        { es: "la fruta", nl: "het fruit", uit: "la FROE-ta" },
        { es: "la caja", nl: "de kassa", uit: "la KA-cha" },
      ] } },
      { id: "winkel-pinnen", es: "¿Puedo pagar con tarjeta?", nl: "Kan ik pinnen?", uit: "PWE-do pa-GAR kon tar-CHE-ta" },
      { id: "winkel-tas", es: "¿Me da una bolsa, por favor?", nl: "Mag ik een tasje?", uit: "me da OE-na BOL-sa, por fa-BOR" },
      { id: "winkel-kijken", es: "Solo estoy mirando, gracias.", nl: "Ik kijk alleen even rond, dank u.", uit: "SO-lo es-TOI mi-RAN-do, GRA-thjas" },
      { id: "winkel-maat", es: "¿Tiene esto en otra talla?", nl: "Heeft u dit in een andere maat?", uit: "TJE-ne ES-to en O-tra TA-ja" },
    ],
    hoor: [
      { es: "¿Algo más?", nl: "Nog iets?" },
      { es: "¿Quiere bolsa?", nl: "Wilt u een tasje?" },
      { es: "¿Con tarjeta o en efectivo?", nl: "Met de pas of contant?" },
      { es: "Son doce euros con cincuenta.", nl: "Dat is twaalf euro vijftig." },
      { es: "¿Tiene la tarjeta de cliente?", nl: "Heeft u een klantenkaart?" },
    ],
  },
  {
    id: "eten", titel: "Restaurant en café", icoon: "🍽️",
    uitleg: "Het menú del día is een vast menu met voorgerecht, hoofdgerecht en toetje, meestal alleen bij de lunch (ongeveer 13 tot 16 uur). Avondeten begint vaak pas rond 21 uur.",
    zinnen: [
      { id: "eten-tafel", es: "Una mesa para {aantal}, por favor.", nl: "Een tafel voor {aantal}, alstublieft.", uit: "OE-na ME-sa PA-ra {aantal}, por fa-BOR", plekken: { aantal: [
        { es: "dos", nl: "twee", uit: "dos" }, { es: "tres", nl: "drie", uit: "tres" }, { es: "cuatro", nl: "vier", uit: "KWA-tro" },
        { es: "cinco", nl: "vijf", uit: "THIEN-ko" }, { es: "seis", nl: "zes", uit: "seis" },
      ] } },
      { id: "eten-kindermenu", es: "¿Tienen menú infantil?", nl: "Heeft u een kindermenu?", uit: "TJE-nen me-NOE ien-fan-TIEL" },
      { id: "eten-kinderstoel", es: "¿Tienen una trona?", nl: "Heeft u een kinderstoel?", uit: "TJE-nen OE-na TRO-na", leeftijd: ["3-5"] },
      { id: "eten-wat-zit-erin", es: "¿Qué lleva este plato?", nl: "Wat zit er in dit gerecht?", uit: "ke JE-ba ES-te PLA-to" },
      { id: "eten-allergie", es: "{wie} alergia {stof}.", nl: "{wie} allergisch voor {stof}.", uit: "{wie} a-LER-chja {stof}", plekken: { wie: ALLERGIE_WIE, stof: ALLERGIE_ETEN } },
      { id: "eten-koffie", es: "¿Me pone un café con leche?", nl: "Mag ik een koffie verkeerd?", uit: "me PO-ne oen ka-FE kon LE-tsje" },
      { id: "eten-kraanwater", es: "Agua del grifo, por favor.", nl: "Kraanwater, alstublieft.", uit: "A-gwa del GRI-fo, por fa-BOR" },
      { id: "eten-wc", es: "¿Dónde están los servicios?", nl: "Waar is het toilet?", uit: "DON-de es-TAN los ser-BI-thjos" },
      { id: "eten-rekening", es: "La cuenta, por favor.", nl: "De rekening, alstublieft.", uit: "la KWEN-ta, por fa-BOR" },
    ],
    hoor: [
      { es: "¿Qué les pongo?", nl: "Wat mag het zijn?" },
      { es: "¿Y para beber?", nl: "En wat wilt u drinken?" },
      { es: "¿Para tomar aquí o para llevar?", nl: "Hier opeten of meenemen?" },
      { es: "El menú del día es solo al mediodía.", nl: "Het dagmenu is alleen bij de lunch." },
      { es: "¿Todo bien?", nl: "Is alles goed?" },
    ],
  },
  {
    id: "buren", titel: "Buren en andere ouders", icoon: "👋",
    uitleg: "Tussen ouders, op het schoolplein en met buren zeg je meestal tú (jij). Daarom zijn deze zinnen wat losser dan bij de dokter.",
    zinnen: [
      { id: "buren-nieuw", es: "Hola, somos los nuevos vecinos.", nl: "Hallo, wij zijn de nieuwe buren.", uit: "O-la, SO-mos los NWE-bos be-THI-nos" },
      { id: "buren-klas", es: "Nuestros hijos van a la misma clase.", nl: "Onze kinderen zitten in dezelfde klas.", uit: "NWES-tros I-chos ban a la MIS-ma KLA-se" },
      { id: "buren-speeltuin", es: "¿Hay algún parque bueno para niños por aquí?", nl: "Is er hier ergens een goede speeltuin?", uit: "ai al-GOEN PAR-ke BWE-no PA-ra NI-njos por a-KI" },
      { id: "buren-spelen", es: "¿Quedamos un día para que jueguen?", nl: "Zullen we een keer afspreken om te spelen?", uit: "ke-DA-mos oen DI-a PA-ra ke CHWE-gen" },
      { id: "buren-komen", es: "¿Quiere venir a jugar a casa {dag}?", nl: "Wil je kind {dag} bij ons komen spelen?", uit: "KJE-re be-NIER a choe-GAR a KA-sa {dag}", plekken: { dag: [
        { es: "el sábado", nl: "zaterdag", uit: "el SA-ba-do" },
        { es: "el domingo", nl: "zondag", uit: "el do-MIEN-go" },
        { es: "el viernes por la tarde", nl: "vrijdagmiddag", uit: "el BJER-nes por la TAR-de" },
        { es: "mañana", nl: "morgen", uit: "ma-NJA-na" },
      ] } },
      { id: "buren-hoe-laat", es: "¿A qué hora termina?", nl: "Hoe laat is het afgelopen?", uit: "a ke O-ra ter-MI-na" },
      { id: "buren-whatsapp", es: "¿Me das tu número para el grupo de WhatsApp?", nl: "Mag ik je nummer voor de WhatsAppgroep?", uit: "me das toe NOE-me-ro PA-ra el GROE-po de wats-AP" },
      { id: "buren-uitnodiging", es: "Gracias por la invitación.", nl: "Bedankt voor de uitnodiging.", uit: "GRA-thjas por la ien-bi-ta-THJON" },
      { id: "buren-cadeau", es: "¿Qué le puedo regalar?", nl: "Wat kan ik hem of haar cadeau geven?", uit: "ke le PWE-do rre-ga-LAR" },
    ],
    hoor: [
      { es: "¿De dónde sois?", nl: "Waar komen jullie vandaan?" },
      { es: "¿Cuánto tiempo lleváis aquí?", nl: "Hoe lang wonen jullie hier al?" },
      { es: "El cumple es el sábado en el parque de bolas.", nl: "Het verjaardagsfeestje is zaterdag in de binnenspeeltuin." },
      { es: "Te añado al grupo.", nl: "Ik voeg je toe aan de groep." },
      { es: "¡Bienvenidos!", nl: "Welkom!" },
    ],
  },
  {
    id: "nood", titel: "Noodgeval", icoon: "🚨",
    uitleg: "Bel 112: gratis, ook zonder beltegoed, en je kunt vaak in het Engels terecht. Zet je adres in het Spaans als notitie in je telefoon, dan kun je het voorlezen.",
    zinnen: [
      { id: "nood-help", es: "¡Ayuda!", nl: "Help!", uit: "a-JOE-da" },
      { id: "nood-ambulance", es: "Necesito una ambulancia.", nl: "Ik heb een ambulance nodig.", uit: "ne-the-SI-to OE-na am-boe-LAN-thja" },
      { id: "nood-kwijt", es: "He perdido a {kind}.", nl: "Ik ben {kind} kwijt.", uit: "e per-DI-do a {kind}", plekken: { kind: KIND } },
      { id: "nood-beschrijving", es: "Tiene {jaar} años y lleva una camiseta {kleur}.", nl: "Hij of zij is {jaar} jaar en heeft een {kleur} T-shirt aan.",
        uit: "TJE-ne {jaar} A-njos i JE-ba OE-na ka-mi-SE-ta {kleur}", plekken: { jaar: LEEFTIJD, kleur: [
          { es: "roja", nl: "rood", uit: "RRO-cha" }, { es: "azul", nl: "blauw", uit: "a-THOEL" }, { es: "verde", nl: "groen", uit: "BER-de" },
          { es: "amarilla", nl: "geel", uit: "a-ma-RI-ja" }, { es: "blanca", nl: "wit", uit: "BLAN-ka" }, { es: "negra", nl: "zwart", uit: "NE-gra" },
          { es: "rosa", nl: "roze", uit: "RRO-sa" },
        ] } },
      { id: "nood-ongeluk", es: "Ha habido un accidente.", nl: "Er is een ongeluk gebeurd.", uit: "a a-BI-do oen ak-thi-DEN-te" },
      { id: "nood-ademt", es: "{kind} no respira bien.", nl: "{kind} ademt niet goed.", uit: "{kind} no rres-PI-ra bjen", plekken: { kind: KIND } },
      { id: "nood-ingeslikt", es: "Se ha tragado algo.", nl: "Hij of zij heeft iets ingeslikt.", uit: "se a tra-GA-do AL-go" },
      { id: "nood-ziekenhuis", es: "¿Dónde está el hospital más cercano?", nl: "Waar is het dichtstbijzijnde ziekenhuis?", uit: "DON-de es-TA el os-pi-TAL mas ther-KA-no" },
      { id: "nood-spoed", es: "¿Dónde están las urgencias?", nl: "Waar is de spoedeisende hulp?", uit: "DON-de es-TAN las oer-CHEN-thjas" },
      { id: "nood-politie", es: "Llame a la policía, por favor.", nl: "Belt u de politie, alstublieft.", uit: "JA-me a la po-li-THI-a, por fa-BOR" },
      { id: "nood-bestolen", es: "Nos han robado.", nl: "We zijn bestolen.", uit: "nos an rro-BA-do" },
    ],
    hoor: [
      { es: "¿Cuál es su emergencia?", nl: "Wat is uw noodgeval?" },
      { es: "¿Dónde está usted?", nl: "Waar bent u?" },
      { es: "¿Está consciente?", nl: "Is hij of zij bij bewustzijn?" },
      { es: "¿Respira?", nl: "Ademt hij of zij?" },
      { es: "No cuelgue.", nl: "Hang niet op." },
      { es: "La ambulancia ya va de camino.", nl: "De ambulance is onderweg." },
    ],
  },
  {
    id: "telefoon", titel: "Bellen en afspraken", icoon: "📞",
    uitleg: "Spanjaarden nemen vaak op met ¿Dígame? (zegt u het maar) of ¿Sí? Vraag gerust om een WhatsApp of mail: dan heb je het op schrift.",
    zinnen: [
      { id: "tel-afspraak", es: "Hola, llamo para pedir una cita.", nl: "Hallo, ik bel om een afspraak te maken.", uit: "O-la, JA-mo PA-ra pe-DIER OE-na THI-ta" },
      { id: "tel-wanneer", es: "¿Tiene algo {wanneer}?", nl: "Heeft u iets {wanneer}?", uit: "TJE-ne AL-go {wanneer}", plekken: { wanneer: [
        { es: "esta semana", nl: "deze week", uit: "ES-ta se-MA-na" },
        { es: "la semana que viene", nl: "volgende week", uit: "la se-MA-na ke BJE-ne" },
        { es: "por la mañana", nl: "'s ochtends", uit: "por la ma-NJA-na" },
        { es: "por la tarde", nl: "'s middags", uit: "por la TAR-de" },
      ] } },
      { id: "tel-goed", es: "Me viene bien.", nl: "Dat komt me goed uit.", uit: "me BJE-ne bjen" },
      { id: "tel-afzeggen", es: "Quería cancelar mi cita.", nl: "Ik wil mijn afspraak afzeggen.", uit: "ke-RI-a kan-the-LAR mi THI-ta" },
      { id: "tel-verstaan", es: "Perdone, no le oigo bien.", nl: "Sorry, ik versta u niet goed.", uit: "per-DO-ne, no le OI-go bjen" },
      { id: "tel-schriftelijk", es: "¿Me lo puede mandar por WhatsApp o por correo?", nl: "Kunt u het me via WhatsApp of mail sturen?", uit: "me lo PWE-de man-DAR por wats-AP o por ko-RRE-o" },
      { id: "tel-wie", es: "¿Con quién hablo?", nl: "Met wie spreek ik?", uit: "kon kjen A-blo" },
      { id: "tel-later", es: "Le llamo más tarde.", nl: "Ik bel u later terug.", uit: "le JA-mo mas TAR-de" },
    ],
    hoor: [
      { es: "¿Dígame?", nl: "Hallo, zegt u het maar?" },
      { es: "¿De parte de quién?", nl: "Wie kan ik zeggen dat er belt?" },
      { es: "No se retire.", nl: "Blijft u aan de lijn." },
      { es: "Le paso.", nl: "Ik verbind u door." },
      { es: "El lunes a las diez, ¿le viene bien?", nl: "Maandag om tien uur, komt dat uit?" },
    ],
  },
  {
    id: "auto", titel: "Auto en garage", icoon: "🚗",
    uitleg: "De ITV is de Spaanse APK. Bij de pomp tank je meestal zelf en betaal je binnen.",
    zinnen: [
      { id: "auto-parkeren", es: "¿Dónde puedo aparcar?", nl: "Waar kan ik parkeren?", uit: "DON-de PWE-do a-par-KAR" },
      { id: "auto-geluid", es: "El coche hace un ruido raro.", nl: "De auto maakt een raar geluid.", uit: "el KO-tsje A-the oen RRWI-do RRA-ro" },
      { id: "auto-band", es: "Tengo una rueda pinchada.", nl: "Ik heb een lekke band.", uit: "TEN-go OE-na RRWE-da pien-TSJA-da" },
      { id: "auto-itv", es: "Tengo que pasar la ITV.", nl: "Mijn auto moet door de keuring (APK).", uit: "TEN-go ke pa-SAR la I TE OE-be" },
      { id: "auto-offerte", es: "¿Me puede dar un presupuesto?", nl: "Kunt u me een prijsopgave geven?", uit: "me PWE-de dar oen pre-soe-PWES-to" },
      { id: "auto-hoe-lang", es: "¿Cuánto tardan en arreglarlo?", nl: "Hoe lang duurt de reparatie?", uit: "KWAN-to TAR-dan en a-rre-GLAR-lo" },
    ],
    hoor: [
      { es: "¿Gasolina o diésel?", nl: "Benzine of diesel?" },
      { es: "Documentación, por favor.", nl: "Uw papieren, alstublieft." },
      { es: "Aquí no se puede aparcar.", nl: "Hier mag je niet parkeren." },
      { es: "Estará listo mañana.", nl: "Hij is morgen klaar." },
    ],
  },
];

export const situatie = (id: string | null | undefined) => SITUATIES.find((s) => s.id === id);
export const ALLE_ZINNEN = SITUATIES.flatMap((s) => s.zinnen.map((z) => ({ ...z, situatie: s.id })));

// De gekozen invulwoorden per plek (index in de lijst). Zonder keuze: het eerste woord.
export type Keuze = Record<string, number>;

const hoofdletter = (t: string) => t.replace(/^([¿¡«"]*)(\p{L})/u, (_, a: string, b: string) => a + b.toLocaleUpperCase("es"));

// Vul de plekken in voor de Spaanse zin, de Nederlandse betekenis en de uitspraak.
export function vulZin(z: Zin, k: Keuze = {}) {
  const vul = (t: string, veld: keyof Optie) =>
    t.replace(/\{(\w+)\}/g, (_, p: string) => z.plekken?.[p]?.[k[p] ?? 0]?.[veld] ?? "");
  return { es: hoofdletter(vul(z.es, "es")), nl: hoofdletter(vul(z.nl, "nl")), uit: vul(z.uit, "uit") };
}

// Welke situaties passen nu bij het gezin, op basis van de fase in de Verhuisgids.
export const VOOR_FASE: Record<"voor" | "aankomst" | "later", { ids: string[]; waarom: string }> = {
  voor: { ids: ["basis", "gemeente", "huis", "school"], waarom: "Jullie bereiden de verhuizing voor. Dit heb je in de eerste weken het eerst nodig:" },
  aankomst: { ids: ["gemeente", "huisarts", "school", "bank"], waarom: "Jullie zitten in de eerste maanden. Hier heb je nu het meest aan:" },
  later: { ids: ["school", "buren", "huisarts", "telefoon"], waarom: "Jullie wonen er nu. Voor het dagelijks leven en nieuwe vrienden:" },
};

// Welke situatie past bij een stap van de Verhuisgids (alleen als jullie naar Spanje gaan).
const PER_STAP: Record<string, string> = {
  "school-kiezen": "school", "school-start": "school", "school-evaluatie": "school",
  nie: "gemeente", empadronamiento: "gemeente", "registro-ue": "gemeente", gestoria: "gemeente",
  "zorg-regelen": "huisarts", "zorg-es": "huisarts", medisch: "huisarts",
  "bank-es": "bank", hypotheek: "bank",
  buurt: "buren", verzekeringen: "telefoon",
  "auto-es": "auto", rijbewijs: "auto",
  "spaans-kinderen": "basis",
};
export const situatieVanStap = (stapId: string) => situatie(PER_STAP[stapId]);
