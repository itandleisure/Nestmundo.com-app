// Zon en Maan: vul het rooster met zonnen en manen (de puzzel met nullen en enen, in eigen jasje).
// Regels: nooit drie dezelfde naast of onder elkaar, en in elke rij en kolom evenveel zonnen als manen.
// Vanaf 10-12 jaar ook: geen twee rijen (of kolommen) precies hetzelfde.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { clampLevel, schud } from "./Kader";

export interface ZonMaanCfg { n: number; leeg: number; uniek: boolean }

export function zonMaanConfig(band: AgeLevel, level: number): ZonMaanCfg {
  const l = clampLevel(level);
  switch (band) {
    case "3-5": return { n: 4, leeg: 3 + l, uniek: false };
    case "6-7": return l < 3 ? { n: 4, leeg: 6 + 2 * l, uniek: false } : { n: 6, leeg: 12 + 3 * (l - 3), uniek: false };
    case "8-9": return { n: 6, leeg: 16 + 3 * l, uniek: false };
    default: return l < 2 ? { n: 8, leeg: 34 + 6 * l, uniek: true } : { n: 10, leeg: 56 + 6 * (l - 2), uniek: true };
  }
}

export interface ZonMaan { n: number; oplossing: number[]; gegeven: number[]; uniek: boolean }

const lijnVan = (g: number[], n: number, k: number, rij: boolean) =>
  Array.from({ length: n }, (_, i) => g[rij ? k * n + i : i * n + k]);

function lijnOk(l: number[], n: number): boolean {
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    if (l[i] === 1) a++; else if (l[i] === 2) b++;
    if (i >= 2 && l[i] && l[i] === l[i - 1] && l[i] === l[i - 2]) return false;
  }
  return a <= n / 2 && b <= n / 2;
}

function uniekOk(g: number[], n: number): boolean {
  for (const rij of [true, false]) {
    const vol = new Set<string>();
    for (let k = 0; k < n; k++) {
      const l = lijnVan(g, n, k, rij);
      if (l.includes(0)) continue;
      const s = l.join("");
      if (vol.has(s)) return false;
      vol.add(s);
    }
  }
  return true;
}

export function geldig(g: number[], n: number, uniek: boolean, i?: number): boolean {
  const rijen = i === undefined ? Array.from({ length: n }, (_, k) => k) : [Math.floor(i / n)];
  const kols = i === undefined ? Array.from({ length: n }, (_, k) => k) : [i % n];
  for (const r of rijen) if (!lijnOk(lijnVan(g, n, r, true), n)) return false;
  for (const c of kols) if (!lijnOk(lijnVan(g, n, c, false), n)) return false;
  return !uniek || uniekOk(g, n);
}

// Logisch invullen wat vastligt (scheelt veel rekenwerk bij 10x10).
function afleiden(g: number[], n: number, uniek: boolean): boolean {
  let veranderd = true;
  while (veranderd) {
    veranderd = false;
    for (let i = 0; i < g.length; i++) {
      if (g[i]) continue;
      const kan = [1, 2].filter((v) => { g[i] = v; const ok = geldig(g, n, uniek, i); g[i] = 0; return ok; });
      if (!kan.length) return false;
      if (kan.length === 1) { g[i] = kan[0]; veranderd = true; }
    }
  }
  return true;
}

export function telOplossingen(g0: number[], n: number, uniek: boolean, limit = 2): number {
  const g = [...g0];
  if (!afleiden(g, n, uniek)) return 0;
  const i = g.indexOf(0);
  if (i < 0) return geldig(g, n, uniek) ? 1 : 0;
  let tel = 0;
  for (const v of [1, 2]) {
    g[i] = v;
    if (geldig(g, n, uniek, i)) tel += telOplossingen(g, n, uniek, limit - tel);
    if (tel >= limit) break;
  }
  return tel;
}

function vul(g: number[], n: number, i: number): boolean {
  if (i === g.length) return uniekOk(g, n);
  for (const v of schud([1, 2])) {
    g[i] = v;
    if (geldig(g, n, true, i) && vul(g, n, i + 1)) return true;
  }
  g[i] = 0;
  return false;
}

export function maakZonMaan(cfg: ZonMaanCfg): ZonMaan {
  const n = cfg.n;
  const opl = new Array(n * n).fill(0);
  vul(opl, n, 0);
  const gegeven = [...opl];
  let weg = 0;
  for (const i of schud(Array.from({ length: n * n }, (_, x) => x))) {
    if (weg >= cfg.leeg) break;
    const oud = gegeven[i];
    gegeven[i] = 0;
    if (telOplossingen(gegeven, n, cfg.uniek) === 1) weg++;
    else gegeven[i] = oud;
  }
  return { n, oplossing: opl, gegeven, uniek: cfg.uniek };
}

// Vakjes die een regel breken (drie op een rij of te veel van één soort), voor de rode markering.
export function fouten(g: number[], n: number): Set<number> {
  const out = new Set<number>();
  for (const rij of [true, false]) for (let k = 0; k < n; k++) {
    const idx = Array.from({ length: n }, (_, i) => (rij ? k * n + i : i * n + k));
    for (let i = 2; i < n; i++) {
      const [a, b, c] = [g[idx[i - 2]], g[idx[i - 1]], g[idx[i]]];
      if (a && a === b && b === c) { out.add(idx[i - 2]); out.add(idx[i - 1]); out.add(idx[i]); }
    }
    for (const v of [1, 2]) if (idx.filter((i) => g[i] === v).length > n / 2) idx.forEach((i) => { if (g[i] === v) out.add(i); });
  }
  return out;
}
