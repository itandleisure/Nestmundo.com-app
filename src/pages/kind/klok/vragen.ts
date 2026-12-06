// Klokkijken: vragen per leeftijdsgroep en niveau (1-5). Alles wordt op het apparaat gemaakt (offline).
import type { AgeLevel } from "../../../lib/ageLevel";
import { digitaal, duur, hoofdletter, norm, tx, zegTijd, zegTijdDagdeel, zinHetIs, type Taal } from "./tijd";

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
const TXT = {
  lees: { nl: "Hoe laat is het?", es: "¿Qué hora es?", en: "What time is it?" },
  kiesKlok: { nl: "Welke klok is het: {p}?", es: "¿Qué reloj marca {p}?", en: "Which clock shows {p}?" },
  zet: { nl: "Zet de klok op {p}.", es: "Pon el reloj a {p}.", en: "Set the clock to {p}." },
  zetUur: { nl: "Zet de kleine wijzer goed: {p}.", es: "Mueve la aguja pequeña: {p}.", en: "Move the small hand: {p}." },
  digiKlok: { nl: "Welke klok geeft dezelfde tijd?", es: "¿Qué reloj marca la misma hora?", en: "Which clock shows the same time?" },
  naarDigi: { nl: "Hoe zie je dit op een digitale klok?", es: "¿Cómo se ve en un reloj digital?", en: "How does this look on a digital clock?" },
  digiZeg: { nl: "Hoe zeg je deze tijd?", es: "¿Cómo se dice esta hora?", en: "How do you say this time?" },
  naar24: { nl: "Hoe schrijf je {p} op een 24-uursklok?", es: "¿Cómo se escribe {p} en formato de 24 horas?", en: "How do you write {p} on a 24-hour clock?" },
  van24: { nl: "Hoe laat is het als de klok {d} zegt?", es: "¿Qué hora es cuando el reloj marca {d}?", en: "What time is it when the clock says {d}?" },
  straks: { nl: "Het is {p}. Hoe laat is het over {d}?", es: "Son {p}. ¿Qué hora será dentro de {d}?", en: "It's {p}. What time will it be in {d}?" },
  duurVan: { nl: "Van {a} tot {b}. Hoe lang is dat?", es: "De {a} a {b}. ¿Cuánto tiempo es?", en: "From {a} to {b}. How long is that?" },
  omreken: { nl: "{m} minuten. Hoeveel uur en minuten is dat?", es: "{m} minutos. ¿Cuántas horas y minutos son?", en: "{m} minutes. How many hours and minutes is that?" },
  omrekenTerug: { nl: "{d}. Hoeveel minuten is dat?", es: "{d}. ¿Cuántos minutos son?", en: "{d}. How many minutes is that?" },
};
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w)\}/g, (_, k) => v[k] ?? "");
// Spaans: "Son las tres" maar in een zin na "Son" kan het lidwoord blijven. Voor "Son {p}" bij "la una": "Es la una".
const zinStraks = (taal: Taal, t: number, d: string) => {
  const p = zegTijd(t, taal);
  const s = fill(tx(taal, TXT.straks), { p, d });
  return taal === "es" && p.startsWith("la una") ? s.replace(/^Son /, "Es ") : s;
};

function lees(t: number, stap: number, taal: Taal, n = 3): Vraag {
  const r = () => tijdOpRaster(stap);
  const o = opties(t, lokkers(t, stap, n - 1, r), (x) => ({ key: "", tekst: hoofdletter(zegTijd(x, taal)), zeg: zegTijd(x, taal) }));
  return { soort: "kies", vraag: tx(taal, TXT.lees), zeg: tx(taal, TXT.lees), klok: t, ...o, uitleg: zinHetIs(t, taal) };
}

function kiesKlok(t: number, stap: number, taal: Taal, n = 3, alleen?: number[]): Vraag {
  const r = () => tijdOpRaster(stap, alleen);
  const v = fill(tx(taal, TXT.kiesKlok), { p: zegTijd(t, taal) });
  const o = opties(t, lokkers(t, stap, n - 1, r), (x) => ({ key: "", tijd: x }));
  return { soort: "kies", vraag: v, zeg: v, ...o, uitleg: zinHetIs(t, taal) };
}

function zet(t: number, stap: number, taal: Taal, alleenUur = false): Vraag {
  const v = fill(tx(taal, alleenUur ? TXT.zetUur : TXT.zet), { p: zegTijd(t, taal) });
  let start = alleenUur ? (t % 60) : 0;
  if (same12(start, t)) start += alleenUur ? 180 : 360;
  return { soort: "zet", vraag: v, zeg: v, doel: t, start, stap: alleenUur ? 60 : stap, alleenUur, uitleg: zinHetIs(t, taal) };
}

function digiNaarKlok(t: number, stap: number, taal: Taal): Vraag {
  const o = opties(t, lokkers(t, stap, 2, () => tijdOpRaster(stap)), (x) => ({ key: "", tijd: x }));
  return { soort: "kies", vraag: tx(taal, TXT.digiKlok), zeg: tx(taal, TXT.digiKlok), scherm: digitaal(t), ...o, uitleg: zinHetIs(t, taal) };
}

function klokNaarDigi(t: number, stap: number, taal: Taal): Vraag {
  const o = opties(t, lokkers(t, stap, 3, () => tijdOpRaster(stap)), (x) => ({ key: "", tekst: digitaal(x) }));
  return { soort: "kies", vraag: tx(taal, TXT.naarDigi), zeg: tx(taal, TXT.naarDigi), klok: t, ...o, uitleg: `${zinHetIs(t, taal)} ${digitaal(t)}` };
}

function digiZeg(t: number, stap: number, taal: Taal): Vraag {
  const o = opties(t, lokkers(t, stap, 3, () => tijdOpRaster(stap)), (x) => ({ key: "", tekst: hoofdletter(zegTijd(x, taal)), zeg: zegTijd(x, taal) }));
  return { soort: "kies", vraag: tx(taal, TXT.digiZeg), zeg: tx(taal, TXT.digiZeg), scherm: digitaal(t), ...o, uitleg: zinHetIs(t, taal) };
}

/** Een tijd voor de 24-uursklok, niet rond middernacht of 12 uur 's middags (die zijn verwarrend). */
function tijd24(stap: number): number {
  const h = pick([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
  return h * 60 + rnd(60 / stap) * stap;
}

function naar24(t: number, stap: number, taal: Taal): Vraag {
  const v = fill(tx(taal, TXT.naar24), { p: zegTijdDagdeel(t, taal) });
  const o = opties(t, lokkers(t, stap, 3, () => tijd24(stap), true), (x) => ({ key: "", tekst: digitaal(x, true) }));
  return { soort: "kies", vraag: v, zeg: v, ...o, uitleg: `${hoofdletter(zegTijdDagdeel(t, taal))} = ${digitaal(t, true)}` };
}

function van24(t: number, stap: number, taal: Taal): Vraag {
  const v = fill(tx(taal, TXT.van24), { d: digitaal(t, true) });
  const o = opties(t, lokkers(t, stap, 3, () => tijd24(stap), true), (x) => ({ key: "", tekst: hoofdletter(zegTijdDagdeel(x, taal)), zeg: zegTijdDagdeel(x, taal) }));
  return { soort: "kies", vraag: v, zeg: v, scherm: digitaal(t, true), ...o, uitleg: `${digitaal(t, true)} = ${zegTijdDagdeel(t, taal)}` };
}

/** 8-9: "Het is kwart over drie. Hoe laat is het over een half uur?" */
function straks(stap: number, taal: Taal): Vraag {
  const t = tijdOpRaster(stap);
  const d = pick([10, 15, 30, 45, 60, 20]);
  const ds: Record<number, Record<Taal, string>> = {
    10: { nl: "tien minuten", es: "diez minutos", en: "ten minutes" },
    15: { nl: "een kwartier", es: "un cuarto de hora", en: "a quarter of an hour" },
    20: { nl: "twintig minuten", es: "veinte minutos", en: "twenty minutes" },
    30: { nl: "een half uur", es: "media hora", en: "half an hour" },
    45: { nl: "drie kwartier", es: "tres cuartos de hora", en: "three quarters of an hour" },
    60: { nl: "een uur", es: "una hora", en: "an hour" },
  };
  const doel = norm(t + d) % 720;
  const v = zinStraks(taal, t, ds[d][taal]);
  const fout = [norm(t - d) % 720, norm(t + d + 60) % 720, norm(t + d - 60) % 720, norm(t + d + 5) % 720];
  const uniek = shuffle(fout.filter((x, i) => !same12(x, doel) && fout.findIndex((y) => same12(x, y)) === i)).slice(0, 3);
  const o = opties(doel, uniek, (x) => ({ key: "", tekst: hoofdletter(zegTijd(x, taal)), zeg: zegTijd(x, taal) }));
  return { soort: "kies", vraag: v, zeg: v, klok: t, ...o, uitleg: zinHetIs(doel, taal) };
}

const VERHALEN: Record<Taal, { tekst: string; erna: string }[]> = {
  nl: [
    { tekst: "De film begint om {a} en duurt {d}. Hoe laat is hij afgelopen?", erna: "De film is om {b} afgelopen." },
    { tekst: "De bus vertrekt om {a} en rijdt {d}. Hoe laat kom je aan?", erna: "Je komt om {b} aan." },
    { tekst: "Je gaat om {a} naar zwemles. Die duurt {d}. Hoe laat is hij klaar?", erna: "De zwemles is om {b} klaar." },
    { tekst: "Het vliegtuig vertrekt om {a} en vliegt {d}. Hoe laat landt het?", erna: "Het vliegtuig landt om {b}." },
  ],
  es: [
    { tekst: "La película empieza a las {a} y dura {d}. ¿A qué hora termina?", erna: "La película termina a las {b}." },
    { tekst: "El autobús sale a las {a} y tarda {d}. ¿A qué hora llegas?", erna: "Llegas a las {b}." },
    { tekst: "La clase de natación empieza a las {a} y dura {d}. ¿A qué hora termina?", erna: "Termina a las {b}." },
    { tekst: "El avión sale a las {a} y vuela {d}. ¿A qué hora aterriza?", erna: "Aterriza a las {b}." },
  ],
  en: [
    { tekst: "The film starts at {a} and lasts {d}. What time does it end?", erna: "The film ends at {b}." },
    { tekst: "The bus leaves at {a} and the trip takes {d}. What time do you arrive?", erna: "You arrive at {b}." },
    { tekst: "Swimming lessons start at {a} and last {d}. What time do they finish?", erna: "They finish at {b}." },
    { tekst: "The plane leaves at {a} and flies for {d}. What time does it land?", erna: "It lands at {b}." },
  ],
};

/** 10-12: begintijd + duur = eindtijd, op de 24-uursklok. */
function erbij(stap: number, taal: Taal, opts: { maxDuur: number; overMiddernacht?: boolean }): Vraag {
  const d = Math.max(stap, (1 + rnd(Math.floor(opts.maxDuur / stap))) * stap);
  const a = opts.overMiddernacht ? (21 * 60 + rnd(3 * 60 / stap) * stap) : (7 * 60 + rnd(Math.floor((22 * 60 - 7 * 60 - d) / stap)) * stap);
  const b = norm(a + d);
  const verhaal = pick(VERHALEN[taal]);
  const v = fill(verhaal.tekst, { a: digitaal(a, true), d: duur(d, taal) });
  const kand = [b + 60, b - 60, b + 10, b - 10, b + 5, b - 5].map(norm);
  const fout = shuffle(kand.filter((x, i) => x !== b && kand.indexOf(x) === i)).slice(0, 3);
  const o = opties(b, fout, (x) => ({ key: "", tekst: digitaal(x, true) }));
  return { soort: "kies", vraag: v, zeg: v, scherm: digitaal(a, true), ...o, uitleg: fill(verhaal.erna, { b: digitaal(b, true) }) };
}

/** 10-12: hoe lang is het van a tot b? */
function duurVan(stap: number, taal: Taal, opts: { max: number; overMiddernacht?: boolean }): Vraag {
  const d = Math.max(stap, (1 + rnd(Math.floor(opts.max / stap))) * stap);
  const a = opts.overMiddernacht ? (20 * 60 + rnd(4 * 60 / stap) * stap) : (7 * 60 + rnd(Math.floor((22 * 60 - 7 * 60 - d) / stap)) * stap);
  const b = norm(a + d);
  const v = fill(tx(taal, TXT.duurVan), { a: digitaal(a, true), b: digitaal(b, true) });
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
    const v = fill(tx(taal, TXT.omreken), { m: String(d) });
    const hon = Math.floor(d / 100) * 60 + (d % 100); // "135 = 1 uur en 35"
    const kand = [hon, d + 10, d - 10, d + 60].filter((x) => x > 0 && x !== d);
    const fout = kand.filter((x, i) => kand.indexOf(x) === i).slice(0, 3);
    const o = opties(d, fout, (x) => ({ key: "", tekst: duur(x, taal) }));
    return { soort: "kies", vraag: v, zeg: v, ...o, uitleg: `${d} = ${duur(d, taal)}` };
  }
  const v = fill(tx(taal, TXT.omrekenTerug), { d: hoofdletter(duur(d, taal)) });
  const h = Math.floor(d / 60), m = d % 60;
  const kand = [h * 100 + m, d + 10, d - 10, (h + 1) * 60 + m - 30].filter((x) => x > 0 && x !== d);
  const fout = kand.filter((x, i) => kand.indexOf(x) === i).slice(0, 3);
  const min = { nl: "minuten", es: "minutos", en: "minutes" }[taal];
  const o = opties(d, fout, (x) => ({ key: "", tekst: `${x} ${min}` }));
  return { soort: "kies", vraag: v, zeg: v, ...o, uitleg: `${duur(d, taal)} = ${d} ${min}` };
}

/** Kleuters: wanneer doe je dat? Kiezen uit plaatjes van ochtend, middag, avond en nacht. */
const DAGDELEN: Record<Taal, { emoji: string; tekst: string }[]> = {
  nl: [{ emoji: "🌅", tekst: "ochtend" }, { emoji: "☀️", tekst: "middag" }, { emoji: "🌆", tekst: "avond" }, { emoji: "🌙", tekst: "nacht" }],
  es: [{ emoji: "🌅", tekst: "mañana" }, { emoji: "☀️", tekst: "mediodía" }, { emoji: "🌆", tekst: "tarde" }, { emoji: "🌙", tekst: "noche" }],
  en: [{ emoji: "🌅", tekst: "morning" }, { emoji: "☀️", tekst: "afternoon" }, { emoji: "🌆", tekst: "evening" }, { emoji: "🌙", tekst: "night" }],
};
const DAGRITME: { emoji: string; deel: Record<Taal, number>; vraag: Record<Taal, string> }[] = [
  { emoji: "🥣", deel: { nl: 0, es: 0, en: 0 }, vraag: { nl: "Wanneer eet je ontbijt?", es: "¿Cuándo desayunas?", en: "When do you eat breakfast?" } },
  { emoji: "🌄", deel: { nl: 0, es: 0, en: 0 }, vraag: { nl: "Wanneer komt de zon op?", es: "¿Cuándo sale el sol?", en: "When does the sun come up?" } },
  { emoji: "🥪", deel: { nl: 1, es: 1, en: 1 }, vraag: { nl: "Wanneer eet je je lunch?", es: "¿Cuándo comes al mediodía?", en: "When do you eat lunch?" } },
  { emoji: "🍝", deel: { nl: 2, es: 3, en: 2 }, vraag: { nl: "Wanneer eet je avondeten?", es: "¿Cuándo cenas?", en: "When do you eat dinner?" } },
  { emoji: "😴", deel: { nl: 3, es: 3, en: 3 }, vraag: { nl: "Wanneer slaap je in je bed?", es: "¿Cuándo duermes en tu cama?", en: "When do you sleep in your bed?" } },
  { emoji: "⭐", deel: { nl: 3, es: 3, en: 3 }, vraag: { nl: "Wanneer zie je de sterren?", es: "¿Cuándo ves las estrellas?", en: "When can you see the stars?" } },
];
function dagritme(taal: Taal, gebruikt: Set<number>): Vraag {
  let i = rnd(DAGRITME.length);
  for (let k = 0; k < DAGRITME.length && gebruikt.has(i); k++) i = (i + 1) % DAGRITME.length;
  gebruikt.add(i);
  const r = DAGRITME[i];
  const delen = DAGDELEN[taal];
  const opties: Optie[] = delen.map((d, j) => ({ key: String(j), emoji: d.emoji, tekst: d.tekst, zeg: d.tekst }));
  return { soort: "kies", vraag: `${r.emoji} ${r.vraag[taal]}`, zeg: r.vraag[taal], opties, goed: String(r.deel[taal]),
    uitleg: `${delen[r.deel[taal]].emoji} ${hoofdletter(delen[r.deel[taal]].tekst)}` };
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
  "3-5": { emoji: "🧸", label: "Hele uren", ages: "3-5 jaar", uitleg: "Hele uren en halve uren, met plaatjes en voorgelezen" },
  "6-7": { emoji: "✏️", label: "Uren en kwartieren", ages: "6-7 jaar", uitleg: "Hele en halve uren, kwart over en kwart voor" },
  "8-9": { emoji: "📖", label: "Minuten en digitaal", ages: "8-9 jaar", uitleg: "Per 5 minuten, per minuut en de digitale klok" },
  "10-12": { emoji: "🧭", label: "24 uur en tijdsduur", ages: "10-12 jaar", uitleg: "24-uursklok, hoe lang duurt het, rekenen met tijd" },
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
