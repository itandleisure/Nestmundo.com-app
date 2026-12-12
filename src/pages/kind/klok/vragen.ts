import { vertaald, ui } from "../../../lib/taalpakket";
// Klokkijken: vragen per leeftijdsgroep en niveau (1-5). Alles wordt op het apparaat gemaakt (offline).
import type { AgeLevel } from "../../../lib/ageLevel";
import { digitaal, duur, hoofdletter, kt, ktLijst, norm, zegTijd, zegTijdDagdeel, zinHetIs, zinMetTijd, type Taal } from "./tijd";

export const VRAGEN_PER_RONDE = 8;

export interface Optie { key: string; tekst?: string; tijd?: number; emoji?: string; zeg?: string }

export interface Vraag {
  soort: "kies" | "zet";
  vraag: string;          // op het scherm
  zeg: string;            // voorgelezen
  klok?: number;          // wijzerklok tonen met deze tijd
  scherm?: string;        // digitale klok tonen met deze tekst
  opties?: Optie[];       // bij "kies"
  goed?: string;          // key van de goede optie
  doel?: number;          // bij "zet": de tijd die het kind moet zetten
  start?: number;         // bij "zet": beginstand
  stap?: number;          // bij "zet": grote wijzer springt per zoveel minuten
  alleenUur?: boolean;    // bij "zet": alleen de kleine wijzer bewegen (kleuters)
  uitleg: string;         // het goede antwoord als zin, na afloop getoond en voorgelezen
}

// ---------- hulpjes ----------
const rnd = (n: number) => Math.floor(Math.random() * n);
const pick = <T,>(a: T[]): T => a[rnd(a.length)];
function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
const same12 = (a: number, b: number) => norm(a) % 720 === norm(b) % 720;

/** Een willekeurige tijd op de wijzerklok (0-719) op een raster van `stap` minuten. */
function tijdOpRaster(stap: number, alleen?: number[]): number {
  const h = rnd(12);
  const ms = alleen ?? Array.from({ length: 60 / stap }, (_, i) => i * stap);
  return h * 60 + pick(ms);
}

/** Fout-antwoorden die kinderen echt maken: wijzers verwisseld, uur ernaast, kwart over/voor omgedraaid. */
function lokkers(t: number, stap: number, n: number, raster: () => number, uur24 = false): number[] {
  const base = uur24 ? norm(t) : norm(t) % 720;
  const h = Math.floor(base / 60), m = base % 60;
  const kand: number[] = [];
  if (m % 5 === 0) { const wh = (m / 5) % 12, wm = (h % 12) * 5; kand.push((uur24 ? Math.floor(h / 12) * 720 : 0) + wh * 60 + wm); }
  kand.push(base + 60, base - 60);
  if (m !== 0 && m !== 30) kand.push(h * 60 + (60 - m));
  kand.push(base + stap, base - stap);
  if (uur24) kand.push(base + 720, base - 720);
  const uit: number[] = [];
  const has = (x: number) => (uur24 ? norm(x) === norm(base) || uit.some((u) => norm(u) === norm(x)) : same12(x, base) || uit.some((u) => same12(u, x)));
  const opRaster = (k: number) => (norm(k) % 60) % stap === 0;
  for (const k of shuffle(kand)) { if (uit.length < n && opRaster(k) && !has(k)) uit.push(uur24 ? norm(k) : norm(k) % 720); }
  let guard = 0;
  while (uit.length < n && guard++ < 200) { const k = raster(); if (!has(k)) uit.push(k); }
  return uit;
}

function opties(goed: number, fout: number[], maak: (t: number) => Optie): { opties: Optie[]; goed: string } {
  const all = shuffle([goed, ...fout]).map((t, i) => ({ ...maak(t), key: String(i), _t: t }));
  const g = all.find((o) => o._t === goed)!;
  return { opties: all.map(({ _t, ...o }) => { void _t; return o; }), goed: g.key };
}

// ---------- vraagsoorten ----------
// De teksten van de vragen staan in de taalpakketten ("klok.vraag.<soort>").
const zinStraks = (taal: Taal, t: number, d: string) => zinMetTijd(taal, "klok.vraag.straks", { p: zegTijd(t, taal), d });

function lees(t: number, stap: number, taal: Taal, n = 3): Vraag {
  const r = () => tijdOpRaster(stap);
  const o = opties(t, lokkers(t, stap, n - 1, r), (x) => ({ key: "", tekst: hoofdletter(zegTijd(x, taal)), zeg: zegTijd(x, taal) }));
  return { soort: "kies", vraag: kt(taal, "klok.vraag.lees"), zeg: kt(taal, "klok.vraag.lees"), klok: t, ...o, uitleg: zinHetIs(t, taal) };
}

function kiesKlok(t: number, stap: number, taal: Taal, n = 3, alleen?: number[]): Vraag {
  const r = () => tijdOpRaster(stap, alleen);
  const v = kt(taal, "klok.vraag.kiesKlok", { p: zegTijd(t, taal) });
  const o = opties(t, lokkers(t, stap, n - 1, r), (x) => ({ key: "", tijd: x }));
  return { soort: "kies", vraag: v, zeg: v, ...o, uitleg: zinHetIs(t, taal) };
}

function zet(t: number, stap: number, taal: Taal, alleenUur = false): Vraag {
  const v = kt(taal, alleenUur ? "klok.vraag.zetUur" : "klok.vraag.zet", { p: zegTijd(t, taal) });
  let start = alleenUur ? (t % 60) : 0;
  if (same12(start, t)) start += alleenUur ? 180 : 360;
  return { soort: "zet", vraag: v, zeg: v, doel: t, start, stap: alleenUur ? 60 : stap, alleenUur, uitleg: zinHetIs(t, taal) };
}

function digiNaarKlok(t: number, stap: number, taal: Taal): Vraag {
  const o = opties(t, lokkers(t, stap, 2, () => tijdOpRaster(stap)), (x) => ({ key: "", tijd: x }));
  return { soort: "kies", vraag: kt(taal, "klok.vraag.digiKlok"), zeg: kt(taal, "klok.vraag.digiKlok"), scherm: digitaal(t), ...o, uitleg: zinHetIs(t, taal) };
}

function klokNaarDigi(t: number, stap: number, taal: Taal): Vraag {
  const o = opties(t, lokkers(t, stap, 3, () => tijdOpRaster(stap)), (x) => ({ key: "", tekst: digitaal(x) }));
  return { soort: "kies", vraag: kt(taal, "klok.vraag.naarDigi"), zeg: kt(taal, "klok.vraag.naarDigi"), klok: t, ...o, uitleg: `${zinHetIs(t, taal)} ${digitaal(t)}` };
}

function digiZeg(t: number, stap: number, taal: Taal): Vraag {
  const o = opties(t, lokkers(t, stap, 3, () => tijdOpRaster(stap)), (x) => ({ key: "", tekst: hoofdletter(zegTijd(x, taal)), zeg: zegTijd(x, taal) }));
  return { soort: "kies", vraag: kt(taal, "klok.vraag.digiZeg"), zeg: kt(taal, "klok.vraag.digiZeg"), scherm: digitaal(t), ...o, uitleg: zinHetIs(t, taal) };
}

/** Een tijd voor de 24-uursklok, niet rond middernacht of 12 uur 's middags (die zijn verwarrend). */
function tijd24(stap: number): number {
  const h = pick([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
  return h * 60 + rnd(60 / stap) * stap;
}

function naar24(t: number, stap: number, taal: Taal): Vraag {
  const v = kt(taal, "klok.vraag.naar24", { p: zegTijdDagdeel(t, taal) });
  const o = opties(t, lokkers(t, stap, 3, () => tijd24(stap), true), (x) => ({ key: "", tekst: digitaal(x, true) }));
  return { soort: "kies", vraag: v, zeg: v, ...o, uitleg: `${hoofdletter(zegTijdDagdeel(t, taal))} = ${digitaal(t, true)}` };
}

function van24(t: number, stap: number, taal: Taal): Vraag {
  const v = kt(taal, "klok.vraag.van24", { d: digitaal(t, true) });
  const o = opties(t, lokkers(t, stap, 3, () => tijd24(stap), true), (x) => ({ key: "", tekst: hoofdletter(zegTijdDagdeel(x, taal)), zeg: zegTijdDagdeel(x, taal) }));
  return { soort: "kies", vraag: v, zeg: v, scherm: digitaal(t, true), ...o, uitleg: `${digitaal(t, true)} = ${zegTijdDagdeel(t, taal)}` };
}

/** 8-9: "Het is kwart over drie. Hoe laat is het over een half uur?" */
function straks(stap: number, taal: Taal): Vraag {
  const t = tijdOpRaster(stap);
  const d = pick([10, 15, 30, 45, 60, 20]);
  const ds: Record<number, Record<Taal, string>> = {
    10: vertaald("klok.tien-minuten"),
    15: vertaald("klok.een-kwartier"),
    20: vertaald("klok.twintig-minuten"),
    30: vertaald("klok.een-half-uur"),
    45: vertaald("klok.drie-kwartier"),
    60: vertaald("klok.een-uur"),
  };
  const doel = norm(t + d) % 720;
  const v = zinStraks(taal, t, ds[d][taal]);
  const fout = [norm(t - d) % 720, norm(t + d + 60) % 720, norm(t + d - 60) % 720, norm(t + d + 5) % 720];
  const uniek = shuffle(fout.filter((x, i) => !same12(x, doel) && fout.findIndex((y) => same12(x, y)) === i)).slice(0, 3);
  const o = opties(doel, uniek, (x) => ({ key: "", tekst: hoofdletter(zegTijd(x, taal)), zeg: zegTijd(x, taal) }));
  return { soort: "kies", vraag: v, zeg: v, klok: t, ...o, uitleg: zinHetIs(doel, taal) };
}

// Rekenverhaaltjes: "klok.verhaal.1" t/m 4 in het taalpakket, met "klok.verhaal.N.erna" als uitleg.
const VERHAAL_AANTAL = 4;

/** 10-12: begintijd + duur = eindtijd, op de 24-uursklok. */
function erbij(stap: number, taal: Taal, opts: { maxDuur: number; overMiddernacht?: boolean }): Vraag {
  const d = Math.max(stap, (1 + rnd(Math.floor(opts.maxDuur / stap))) * stap);
  const a = opts.overMiddernacht ? (21 * 60 + rnd(3 * 60 / stap) * stap) : (7 * 60 + rnd(Math.floor((22 * 60 - 7 * 60 - d) / stap)) * stap);
  const b = norm(a + d);
  const nr = 1 + rnd(VERHAAL_AANTAL);
  const v = kt(taal, `klok.verhaal.${nr}`, { a: digitaal(a, true), d: duur(d, taal) });
  const kand = [b + 60, b - 60, b + 10, b - 10, b + 5, b - 5].map(norm);
  const fout = shuffle(kand.filter((x, i) => x !== b && kand.indexOf(x) === i)).slice(0, 3);
  const o = opties(b, fout, (x) => ({ key: "", tekst: digitaal(x, true) }));
  return { soort: "kies", vraag: v, zeg: v, scherm: digitaal(a, true), ...o, uitleg: kt(taal, `klok.verhaal.${nr}.erna`, { b: digitaal(b, true) }) };
}

/** 10-12: hoe lang is het van a tot b? */
function duurVan(stap: number, taal: Taal, opts: { max: number; overMiddernacht?: boolean }): Vraag {
  const d = Math.max(stap, (1 + rnd(Math.floor(opts.max / stap))) * stap);
  const a = opts.overMiddernacht ? (20 * 60 + rnd(4 * 60 / stap) * stap) : (7 * 60 + rnd(Math.floor((22 * 60 - 7 * 60 - d) / stap)) * stap);
  const b = norm(a + d);
  const v = kt(taal, "klok.vraag.duurVan", { a: digitaal(a, true), b: digitaal(b, true) });
  // Veelgemaakte fout: tijden aftrekken alsof een uur 100 minuten heeft.
  const naief = (Math.floor(b / 60) * 100 + (b % 60)) - (Math.floor(a / 60) * 100 + (a % 60));
  const naiefMin = naief > 0 ? Math.floor(naief / 100) * 60 + (naief % 100) : -1;
  const kand = [d + 60, d - 60, d + 10, d - 10, d + 5, naiefMin].filter((x) => x > 0 && x !== d);
  const fout = shuffle(kand.filter((x, i) => kand.indexOf(x) === i)).slice(0, 3);
  const o = opties(d, fout, (x) => ({ key: "", tekst: duur(x, taal) }));
  return { soort: "kies", vraag: v, zeg: v, ...o, uitleg: `${digitaal(a, true)} → ${digitaal(b, true)} = ${duur(d, taal)}` };
}

/** 10-12: minuten omrekenen naar uren en minuten, of terug. */
function omreken(taal: Taal): Vraag {
  const d = 60 + rnd(16) * 5 + (rnd(2) ? 60 : 0); // 60 t/m 195 minuten
  if (rnd(2)) {
    const v = kt(taal, "klok.vraag.omreken", { m: String(d) });
    const hon = Math.floor(d / 100) * 60 + (d % 100); // "135 = 1 uur en 35"
    const kand = [hon, d + 10, d - 10, d + 60].filter((x) => x > 0 && x !== d);
    const fout = kand.filter((x, i) => kand.indexOf(x) === i).slice(0, 3);
    const o = opties(d, fout, (x) => ({ key: "", tekst: duur(x, taal) }));
    return { soort: "kies", vraag: v, zeg: v, ...o, uitleg: `${d} = ${duur(d, taal)}` };
  }
  const v = kt(taal, "klok.vraag.omrekenTerug", { d: hoofdletter(duur(d, taal)) });
  const h = Math.floor(d / 60), m = d % 60;
  const kand = [h * 100 + m, d + 10, d - 10, (h + 1) * 60 + m - 30].filter((x) => x > 0 && x !== d);
  const fout = kand.filter((x, i) => kand.indexOf(x) === i).slice(0, 3);
  const min = vertaald("klok.minuten")[taal];
  const o = opties(d, fout, (x) => ({ key: "", tekst: `${x} ${min}` }));
  return { soort: "kies", vraag: v, zeg: v, ...o, uitleg: `${duur(d, taal)} = ${d} ${min}` };
}

/** Kleuters: wanneer doe je dat? Kiezen uit plaatjes van ochtend, middag, avond en nacht. */
// De namen van de dagdelen staan in het taalpakket ("klok.dagdelen": ochtend|middag|avond|nacht).
const DAGDEEL_EMOJI = ["🌅", "☀️", "🌆", "🌙"];
const dagdelen = (taal: Taal) => ktLijst(taal, "klok.dagdelen").map((tekst, j) => ({ emoji: DAGDEEL_EMOJI[j], tekst }));
// Wanneer iets gebeurt kan per land verschillen (in Spanje eet je 's avonds laat, dus "noche"). Onbekende taal: zoals Engels.
const DAGRITME: { emoji: string; deel: Record<Taal, number>; vraag: Record<Taal, string> }[] = [
  { emoji: "🥣", deel: { nl: 0, es: 0, en: 0 }, vraag: vertaald("klok.wanneer-eet-je-ontbijt") },
  { emoji: "🌄", deel: { nl: 0, es: 0, en: 0 }, vraag: vertaald("klok.wanneer-komt-de-zon-op") },
  { emoji: "🥪", deel: { nl: 1, es: 1, en: 1 }, vraag: vertaald("klok.wanneer-eet-je-je-lunch") },
  { emoji: "🍝", deel: { nl: 2, es: 3, en: 2 }, vraag: vertaald("klok.wanneer-eet-je-avondeten") },
  { emoji: "😴", deel: { nl: 3, es: 3, en: 3 }, vraag: vertaald("klok.wanneer-slaap-je-in-je-bed") },
  { emoji: "⭐", deel: { nl: 3, es: 3, en: 3 }, vraag: vertaald("klok.wanneer-zie-je-de-sterren") },
];
function dagritme(taal: Taal, gebruikt: Set<number>): Vraag {
  let i = rnd(DAGRITME.length);
  for (let k = 0; k < DAGRITME.length && gebruikt.has(i); k++) i = (i + 1) % DAGRITME.length;
  gebruikt.add(i);
  const r = DAGRITME[i];
  const delen = dagdelen(taal);
  const deel = r.deel[taal] ?? r.deel.en;
  const opties: Optie[] = delen.map((d, j) => ({ key: String(j), emoji: d.emoji, tekst: d.tekst, zeg: d.tekst }));
  return { soort: "kies", vraag: `${r.emoji} ${r.vraag[taal]}`, zeg: r.vraag[taal], opties, goed: String(deel),
    uitleg: `${delen[deel].emoji} ${hoofdletter(delen[deel].tekst)}` };
}

// ---------- rondes per groep en niveau ----------
type Maker = () => Vraag;
const herhaal = (n: number, f: Maker): Maker[] => Array.from({ length: n }, () => f);

function uniekeTijden(makers: Maker[]): Vraag[] {
  // Probeer dezelfde tijd niet twee keer in één ronde te vragen.
  const seen = new Set<string>();
  return makers.map((f) => {
    let v = f();
    for (let k = 0; k < 6; k++) {
      const id = `${v.klok ?? v.doel ?? ""}|${v.scherm ?? ""}|${v.vraag}`;
      if (!seen.has(id)) { seen.add(id); break; }
      v = f();
    }
    return v;
  });
}

export interface GroepInfo { emoji: string; label: string; ages: string; uitleg: string }
export const GROEPEN: Record<AgeLevel, GroepInfo> = {
  "3-5": { emoji: "🧸", label: ui("ui.kind.klok.vragen.hele_uren"), ages: "3-5 jaar", uitleg: ui("ui.kind.klok.vragen.hele_uren_en_halve_uren") },
  "6-7": { emoji: "✏️", label: ui("ui.kind.klok.vragen.uren_en_kwartieren"), ages: "6-7 jaar", uitleg: ui("ui.kind.klok.vragen.hele_en_halve_uren_kwart") },
  "8-9": { emoji: "📖", label: ui("ui.kind.klok.vragen.minuten_en_digitaal"), ages: "8-9 jaar", uitleg: ui("ui.kind.klok.vragen.per_5_minuten_per_minuut") },
  "10-12": { emoji: "🧭", label: ui("ui.kind.klok.vragen.24_uur_en_tijdsduur"), ages: "10-12 jaar", uitleg: ui("ui.kind.klok.vragen.24_uursklok_hoe_lang_duurt") },
};

/** Grote wijzer per zoveel minuten bij het zetten, per groep en niveau. Ook gebruikt om de minutenring te tonen. */
export function ronde(groep: AgeLevel, niveau: number, taal: Taal): Vraag[] {
  const L = Math.min(5, Math.max(1, niveau));
  const dr = new Set<number>();
  const heel = (alleen?: number[]) => tijdOpRaster(60, alleen);
  const halfOfHeel = () => tijdOpRaster(30);
  let m: Maker[] = [];

  if (groep === "3-5") {
    const kwartUren = [0, 3, 6, 9].map((h) => h * 60);
    if (L === 1) m = [...herhaal(6, () => kiesKlok(pick(kwartUren), 60, taal, 2, [0])), ...herhaal(2, () => dagritme(taal, dr))];
    else if (L === 2) m = [...herhaal(6, () => kiesKlok(heel(), 60, taal, 3)), ...herhaal(2, () => dagritme(taal, dr))];
    else if (L === 3) m = [...herhaal(4, () => kiesKlok(heel(), 60, taal, 3)), ...herhaal(4, () => zet(heel(), 60, taal, true))];
    else if (L === 4) m = [...herhaal(4, () => kiesKlok(halfOfHeel(), 30, taal, 3)), ...herhaal(4, () => zet(heel(), 60, taal, true))];
    else m = [...herhaal(4, () => kiesKlok(tijdOpRaster(30, [30]), 30, taal, 4)), ...herhaal(4, () => zet(halfOfHeel(), 30, taal, true))];
  } else if (groep === "6-7") {
    if (L === 1) m = [...herhaal(5, () => lees(heel(), 60, taal)), ...herhaal(3, () => kiesKlok(heel(), 60, taal))];
    else if (L === 2) m = [...herhaal(4, () => lees(halfOfHeel(), 30, taal)), ...herhaal(2, () => kiesKlok(halfOfHeel(), 30, taal)), ...herhaal(2, () => zet(heel(), 30, taal))];
    else if (L === 3) m = [...herhaal(3, () => lees(halfOfHeel(), 30, taal, 4)), ...herhaal(3, () => zet(halfOfHeel(), 30, taal)), ...herhaal(2, () => kiesKlok(halfOfHeel(), 30, taal))];
    else if (L === 4) m = [...herhaal(4, () => lees(tijdOpRaster(15), 15, taal)), ...herhaal(4, () => zet(tijdOpRaster(15), 15, taal))];
    else m = [...herhaal(3, () => lees(tijdOpRaster(15), 15, taal, 4)), ...herhaal(3, () => zet(tijdOpRaster(15), 15, taal)), ...herhaal(2, () => digiNaarKlok(tijdOpRaster(15), 15, taal))];
  } else if (groep === "8-9") {
    if (L === 1) m = [...herhaal(3, () => lees(tijdOpRaster(15), 15, taal, 4)), ...herhaal(3, () => zet(tijdOpRaster(15), 15, taal)), ...herhaal(2, () => digiNaarKlok(tijdOpRaster(15), 15, taal))];
    else if (L === 2) m = [...herhaal(4, () => lees(tijdOpRaster(5), 5, taal, 4)), ...herhaal(2, () => zet(tijdOpRaster(5), 5, taal)), ...herhaal(2, () => klokNaarDigi(tijdOpRaster(5), 5, taal))];
    else if (L === 3) m = [...herhaal(2, () => lees(tijdOpRaster(5), 5, taal, 4)), ...herhaal(3, () => zet(tijdOpRaster(5), 5, taal)), ...herhaal(3, () => digiZeg(tijdOpRaster(5), 5, taal))];
    else if (L === 4) m = [...herhaal(3, () => lees(tijdOpRaster(1), 1, taal, 4)), ...herhaal(3, () => zet(tijdOpRaster(1), 1, taal)), ...herhaal(2, () => klokNaarDigi(tijdOpRaster(1), 1, taal))];
    else m = [...herhaal(2, () => lees(tijdOpRaster(1), 1, taal, 4)), ...herhaal(2, () => digiZeg(tijdOpRaster(1), 1, taal)), ...herhaal(4, () => straks(5, taal))];
  } else {
    if (L === 1) m = [...herhaal(4, () => naar24(tijd24(15), 15, taal)), ...herhaal(4, () => van24(tijd24(15), 15, taal))];
    else if (L === 2) m = [...herhaal(2, () => naar24(tijd24(5), 5, taal)), ...herhaal(1, () => van24(tijd24(5), 5, taal)), ...herhaal(3, () => duurVan(30, taal, { max: 180 })), ...herhaal(2, () => erbij(30, taal, { maxDuur: 180 }))];
    else if (L === 3) m = [...herhaal(3, () => duurVan(5, taal, { max: 150 })), ...herhaal(3, () => erbij(5, taal, { maxDuur: 150 })), ...herhaal(2, () => omreken(taal))];
    else if (L === 4) m = [...herhaal(3, () => erbij(1, taal, { maxDuur: 200 })), ...herhaal(3, () => duurVan(1, taal, { max: 200 })), ...herhaal(2, () => omreken(taal))];
    else m = [...herhaal(3, () => erbij(5, taal, { maxDuur: 240, overMiddernacht: true })), ...herhaal(2, () => duurVan(5, taal, { max: 300, overMiddernacht: true })), ...herhaal(3, () => duurVan(1, taal, { max: 300 }))];
  }
  return shuffle(uniekeTijden(m)).slice(0, VRAGEN_PER_RONDE);
}

/** Toon de minuten (5, 10, 15 …) rond de klok voor kinderen die per 5 minuten of per minuut leren. */
export const toonMinuten = (groep: AgeLevel, niveau: number) => groep === "8-9" || (groep === "6-7" && niveau >= 4);
