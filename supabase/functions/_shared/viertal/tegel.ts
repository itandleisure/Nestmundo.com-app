// Cijferstenen: een tegelspel voor 2 tot 4 spelers met getallenrijen. Eigen naam, eigen regels en eigen ontwerp.
// Iedereen heeft een rekje met stenen (getallen in vier kleuren). Leg rijtjes op tafel: drie of meer opvolgende getallen
// in dezelfde kleur (3-4-5), of drie of vier dezelfde getallen in verschillende kleuren (7-7-7). Je mag de rijtjes op
// tafel ook ombouwen, als alles op tafel daarna weer klopt. Kun of wil je niets leggen? Pak dan een steen.
// Wie als eerste geen stenen meer heeft, wint. Raken de stenen op en kan niemand meer, dan wint wie de minste punten heeft.
// Per leeftijd: 3-5 getallen 1-5 en 6 stenen, 6-7 getallen 1-10 en 10 stenen, 8-9 getallen 1-13 met twee Kiko-stenen
// (joker), 10-12 ook, en je eerste beurt moet samen minstens 30 zijn.
import { type Deelnemer, type Groep, type Regels, schud, SpelFout } from "./types.ts";

export interface Steen { id: number; kleur: number; getal: number; joker?: boolean }
export interface TegelLog { n: number; wie: number; wat: "leg" | "pak" | "pas"; aantal: number }
export interface TegelStaat {
  groep: Groep; rekjes: Steen[][]; pot: Steen[]; tafel: Steen[][]; beurt: number; uit: boolean[];
  passen: number; winnaar: number | null; klaar: boolean; log: TegelLog[]; teller: number;
}
export type TegelZet = { leg: number[][] } | { pak: true };
export interface TegelZicht {
  groep: Groep; rek: Steen[]; aantallen: number[]; pot: number; tafel: Steen[][]; beurt: number; uit: boolean[];
  eersteMin: number; klaar: boolean; winnaar: number | null; log: TegelLog[]; teller: number; rekjes?: Steen[][];
}

const MAX: Record<Groep, number> = { "3-5": 5, "6-7": 10, "8-9": 13, "10-12": 13 };
const HAND: Record<Groep, number> = { "3-5": 6, "6-7": 10, "8-9": 14, "10-12": 14 };
export const EERSTE_MIN: Record<Groep, number> = { "3-5": 0, "6-7": 0, "8-9": 0, "10-12": 30 };
const JOKERS = (g: Groep) => (g === "8-9" || g === "10-12" ? 2 : 0);
const JOKER_PUNTEN = 15;

function maakStenen(g: Groep): Steen[] {
  const s: Steen[] = [];
  let id = 0;
  for (let x = 0; x < 2; x++) for (let kleur = 0; kleur < 4; kleur++) for (let getal = 1; getal <= MAX[g]; getal++) s.push({ id: id++, kleur, getal });
  for (let j = 0; j < JOKERS(g); j++) s.push({ id: id++, kleur: -1, getal: 0, joker: true });
  return s;
}

// Is dit een geldig rijtje? Geeft de waarde (som, met de jokers als de getallen die ze vervangen) of null.
export function rijWaarde(rij: Steen[], max = 13): number | null {
  if (rij.length < 3) return null;
  const echt = rij.filter((s) => !s.joker);
  const jokers = rij.length - echt.length;
  if (!echt.length) return null;
  // Dezelfde getallen, verschillende kleuren (hoogstens vier).
  if (rij.length <= 4 && echt.every((s) => s.getal === echt[0].getal) && new Set(echt.map((s) => s.kleur)).size === echt.length) {
    return echt[0].getal * rij.length;
  }
  // Opvolgende getallen in één kleur; jokers vullen gaten of verlengen.
  if (!echt.every((s) => s.kleur === echt[0].kleur)) return null;
  const g = echt.map((s) => s.getal).sort((a, b) => a - b);
  for (let i = 1; i < g.length; i++) if (g[i] === g[i - 1]) return null;
  const gaten = g[g.length - 1] - g[0] + 1 - g.length;
  if (gaten > jokers) return null;
  let rest = jokers - gaten;
  let lo = g[0], hi = g[g.length - 1];
  while (rest > 0 && hi < max) { hi++; rest--; }
  while (rest > 0 && lo > 1) { lo--; rest--; }
  if (rest > 0) return null;
  return ((lo + hi) * (hi - lo + 1)) / 2;
}

// Zet een rijtje in een mooie volgorde (voor op het scherm): jokers op hun plek in een rij, of achteraan bij een groep.
export function sorteerRij(rij: Steen[], max = 13): Steen[] {
  const echt = rij.filter((s) => !s.joker).sort((a, b) => a.getal - b.getal || a.kleur - b.kleur);
  const jokers = rij.filter((s) => s.joker);
  if (!jokers.length || !echt.length || new Set(echt.map((s) => s.getal)).size === 1) return [...echt, ...jokers];
  let rest = jokers.length - (echt[echt.length - 1].getal - echt[0].getal + 1 - echt.length);
  let lo = echt[0].getal, hi = echt[echt.length - 1].getal;
  while (rest > 0 && hi < max) { hi++; rest--; }
  while (rest > 0 && lo > 1) { lo--; rest--; }
  const uit: Steen[] = [];
  const j = [...jokers];
  for (let g = lo; g <= hi; g++) { const e = echt.find((x) => x.getal === g); uit.push(e ?? j.shift() ?? echt[0]); }
  return [...uit, ...j];
}

const punten = (rek: Steen[]) => rek.reduce((t, s) => t + (s.joker ? JOKER_PUNTEN : s.getal), 0);
const kopie = (s: TegelStaat): TegelStaat => ({
  ...s, rekjes: s.rekjes.map((r) => [...r]), pot: [...s.pot], tafel: s.tafel.map((r) => [...r]), uit: [...s.uit], log: [...s.log],
});
function log(s: TegelStaat, l: Omit<TegelLog, "n">) { s.teller++; s.log = [...s.log, { n: s.teller, ...l }].slice(-10); }
const volgende = (s: TegelStaat) => { s.beurt = (s.beurt + 1) % s.rekjes.length; };

// ------------------------------------------------------------- computer: zoek rijtjes in je rekje
function zoekRijtjes(rek: Steen[], max: number): Steen[][] {
  const over = [...rek];
  const sets: Steen[][] = [];
  const neem = (rij: Steen[]) => { rij.forEach((s) => over.splice(over.indexOf(s), 1)); sets.push(rij); };
  // Opvolgende getallen per kleur.
  for (let k = 0; k < 4; k++) {
    for (;;) {
      const kl = [...new Map(over.filter((s) => s.kleur === k && !s.joker).map((s) => [s.getal, s])).values()].sort((a, b) => a.getal - b.getal);
      let beste: Steen[] = [];
      for (let i = 0; i < kl.length; i++) {
        const rij = [kl[i]];
        for (let j = i + 1; j < kl.length && kl[j].getal === rij[rij.length - 1].getal + 1; j++) rij.push(kl[j]);
        if (rij.length > beste.length) beste = rij;
      }
      if (beste.length < 3) break;
      neem(beste);
    }
  }
  // Dezelfde getallen in verschillende kleuren.
  for (let g = max; g >= 1; g--) {
    const kl = [...new Map(over.filter((s) => s.getal === g && !s.joker).map((s) => [s.kleur, s])).values()];
    if (kl.length >= 3) neem(kl.slice(0, 4));
  }
  // Jokers: maak van twee bijna-rijtjes een rijtje.
  for (const joker of over.filter((s) => s.joker)) {
    let gelukt = false;
    for (const a of over) for (const b of over) {
      if (gelukt || a === b || a.joker || b.joker) continue;
      const rij = [a, b, joker];
      if (rijWaarde(rij, max) !== null) { neem(rij); gelukt = true; }
    }
  }
  return sets;
}

export const TEGEL: Regels<TegelStaat, TegelZet> = {
  id: "tegel",
  min: 2,
  nieuw(spelers: Deelnemer[], groep: Groep): TegelStaat {
    const pot = schud(maakStenen(groep));
    const rekjes = spelers.map(() => pot.splice(0, HAND[groep]));
    return {
      groep, rekjes, pot, tafel: [], beurt: Math.floor(Math.random() * spelers.length), uit: spelers.map(() => EERSTE_MIN[groep] === 0),
      passen: 0, winnaar: null, klaar: false, log: [], teller: 0,
    };
  },

  zet(s0, wie, z) {
    if (s0.klaar) throw new SpelFout("Het spel is al klaar.");
    if (wie !== s0.beurt) throw new SpelFout("Je bent nog niet aan de beurt.");
    if (!z || typeof z !== "object") throw new SpelFout("Die zet bestaat niet.");
    const s = kopie(s0);
    const rek = s.rekjes[wie];
    if ("pak" in z) {
      const st = s.pot.pop();
      if (st) { rek.push(st); s.passen = 0; log(s, { wie, wat: "pak", aantal: 1 }); }
      else {
        s.passen++; log(s, { wie, wat: "pas", aantal: 0 });
        if (s.passen >= s.rekjes.length) { s.klaar = true; return s; }
      }
      volgende(s);
      return s;
    }
    if (!Array.isArray(z.leg) || !z.leg.every((r) => Array.isArray(r) && r.every((x) => Number.isInteger(x)))) throw new SpelFout("Die zet bestaat niet.");
    const opTafel = new Map(s.tafel.flat().map((x) => [x.id, x]));
    const inRek = new Map(rek.map((x) => [x.id, x]));
    const gezien = new Set<number>();
    const nieuw: Steen[][] = [];
    const max = MAX[s.groep];
    let gelegd = 0, waardeNieuw = 0;
    for (const r of z.leg) {
      const rij: Steen[] = [];
      let alleenNieuw = true;
      for (const id of r) {
        if (gezien.has(id)) throw new SpelFout("Die steen ligt er twee keer.");
        gezien.add(id);
        const t = opTafel.get(id) ?? inRek.get(id);
        if (!t) throw new SpelFout("Die steen heb je niet.");
        if (inRek.has(id)) gelegd++; else alleenNieuw = false;
        rij.push(t);
      }
      if (!rij.length) continue;
      const w = rijWaarde(rij, max);
      if (w === null) throw new SpelFout("Niet alle rijtjes kloppen.");
      if (alleenNieuw) waardeNieuw += w;
      nieuw.push(sorteerRij(rij, max));
    }
    if ([...opTafel.keys()].some((id) => !gezien.has(id))) throw new SpelFout("Je mag geen stenen van tafel pakken.");
    if (!gelegd) throw new SpelFout("Leg minstens één steen.");
    if (!s.uit[wie]) {
      // De eerste keer: alleen nieuwe rijtjes van je eigen stenen, samen minstens het minimum.
      const sleutel = (r: { id: number }[] | number[]) => r.map((x) => (typeof x === "number" ? x : x.id)).sort((p, q) => p - q).join(",");
      const oud = new Set(s.tafel.map(sleutel));
      const ongewijzigd = z.leg.filter((r) => oud.has(sleutel(r))).length;
      const eigen = nieuw.filter((r) => r.every((x) => inRek.has(x.id))).length;
      if (ongewijzigd !== s.tafel.length || ongewijzigd + eigen !== nieuw.length) throw new SpelFout("De eerste keer leg je alleen eigen rijtjes.");
      if (waardeNieuw < EERSTE_MIN[s.groep]) throw new SpelFout("De eerste keer moet samen minstens 30 zijn.");
      s.uit[wie] = true;
    }
    s.tafel = nieuw;
    s.rekjes[wie] = rek.filter((x) => !gezien.has(x.id));
    s.passen = 0;
    log(s, { wie, wat: "leg", aantal: gelegd });
    if (!s.rekjes[wie].length) { s.winnaar = wie; s.klaar = true; return s; }
    volgende(s);
    return s;
  },

  wachtOp: (s) => (s.klaar ? [] : [s.beurt]),

  klaar(s) {
    if (!s.klaar) return null;
    const orde = s.rekjes.map((r, i) => ({ i, p: punten(r) })).sort((a, b) => (a.i === s.winnaar ? -1 : b.i === s.winnaar ? 1 : a.p - b.p));
    const groepen: number[][] = [];
    orde.forEach((x, j) => {
      if (j > 0 && x.i !== s.winnaar && orde[j - 1].i !== s.winnaar && x.p === orde[j - 1].p) groepen[groepen.length - 1].push(x.i);
      else groepen.push([x.i]);
    });
    return groepen;
  },

  zicht(s, wie): TegelZicht {
    return {
      groep: s.groep, rek: s.rekjes[wie] ?? [], aantallen: s.rekjes.map((r) => r.length), pot: s.pot.length, tafel: s.tafel,
      beurt: s.beurt, uit: s.uit, eersteMin: EERSTE_MIN[s.groep], klaar: s.klaar, winnaar: s.winnaar, log: s.log, teller: s.teller,
      rekjes: s.klaar ? s.rekjes : undefined,
    };
  },

  bot(s, wie): TegelZet {
    const max = MAX[s.groep];
    let rek = [...s.rekjes[wie]];
    const sets = zoekRijtjes(rek, max);
    rek = rek.filter((x) => !sets.flat().includes(x));
    if (!s.uit[wie]) {
      const w = sets.reduce((t, r) => t + (rijWaarde(r, max) ?? 0), 0);
      if (!sets.length || w < EERSTE_MIN[s.groep]) return { pak: true };
      return { leg: [...s.tafel.map((r) => r.map((x) => x.id)), ...sets.map((r) => r.map((x) => x.id))] };
    }
    // Losse stenen aanleggen bij rijtjes op tafel.
    const tafel = s.tafel.map((r) => [...r]);
    let gelegd = sets.flat().length;
    for (let ronde = 0; ronde < 3; ronde++) for (const st of [...rek]) {
      const plek = tafel.findIndex((r) => rijWaarde([...r, st], max) !== null);
      if (plek >= 0) { tafel[plek].push(st); rek.splice(rek.indexOf(st), 1); gelegd++; }
    }
    if (!gelegd) return { pak: true };
    return { leg: [...tafel.map((r) => r.map((x) => x.id)), ...sets.map((r) => r.map((x) => x.id))] };
  },
};
