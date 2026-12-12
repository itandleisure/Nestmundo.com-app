// Spellogica van het kassaspel: niveaus en opdrachten per klant.
// Alles draait in de app zelf, zodat het spel ook offline werkt.
import { AGE_LEVELS, memberAgeLevel } from "../../../lib/ageLevel";
import { COINS, NOTES, PRODUCTS, euro, sayEuro, type Product } from "./products";
import { huidigeLeesTaal, ui, uiv } from "../../../lib/taalpakket";

export type Level = 0 | 1 | 2 | 3;
export type PriceMode = "none" | "whole" | "cents";

export interface LevelInfo { label: string; ages: string; emoji: string; prices: PriceMode; items: [number, number]; money: number[]; showSum: boolean }

// Vaste leeftijdsgroepen van Nestmundo: 3-5, 6-7, 8-9 en 10-12 jaar.
export const LEVELS: LevelInfo[] = [
  { label: ui("ui.kind.kassa.game.kassa_kuiken"), ages: "3–5 jaar", emoji: "🐣", prices: "none", items: [1, 3], money: [100], showSum: true },
  { label: ui("ui.kind.kassa.game.kassahulp"), ages: "6–7 jaar", emoji: "🦊", prices: "whole", items: [2, 3], money: [100, 200, 500, 1000], showSum: true },
  { label: ui("ui.kind.kassa.game.kassa_kei"), ages: "8–9 jaar", emoji: "🦉", prices: "cents", items: [2, 4], money: [...COINS, ...NOTES.slice(0, 2)], showSum: false },
  { label: ui("ui.kind.kassa.game.bedrijfsleider"), ages: "10–12 jaar", emoji: "🦅", prices: "cents", items: [3, 5], money: [...COINS, ...NOTES], showSum: false },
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
  say: string;           // wat de app uitspreekt in de taal van wie leest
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
// De naam in de taal van wie leest. Met lidwoord ("der Apfel") voor "Dat is ...", zonder lidwoord in andere zinnen.
export const leesNaam = (p: Product) => productName(p, huidigeLeesTaal());
export const leesNaamKort = (p: Product) => leesNaam(p).replace(/^(der|die|das|the|el|la|los|las|het|de)\s+/i, "");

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
      task = { kind: k, text: ui("ui.kind.kassa.game.hoeveel_boodschappen_heeft_de_klant"), say: ui("ui.kind.kassa.game.hoeveel_boodschappen_heeft_de_klant"),
        options: [n, ...shuffle([1, 2, 3, 4, 5, 6].filter((x) => x !== n)).slice(0, 3)].sort((a, b) => a - b).map(String),
        correct: String(n), explain: uiv("ui.kind.kassa.game.het_waren_er_n", { n }), sayExplain: uiv("ui.kind.kassa.game.het_waren_er_n", { n }) };
      break;
    }
    case "word": {
      const want = pick(lines).product;
      // Kies uit de boodschappen zelf (de naam is bij het scannen uitgesproken), aangevuld tot 4.
      const inBag = lines.map((l) => l.product).filter((p) => p !== want).slice(0, 3);
      const others = [...inBag, ...shuffle(PRODUCTS.filter((p) => p !== want && !lines.some((l) => l.product === p)))].slice(0, 3);
      const name = productName(want, lang);
      task = { kind: k, text: uiv("ui.kind.kassa.game.de_klant_vraagt_name_welke", { name }), say: ui("ui.kind.kassa.game.de_klant_vraagt"), sayLearn: name,
        options: shuffle([want, ...others]).map((p) => p.emoji), correct: want.emoji,
        explain: uiv("ui.kind.kassa.game.name_is_bnl_emoji", { name, b: leesNaam(want) === name ? "" : ui("ui.kind.kassa.game.in_de_leestaal"), nl: leesNaam(want), emoji: want.emoji }),
        sayExplain: uiv("ui.kind.kassa.game.dat_is_anl", { a: leesNaam(want) === name ? "" : ui("ui.kind.kassa.game.in_de_leestaal"), nl: leesNaam(want) }) };
      break;
    }
    case "coinPerItem": {
      const n = lines.length;
      const munten = n === 1 ? ui("ui.kind.kassa.game.een_munt") : uiv("ui.kind.kassa.game.n_munten", { n });
      task = { kind: k, text: uiv("ui.kind.kassa.game.elk_product_kost_1_munt", { a: munten }),
        say: uiv("ui.kind.kassa.game.elk_product_kost_een_munt", { n, b: n === 1 ? ui("ui.kind.kassa.game.munt") : ui("ui.kind.kassa.game.munten") }), target: n * 100,
        explain: uiv("ui.kind.kassa.game.n_producten_dus", { n, munten }) };
      break;
    }
    case "pay": {
      const total = sum(lines);
      task = { kind: k, text: uiv("ui.kind.kassa.game.alles_samen_kost_a_leg", { a: fmt(total, mode) }),
        say: uiv("ui.kind.kassa.game.alles_samen_kost_a_leg", { a: sayEuro(total) }), target: total,
        explain: uiv("ui.kind.kassa.game.het_was_precies_a", { a: fmt(total, mode) }), sayExplain: uiv("ui.kind.kassa.game.het_was_precies_a", { a: sayEuro(total) }) };
      break;
    }
    case "total": {
      const total = sum(lines);
      const step = mode === "whole" ? 100 : pick([5, 10, 50, 100]);
      task = { kind: k, text: ui("ui.kind.kassa.game.hoeveel_kost_alles_samen"), say: ui("ui.kind.kassa.game.hoeveel_kost_alles_samen"),
        options: numberOptions(total, step, mode), correct: fmt(total, mode),
        explain: `${lines.map((l) => fmt(l.price, mode)).join(" + ")} = ${fmt(total, mode)}`, sayExplain: uiv("ui.kind.kassa.game.alles_samen_is_a", { a: sayEuro(total) }) };
      break;
    }
    case "change": {
      const total = sum(lines);
      const notes = mode === "whole" ? [500, 1000, 2000] : [200, 500, 1000, 2000];
      const paid = notes.find((n) => n > total) ?? Math.ceil((total + 1) / 1000) * 1000;
      const back = paid - total;
      task = { kind: k, text: uiv("ui.kind.kassa.game.het_kost_a_de_klant", { a: fmt(total, mode), b: fmt(paid, mode) }),
        say: uiv("ui.kind.kassa.game.het_kost_a_de_klant", { a: sayEuro(total), b: sayEuro(paid) }), target: back,
        explain: `${fmt(paid, mode)} − ${fmt(total, mode)} = ${fmt(back, mode)} terug.`, sayExplain: uiv("ui.kind.kassa.game.je_geeft_a_terug", { a: sayEuro(back) }) };
      break;
    }
    case "offer": {
      // Aanbieding: 2 halen 1 betalen, of korting op één product.
      if (Math.random() < 0.5) {
        const deal = lines[0];
        lines = [{ ...deal, note: ui("ui.kind.kassa.game.2_halen_1_betalen") }, { ...deal, price: 0, note: ui("ui.kind.kassa.game.gratis") }, ...lines.slice(1)];
        const total = sum(lines);
        task = { kind: k, text: uiv("ui.kind.kassa.game.aanbieding_nl_2_halen_1", { nl: leesNaamKort(deal.product) }),
          say: ui("ui.kind.kassa.game.er_is_een_aanbieding_twee"),
          options: numberOptions(total, pick([5, 10, 50]), mode), correct: fmt(total, mode),
          explain: uiv("ui.kind.kassa.game.tweede_gratis", { naam: leesNaamKort(deal.product), som: lines.filter((l) => l.price).map((l) => fmt(l.price, mode)).join(" + "), totaal: fmt(total, mode) }) };
      } else {
        const pct = pick([50, 25, 10]);
        const idx = lines.findIndex((l) => (l.price * pct) % 500 === 0);
        const i = idx >= 0 ? idx : 0;
        const p = idx >= 0 ? pct : 50;
        const base = idx >= 0 || lines[i].price % 10 === 0 ? lines[i].price : lines[i].price + 5;
        const disc = Math.round((base * p) / 100 / 5) * 5;
        lines = lines.map((l, j) => j === i ? { ...l, price: base - disc, note: uiv("ui.kind.kassa.game.pct_korting_was", { p, oud: fmt(base, mode) }) } : l);
        const total = sum(lines);
        task = { kind: k, text: uiv("ui.kind.kassa.game.naam_heeft_korting", { naam: leesNaamKort(lines[i].product), p }),
          say: uiv("ui.kind.kassa.game.er_is_p_procent_korting", { p }),
          options: numberOptions(total, pick([5, 10, 50]), mode), correct: fmt(total, mode),
          explain: uiv("ui.kind.kassa.game.pct_van_is", { p, basis: fmt(base, mode), korting: fmt(disc, mode), totaal: fmt(total, mode) }) };
      }
      break;
    }
    case "budget": {
      const back = pick(lines);
      const budget = sum(lines) - back.price;
      task = { kind: k, text: uiv("ui.kind.kassa.game.de_klant_heeft_maar_a", { a: fmt(budget, mode) }),
        say: uiv("ui.kind.kassa.game.de_klant_heeft_maar_a_2", { a: sayEuro(budget) }),
        options: shuffle(lines.map((l) => l.product.emoji)), correct: back.product.emoji,
        explain: uiv("ui.kind.kassa.game.zonder_nl_b_kost_het", { nl: leesNaamKort(back.product), b: fmt(back.price, mode), c: fmt(budget, mode) }) };
      break;
    }
    case "bestbuy":
    default: {
      const p = pick(PRODUCTS.filter((x) => x.cents < 200));
      const n = pick([3, 4, 5, 6]);
      const r = rnd(0, 2);
      const big = n * p.cents + (r === 0 ? -rnd(2, 6) * 5 : r === 1 ? rnd(2, 6) * 5 : 0);
      const correct = r === 0 ? ui("ui.kind.kassa.game.grote_pak") : r === 1 ? ui("ui.kind.kassa.game.losse") : ui("ui.kind.kassa.game.even_duur");
      task = { kind: "bestbuy", text: uiv("ui.kind.kassa.game.wat_is_voordeliger_1_nl", { nl: leesNaamKort(p), emoji: p.emoji, c: fmt(p.cents, mode), n, e: fmt(big, mode) }),
        say: ui("ui.kind.kassa.game.wat_is_voordeliger_de_losse"),
        options: [ui("ui.kind.kassa.game.losse"), ui("ui.kind.kassa.game.grote_pak"), ui("ui.kind.kassa.game.even_duur")], correct,
        explain: uiv("ui.kind.kassa.game.losse_kosten", { n, prijs: fmt(p.cents, mode), som: fmt(n * p.cents, mode), groot: fmt(big, mode) }) };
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
