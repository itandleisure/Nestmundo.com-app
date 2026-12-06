// Sudoku: puzzels worden op het apparaat zelf gemaakt (geen internet nodig, geen vaste puzzelboeken).
// Pure functies zonder React, zodat ze los te testen zijn.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { MAX_LEVEL } from "../../../../lib/ageBands";

export interface SudokuCfg {
  size: 4 | 6 | 9;
  boxW: number;          // breedte van een vak
  boxH: number;          // hoogte van een vak
  blanks: number;        // hoeveel lege vakjes
  pictures: boolean;     // plaatjes in plaats van cijfers (kleuters)
  // bounce = fout cijfer springt terug, red = fout blijft staan maar wordt rood, check = pas na "Controleer"
  feedback: "bounce" | "red" | "check";
  notes: boolean;        // potloodstreepjes (kleine cijfertjes)
}

// Per leeftijdsgroep (docs/leeftijdsgroepen.md). Binnen de groep maakt het niveau (1-5) het iets moeilijker:
// meer lege vakjes.
export function sudokuConfig(band: AgeLevel, level: number): SudokuCfg {
  const l = Math.min(Math.max(level, 1), MAX_LEVEL) - 1;
  switch (band) {
    case "3-5": return { size: 4, boxW: 2, boxH: 2, blanks: 3 + l, pictures: true, feedback: "bounce", notes: false };
    case "6-7": return { size: 4, boxW: 2, boxH: 2, blanks: 6 + l, pictures: false, feedback: "bounce", notes: false };
    case "8-9": return { size: 6, boxW: 3, boxH: 2, blanks: 12 + 2 * l, pictures: false, feedback: "red", notes: false };
    default: return { size: 9, boxW: 3, boxH: 3, blanks: 34 + 4 * l, pictures: false, feedback: "check", notes: true };
  }
}

export interface Puzzle { size: number; boxW: number; boxH: number; solution: number[]; given: number[] } // 0 = leeg

function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

function canPlace(g: number[], n: number, bw: number, bh: number, idx: number, v: number): boolean {
  const r = Math.floor(idx / n), c = idx % n;
  for (let i = 0; i < n; i++) {
    if (g[r * n + i] === v || g[i * n + c] === v) return false;
  }
  const br = r - (r % bh), bc = c - (c % bw);
  for (let y = br; y < br + bh; y++) for (let x = bc; x < bc + bw; x++) if (g[y * n + x] === v) return false;
  return true;
}

function fill(g: number[], n: number, bw: number, bh: number): boolean {
  const idx = g.indexOf(0);
  if (idx < 0) return true;
  for (const v of shuffle(Array.from({ length: n }, (_, i) => i + 1))) {
    if (canPlace(g, n, bw, bh, idx, v)) {
      g[idx] = v;
      if (fill(g, n, bw, bh)) return true;
      g[idx] = 0;
    }
  }
  return false;
}

// Telt oplossingen (stopt bij `limit`), om te zorgen dat elke puzzel precies één oplossing heeft.
export function countSolutions(g: number[], n: number, bw: number, bh: number, limit = 2): number {
  // Kies het lege vakje met de minste mogelijkheden: veel sneller bij 9x9.
  let best = -1, bestOpts: number[] = [];
  for (let i = 0; i < g.length; i++) {
    if (g[i] !== 0) continue;
    const opts: number[] = [];
    for (let v = 1; v <= n; v++) if (canPlace(g, n, bw, bh, i, v)) opts.push(v);
    if (opts.length === 0) return 0;
    if (best < 0 || opts.length < bestOpts.length) { best = i; bestOpts = opts; if (opts.length === 1) break; }
  }
  if (best < 0) return 1;
  let count = 0;
  for (const v of bestOpts) {
    g[best] = v;
    count += countSolutions(g, n, bw, bh, limit - count);
    g[best] = 0;
    if (count >= limit) break;
  }
  return count;
}

export function makePuzzle(cfg: SudokuCfg): Puzzle {
  const n = cfg.size;
  const solution = new Array(n * n).fill(0);
  fill(solution, n, cfg.boxW, cfg.boxH);
  const given = [...solution];
  let removed = 0;
  for (const idx of shuffle(Array.from({ length: n * n }, (_, i) => i))) {
    if (removed >= cfg.blanks) break;
    const keep = given[idx];
    given[idx] = 0;
    if (countSolutions([...given], n, cfg.boxW, cfg.boxH) === 1) removed++;
    else given[idx] = keep;
  }
  return { size: n, boxW: cfg.boxW, boxH: cfg.boxH, solution, given };
}

// Vakjes die botsen met een ander vakje in dezelfde rij, kolom of vak (voor de rode markering).
export function conflicts(p: Puzzle, values: number[]): Set<number> {
  const n = p.size, out = new Set<number>();
  for (let i = 0; i < n * n; i++) {
    const v = values[i];
    if (!v) continue;
    const r = Math.floor(i / n), c = i % n;
    for (let j = 0; j < n * n; j++) {
      if (j === i || values[j] !== v) continue;
      const r2 = Math.floor(j / n), c2 = j % n;
      const sameBox = Math.floor(r / p.boxH) === Math.floor(r2 / p.boxH) && Math.floor(c / p.boxW) === Math.floor(c2 / p.boxW);
      if (r === r2 || c === c2 || sameBox) { out.add(i); break; }
    }
  }
  return out;
}

// Uitslag van een ronde voor record_game_level: omhoog, gelijk of omlaag.
export function roundResult(mistakes: number, hints: number): "up" | "same" | "down" {
  if (mistakes === 0 && hints === 0) return "up";
  if (mistakes + hints >= 4) return "down";
  return "same";
}
