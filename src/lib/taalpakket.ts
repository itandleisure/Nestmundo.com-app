// Taalpakketten: alle teksten van één taal bij elkaar (woordjes, winkeltje, woordzoeker, Pixelnest).
// Een nieuwe taal = een nieuw pakket, geen code. De code kent alleen vaste sleutels, zoals "woord.hond".
//
// Waar de teksten vandaan komen, in deze volgorde (de laatste wint):
// 1. De pakketten die in de app zitten (src/taal/*.json). Werkt altijd, ook zonder internet.
// 2. De kopie op dit toestel van de laatste versie uit de database.
// 3. De database (tabel `taalpakketten`). Daar kan een beheerder een tekst verbeteren of een hele taal toevoegen,
//    zonder nieuwe versie van de app. De app haalt alleen pakketten op waarvan de versie nieuwer is.
//
// Ontbreekt een tekst in een taal, dan valt de app terug op Engels en daarna Nederlands.
// Er gaat niets over het gezin naar de server: de app vraagt alleen de pakketten op.
import nl from "../taal/nl.json";
import es from "../taal/es.json";
import en from "../taal/en.json";
import de from "../taal/de.json";
import { supabase } from "./supabase";

export interface Taalpakket {
  taal: string;      // "nl", "es", "pt" ...
  naam: string;      // in de eigen taal: "Español"
  naam_nl: string;   // in het Nederlands: "Spaans"
  vlag: string;
  stem: string;      // taalcode voor de voorleesstem van het toestel: "es-ES"
  versie?: number;
  teksten: Record<string, string>;
}

const INGEBOUWD: Taalpakket[] = [nl, es, en, de];
const OPSLAG = "nestmundo.taalpakketten.v1";
const RESERVE = ["en", "nl"];

const pakketten: Record<string, Taalpakket> = {};

function voegToe(p: Taalpakket) {
  const basis = INGEBOUWD.find((b) => b.taal === p.taal);
  pakketten[p.taal] = { ...basis, ...p, teksten: { ...basis?.teksten, ...p.teksten } };
}

INGEBOUWD.forEach(voegToe);
function bewaard(): Taalpakket[] {
  try { return JSON.parse(localStorage.getItem(OPSLAG) ?? "[]"); } catch { return []; }
}
bewaard().forEach(voegToe);

export const taalCodes = () => Object.keys(pakketten);
export const pakket = (taal?: string | null) => (taal ? pakketten[taal] : undefined);

/** De tekst bij een sleutel in een taal. Ontbreekt hij: Engels, dan Nederlands, dan de sleutel zelf. */
export function tekst(taal: string, sleutel: string): string {
  const eigen = pakketten[taal]?.teksten[sleutel];
  if (eigen !== undefined) return eigen;
  for (const r of RESERVE) { const t = pakketten[r]?.teksten[sleutel]; if (t !== undefined) return t; }
  return sleutel;
}

/** Heeft deze taal een eigen tekst voor de sleutel (dus geen reserve)? */
export const heeftTekst = (taal: string, sleutel: string) => pakketten[taal]?.teksten[sleutel] !== undefined;

/**
 * Een object waarop elke taal een veld is: `woord.es`, `woord[taal]`. De waarden komen live uit de pakketten,
 * dus een verbetering uit de database is meteen overal te zien. Vaste velden (emoji, prijs) staan in `vast`.
 */
export function meertalig<T extends object>(sleutel: string, vast: T): T & Record<string, string> {
  const isTaal = (p: string | symbol): p is string => typeof p === "string" && p in pakketten;
  return new Proxy(vast, {
    get(t, p, r) {
      if (p in t || !isTaal(p)) return Reflect.get(t, p, r);
      return tekst(p, sleutel);
    },
    has(t, p) { return p in t || isTaal(p); },
    ownKeys(t) { return [...Reflect.ownKeys(t), ...taalCodes().filter((c) => !(c in t))]; },
    getOwnPropertyDescriptor(t, p) {
      if (p in t) return Reflect.getOwnPropertyDescriptor(t, p);
      if (isTaal(p)) return { value: tekst(p, sleutel), enumerable: true, configurable: true, writable: false };
      return undefined;
    },
  }) as T & Record<string, string>;
}

/**
 * De naam van een taal, in de taal van de lezer: taalnaam("de") = "Duits", met lidwoord "het Duits".
 * Ook voor talen die (nog) geen eigen pakket hebben. Onbekende taalcode: undefined.
 */
export function taalnaam(code: string | null | undefined, lezer = leesTaal, lidwoord = false): string | undefined {
  const s = "taal." + code;
  if (!code || ![lezer, ...RESERVE].some((t) => heeftTekst(t, s))) return undefined;
  const naam = tekst(lezer, s);
  return lidwoord ? tekst(lezer, "taal.lidwoord").replace("{t}", naam) : naam;
}

/** Een opzoeklijst per taal, bijvoorbeeld de naam van de taal of de taalcode van de stem. */
export function perTaal(veld: (p: Taalpakket) => string): Record<string, string> {
  return new Proxy({} as Record<string, string>, {
    get: (_, p) => (typeof p === "string" && pakketten[p] ? veld(pakketten[p]) : undefined),
    has: (_, p) => typeof p === "string" && p in pakketten,
    ownKeys: () => taalCodes(),
    getOwnPropertyDescriptor: (_, p) =>
      typeof p === "string" && pakketten[p] ? { value: veld(pakketten[p]), enumerable: true, configurable: true, writable: false } : undefined,
  });
}

/** Nieuwere pakketten uit de database ophalen. Stil: zonder internet of bij een fout blijft alles zoals het was. */
export async function laadTaalpakketten() {
  try {
    const { data: versies, error } = await supabase.from("taalpakketten").select("taal, versie").eq("actief", true);
    if (error || !versies) return;
    const opToestel = bewaard();
    const nieuw = versies.filter((v) => (opToestel.find((b) => b.taal === v.taal)?.versie ?? 0) < v.versie).map((v) => v.taal);
    if (!nieuw.length) return;
    const { data, error: fout } = await supabase.from("taalpakketten")
      .select("taal, naam, naam_nl, vlag, stem, versie, teksten").in("taal", nieuw);
    if (fout || !data) return;
    const lijst = [...opToestel.filter((b) => !nieuw.includes(b.taal)), ...(data as Taalpakket[])];
    try { localStorage.setItem(OPSLAG, JSON.stringify(lijst)); } catch { /* vol: dan volgende keer opnieuw */ }
    (data as Taalpakket[]).forEach(voegToe);
  } catch { /* offline */ }
}

// Schermteksten (knoppen, uitleg, meldingen): sleutels "ui.<scherm>.<tekst>". Ze staan in het pakket van wie leest.
// De taal van wie leest is de taal van de app voor deze persoon (of het gezin), zie src/lib/lang.ts.
// Veel schermen zetten hun teksten al klaar zodra de app start. Daarom bewaren we de leestaal op het toestel en
// lezen we hem hier, vóór alle andere schermen. Kiest iemand een andere taal, dan start de app opnieuw op.
const LEESTAAL = "nestmundo.leestaal.v1";

/**
 * Kan deze taal alle schermen vullen? Alleen dan schakelt de app helemaal om. Een taal waarvan de schermteksten
 * (nog) grotendeels ontbreken blijft Nederlands, zodat een gezin geen mengelmoes van talen krijgt.
 */
export function heeftSchermteksten(taal: string): boolean {
  if (taal === "nl") return true;
  const basis = Object.keys(pakketten.nl?.teksten ?? {}).filter((k) => k.startsWith("ui."));
  if (!basis.length || !pakketten[taal]) return false;
  const eigen = basis.filter((k) => pakketten[taal].teksten[k] !== undefined).length;
  return eigen / basis.length >= 0.95;
}
/** De taal waarin de schermen verschijnen bij deze voorkeur: de voorkeur zelf, of Nederlands. */
export const schermtaal = (voorkeur?: string | null) => (voorkeur && heeftSchermteksten(voorkeur) ? voorkeur : "nl");

function bewaardeLeesTaal(): string {
  try { return schermtaal(localStorage.getItem(LEESTAAL)); } catch { return "nl"; }
}
let leesTaal = bewaardeLeesTaal();
export const huidigeLeesTaal = () => leesTaal;

/**
 * Zet de leestaal. Geeft true als de app opnieuw moet starten om alle schermen om te zetten.
 * Lukt bewaren niet (vol of geblokkeerd), dan geen herstart: anders zou de app blijven herstarten.
 */
export function zetLeesTaal(voorkeur?: string | null): boolean {
  const taal = schermtaal(voorkeur);
  if (taal === leesTaal) return false;
  try {
    localStorage.setItem(LEESTAAL, taal);
    if (localStorage.getItem(LEESTAAL) !== taal) return false;
  } catch { return false; }
  leesTaal = taal;
  return true;
}
/** De schermtaal die bij deze voorkeur hoort, als die anders is dan de taal waarin de app nu draait. Anders null. */
export function andereLeesTaal(voorkeur?: string | null): string | null {
  const taal = schermtaal(voorkeur);
  return taal === leesTaal ? null : taal;
}
/** De taalcode voor datums en tijden in de taal van wie leest ("de-DE": 12. Dezember), voor toLocaleDateString. */
export const datumTaal = () => pakket(leesTaal)?.stem ?? "nl-NL";
/** Een schermtekst: ui("ui.ouder.bedrijven.opslaan"). */
export const ui = (sleutel: string) => tekst(leesTaal, sleutel);
/** Een schermtekst met invulplekken: uiv("ui.x.nog_dagen", { n: 3 }) bij "Nog {n} dagen". */
export function uiv(sleutel: string, waarden: Record<string, unknown>): string {
  return ui(sleutel).replace(/\{(\w+)\}/g, (m, k: string) => (k in waarden ? String(waarden[k]) : m));
}

/**
 * Een setje teksten per taal, zoals de knoppen van een spelletje: tekstenPerTaal("spel.sudoku", ["titel", "klaar"])[taal].klaar.
 * Alleen talen met een pakket; de waarden komen live uit de pakketten.
 */
export function tekstenPerTaal<K extends string>(voorvoegsel: string, sleutels: readonly K[]): Record<string, Record<K, string>> {
  const setje = (taal: string) => Object.defineProperties({} as Record<K, string>,
    Object.fromEntries(sleutels.map((k) => [k, { get: () => tekst(taal, `${voorvoegsel}.${k}`), enumerable: true }])));
  return perTaalObject(setje);
}
function perTaalObject<T>(maak: (taal: string) => T): Record<string, T> {
  return new Proxy({} as Record<string, T>, {
    get: (_, p) => (typeof p === "string" && pakketten[p] ? maak(p) : undefined),
    has: (_, p) => typeof p === "string" && p in pakketten,
    ownKeys: () => taalCodes(),
    getOwnPropertyDescriptor: (_, p) =>
      typeof p === "string" && pakketten[p] ? { value: maak(p), enumerable: true, configurable: true, writable: false } : undefined,
  });
}

/** Een vaste tekst in alle talen, zoals een knop in een spelletje: `vertaald("spel.kader.start")[taal]`. */
export type Vertaald = { nl: string; es: string; en: string; de: string; [taal: string]: string };
export const vertaald = (sleutel: string) => meertalig(sleutel, {}) as Vertaald;

/** Als `vertaald`, met invulplekken: tekst "Haal {a} mollen." + { a: 10 } wordt "Haal 10 mollen." */
export function vertaaldMet(sleutel: string, waarden: Record<string, string | number>): Vertaald {
  const vul = (taal: string) => tekst(taal, sleutel).replace(/\{(\w+)\}/g, (m, k: string) => (k in waarden ? String(waarden[k]) : m));
  return perTaal((p) => vul(p.taal)) as Vertaald;
}
