// Zinnen voor ouders: gerichte zinnen per situatie (huisarts, school, gemeente ...) in de taal van het land waar je heen gaat.
// Alles staat in de app: werkt zonder internet, er gaat niets over het gezin naar een server.
// De stem (Lydia, ElevenLabs) maakt elke zin één keer voor iedereen; zie src/lib/stem.ts.
//
// De teksten staan in de taalpakketten (src/taal/*.json), sleutels "zin.*":
//   zin.<zin-id>                 de zin (Spaans pakket) en de betekenis (Nederlands pakket)
//   zin.<zin-id>.uit             de uitspraak, geschreven voor wie de uitleg leest (pakket van de lezer: nu Nederlands en Duits)
//   zin.<zin-id>.lezer.<taal>    (in het pakket van de doeltaal) een eigen versie van de zin voor lezers van die taal,
//                                bijv. "Somos alemanes" voor Duitse lezers in plaats van "Somos holandeses"
//   zin.<zin-id>.tip             tip bij de zin
//   zin.<zin-id>.<plek>.<n>      invulwoorden die bij één zin horen; zin.lijst.<naam>.<n> = vaste lijstjes
//   zin.sit.<situatie>.titel / .uitleg, zin.<situatie>.hoor.<n> = wat je te horen krijgt
// Hieronder staat alleen de opbouw: welke zinnen, welke invulplekken en voor welke leeftijd.
//
// Een zin kan invulplekken hebben, zoals {kind} of {waar}. De ouder kiest uit vaste woorden, zodat de zin
// klopt (lidwoorden, mannelijk/vrouwelijk) en de opname voor alle gezinnen hetzelfde blijft. Geen vrije tekst:
// dan zouden namen of adressen naar de stemdienst kunnen gaan.
// Uitspraak: geschreven zoals de lezer het in de eigen taal leest (Nederlands of Duits). HOOFDLETTERS = klemtoon. Uitleg in UITSPRAAK_UITLEG.
// Een zin-id nooit hergebruiken voor iets anders (bewaarde zinnen staan op id).

import type { AgeBand } from "./ageBands";
import { heeftTekst, huidigeLeesTaal, meertalig, tekst, ui } from "./taalpakket";

// Betekenis, uitleg, tips en uitspraak staan in de taal van wie leest (de taal van de app).
export const LEZER = huidigeLeesTaal();

export type Optie = { doel: string; nl: string; uit: string; [taal: string]: string };
export type Zin = {
  id: string;
  // De zin in de doeltaal (de taal van het land waar jullie heen gaan).
  doel: string;
  nl: string;
  uit: string;
  plekken?: Record<string, Optie[]>;
  // Alleen voor gezinnen met kinderen in deze leeftijdsgroepen vooraan; anders onder "Meer zinnen".
  leeftijd?: AgeBand[];
  tip?: string;
  situatie: string;
};
export type Hoor = { doel: string; nl: string; [taal: string]: string };
export type Situatie = { id: string; titel: string; icoon: string; uitleg: string; zinnen: Zin[]; hoor: Hoor[] };

export const UITSPRAAK_UITLEG = tekst(LEZER, "zin.uitspraak.uitleg");

// Een tekst-object met de taalvelden uit de pakketten, plus de uitspraak (en eventueel tip) voor de lezer.
const metUitspraak = <T extends object>(sleutel: string, vast: T) =>
  meertalig(sleutel, Object.defineProperty(vast, "uit", { get: () => uitspraak(sleutel), enumerable: true }));

// De uitspraak is geschreven voor lezers van één taal (nu Nederlands en Duits). Heeft de taal van de lezer er geen, dan geen
// uitspraak: die van een andere taal zou verkeerd gelezen worden.
const uitspraak = (sleutel: string) => (heeftTekst(LEZER, sleutel + ".uit") ? tekst(LEZER, sleutel + ".uit") : "");


// Vaste invulwoorden die vaker terugkomen (aantal woorden per lijstje).
const LIJST_LENGTE: Record<string, number> = { kind: 2, uur: 6, leeftijd: 10, allergie_wie: 3, allergie_eten: 5 };

type ZinOpbouw = { id: string; plekken?: Record<string, string | number>; leeftijd?: AgeBand[]; tip?: true };
type SituatieOpbouw = { id: string; icoon: string; hoor: number; zinnen: ZinOpbouw[] };

// plekken: een naam = een vast lijstje hierboven, een getal = zoveel eigen invulwoorden bij deze zin.
const OPBOUW: SituatieOpbouw[] = [
  {
    id: "basis", icoon: "🆘", hoor: 4,
    zinnen: [
      { id: "basis-hola", tip: true },
      { id: "basis-niet-goed" },
      { id: "basis-langzaam" },
      { id: "basis-herhalen" },
      { id: "basis-snap-niet" },
      { id: "basis-opschrijven", tip: true },
      { id: "basis-engels" },
      { id: "basis-moment" },
      { id: "basis-nieuw" },
      { id: "basis-dank" },
    ],
  },
  {
    id: "huisarts", icoon: "🩺", hoor: 6,
    zinnen: [
      { id: "arts-afspraak" },
      { id: "arts-kinderarts", plekken: { kind: "kind" } },
      { id: "arts-ik-heb-afspraak", plekken: { uur: "uur" } },
      { id: "arts-pijn", plekken: { waar: 6 } },
      { id: "arts-pijn-kind", plekken: { kind: "kind", waar: 4 } },
      { id: "arts-koorts", plekken: { kind: "kind", sinds: 4 } },
      { id: "arts-allergie", plekken: { wie: "allergie_wie", stof: 6 } },
      { id: "arts-geen-pas" },
      { id: "apo-recept" },
      { id: "apo-koorts-kind" },
      { id: "apo-hoe-vaak" },
    ],
  },
  {
    id: "school", icoon: "🎒", hoor: 5,
    zinnen: [
      { id: "school-inschrijven", plekken: { kind: "kind" } },
      { id: "school-leeftijd", plekken: { kind: "kind", jaar: "leeftijd" } },
      { id: "school-geen-spaans" },
      { id: "school-hulp-taal" },
      { id: "school-tijden" },
      { id: "school-comedor" },
      { id: "school-ziek", plekken: { ziek: 2 } },
      { id: "school-juf" },
      { id: "school-hoe-gaat" },
      { id: "school-meenemen" },
      { id: "school-eerste-jaar", leeftijd: ["3-5"] },
      { id: "school-bata", leeftijd: ["3-5"], tip: true },
      { id: "school-reservekleren", leeftijd: ["3-5"] },
      { id: "school-huiswerk", leeftijd: ["8-9","10-12"] },
      { id: "school-instituto", leeftijd: ["10-12"] },
    ],
  },
  {
    id: "gemeente", icoon: "📄", hoor: 6,
    zinnen: [
      { id: "gem-padron" },
      { id: "gem-padron-gezin" },
      { id: "gem-documenten" },
      { id: "gem-afspraak", plekken: { uur: "uur" } },
      { id: "gem-nie" },
      { id: "gem-registro" },
      { id: "gem-paspoort" },
      { id: "gem-huurcontract" },
      { id: "gem-tekenen" },
      { id: "gem-kosten" },
      { id: "gem-bewijs" },
    ],
  },
  {
    id: "bank", icoon: "🏦", hoor: 4,
    zinnen: [
      { id: "bank-openen" },
      { id: "bank-kosten" },
      { id: "bank-geen-nie" },
      { id: "bank-incasso", plekken: { wat: 3 } },
      { id: "bank-pas-kapot" },
      { id: "bank-bewijs" },
      { id: "bank-bizum" },
      { id: "bank-overmaken" },
    ],
  },
  {
    id: "huis", icoon: "🏠", hoor: 4,
    zinnen: [
      { id: "huis-zoeken" },
      { id: "huis-kamers" },
      { id: "huis-lasten" },
      { id: "huis-borg" },
      { id: "huis-dieren" },
      { id: "huis-kapot", plekken: { wat: 5 } },
      { id: "huis-lek" },
      { id: "huis-monteur" },
      { id: "huis-stroom" },
    ],
  },
  {
    id: "winkel", icoon: "🛒", hoor: 5,
    zinnen: [
      { id: "winkel-laatste" },
      { id: "winkel-prijs" },
      { id: "winkel-graag", plekken: { hoeveel: 4, wat: 5 } },
      { id: "winkel-waar", plekken: { wat: 4 } },
      { id: "winkel-pinnen" },
      { id: "winkel-tas" },
      { id: "winkel-kijken" },
      { id: "winkel-maat" },
    ],
  },
  {
    id: "eten", icoon: "🍽️", hoor: 5,
    zinnen: [
      { id: "eten-tafel", plekken: { aantal: 5 } },
      { id: "eten-kindermenu" },
      { id: "eten-kinderstoel", leeftijd: ["3-5"] },
      { id: "eten-wat-zit-erin" },
      { id: "eten-allergie", plekken: { wie: "allergie_wie", stof: "allergie_eten" } },
      { id: "eten-koffie" },
      { id: "eten-kraanwater" },
      { id: "eten-wc" },
      { id: "eten-rekening" },
    ],
  },
  {
    id: "buren", icoon: "👋", hoor: 5,
    zinnen: [
      { id: "buren-nieuw" },
      { id: "buren-klas" },
      { id: "buren-speeltuin" },
      { id: "buren-spelen" },
      { id: "buren-komen", plekken: { dag: 4 } },
      { id: "buren-hoe-laat" },
      { id: "buren-whatsapp" },
      { id: "buren-uitnodiging" },
      { id: "buren-cadeau" },
    ],
  },
  {
    id: "nood", icoon: "🚨", hoor: 6,
    zinnen: [
      { id: "nood-help" },
      { id: "nood-ambulance" },
      { id: "nood-kwijt", plekken: { kind: "kind" } },
      { id: "nood-beschrijving", plekken: { jaar: "leeftijd", kleur: 7 } },
      { id: "nood-ongeluk" },
      { id: "nood-ademt", plekken: { kind: "kind" } },
      { id: "nood-ingeslikt" },
      { id: "nood-ziekenhuis" },
      { id: "nood-spoed" },
      { id: "nood-politie" },
      { id: "nood-bestolen" },
    ],
  },
  {
    id: "telefoon", icoon: "📞", hoor: 5,
    zinnen: [
      { id: "tel-afspraak" },
      { id: "tel-wanneer", plekken: { wanneer: 4 } },
      { id: "tel-goed" },
      { id: "tel-afzeggen" },
      { id: "tel-verstaan" },
      { id: "tel-schriftelijk" },
      { id: "tel-wie" },
      { id: "tel-later" },
    ],
  },
  {
    id: "auto", icoon: "🚗", hoor: 4,
    zinnen: [
      { id: "auto-parkeren" },
      { id: "auto-geluid" },
      { id: "auto-band" },
      { id: "auto-itv" },
      { id: "auto-offerte" },
      { id: "auto-hoe-lang" },
    ],
  },
];

// Per doeltaal een eigen set: Spaans staat onder "zin.", de andere talen onder "zin-<taal>." (bijv. zin-de.).
// Elke set heeft dezelfde opbouw, maar de zinnen zelf passen bij het land (Anmeldung, council tax, BSN ...).
export const DOELTALEN = ["es", "de", "en", "nl"] as const;
const PER_LAND: Record<string, string> = { ES: "es", DE: "de", GB: "en", NL: "nl" };
/** De taal van de zinnen voor een land van bestemming, of null als er (nog) geen set is. */
export const doelVanLand = (land: string): string | null => PER_LAND[land] ?? null;
const voorvoegsel = (doel: string) => (doel === "es" ? "zin." : `zin-${doel}.`);

// Een tekst-object met de taalvelden uit de pakketten, plus de zin in de doeltaal en de uitspraak voor de lezer.
// Heeft de doeltaal een eigen versie van de zin voor deze lezer (zin.<id>.lezer.<taal>), dan die.
function metDoel<T extends object>(doel: string, sleutel: string, vast: T) {
  const eigen = `${sleutel}.lezer.${LEZER}`;
  Object.defineProperty(vast, "doel", { get: () => tekst(doel, heeftTekst(doel, eigen) ? eigen : sleutel), enumerable: true });
  return metUitspraak(sleutel, vast);
}

export type ZinSet = {
  doel: string;
  situaties: Situatie[];
  alle: Zin[];
  situatie: (id: string | null | undefined) => Situatie | undefined;
  metUitspraak: boolean;
};

function maakSet(doel: string): ZinSet {
  const vv = voorvoegsel(doel);
  const optieVan = (sleutel: string) => metDoel(doel, sleutel, {}) as unknown as Optie;
  const lijstVan = (sleutel: string, n: number) => Array.from({ length: n }, (_, i) => optieVan(`${sleutel}.${i}`));
  const lijsten: Record<string, Optie[]> = Object.fromEntries(Object.entries(LIJST_LENGTE).map(([naam, n]) => [naam, lijstVan(`${vv}lijst.${naam}`, n)]));
  const maakZin = (z: ZinOpbouw, situatie: string): Zin => {
    const sleutel = vv + z.id;
    const vast: Record<string, unknown> = { id: z.id, situatie };
    if (z.plekken) vast.plekken = Object.fromEntries(Object.entries(z.plekken).map(([p, v]) =>
      [p, typeof v === "number" ? lijstVan(`${sleutel}.${p}`, v) : lijsten[v]]));
    if (z.leeftijd) vast.leeftijd = z.leeftijd;
    if (z.tip) Object.defineProperty(vast, "tip", { get: () => tekst(LEZER, sleutel + ".tip"), enumerable: true });
    return metDoel(doel, sleutel, vast) as unknown as Zin;
  };
  const situaties = OPBOUW.map((s) => {
    const sit = { id: s.id, icoon: s.icoon, zinnen: s.zinnen.map((z) => maakZin(z, s.id)),
      hoor: Array.from({ length: s.hoor }, (_, i) => metDoel(doel, `${vv}${s.id}.hoor.${i}`, {}) as unknown as Hoor) } as Situatie;
    Object.defineProperty(sit, "titel", { get: () => tekst(LEZER, `${vv}sit.${s.id}.titel`), enumerable: true });
    Object.defineProperty(sit, "uitleg", { get: () => tekst(LEZER, `${vv}sit.${s.id}.uitleg`), enumerable: true });
    return sit;
  });
  const alle = situaties.flatMap((s) => s.zinnen);
  return {
    doel, situaties, alle,
    situatie: (id) => situaties.find((s) => s.id === id),
    // Uitspraak is er alleen als de lezer er een heeft in deze set.
    metUitspraak: alle.some((z) => heeftTekst(LEZER, `${vv}${z.id}.uit`)),
  };
}

const SETS: Record<string, ZinSet> = {};
/** De zinnen voor één doeltaal (es, de, en, nl). Onbekende taal: de Spaanse set. */
export function zinnenVoor(doel: string | null | undefined): ZinSet {
  const d = doel && (DOELTALEN as readonly string[]).includes(doel) ? doel : "es";
  return (SETS[d] ??= maakSet(d));
}

/** De zin in de taal van de lezer. */
export const betekenis = (z: Zin) => (z as unknown as Record<string, string>)[LEZER] ?? z.nl;

// De gekozen invulwoorden per plek (index in de lijst). Zonder keuze: het eerste woord.
export type Keuze = Record<string, number>;

const hoofdletter = (t: string) => t.replace(/^([¿¡«"]*)(\p{L})/u, (_, a: string, b: string) => a + b.toLocaleUpperCase());

// Vul de plekken in voor de zin in de doeltaal, de betekenis in de taal van de lezer en de uitspraak.
export function vulZin(z: Zin, k: Keuze = {}) {
  const vul = (t: string, veld: keyof Optie) =>
    t.replace(/\{(\w+)\}/g, (_, p: string) => z.plekken?.[p]?.[k[p] ?? 0]?.[veld] ?? "");
  return { doel: hoofdletter(vul(z.doel, "doel")), betekenis: hoofdletter(vul(betekenis(z), LEZER)), uit: vul(z.uit, "uit") };
}

// Welke situaties passen nu bij het gezin, op basis van de fase in de Verhuisgids.
export const VOOR_FASE: Record<"voor" | "aankomst" | "later", { ids: string[]; waarom: string }> = {
  voor: { ids: ["basis", "gemeente", "huis", "school"], waarom: ui("ui.lib.zinnen.jullie_bereiden_de_verhuizing_voor") },
  aankomst: { ids: ["gemeente", "huisarts", "school", "bank"], waarom: ui("ui.lib.zinnen.jullie_zitten_in_de_eerste") },
  later: { ids: ["school", "buren", "huisarts", "telefoon"], waarom: ui("ui.lib.zinnen.jullie_wonen_er_nu_voor") },
};

// Welke situatie past bij een stap van de Verhuisgids (als er zinnen zijn voor het land van bestemming).
const PER_STAP: Record<string, string> = {
  "school-kiezen": "school", "school-start": "school", "school-evaluatie": "school",
  nie: "gemeente", empadronamiento: "gemeente", "registro-ue": "gemeente", gestoria: "gemeente",
  "zorg-regelen": "huisarts", "zorg-es": "huisarts", medisch: "huisarts",
  "bank-es": "bank", hypotheek: "bank",
  buurt: "buren", verzekeringen: "telefoon",
  "auto-es": "auto", rijbewijs: "auto",
  "spaans-kinderen": "basis",
  "nl-taal-kinderen": "basis", "nl-school": "school", "nl-inschrijven": "gemeente", "nl-zorgverzekering": "huisarts",
  "nl-bank": "bank", "nl-huisarts": "huisarts", "nl-auto": "auto",
  "de-anmeldung": "gemeente", "de-bank": "bank", "de-arzt": "huisarts", "de-rundfunkbeitrag": "huis", "de-haftpflicht": "huis", "de-auto": "auto", "de-deutsch": "basis", "gb-kinderopvang": "school", "gb-huis": "huis", "gb-school": "school", "gb-gp": "huisarts", "gb-bank": "bank", "gb-ni-nummer": "gemeente", "gb-council-tax": "gemeente", "gb-auto": "auto", "gb-engels": "basis", "gb-child-benefit": "gemeente",
};
export const situatieVanStap = (stapId: string, naar: string) => {
  const doel = doelVanLand(naar);
  return doel ? zinnenVoor(doel).situatie(PER_STAP[stapId]) : undefined;
};
