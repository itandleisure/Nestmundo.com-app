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
import { huidigeLeesTaal, tekst } from "./taalpakket";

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

// De teksten staan in het taalpakket van de lezer (src/taal/nl.json), sleutels "verhaal.*":
//   verhaal.<hoofdstuk>.titel / .jong.<n> / .oud.<n> / .vooraf / .praat.<n> / .link
//   verhaal.<hoofdstuk>.<opdracht-nr>.vraag (.vraag_oud, .vraag_1012), verhaal.<hoofdstuk>.<key>.<optie> = keuzes
//   verhaal.gevoel.<id>, verhaal.woordje.<n> (en .<LAND>.<n> in de taal van het land), verhaal.weetje.<LAND>.<n>,
//   verhaal.dag.<id> (.lang), verhaal.vul.* = wat in {van} {school} {juf} komt.
// Hieronder staat alleen de opbouw: welke hoofdstukken, wanneer, wie vertelt, welke opdrachten en plaatjes.
const LEZER = huidigeLeesTaal();
const t = (sleutel: string) => tekst(LEZER, sleutel);
const reeks = (sleutel: string, n: number) => Array.from({ length: n }, (_, i) => t(`${sleutel}.${i + 1}`));
const optie = (sleutel: string, id: string, emoji: string): Optie => ({ id, emoji, get label() { return t(sleutel); } });

interface SkeletOpdracht {
  soort: Opdracht["soort"]; key?: string; max?: number; oud?: true; v1012?: true; opties?: [string, string][];
}
interface Skelet {
  id: string; icoon: string; dag: number; wie?: { jong?: Figuur; oud?: Figuur }; ook?: Figuur[];
  jong: number; oud: number; praat: number; link?: string; opdrachten: SkeletOpdracht[];
}

function opdracht(o: SkeletOpdracht, sleutel: string, hoofdstuk: string): Opdracht {
  if (o.soort === "kies") {
    const key = o.key ?? "";
    const opties = (o.opties ?? []).map(([id, emoji]) => optie(`verhaal.${hoofdstuk}.${key}.${id}`, id, emoji));
    const k: Opdracht = { soort: "kies", key, get vraag() { return t(`${sleutel}.vraag`); }, opties, ...(o.max ? { max: o.max } : {}) };
    if (o.oud) Object.defineProperty(k, "vraagOud", { get: () => t(`${sleutel}.vraag_oud`), enumerable: true });
    return k;
  }
  if (o.soort === "dagboek") {
    const d: Opdracht = { soort: "dagboek", get vraag() { return t(`${sleutel}.vraag`); } };
    if (o.v1012) Object.defineProperty(d, "vraag1012", { get: () => t(`${sleutel}.vraag_1012`), enumerable: true });
    return d;
  }
  if (o.soort === "gevoel" || o.soort === "teken" || o.soort === "dag") {
    return { soort: o.soort, get vraag() { return t(`${sleutel}.vraag`); } };
  }
  return { soort: o.soort } as Opdracht;
}

function hoofdstuk(s: Skelet): Hoofdstuk {
  const k = (x: string) => `verhaal.${s.id}.${x}`;
  const h: Hoofdstuk = {
    id: s.id,
    get titel() { return t(k("titel")); },
    icoon: s.icoon,
    dag: s.dag,
    ...(s.wie ? { wie: s.wie } : {}),
    ...(s.ook ? { ook: s.ook } : {}),
    get jong() { return reeks(k("jong"), s.jong); },
    get oud() { return reeks(k("oud"), s.oud); },
    opdrachten: s.opdrachten.map((o, j) => opdracht(o, k(String(j + 1)), s.id)),
    ouder: {
      get vooraf() { return t(k("vooraf")); },
      get praat() { return reeks(k("praat"), s.praat); },
      ...(s.link ? { link: { get label() { return t(k("link")); }, pad: s.link } } : {}),
    },
  };
  return h;
}

export const GEVOELENS: Optie[] = [
  ["blij", "😃"], ["verdrietig", "😢"], ["spannend", "😬"], ["boos", "😠"], ["rustig", "😌"], ["weetniet", "🤔"],
].map(([id, emoji]) => optie(`verhaal.gevoel.${id}`, id, emoji));

export const HOOFDSTUKKEN: Hoofdstuk[] = [
  hoofdstuk({ id: "groot", icoon: "🗺️", dag: -180, jong: 3, oud: 3, praat: 2,
    opdrachten: [{ soort: "route" },
      { soort: "gevoel" }] }),
  hoofdstuk({ id: "waarom", icoon: "🤔", dag: -170, jong: 2, oud: 3, praat: 2,
    opdrachten: [{ soort: "kies", key: "waarom", max: 3, opties: [["werk", "💼"], ["zon", "☀️"], ["avontuur", "🧭"], ["familie", "👨‍👩‍👧"], ["huis", "🏡"], ["weetniet", "❓"]] },
      { soort: "dagboek", v1012: true }] }),
  hoofdstuk({ id: "nieuwland", icoon: "☀️", dag: -160, jong: 2, oud: 2, praat: 2,
    opdrachten: [{ soort: "weetjes" },
      { soort: "kies", key: "uitkijken", max: 4, opties: [["weer", "☀️"], ["strand", "🏖️"], ["kamer", "🛏️"], ["eten", "🍽️"], ["vriendjes", "🧒"], ["taal", "🗣️"], ["dieren", "🦎"], ["niks", "🤷"]] }] }),
  hoofdstuk({ id: "buur", icoon: "👋", dag: -150, wie: {jong: "lina",oud: "lina"}, jong: 2, oud: 2, praat: 2, link: "/beheer?tab=leerstof",
    opdrachten: [{ soort: "woordjes" },
      { soort: "gevoel" }] }),
  hoofdstuk({ id: "missen", icoon: "💛", dag: -140, jong: 3, oud: 3, praat: 2,
    opdrachten: [{ soort: "kies", key: "missen", opties: [["opaoma", "👵"], ["juf", "👩‍🏫"], ["vriendjes", "🧒"], ["familie", "👨‍👩‍👦"], ["buren", "🏠"], ["club", "⚽"], ["oppas", "🧑"], ["dier", "🐱"]] },
      { soort: "dagboek", v1012: true }] }),
  hoofdstuk({ id: "gevoelens", icoon: "🌈", dag: -128, jong: 2, oud: 2, praat: 2,
    opdrachten: [{ soort: "gevoel" },
      { soort: "dagboek" }] }),
  hoofdstuk({ id: "helpt", icoon: "🧸", dag: -116, wie: {jong: "teo",oud: "mila"}, jong: 2, oud: 2, praat: 2,
    opdrachten: [{ soort: "kies", key: "helpt", opties: [["knuffel", "🧸"], ["praten", "💬"], ["tekenen", "🎨"], ["bewegen", "🚲"], ["muziek", "🎵"], ["huilen", "💧"], ["dier", "🐶"], ["alleen", "🛋️"]] }] }),
  hoofdstuk({ id: "nieuwhuis", icoon: "🏠", dag: -104, jong: 2, oud: 2, praat: 2,
    opdrachten: [{ soort: "kies", key: "kamer", max: 5, opties: [["bed", "🛏️"], ["knuffels", "🧸"], ["boeken", "📚"], ["lampje", "💡"], ["fotos", "🖼️"], ["speelgoed", "🧩"], ["bureau", "✏️"], ["plant", "🪴"]] },
      { soort: "teken" }] }),
  hoofdstuk({ id: "school", icoon: "🎒", dag: -92, jong: 2, oud: 2, praat: 2, link: "/verhuisgids",
    opdrachten: [{ soort: "kies", key: "school", max: 4, opties: [["juf", "👩‍🏫"], ["spelen", "🛝"], ["eten", "🥪"], ["kinderen", "🧒"], ["praten", "🗣️"], ["tijden", "🕘"]] },
      { soort: "dagboek", v1012: true }] }),
  hoofdstuk({ id: "herinneringen", icoon: "📦", dag: -80, jong: 2, oud: 2, praat: 2, link: "/voorlezen",
    opdrachten: [{ soort: "kies", key: "doos", opties: [["fotoklas", "📷"], ["tekening", "🎨"], ["kaart", "💌"], ["stem", "🎙️"], ["adres", "📮"], ["schelp", "🐚"], ["shirt", "👕"]] },
      { soort: "teken" }] }),
  hoofdstuk({ id: "plekjes", icoon: "📸", dag: -68, jong: 2, oud: 2, praat: 2,
    opdrachten: [{ soort: "kies", key: "plekjes", opties: [["speeltuin", "🛝"], ["bos", "🌳"], ["zwembad", "🏊"], ["winkel", "🥐"], ["opa", "🏡"], ["school", "🏫"], ["kamer", "🛏️"], ["club", "⚽"]] },
      { soort: "teken" }] }),
  hoofdstuk({ id: "opaoma", icoon: "👵", dag: -56, wie: {jong: "oma",oud: "oma"}, jong: 2, oud: 2, praat: 2, link: "/uitnodigen",
    opdrachten: [{ soort: "kies", key: "opaoma", max: 4, opties: [["logeren", "🛌"], ["koken", "🍪"], ["foto", "📷"], ["uitje", "🎡"], ["verhaal", "📖"], ["spel", "🎲"]] },
      { soort: "dagboek", v1012: true }] }),
  hoofdstuk({ id: "koffer", icoon: "🧳", dag: -44, jong: 2, oud: 2, praat: 2,
    opdrachten: [{ soort: "kies", key: "koffer", max: 5, opties: [["knuffel", "🧸"], ["boek", "📕"], ["deken", "🧣"], ["foto", "🖼️"], ["spel", "🎲"], ["kleuren", "🖍️"], ["bal", "⚽"], ["doos", "📦"], ["kussen", "🛏️"]] },
      { soort: "dagboek" }] }),
  hoofdstuk({ id: "afscheid", icoon: "🎈", dag: -30, jong: 2, oud: 2, praat: 2,
    opdrachten: [{ soort: "kies", key: "afscheid", max: 4, opties: [["feest", "🎉"], ["traktatie", "🧁"], ["boekje", "📒"], ["foto", "📸"], ["tekening", "🎨"], ["adres", "📮"], ["rustig", "🤫"]] },
      { soort: "gevoel" }] }),
  hoofdstuk({ id: "contact", icoon: "📞", dag: -18, wie: {jong: "oma",oud: "oma"}, jong: 2, oud: 2, praat: 2, link: "/uitnodigen",
    opdrachten: [{ soort: "dag" },
      { soort: "kies", key: "contact", max: 4, opties: [["bellen", "📱"], ["tekening", "🎨"], ["inspreken", "🎙️"], ["kaart", "💌"], ["bezoek", "✈️"], ["spelen", "🎮"]] }] }),
  hoofdstuk({ id: "reis", icoon: "✈️", dag: -7, jong: 2, oud: 2, praat: 2,
    opdrachten: [{ soort: "aftellen" },
      { soort: "reisdag" },
      { soort: "kies", key: "onderweg", max: 4, opties: [["knuffel", "🧸"], ["snoep", "🍬"], ["boek", "📕"], ["muziek", "🎧"], ["kussen", "😴"], ["spel", "🧩"]] },
      { soort: "gevoel" }] }),
  hoofdstuk({ id: "nieuwnest", icoon: "🏡", dag: 2, wie: {jong: "lina",oud: "lina"}, jong: 2, oud: 2, praat: 2,
    opdrachten: [{ soort: "kies", key: "nieuw", opties: [["warm", "🌡️"], ["huis", "🏠"], ["eten", "🍽️"], ["praten", "🗣️"], ["geluiden", "👂"], ["slapen", "🌙"]] },
      { soort: "gevoel" },
      { soort: "teken" }] }),
  hoofdstuk({ id: "eerste-weken", icoon: "🌱", dag: 14, jong: 2, oud: 2, praat: 2,
    opdrachten: [{ soort: "kies", key: "gelukt", opties: [["vriendje", "🧒"], ["woordjes", "🗣️"], ["school", "🎒"], ["buiten", "🛝"], ["bellen", "📱"], ["slapen", "🌙"]] },
      { soort: "gevoel" },
      { soort: "dagboek" }] }),
];

// ---------------- Per land ----------------

// Het buurkind heet in elk land Lina (vaste karakters, zie src/huisstijl/karakters.ts).
const BUUR: Record<Land, string> = { ES: "Lina", IT: "Lina", NL: "Lina", DE: "Lina", GB: "Lina" };
const STEM: Record<Land, string> = { ES: "es-ES", IT: "it-IT", NL: "nl-NL", DE: "de-DE", GB: "en-GB" };
const WOORDJE_EMOJI = ["👋", "🙏", "🙋", "🤝"];
const WEETJE_EMOJI: Record<Land, string[]> = {
  ES: ["🌙", "😘", "👑", "☀️"], IT: ["🍝", "🧹", "🏖️", "👋"], NL: ["🚲", "🎁", "🥪", "🏊"],
  DE: ["🎒", "🕯️", "🥨", "👞"], GB: ["👔", "🫖", "🚗", "🎄"],
};
type Woordje = { emoji: string; nl: string; vreemd: string };
export const woordjesVoor = (l: Land): { stem: string; woorden: Woordje[] } => ({
  stem: STEM[l],
  woorden: WOORDJE_EMOJI.map((emoji, i) => ({ emoji, nl: t(`verhaal.woordje.${i + 1}`), vreemd: t(`verhaal.woordje.${l}.${i + 1}`) })),
});
export const weetjesVoor = (l: Land) => WEETJE_EMOJI[l].map((emoji, i) => ({ emoji, tekst: t(`verhaal.weetje.${l}.${i + 1}`) }));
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
    .replaceAll("{van}", c.route.van === "anders" ? t("verhaal.vul.oude_land") : LANDEN[c.route.van].naam)
    .replaceAll("{taal}", LANDEN[c.route.naar].taal)
    .replaceAll("{buur}", BUUR[c.route.naar])
    .replaceAll("{hallo}", cap(t(`verhaal.woordje.${c.route.naar}.1`)))
    .replaceAll("{school}", t(peuter ? "verhaal.vul.opvang" : "verhaal.vul.school"))
    .replaceAll("{juf}", t(peuter ? "verhaal.vul.juf_opvang" : "verhaal.vul.juf"))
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

export const DAGEN = ["ma", "di", "wo", "do", "vr", "za", "zo"].map((id) => ({
  id, get label() { return t(`verhaal.dag.${id}`); }, get lang() { return t(`verhaal.dag.${id}.lang`); },
}));

export type Antwoord = Record<string, string[] | string> & { _klaar?: string };
