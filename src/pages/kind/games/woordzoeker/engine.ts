// Woordzoeker: de puzzel wordt op het apparaat gemaakt uit de eigen woordenlijsten (thema.ts).
// Pure functies zonder React. Bij de oudere groepen vullen de woorden het hele rooster op, op een paar
// letters na: die letters vormen (van links naar rechts, van boven naar beneden gelezen) het oplossingswoord.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { MAX_LEVEL } from "../../../../lib/ageBands";
import type { Taal, Thema, Woord } from "./thema";

// Richtingen als [rij, kolom]-stap.
export const DIRS = {
  E: [0, 1], S: [1, 0], SE: [1, 1], NE: [-1, 1], W: [0, -1], N: [-1, 0], NW: [-1, -1], SW: [1, -1],
} as const;
export type Dir = keyof typeof DIRS;

export interface ZoekerCfg {
  size: number;
  words: number;        // aantal woorden (alleen zonder oplossingswoord; met oplossingswoord vult het rooster zich vol)
  dirs: Dir[];
  maxLen: number;
  solution: [number, number] | null; // lengte van het oplossingswoord (min, max), of geen
  readAloud: boolean;   // woorden voorlezen en plaatjes groot (kleuters)
}

// Per leeftijdsgroep (docs/leeftijdsgroepen.md): grotere roosters en meer richtingen naarmate het kind ouder is.
export function zoekerConfig(band: AgeLevel, level: number): ZoekerCfg {
  const l = Math.min(Math.max(level, 1), MAX_LEVEL) - 1;
  switch (band) {
    case "3-5": return { size: l < 2 ? 5 : 6, words: 3 + Math.floor(l / 2), dirs: ["E"], maxLen: 4 + (l >= 3 ? 1 : 0), solution: null, readAloud: true };
    case "6-7": return { size: 6 + Math.floor(l / 2), words: 4 + l, dirs: l < 3 ? ["E", "S"] : ["E", "S", "SE"], maxLen: 6 + Math.floor(l / 2), solution: null, readAloud: true };
    case "8-9": return { size: 8 + Math.floor(l / 2), words: 0, dirs: l < 2 ? ["E", "S", "SE"] : ["E", "S", "SE", "NE"], maxLen: 10, solution: [3, 8], readAloud: false };
    default: return { size: 10 + Math.floor(l / 2), words: 0, dirs: l < 2 ? ["E", "S", "SE", "NE", "W", "N"] : ["E", "S", "SE", "NE", "W", "N", "NW", "SW"], maxLen: 12, solution: [4, 9], readAloud: false };
  }
}

// Hoofdletters zonder accenten (Ñ blijft, dat is in het Spaans een eigen letter).
export function norm(w: string): string {
  return w.toUpperCase().replace(/Ñ/g, "\u0001").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\u0001/g, "Ñ")
    .replace(/[^A-ZÑ]/g, "");
}

export interface Plaatsing { woord: Woord; tekst: string; letters: string; cells: number[] }
export interface Zoeker {
  size: number; grid: string[]; words: Plaatsing[];
  solution: { tekst: string; letters: string; cells: number[] } | null;
}

function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

interface Kandidaat { w: Woord; tekst: string; letters: string }

function kandidaten(thema: Thema, taal: Taal, maxLen: number): Kandidaat[] {
  const seen = new Set<string>();
  const out: Kandidaat[] = [];
  for (const w of thema.woorden) {
    const letters = norm(w[taal]);
    if (letters.length < 3 || letters.length > maxLen || seen.has(letters)) continue;
    seen.add(letters);
    out.push({ w, tekst: w[taal], letters });
  }
  return out;
}

const rev = (s: string) => [...s].reverse().join("");
// Een woord dat in een ander woord zit (ZON in ZONNEBLOEM), zou twee keer te vinden zijn.
const botst = (a: string, b: string) => a.includes(b) || b.includes(a) || a.includes(rev(b)) || b.includes(rev(a));

function cellsFor(size: number, r: number, c: number, d: Dir, len: number): number[] | null {
  const [dr, dc] = DIRS[d];
  const out: number[] = [];
  for (let i = 0; i < len; i++) {
    const y = r + dr * i, x = c + dc * i;
    if (y < 0 || x < 0 || y >= size || x >= size) return null;
    out.push(y * size + x);
  }
  return out;
}

// Hoe vaak staat een woord in het rooster (in alle toegestane richtingen)? Moet precies 1 zijn.
function occurrences(grid: string[], size: number, letters: string, dirs: Dir[]): number {
  let n = 0;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) for (const d of dirs) {
    const cells = cellsFor(size, r, c, d, letters.length);
    if (cells && cells.every((idx, i) => grid[idx] === letters[i])) n++;
  }
  return n;
}

const LETTERS: Record<Taal, string> = { nl: "AAABDEEEEEGHIIJKLMNNNOOPRRSSTTUVWZ", es: "AAAABCDEEEEILLMNNOOOPRRSSTTUC", en: "AAABCDEEEEFGHIILMNOOPRRSSTTUWY" };

// Jongste groepen: een paar woorden op een rij, de rest losse letters.
function maakSimpel(cfg: ZoekerCfg, pool: Kandidaat[], taal: Taal): Zoeker | null {
  const n = cfg.size;
  const grid = new Array<string>(n * n).fill("");
  const words: Plaatsing[] = [];
  for (const k of shuffle(pool)) {
    if (words.length >= cfg.words) break;
    if (k.letters.length > n || words.some((p) => botst(p.letters, k.letters))) continue;
    const opties: number[][] = [];
    for (const d of cfg.dirs) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const cells = cellsFor(n, r, c, d, k.letters.length);
      // Kleine kinderen: woorden kruisen elkaar niet, dat maakt het overzichtelijk.
      if (cells && cells.every((idx) => grid[idx] === "")) opties.push(cells);
    }
    if (!opties.length) continue;
    const cells = opties[Math.floor(Math.random() * opties.length)];
    cells.forEach((idx, i) => { grid[idx] = k.letters[i]; });
    words.push({ woord: k.w, tekst: k.tekst, letters: k.letters, cells });
  }
  if (words.length < cfg.words) return null;
  const vul = LETTERS[taal];
  for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = vul[Math.floor(Math.random() * vul.length)];
  if (words.some((p) => occurrences(grid, n, p.letters, cfg.dirs) !== 1)) return null;
  return { size: n, grid, words, solution: null };
}

// Oudere groepen: vul het rooster zo vol mogelijk. Telkens het eerste lege vakje proberen te bedekken met een woord;
// lukt dat niet, dan wordt het een letter van het oplossingswoord.
function maakVol(cfg: ZoekerCfg, pool: Kandidaat[]): Zoeker | null {
  const n = cfg.size;
  const [minSol, maxSol] = cfg.solution!;
  const grid = new Array<string>(n * n).fill("");
  const rest = new Set<number>();
  const words: Plaatsing[] = [];
  const used = new Set<string>();
  for (let idx = 0; idx < n * n; idx++) {
    if (grid[idx] || rest.has(idx)) continue;
    const r = Math.floor(idx / n), c = idx % n;
    const opties: { k: Kandidaat; cells: number[]; nieuw: number }[] = [];
    for (const k of pool) {
      if (used.has(k.letters) || words.some((p) => botst(p.letters, k.letters))) continue;
      const L = k.letters.length;
      for (const d of cfg.dirs) {
        const [dr, dc] = DIRS[d];
        for (let i = 0; i < L; i++) {
          const cells = cellsFor(n, r - dr * i, c - dc * i, d, L);
          if (!cells) continue;
          let ok = true, nieuw = 0;
          for (let j = 0; j < L; j++) {
            const g = grid[cells[j]];
            if (rest.has(cells[j]) || (g && g !== k.letters[j])) { ok = false; break; }
            if (!g) nieuw++;
          }
          if (ok && nieuw >= 2) opties.push({ k, cells, nieuw });
        }
      }
    }
    if (!opties.length) {
      rest.add(idx);
      if (rest.size > maxSol) return null;
      continue;
    }
    // Voorkeur voor woorden die veel nieuwe vakjes vullen, maar met toeval voor afwisseling.
    opties.sort((a, b) => b.nieuw + Math.random() * 3 - (a.nieuw + Math.random() * 3));
    const keuze = opties[Math.floor(Math.random() * Math.min(4, opties.length))];
    keuze.cells.forEach((cIdx, j) => { grid[cIdx] = keuze.k.letters[j]; });
    used.add(keuze.k.letters);
    words.push({ woord: keuze.k.w, tekst: keuze.k.tekst, letters: keuze.k.letters, cells: keuze.cells });
  }
  if (rest.size < minSol) return null;
  // Oplossingswoord: een woord uit hetzelfde thema dat niet in de puzzel zit en precies past.
  const sol = shuffle(pool.filter((k) => !used.has(k.letters) && k.letters.length === rest.size));
  const cells = [...rest].sort((a, b) => a - b);
  for (const s of sol) {
    const g = [...grid];
    cells.forEach((cIdx, i) => { g[cIdx] = s.letters[i]; });
    if (words.every((p) => occurrences(g, n, p.letters, cfg.dirs) === 1) && occurrences(g, n, s.letters, cfg.dirs) === 0) {
      return { size: n, grid: g, words, solution: { tekst: s.tekst, letters: s.letters, cells } };
    }
  }
  return null;
}

export function maakZoeker(cfg: ZoekerCfg, thema: Thema, taal: Taal): Zoeker {
  const pool = kandidaten(thema, taal, Math.min(cfg.maxLen, cfg.size));
  for (let poging = 0; poging < 400; poging++) {
    const z = cfg.solution ? maakVol(cfg, pool) : maakSimpel(cfg, pool, taal);
    if (z) return z;
  }
  // Noodgeval (zou niet moeten gebeuren): eenvoudige puzzel zonder oplossingswoord.
  for (;;) {
    const z = maakSimpel({ ...cfg, words: Math.max(3, Math.floor(cfg.size / 2)), solution: null }, pool, taal);
    if (z) return z;
  }
}

// Een rechte lijn tussen twee vakjes (in een toegestane richting), of null.
export function lijn(size: number, a: number, b: number, dirs: Dir[]): number[] | null {
  const r1 = Math.floor(a / size), c1 = a % size, r2 = Math.floor(b / size), c2 = b % size;
  const dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1);
  const len = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1)) + 1;
  if (!(r1 === r2 || c1 === c2 || Math.abs(r2 - r1) === Math.abs(c2 - c1))) return null;
  const d = (Object.keys(DIRS) as Dir[]).find((k) => DIRS[k][0] === dr && DIRS[k][1] === dc);
  if (a !== b && (!d || !dirs.includes(d))) return null;
  return Array.from({ length: len }, (_, i) => (r1 + dr * i) * size + (c1 + dc * i));
}

export function roundResult(hints: number, secs: number, words: number): "up" | "same" | "down" {
  const doel = 25 * words; // ruim: ongeveer 25 seconden per woord
  if (hints === 0 && secs <= doel) return "up";
  if (hints >= 3 || secs > doel * 2.5) return "down";
  return "same";
}
