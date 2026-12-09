// Topografie: vragen op de landkaart (tikken of kiezen), per leeftijdsgroep en niveau.
// Kleuters: land en water, vlaggen en de vorm van een land. Daarna werelddelen, provincies,
// Spanje en Europa. Alle kaarten zitten in de app (werkt zonder internet).
import type { AgeBand } from "../../../lib/ageBands";
import { type BankVraag, kiesUitBank, maakOpties, schud, vanBank } from "./bank";
import type { Gebied, Kaart } from "./kaart";
import { KAART_ES, KAART_EUROPA, KAART_NL, KAART_WERELD } from "./kaartdata";
import type { VakVraag } from "./vakken";

const pak = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const gebied = (k: Kaart, naam: string) => k.gebieden.find((g) => g.naam === naam)!;
const punt = (k: Kaart, naam: string) => k.punten.find((p) => p.naam === naam)!;
const vraagbaar = (k: Kaart) => k.gebieden.filter((g) => g.vraag !== false);

// Foute antwoorden: andere namen uit dezelfde groep.
function opties(goed: string, groep: string[], n: number) {
  return maakOpties([goed, ...schud(groep.filter((x) => x !== goed)).slice(0, n - 1)]);
}

function tik(k: Kaart, g: Gebied, extra = ""): VakVraag {
  return { vraag: `Tik op ${g.naam}.`, kaart: k, tik: [g.id], opties: [], goed: -1,
    uitleg: `${extra || `Hier ligt ${g.naam}.`}` };
}
function wijs(k: Kaart, g: Gebied, groep: Gebied[], n: number, soort = "gebied"): VakVraag {
  return { vraag: `Welk ${soort} is geel?`, kaart: k, kleuren: { [g.id]: "doel" },
    ...opties(g.naam, groep.map((x) => x.naam), n), uitleg: `Het gele ${soort} is ${g.naam}.` };
}
function welkeStad(k: Kaart, stad: string, groep: string[], n: number, soort = "stad"): VakVraag {
  return { vraag: `Welke ${soort} is dit?`, kaart: k, punt: punt(k, stad), ...opties(stad, groep, n), uitleg: `Dit is ${stad}.` };
}
function stadIn(k: Kaart, stad: string, gebiedNaam: string, soort: string): VakVraag {
  const g = gebied(k, gebiedNaam);
  return { vraag: `${stad} is de stip. Tik op de ${soort} waar ${stad} ligt.`, kaart: k, punt: punt(k, stad), tik: [g.id],
    opties: [], goed: -1, uitleg: `${stad} ligt in ${g.naam}.` };
}
function tekst(vraag: string, goed: string, groep: string[], n: number, uitleg: string): VakVraag {
  return { vraag, ...opties(goed, groep, n), uitleg };
}

// --- Gegevens ---
const WERELDDELEN = ["Europa", "Azië", "Afrika", "Noord-Amerika", "Zuid-Amerika", "Oceanië", "Antarctica"];
const OCEANEN = ["Atlantische Oceaan", "Stille Oceaan", "Indische Oceaan", "Noordelijke IJszee", "Zuidelijke Oceaan"];

const PROVINCIEHOOFDSTAD: Record<string, string> = {
  Groningen: "Groningen", Friesland: "Leeuwarden", Drenthe: "Assen", Overijssel: "Zwolle", Flevoland: "Lelystad",
  Gelderland: "Arnhem", Utrecht: "Utrecht", "Noord-Holland": "Haarlem", "Zuid-Holland": "Den Haag", Zeeland: "Middelburg",
  "Noord-Brabant": "'s-Hertogenbosch", Limburg: "Maastricht",
};
const STAD_PROVINCIE: Record<string, string> = {
  Amsterdam: "Noord-Holland", Rotterdam: "Zuid-Holland", "Den Haag": "Zuid-Holland", Utrecht: "Utrecht", Eindhoven: "Noord-Brabant",
  Groningen: "Groningen", Maastricht: "Limburg", Zwolle: "Overijssel", Arnhem: "Gelderland", Leeuwarden: "Friesland",
  Middelburg: "Zeeland", "'s-Hertogenbosch": "Noord-Brabant", Haarlem: "Noord-Holland", Lelystad: "Flevoland", Assen: "Drenthe",
  Nijmegen: "Gelderland", Enschede: "Overijssel", Tilburg: "Noord-Brabant", Breda: "Noord-Brabant", Almere: "Flevoland",
};
const GROTE_STEDEN_NL = ["Amsterdam", "Rotterdam", "Den Haag", "Utrecht", "Eindhoven", "Groningen", "Maastricht"];

const STAD_REGIO_ES: Record<string, string> = {
  Madrid: "Madrid", Barcelona: "Catalonië", Valencia: "Valencia", Sevilla: "Andalusië", "Málaga": "Andalusië", Bilbao: "Baskenland",
  Zaragoza: "Aragón", Granada: "Andalusië", Palma: "Balearen", Alicante: "Valencia", "Santiago de Compostela": "Galicië",
  "Córdoba": "Andalusië", Murcia: "Murcia", Salamanca: "Castilië en León", Toledo: "Castilië-La Mancha",
};
const GROTE_STEDEN_ES = ["Madrid", "Barcelona", "Valencia", "Sevilla", "Málaga", "Bilbao", "Zaragoza", "Palma"];
const REGIO_HOOFDSTAD_ES: Record<string, string> = {
  "Andalusië": "Sevilla", "Aragón": "Zaragoza", "Asturië": "Oviedo", Balearen: "Palma", "Cantabrië": "Santander",
  "Castilië-La Mancha": "Toledo", "Catalonië": "Barcelona", Extremadura: "Mérida", "Galicië": "Santiago de Compostela",
  "La Rioja": "Logroño", Madrid: "Madrid", Murcia: "Murcia", Navarra: "Pamplona", Baskenland: "Vitoria-Gasteiz", Valencia: "Valencia",
};

const HOOFDSTAD_EU: Record<string, string> = {
  Amsterdam: "Nederland", Madrid: "Spanje", Parijs: "Frankrijk", Berlijn: "Duitsland", Londen: "Verenigd Koninkrijk",
  Rome: "Italië", Brussel: "België", Lissabon: "Portugal", Wenen: "Oostenrijk", Kopenhagen: "Denemarken", Oslo: "Noorwegen",
  Stockholm: "Zweden", Helsinki: "Finland", Warschau: "Polen", Athene: "Griekenland", Dublin: "Ierland", Praag: "Tsjechië",
  Boedapest: "Hongarije", Bern: "Zwitserland", Reykjavik: "IJsland",
};

// --- Kleuters: plaatjes en voorlezen ---
const KLEUTER: BankVraag[] = [
  [1, "Welke vlag is van Nederland?", ["🇳🇱", "🇪🇸", "🇩🇪"], "De vlag van Nederland is rood, wit en blauw."],
  [1, "Welke kleur heeft water op een kaart?", ["🔵 blauw", "🔴 rood", "🟤 bruin"], "Op een kaart is water blauw en land groen of geel."],
  [2, "Welke vlag is van Spanje?", ["🇪🇸", "🇳🇱", "🇧🇪"], "De vlag van Spanje is rood en geel, met een wapen erop."],
  [2, "Hoe ziet de aarde eruit?", ["🌍 rond als een bal", "🟦 plat als een vierkant", "🔺 als een driehoek"], "De aarde is rond. Daarom is een globe ook rond."],
  [3, "Wat zie je als je van heel hoog naar beneden kijkt, zoals een vogel?", ["🏘️ daken van huizen", "🚪 deuren", "🪟 ramen van opzij"], "Van bovenaf zie je de daken. Zo is een kaart ook getekend."],
  [1, "Wat gebruik je als je de weg niet weet?", ["🗺️ een kaart", "🧸 een knuffel", "🍌 een banaan"], "Op een kaart zie je waar alles ligt."],
  [1, "Welke kleur heeft land op een kaart vaak?", ["🟢 groen", "🔵 blauw", "⚫ zwart"], "Land is op een kaart vaak groen. Water is blauw."],
  [2, "Wat is groter?", ["🌍 de wereld", "🏠 je huis", "🏫 je school"], "De wereld is het grootst. Daarop liggen alle landen, steden en huizen."],
  [2, "Waarmee ga je over de zee naar een ander land?", ["🚢 boot", "🚲 fiets", "🛴 step"], "Met een boot of een vliegtuig kom je over de zee."],
  [3, "Welke vlag is van België?", ["🇧🇪", "🇳🇱", "🇪🇸"], "De vlag van België is zwart, geel en rood."],
  [3, "Wat zie je op de kaart van je buurt?", ["🏘️ straten en huizen", "🦒 giraffen", "🚀 raketten"], "Op een kaart van de buurt zie je straten, huizen, een park en je school."],
  [4, "Waar woon je op de kaart van de wereld?", ["🌍 op het land", "🌊 in de zee", "☁️ in de wolken"], "Mensen wonen op het land. Op een kaart is dat groen."],
  [4, "Hoe kom je snel naar een land heel ver weg?", ["✈️ vliegtuig", "🐢 schildpad", "🛷 slee"], "Met het vliegtuig vlieg je in een paar uur naar een ander land."],
  [5, "Welke vlag is van Duitsland?", ["🇩🇪", "🇧🇪", "🇳🇱"], "De vlag van Duitsland is zwart, rood en geel. Duitsland ligt naast Nederland."],
  [5, "Waar is het het koudst?", ["🧊 bij de Noordpool", "🏖️ op het strand in Spanje", "🌴 bij de palmbomen"], "Bij de Noordpool en de Zuidpool is het altijd koud, met heel veel ijs."],
];

function kleuter(niveau: number): VakVraag[] {
  const q: VakVraag[] = [];
  const kaart = pak([KAART_WERELD, KAART_NL, KAART_ES]);
  q.push({ vraag: "Tik op het blauwe water.", kaart, tik: ["zee"], opties: [], goed: -1,
    uitleg: kaart === KAART_WERELD ? "Het blauwe is water: de zee. Er is veel meer water dan land op de aarde." : "Het blauwe is de zee." });
  const land = pak([KAART_WERELD, KAART_NL, KAART_ES].filter((k) => k !== kaart));
  q.push({ vraag: "Tik op het groene land.", kaart: land, tik: land.gebieden.map((g) => g.id),
    opties: [], goed: -1, uitleg: "Het groene is land. Daar wonen mensen en dieren." });
  if (niveau >= 3) {
    const nl = Math.random() < 0.5;
    q.push({ vraag: "Welk land is dit?", kaart: nl ? KAART_NL : KAART_ES, silhouet: true,
      ...maakOpties(nl ? ["🇳🇱 Nederland", "🇪🇸 Spanje", "🇩🇪 Duitsland"] : ["🇪🇸 Spanje", "🇳🇱 Nederland", "🇩🇪 Duitsland"]),
      uitleg: nl ? "Dit is Nederland. Het is een klein land aan de zee." : "Dit is Spanje. Er is veel zee omheen." });
  }
  if (niveau >= 4) q.push({ vraag: "Tik op het ijs onderaan de wereld, waar de pinguïns wonen.", kaart: KAART_WERELD,
    tik: [gebied(KAART_WERELD, "Antarctica").id], opties: [], goed: -1, uitleg: "Onderaan ligt Antarctica, met heel veel ijs. Daar wonen pinguïns." });
  if (niveau >= 5) {
    const g = gebied(KAART_EUROPA, pak(["Nederland", "Spanje"]));
    q.push({ vraag: "Welk land is geel?", kaart: KAART_EUROPA, kleuren: { [g.id]: "doel" },
      ...maakOpties(g.naam === "Nederland" ? ["🇳🇱 Nederland", "🇪🇸 Spanje"] : ["🇪🇸 Spanje", "🇳🇱 Nederland"]),
      uitleg: g.naam === "Nederland" ? "Nederland is klein en ligt aan de zee." : "Spanje is groot en ligt onderaan, bij de warme zee." });
  }
  return q;
}

// --- Generators per leeftijdsgroep: [niveau, maak een vraag] ---
type Gen = [number, () => VakVraag];

const werelddeelTik: Gen[] = [[1, () => tik(KAART_WERELD, gebied(KAART_WERELD, pak(WERELDDELEN.slice(0, 6))))]];
const zeeNL: Gen = [3, () => ({ vraag: "Tik op de Noordzee.", kaart: KAART_NL, tik: ["zee"], opties: [], goed: -1, uitleg: "Nederland ligt aan de Noordzee." })];

const GENS: Record<Exclude<AgeBand, "3-5">, Gen[]> = {
  "6-7": [
    ...werelddeelTik,
    [1, () => ({ vraag: "Tik op de zee.", kaart: KAART_WERELD, tik: ["zee"], opties: [], goed: -1, uitleg: "Ruim twee derde van de aarde is water." })],
    [2, () => wijs(KAART_WERELD, gebied(KAART_WERELD, pak(WERELDDELEN.slice(0, 6))), KAART_WERELD.gebieden, 3, "werelddeel")],
    [2, () => tekst("In welk werelddeel liggen Nederland en Spanje?", "Europa", WERELDDELEN, 3, "Nederland en Spanje liggen allebei in Europa.")],
    zeeNL,
    [3, () => { const groot = ["Friesland", "Zeeland", "Limburg", "Noord-Holland", "Groningen", "Noord-Brabant", "Gelderland"].map((n) => gebied(KAART_NL, n));
      return wijs(KAART_NL, pak(groot), groot, 3, "gebied"); }],
    [4, () => tik(KAART_NL, gebied(KAART_NL, pak(["Friesland", "Zeeland", "Limburg", "Noord-Holland", "Groningen", "Noord-Brabant", "Gelderland", "Zuid-Holland"])))],
    [4, () => tik(KAART_EUROPA, gebied(KAART_EUROPA, "Spanje"), "Spanje is groot en ligt in het zuidwesten van Europa.")],
    [5, () => wijs(KAART_NL, pak(KAART_NL.gebieden), KAART_NL.gebieden, 4, "gebied")],
    [5, () => welkeStad(KAART_NL, pak(GROTE_STEDEN_NL.slice(0, 4)), GROTE_STEDEN_NL.slice(0, 4), 3)],
  ],
  "8-9": [
    [1, () => wijs(KAART_NL, pak(KAART_NL.gebieden), KAART_NL.gebieden, 4, "gebied")],
    [1, () => tik(KAART_WERELD, gebied(KAART_WERELD, pak(WERELDDELEN)))],
    [2, () => tik(KAART_NL, pak(KAART_NL.gebieden))],
    zeeNL,
    [3, () => { const p = pak(Object.keys(PROVINCIEHOOFDSTAD)); const h = PROVINCIEHOOFDSTAD[p];
      return tekst(`Wat is de hoofdstad van ${p}?`, h, Object.values(PROVINCIEHOOFDSTAD), 4, `De hoofdstad van ${p} is ${h}.`); }],
    [3, () => { const h = pak(Object.values(PROVINCIEHOOFDSTAD)); return welkeStad(KAART_NL, h, Object.values(PROVINCIEHOOFDSTAD), 4); }],
    [4, () => { const s = pak(Object.keys(STAD_PROVINCIE)); return stadIn(KAART_NL, s, STAD_PROVINCIE[s], "provincie"); }],
    [4, () => welkeStad(KAART_WERELD, pak(OCEANEN.slice(0, 3)), OCEANEN, 3, "oceaan")],
    [5, () => wijs(KAART_ES, pak(KAART_ES.gebieden.filter((g) => g.g >= 160)), KAART_ES.gebieden, 4, "gebied")],
    [5, () => welkeStad(KAART_ES, pak(GROTE_STEDEN_ES), GROTE_STEDEN_ES, 4)],
  ],
  "10-12": [
    [1, () => tik(KAART_EUROPA, pak(vraagbaar(KAART_EUROPA).filter((g) => g.g >= 90)))],
    [1, () => wijs(KAART_WERELD, pak(KAART_WERELD.gebieden), KAART_WERELD.gebieden, 4, "werelddeel")],
    [2, () => wijs(KAART_EUROPA, pak(vraagbaar(KAART_EUROPA)), vraagbaar(KAART_EUROPA), 4, "land")],
    [2, () => tik(KAART_EUROPA, pak(vraagbaar(KAART_EUROPA).filter((g) => g.g >= 60)))],
    [3, () => { const h = pak(Object.keys(HOOFDSTAD_EU)); return welkeStad(KAART_EUROPA, h, Object.keys(HOOFDSTAD_EU), 4, "hoofdstad"); }],
    [3, () => { const h = pak(Object.keys(HOOFDSTAD_EU)); const l = HOOFDSTAD_EU[h];
      return tekst(`Wat is de hoofdstad van ${l}?`, h, Object.keys(HOOFDSTAD_EU), 4, `De hoofdstad van ${l} is ${h}.`); }],
    [4, () => tik(KAART_ES, pak(KAART_ES.gebieden.filter((g) => g.g >= 100)))],
    [4, () => wijs(KAART_ES, pak(KAART_ES.gebieden), KAART_ES.gebieden, 4, "gebied")],
    [5, () => { const s = pak(Object.keys(STAD_REGIO_ES)); return stadIn(KAART_ES, s, STAD_REGIO_ES[s], "regio"); }],
    [5, () => { const r = pak(Object.keys(REGIO_HOOFDSTAD_ES)); const h = REGIO_HOOFDSTAD_ES[r];
      return tekst(`Wat is de hoofdstad van de regio ${r}?`, h, Object.values(REGIO_HOOFDSTAD_ES), 4, `De hoofdstad van ${r} is ${h}.`); }],
    [5, () => welkeStad(KAART_WERELD, pak(OCEANEN), OCEANEN, 4, "oceaan")],
  ],
};

const sleutel = (v: VakVraag) => `${v.vraag}|${v.tik?.join() ?? ""}|${Object.keys(v.kleuren ?? {}).join()}|${v.punt?.naam ?? ""}|${v.opties[v.goed]?.tekst ?? ""}`;

export function topografieRonde(band: AgeBand, niveau: number, n: number): VakVraag[] {
  if (band === "3-5") {
    const kaart = schud(kleuter(niveau));
    const bank = kiesUitBank(KLEUTER, niveau, n, "nm-vak-topografie-3-5").map(vanBank);
    return schud([...kaart.slice(0, Math.ceil(n / 2)), ...bank.slice(0, n - Math.min(kaart.length, Math.ceil(n / 2)))]);
  }
  let gens = GENS[band].filter(([lv]) => lv <= niveau);
  const out: VakVraag[] = [];
  const gezien = new Set<string>();
  let guard = 0;
  while (out.length < n && guard++ < 300) {
    // Te weinig verschillende vragen? Dan ook vragen van het niveau erboven.
    if (guard % 60 === 0) gens = GENS[band].filter(([lv]) => lv <= niveau + guard / 60);
    const zwaar = gens.filter(([lv]) => lv >= niveau - 1);
    const [, maak] = pak(Math.random() < 0.75 && zwaar.length ? zwaar : gens);
    const v = maak();
    if (!v.vraag) continue;
    const s = sleutel(v);
    if (gezien.has(s)) continue;
    gezien.add(s); out.push(v);
  }
  return out;
}
