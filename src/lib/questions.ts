// Vragen per leeftijdsgroep en niveau (1 t/m 5). Zie ageBands.ts voor de groepen.
import type { AgeBand } from "./ageBands";
import { WORDS } from "./words";
import { heeftTekst, ui } from "./taalpakket";

export interface Q { prompt: string; say?: string; big?: boolean; answers: string[]; correct: string }

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);
const rnd = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

export const questionCount = (band: AgeBand) => (band === "3-5" ? 5 : 8);
export const passMark = (n: number) => Math.ceil(n * 0.7);

function options(ans: number, n: number, spread: number, min = 0): string[] {
  const set = new Set([ans]);
  let guard = 0;
  while (set.size < n && guard++ < 100) set.add(Math.max(min, ans + rnd(-spread, spread)));
  return shuffle([...set].map(String));
}

function sumQ(band: AgeBand, level: number): Q {
  const ITEMS = ["🍎", "⭐", "🐟", "🎈", "🐞"];
  switch (band) {
    case "3-5": {
      const it = ITEMS[rnd(0, ITEMS.length - 1)];
      if (level <= 3) {
        const k = rnd(1, 2 + level);
        return { prompt: it.repeat(k), big: true, say: ui("ui.lib.questions.hoeveel_zijn_het_er"), answers: options(k, 3, 2, 1), correct: String(k) };
      }
      const a = rnd(1, 3), b = rnd(1, level === 4 ? 2 : 3);
      return { prompt: `${it.repeat(a)} + ${it.repeat(b)}`, big: true, say: ui("ui.lib.questions.hoeveel_samen"), answers: options(a + b, 3, 2, 1), correct: String(a + b) };
    }
    case "6-7": {
      const max = level <= 2 ? 10 : 20;
      const plus = Math.random() < (level === 1 ? 0.8 : 0.6);
      let a = rnd(1, max), b = rnd(1, max);
      if (plus) { while (a + b > max) { a = rnd(1, max - 1); b = rnd(1, max - a); } }
      else if (b > a) [a, b] = [b, a];
      const ans = plus ? a + b : a - b;
      if (level === 5 && Math.random() < 0.5) {
        return { prompt: `${a} ${plus ? "+" : "−"} ? = ${ans}`, answers: options(b, 4, 3), correct: String(b) };
      }
      return { prompt: `${a} ${plus ? "+" : "−"} ${b} = ?`, answers: options(ans, 4, 3), correct: String(ans) };
    }
    case "8-9": {
      const tables = level === 1 ? [1, 2, 5, 10] : level === 2 ? [2, 3, 4, 5, 10] : [2, 3, 4, 5, 6, 7, 8, 9, 10];
      if (level === 4 && Math.random() < 0.5) {
        const a = rnd(10, 90), b = rnd(1, 100 - a);
        return { prompt: `${a} + ${b} = ?`, answers: options(a + b, 4, 10), correct: String(a + b) };
      }
      const t = tables[rnd(0, tables.length - 1)], n = rnd(1, 10);
      if (level === 5 && Math.random() < 0.4) {
        return { prompt: `${t * n} : ${t} = ?`, answers: options(n, 4, 3), correct: String(n) };
      }
      return { prompt: `${n} × ${t} = ?`, answers: options(n * t, 4, Math.max(t, 4)), correct: String(n * t) };
    }
    case "10-12":
    default: {
      const r = Math.random();
      if (level <= 2) {
        const t = rnd(2, 12), n = rnd(2, 12);
        return r < 0.5
          ? { prompt: `${n} × ${t} = ?`, answers: options(n * t, 4, t), correct: String(n * t) }
          : { prompt: `${n * t} : ${t} = ?`, answers: options(n, 4, 3), correct: String(n) };
      }
      if (level === 3) {
        const a = rnd(100, 900), b = rnd(10, 999 - a);
        return r < 0.5
          ? { prompt: `${a} + ${b} = ?`, answers: options(a + b, 4, 20), correct: String(a + b) }
          : { prompt: `${a + b} − ${b} = ?`, answers: options(a, 4, 20), correct: String(a) };
      }
      if (level === 4) {
        const a = rnd(11, 49), b = rnd(3, 9);
        return { prompt: `${a} × ${b} = ?`, answers: options(a * b, 4, 15), correct: String(a * b) };
      }
      const pct = [10, 25, 50][rnd(0, 2)], base = [20, 40, 60, 80, 100, 200][rnd(0, 5)];
      const ans = (base * pct) / 100;
      return { prompt: `${pct}% van ${base} = ?`, answers: options(ans, 4, Math.max(5, ans / 2)), correct: String(ans) };
    }
  }
}

export function sumQuestions(band: AgeBand, level: number): Q[] {
  const out: Q[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (out.length < questionCount(band) && guard++ < 200) {
    const q = sumQ(band, level);
    if (seen.has(q.prompt) || q.answers.length < 3) continue;
    seen.add(q.prompt);
    out.push(q);
  }
  return out;
}

// Woordjes: jonge kinderen horen het woord en kiezen het plaatje.
// Vanaf 8 jaar ook andersom: plaatje zien en het woord kiezen (lezen).
export function wordQuestions(band: AgeBand, level: number, lang: string): Q[] {
  const n = questionCount(band);
  const nOpts = band === "3-5" ? 3 : 4;
  const reverseShare = band === "8-9" ? 0.3 + level * 0.1 : band === "10-12" ? 0.6 + level * 0.08 : 0;
  // Alleen woorden die echt vertaald zijn in de leertaal (een nieuw taalpakket kan nog onvolledig zijn).
  const vertaald = WORDS.filter((w) => heeftTekst(lang, "woord." + w.id));
  const alle = vertaald.length >= 15 ? vertaald : WORDS;
  const pool = band === "3-5" && level <= 2 ? alle.slice(0, 15) : alle;
  return shuffle(pool).slice(0, n).map((w) => {
    const word = w[lang as "es" | "en" | "nl"] ?? w.es;
    const others = shuffle(pool.filter((x) => x !== w)).slice(0, nOpts - 1);
    if (Math.random() < reverseShare) {
      return { prompt: w.emoji, big: true, answers: shuffle([word, ...others.map((o) => o[lang as "es"] ?? o.es)]), correct: word };
    }
    return { prompt: word, say: word, answers: shuffle([w.emoji, ...others.map((o) => o.emoji)]), correct: w.emoji };
  });
}
