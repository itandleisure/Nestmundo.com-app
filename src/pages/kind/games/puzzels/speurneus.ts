// Speurneus: een eigen logicapuzzel van Nestmundo (soort spel: logigram). Een paar gezinsleden, een paar soorten dingen
// (huisje, huisdier, fruit, speelgoed, huisnummer) en een stapel aanwijzingen. Zoek uit wat bij wie hoort.
// Pure functies zonder React: maken, oplossen (precies één oplossing) en de aanwijzingen in zinnen.
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { Karakter } from "../../../../huisstijl/karakters";
import { karakterNaam } from "../../../../huisstijl/karakters";
import { tekst } from "../../../../lib/taalpakket";

export type Soort = "huis" | "dier" | "fruit" | "speel" | "plek";
export const SOORTEN: Soort[] = ["huis", "dier", "fruit", "speel", "plek"];

// De dingen per soort. Plaatjes: huisjes worden getekend (kleur of nummer), de rest is een emoji.
export const DINGEN: Record<Soort, { id: string; beeld: string }[]> = {
  huis: [{ id: "rood", beeld: "#c8643b" }, { id: "blauw", beeld: "#3d8fd1" }, { id: "geel", beeld: "#efc56b" },
    { id: "groen", beeld: "#3aa66a" }, { id: "paars", beeld: "#8a5bb8" }],
  dier: [{ id: "kat", beeld: "🐱" }, { id: "konijn", beeld: "🐰" }, { id: "vis", beeld: "🐟" },
    { id: "schildpad", beeld: "🐢" }, { id: "papegaai", beeld: "🦜" }],
  fruit: [{ id: "appel", beeld: "🍎" }, { id: "banaan", beeld: "🍌" }, { id: "peer", beeld: "🍐" },
    { id: "aardbei", beeld: "🍓" }, { id: "druiven", beeld: "🍇" }],
  speel: [{ id: "bal", beeld: "⚽" }, { id: "vlieger", beeld: "🪁" }, { id: "beer", beeld: "🧸" },
    { id: "fiets", beeld: "🚲" }, { id: "ballon", beeld: "🎈" }],
  plek: [{ id: "1", beeld: "1" }, { id: "2", beeld: "2" }, { id: "3", beeld: "3" }, { id: "4", beeld: "4" }, { id: "5", beeld: "5" }],
};

// De gezinsleden die meedoen. Lina maakt de puzzel en Nesto helpt met tips, dus die twee doen zelf niet mee.
const MENSEN: Karakter[] = ["mila", "teo", "oma", "opa", "kiko"];

export type Aanwijzing =
  | { t: "is" | "niet"; p: number; s: number; d: number }                      // persoon p heeft (niet) ding d van soort s
  | { t: "koppel" | "nietkoppel"; s1: number; d1: number; s2: number; d2: number } // wie ding d1 heeft, heeft (niet) ding d2
  | { t: "naast" | "links"; a: number; b: number };                            // huisnummers: a woont naast / links van b

export interface Puzzel {
  mensen: Karakter[];
  soorten: Soort[];
  dingen: number[][];        // per soort: welke dingen (index in DINGEN) meedoen, in vaste volgorde
  oplossing: number[][];     // [soort][persoon] = index in dingen[soort]
  aanwijzingen: Aanwijzing[];
  kiesModus: boolean;        // 3-7 jaar: tik het goede plaatje aan. 8-12: kruisjes en vinkjes zoals op papier
}

type Soorten = { is: number; niet: number; koppel: number; nietkoppel: number; naast: number; links: number };
interface Cfg { n: number; soorten: Soort[]; w: Partial<Soorten> }

const kies = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
function schud<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
const BEELDSOORT: Soort[] = ["huis", "dier", "fruit", "speel"];
const PLEK: Soort = "plek";
const twee = () => schud(BEELDSOORT).slice(0, 2);
const drie = () => schud(BEELDSOORT).slice(0, 3);

// Per leeftijdsgroep (g: 0 = 3-5 ... 3 = 10-12) en niveau 1-5: hoeveel mensen, welke soorten en welke soorten aanwijzingen.
export function speurCfg(band: AgeLevel, lvl: number): Cfg {
  const l = Math.min(Math.max(lvl, 1), 5);
  const een = [kies(BEELDSOORT)];
  if (band === "3-5") return [
    { n: 2, soorten: een, w: { is: 1 } },
    { n: 3, soorten: een, w: { is: 1 } },
    { n: 3, soorten: een, w: { is: 2, niet: 1 } },
    { n: 3, soorten: een, w: { is: 1, niet: 2 } },
    { n: 4, soorten: een, w: { is: 2, niet: 2 } },
  ][l - 1];
  if (band === "6-7") return [
    { n: 3, soorten: een, w: { is: 2, niet: 1 } },
    { n: 3, soorten: een, w: { is: 1, niet: 3 } },
    { n: 4, soorten: een, w: { is: 1, niet: 2 } },
    { n: 3, soorten: twee(), w: { is: 2, niet: 2, koppel: 1 } },
    { n: 4, soorten: twee(), w: { is: 1, niet: 2, koppel: 1 } },
  ][l - 1];
  if (band === "8-9") return [
    { n: 3, soorten: twee(), w: { is: 1, niet: 2, koppel: 1 } },
    { n: 4, soorten: twee(), w: { is: 1, niet: 2, koppel: 2, nietkoppel: 1 } },
    { n: 4, soorten: [kies(BEELDSOORT), PLEK], w: { is: 1, niet: 2, koppel: 1, naast: 2, links: 1 } },
    { n: 4, soorten: drie(), w: { is: 1, niet: 2, koppel: 2, nietkoppel: 1 } },
    { n: 4, soorten: [...twee(), PLEK], w: { is: 1, niet: 2, koppel: 2, nietkoppel: 1, naast: 2, links: 1 } },
  ][l - 1];
  return [
    { n: 4, soorten: [...twee(), PLEK], w: { is: 1, niet: 2, koppel: 2, nietkoppel: 1, naast: 2, links: 2 } },
    { n: 5, soorten: twee(), w: { is: 1, niet: 3, koppel: 2, nietkoppel: 2 } },
    { n: 5, soorten: [kies(BEELDSOORT), PLEK], w: { is: 1, niet: 2, koppel: 2, nietkoppel: 1, naast: 3, links: 2 } },
    { n: 4, soorten: [...drie(), PLEK].slice(1), w: { is: 1, niet: 2, koppel: 3, nietkoppel: 2, naast: 2, links: 2 } },
    { n: 5, soorten: [...twee(), PLEK], w: { is: 1, niet: 2, koppel: 3, nietkoppel: 2, naast: 2, links: 2 } },
  ][l - 1];
}

// ---------- Kloppen de aanwijzingen? ----------
// opl[s] = toewijzing van soort s (per persoon een ding), of undefined als die soort nog niet is ingevuld.
type Deel = (number[] | undefined)[];
function klopt(a: Aanwijzing, o: Deel, plek: number): boolean | null {
  switch (a.t) {
    case "is": case "niet": { const r = o[a.s]; if (!r) return null; return (r[a.p] === a.d) === (a.t === "is"); }
    case "koppel": case "nietkoppel": {
      const r1 = o[a.s1], r2 = o[a.s2]; if (!r1 || !r2) return null;
      const p = r1.indexOf(a.d1); return (r2[p] === a.d2) === (a.t === "koppel");
    }
    case "naast": case "links": {
      const r = o[plek]; if (!r) return null;
      // dingen van plek staan op volgorde: index = huisnummer - 1
      return a.t === "naast" ? Math.abs(r[a.a] - r[a.b]) === 1 : r[a.a] < r[a.b];
    }
  }
}

function permutaties(n: number): number[][] {
  if (n === 1) return [[0]];
  const uit: number[][] = [];
  for (const p of permutaties(n - 1)) for (let i = 0; i <= p.length; i++) uit.push([...p.slice(0, i), n - 1, ...p.slice(i)]);
  return uit;
}

/** Hoeveel oplossingen hebben deze aanwijzingen? Stopt bij `max`. */
export function telOplossingen(n: number, aantalSoorten: number, plek: number, aw: Aanwijzing[], max = 2): number {
  const alle = permutaties(n);
  // Per soort eerst de rijtjes die bij de aanwijzingen over alleen die soort passen.
  const per = Array.from({ length: aantalSoorten }, (_, s) => alle.filter((r) => {
    const o: Deel = []; o[s] = r;
    return aw.every((a) => klopt(a, o, plek) !== false);
  }));
  let tel = 0;
  const o: Deel = [];
  const zoek = (s: number) => {
    if (tel >= max) return;
    if (s === aantalSoorten) { tel++; return; }
    for (const r of per[s]) {
      o[s] = r;
      if (aw.every((a) => klopt(a, o, plek) !== false)) zoek(s + 1);
      if (tel >= max) break;
    }
    o[s] = undefined;
  };
  zoek(0);
  return tel;
}

// ---------- Een puzzel maken ----------
export function maakSpeurneus(band: AgeLevel, lvl: number): Puzzel {
  const c = speurCfg(band, lvl);
  const n = c.n, S = c.soorten.length, plek = c.soorten.indexOf("plek");
  const mensen = schud(MENSEN).slice(0, n);
  const dingen = c.soorten.map((s) => (s === "plek" ? [...Array(n).keys()] : schud([...Array(DINGEN[s].length).keys()]).slice(0, n).sort((a, b) => a - b)));
  const oplossing = c.soorten.map(() => schud([...Array(n).keys()]));

  // Alle ware aanwijzingen, elk met een gewicht (hoe vaker hij voorkomt in de stapel, hoe groter de kans).
  const w = c.w;
  const pot: { a: Aanwijzing; k: number }[] = [];
  const zet = (a: Aanwijzing, g = 0) => { if (g > 0) pot.push({ a, k: Math.random() ** (1 / g) }); };
  for (let s = 0; s < S; s++) for (let p = 0; p < n; p++) for (let d = 0; d < n; d++) {
    if (oplossing[s][p] === d) zet({ t: "is", p, s, d }, s === plek ? (w.is ?? 0) / 2 : w.is);
    else zet({ t: "niet", p, s, d }, w.niet);
  }
  for (let s1 = 0; s1 < S; s1++) for (let s2 = 0; s2 < S; s2++) {
    if (s1 === s2 || s1 === plek) continue; // "wie in huis 2 woont" laten we weg: dat leest lastig
    for (let d1 = 0; d1 < n; d1++) for (let d2 = 0; d2 < n; d2++) {
      const p = oplossing[s1].indexOf(d1);
      zet({ t: oplossing[s2][p] === d2 ? "koppel" : "nietkoppel", s1, d1, s2, d2 },
        oplossing[s2][p] === d2 ? (w.koppel ?? 0) / 2 : (w.nietkoppel ?? 0) / (n - 1));
    }
  }
  if (plek >= 0) for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
    if (a === b) continue;
    const ha = oplossing[plek][a], hb = oplossing[plek][b];
    if (Math.abs(ha - hb) === 1 && a < b) zet({ t: "naast", a, b }, w.naast);
    if (ha < hb) zet({ t: "links", a, b }, w.links);
  }
  pot.sort((x, y) => y.k - x.k);

  // Aanwijzingen erbij tot er precies één oplossing is; daarna overbodige weer weghalen.
  const aw: Aanwijzing[] = [];
  for (const { a } of pot) {
    aw.push(a);
    if (telOplossingen(n, S, plek, aw) === 1) break;
  }
  for (const a of schud([...aw])) {
    const zonder = aw.filter((x) => x !== a);
    if (telOplossingen(n, S, plek, zonder) === 1) aw.splice(aw.indexOf(a), 1);
  }
  return { mensen, soorten: c.soorten, dingen, oplossing, aanwijzingen: schud(aw), kiesModus: band === "3-5" || band === "6-7" };
}

// ---------- In woorden (uit de taalpakketten) ----------
const K = "spel.speurneus.";
const vul = (t: string, w: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => w[k] ?? m);

/** Het ding als woordgroep voor in een zin: "in het rode huis", "de kat", "met de bal", "in huis 2". */
export function dingZin(taal: string, s: Soort, id: string) {
  return s === "plek" ? vul(tekst(taal, K + "plek.x"), { n: id }) : tekst(taal, `${K}${s}.${id}`);
}
const pred = (taal: string, s: Soort, id: string, ja: boolean) => vul(tekst(taal, `${K}${s}.${ja ? "ja" : "nee"}`), { x: dingZin(taal, s, id) });

export function zin(taal: string, p: Puzzel, a: Aanwijzing): string {
  const naam = (i: number) => karakterNaam(p.mensen[i], taal);
  const ding = (s: number, d: number) => DINGEN[p.soorten[s]][p.dingen[s][d]].id;
  switch (a.t) {
    case "is": case "niet":
      return vul(tekst(taal, K + "zin.persoon"), { a: naam(a.p), pred: pred(taal, p.soorten[a.s], ding(a.s, a.d), a.t === "is") });
    case "koppel": case "nietkoppel":
      return vul(tekst(taal, K + "zin.koppel"), {
        wie: vul(tekst(taal, `${K}${p.soorten[a.s1]}.wie`), { x: dingZin(taal, p.soorten[a.s1], ding(a.s1, a.d1)) }),
        pred: pred(taal, p.soorten[a.s2], ding(a.s2, a.d2), a.t === "koppel"),
      });
    case "naast": return vul(tekst(taal, K + "zin.naast"), { a: naam(a.a), b: naam(a.b) });
    case "links": return vul(tekst(taal, K + "zin.links"), { a: naam(a.a), b: naam(a.b) });
  }
}

/** Een tip van Nesto: één ding dat klopt, als zin. */
export const tipZin = (taal: string, p: Puzzel, s: number, persoon: number) =>
  zin(taal, p, { t: "is", p: persoon, s, d: p.oplossing[s][persoon] });
