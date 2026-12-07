// Spellogica van het kassaspel: niveaus en opdrachten per klant.
// Alles draait in de app zelf, zodat het spel ook offline werkt.
import { AGE_LEVELS, memberAgeLevel } from "../../../lib/ageLevel";
import { COINS, NOTES, PRODUCTS, euro, sayEuro, type Product } from "./products";

export type Level = 0 | 1 | 2 | 3;
export type PriceMode = "none" | "whole" | "cents";

export interface LevelInfo { label: string; ages: string; emoji: string; prices: PriceMode; items: [number, number]; money: number[]; showSum: boolean }

// Vaste leeftijdsgroepen van Nestmundo: 3-5, 6-7, 8-9 en 10-12 jaar.
export const LEVELS: LevelInfo[] = [
  { label: "Kassa-kuiken", ages: "3–5 jaar", emoji: "🐣", prices: "none", items: [1, 3], money: [100], showSum: true },
  { label: "Kassahulp", ages: "6–7 jaar", emoji: "🦊", prices: "whole", items: [2, 3], money: [100, 200, 500, 1000], showSum: true },
  { label: "Kassa-kei", ages: "8–9 jaar", emoji: "🦉", prices: "cents", items: [2, 4], money: [...COINS, ...NOTES.slice(0, 2)], showSum: false },
  { label: "Bedrijfsleider", ages: "10–12 jaar", emoji: "🦅", prices: "cents", items: [3, 5], money: [...COINS, ...NOTES], showSum: false },
];

// De leeftijdsgroep die de ouders bij het kind hebben gekozen (zie docs/leeftijdsgroepen.md).
export const levelForMember = (m: Parameters<typeof memberAgeLevel>[0]) => AGE_LEVELS.indexOf(memberAgeLevel(m)) as Level;

// Niveau 1-5 binnen de groep (van de server) als startpunt voor de moeilijkheid.
export const boostForLevel = (lvl: number) => (lvl <= 2 ? -1 : lvl >= 4 ? 1 : 0);

export type TaskKind = "count" | "word" | "coinPerItem" | "pay" | "total" | "change" | "offer" | "budget" | "bestbuy";

// Per groep de opdrachten, van makkelijk naar moeilijk. Het spel past zich binnen de groep aan:
// gaat het goed, dan komen er meer boodschappen en moeilijkere opdrachten.
export const TASKS: TaskKind[][] = [
  ["count", "word", "coinPerItem"],
  ["count", "word", "pay", "total", "change"],
  ["pay", "word", "total", "change"],
  ["total", "change", "offer", "budget", "bestbuy"],
];

export interface Line { product: Product; price: number; note?: string }

export interface Task {
  kind: TaskKind;
  text: string;          // wat op het scherm staat
  say: string;           // wat de app in het Nederlands uitspreekt
  sayLearn?: string;     // wat de klant in de leertaal zegt
  options?: string[];    // keuzeknoppen
  correct?: string;      // juiste keuze
  target?: number;       // bedrag in centen dat het kind moet neerleggen
  explain: string;       // uitleg na het antwoord
  sayExplain?: string;   // uitleg om voor te lezen (anders explain)
}

export interface Customer { face: string; lines: Line[]; task: Task }

const FACES = ["👵", "👴", "👩", "👨", "👩‍🦱", "👨‍🦰", "🧕", "👩‍🦳", "🧔", "👧", "👦", "🧑‍🦯", "👮", "👷", "🧑‍🍳", "👸"];

const rnd = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

export const productName = (p: Product, lang: string) => (p as unknown as Record<string, string>)[lang] ?? p.es;

function fmt(cents: number, mode: PriceMode) { return euro(cents, mode === "whole"); }

function numberOptions(ans: number, step: number, mode: PriceMode, n = 4): string[] {
  const opts = new Set([ans]);
  let guard = 0;
  while (opts.size < n && guard++ < 100) {
    const v = ans + rnd(-3, 3) * step;
    if (v > 0) opts.add(v);
  }
  return shuffle([...opts]).map((v) => (mode === "none" ? String(v) : fmt(v, mode)));
}

// Producten met verschillende prijzen, zodat elke opdracht één goed antwoord heeft.
function pickProducts(n: number, mode: PriceMode): Line[] {
  const seen = new Set<number>();
  const out: Line[] = [];
  for (const p of shuffle(PRODUCTS)) {
    const price = mode === "whole" ? p.whole * 100 : p.cents;
    if (seen.has(price)) continue;
    seen.add(price);
    out.push({ product: p, price });
    if (out.length === n) break;
  }
  return out;
}

const sum = (lines: Line[]) => lines.reduce((s, l) => s + l.price, 0);

// boost: -1 (het gaat even lastig), 0 (normaal) of 1 (het gaat goed).
export function makeCustomer(level: Level, lang: string, boost = 0, kind?: TaskKind): Customer {
  const info = LEVELS[level];
  const pool = TASKS[level];
  // Bij boost -1 alleen de makkelijkere helft, bij 0 alles behalve de moeilijkste, bij 1 alles.
  const upto = boost < 0 ? Math.ceil(pool.length / 2) : boost === 0 ? Math.max(pool.length - 1, 2) : pool.length;
  const k = kind ?? pick(pool.slice(0, upto));
  const mode = info.prices;
  const face = pick(FACES);
  const [lo, hi] = info.items;
  let lines = pickProducts(Math.max(1, rnd(lo, hi) + (boost > 0 ? 1 : boost < 0 ? -1 : 0)), mode);
  let task: Task;

  switch (k) {
    case "count": {
      const n = lines.length;
      task = { kind: k, text: "Hoeveel boodschappen heeft de klant?", say: "Hoeveel boodschappen heeft de klant?",
        options: [n, ...shuffle([1, 2, 3, 4, 5, 6].filter((x) => x !== n)).slice(0, 3)].sort((a, b) => a - b).map(String),
        correct: String(n), explain: `Het waren er ${n}.`, sayExplain: `Het waren er ${n}.` };
      break;
    }
    case "word": {
      const want = pick(lines).product;
      // Kies uit de boodschappen zelf (de naam is bij het scannen uitgesproken), aangevuld tot 4.
      const inBag = lines.map((l) => l.product).filter((p) => p !== want).slice(0, 3);
      const others = [...inBag, ...shuffle(PRODUCTS.filter((p) => p !== want && !lines.some((l) => l.product === p)))].slice(0, 3);
      const name = productName(want, lang);
      task = { kind: k, text: `De klant vraagt: «${name}». Welke is dat?`, say: "De klant vraagt:", sayLearn: name,
        options: shuffle([want, ...others]).map((p) => p.emoji), correct: want.emoji,
        explain: `«${name}» is ${want.nl === name ? "" : "in het Nederlands: "}${want.nl} ${want.emoji}`,
        sayExplain: `Dat is ${want.nl === name ? "" : "in het Nederlands: "}${want.nl}.` };
      break;
    }
    case "coinPerItem": {
      const n = lines.length;
      task = { kind: k, text: `Elk product kost 1 munt. Leg ${n === 1 ? "1 munt" : `${n} munten`} in de kassa.`,
        say: `Elk product kost één munt. Leg ${n} ${n === 1 ? "munt" : "munten"} in de kassa.`, target: n * 100,
        explain: `${n} producten, dus ${n} ${n === 1 ? "munt" : "munten"}.` };
      break;
    }
    case "pay": {
      const total = sum(lines);
      task = { kind: k, text: `Alles samen kost ${fmt(total, mode)}. Leg precies dat bedrag in de kassa.`,
        say: `Alles samen kost ${sayEuro(total)}. Leg precies dat bedrag in de kassa.`, target: total,
        explain: `Het was precies ${fmt(total, mode)}.`, sayExplain: `Het was precies ${sayEuro(total)}.` };
      break;
    }
    case "total": {
      const total = sum(lines);
      const step = mode === "whole" ? 100 : pick([5, 10, 50, 100]);
      task = { kind: k, text: "Hoeveel kost alles samen?", say: "Hoeveel kost alles samen?",
        options: numberOptions(total, step, mode), correct: fmt(total, mode),
        explain: `${lines.map((l) => fmt(l.price, mode)).join(" + ")} = ${fmt(total, mode)}`, sayExplain: `Alles samen is ${sayEuro(total)}.` };
      break;
    }
    case "change": {
      const total = sum(lines);
      const notes = mode === "whole" ? [500, 1000, 2000] : [200, 500, 1000, 2000];
      const paid = notes.find((n) => n > total) ?? Math.ceil((total + 1) / 1000) * 1000;
      const back = paid - total;
      task = { kind: k, text: `Het kost ${fmt(total, mode)}. De klant betaalt met ${fmt(paid, mode)}. Geef het wisselgeld terug.`,
        say: `Het kost ${sayEuro(total)}. De klant betaalt met ${sayEuro(paid)}. Geef het wisselgeld terug.`, target: back,
        explain: `${fmt(paid, mode)} − ${fmt(total, mode)} = ${fmt(back, mode)} terug.`, sayExplain: `Je geeft ${sayEuro(back)} terug.` };
      break;
    }
    case "offer": {
      // Aanbieding: 2 halen 1 betalen, of korting op één product.
      if (Math.random() < 0.5) {
        const deal = lines[0];
        lines = [{ ...deal, note: "2 halen, 1 betalen" }, { ...deal, price: 0, note: "gratis!" }, ...lines.slice(1)];
        const total = sum(lines);
        task = { kind: k, text: `Aanbieding: ${deal.product.nl}, 2 halen 1 betalen! Hoeveel kost alles samen?`,
          say: "Er is een aanbieding: twee halen, één betalen. Hoeveel kost alles samen?",
          options: numberOptions(total, pick([5, 10, 50]), mode), correct: fmt(total, mode),
          explain: `De tweede ${deal.product.nl} is gratis: ${lines.filter((l) => l.price).map((l) => fmt(l.price, mode)).join(" + ")} = ${fmt(total, mode)}` };
      } else {
        const pct = pick([50, 25, 10]);
        const idx = lines.findIndex((l) => (l.price * pct) % 500 === 0);
        const i = idx >= 0 ? idx : 0;
        const p = idx >= 0 ? pct : 50;
        const base = idx >= 0 || lines[i].price % 10 === 0 ? lines[i].price : lines[i].price + 5;
        const disc = Math.round((base * p) / 100 / 5) * 5;
        lines = lines.map((l, j) => j === i ? { ...l, price: base - disc, note: `${p}% korting (was ${fmt(base, mode)})` } : l);
        const total = sum(lines);
        task = { kind: k, text: `${lines[i].product.nl} heeft ${p}% korting. Hoeveel kost alles samen?`,
          say: `Er is ${p} procent korting. Hoeveel kost alles samen?`,
          options: numberOptions(total, pick([5, 10, 50]), mode), correct: fmt(total, mode),
          explain: `${p}% van ${fmt(base, mode)} is ${fmt(disc, mode)}. Samen: ${fmt(total, mode)}` };
      }
      break;
    }
    case "budget": {
      const back = pick(lines);
      const budget = sum(lines) - back.price;
      task = { kind: k, text: `De klant heeft maar ${fmt(budget, mode)} bij zich en wil alles precies opmaken. Welk product moet terug in het schap?`,
        say: `De klant heeft maar ${sayEuro(budget)}. Welk product moet terug?`,
        options: shuffle(lines.map((l) => l.product.emoji)), correct: back.product.emoji,
        explain: `Zonder ${back.product.nl} (${fmt(back.price, mode)}) kost het precies ${fmt(budget, mode)}.` };
      break;
    }
    case "bestbuy":
    default: {
      const p = pick(PRODUCTS.filter((x) => x.cents < 200));
      const n = pick([3, 4, 5, 6]);
      const r = rnd(0, 2);
      const big = n * p.cents + (r === 0 ? -rnd(2, 6) * 5 : r === 1 ? rnd(2, 6) * 5 : 0);
      const correct = r === 0 ? "Grote pak" : r === 1 ? "Losse" : "Even duur";
      task = { kind: "bestbuy", text: `Wat is voordeliger? 1 ${p.nl} ${p.emoji} voor ${fmt(p.cents, mode)}, of een groot pak met ${n} voor ${fmt(big, mode)}?`,
        say: "Wat is voordeliger: de losse, of het grote pak?",
        options: ["Losse", "Grote pak", "Even duur"], correct,
        explain: `${n} losse kosten ${n} × ${fmt(p.cents, mode)} = ${fmt(n * p.cents, mode)}. Het grote pak kost ${fmt(big, mode)}.` };
      lines = [{ product: p, price: p.cents }];
      break;
    }
  }
  return { face, lines, task };
}

// Bedrag in zo min mogelijk munten en briefjes (voor de uitleg na een fout).
export function splitMoney(cents: number, denoms: number[]): number[] {
  const out: number[] = [];
  for (const d of [...denoms].sort((a, b) => b - a)) while (cents >= d) { out.push(d); cents -= d; }
  return out;
}
