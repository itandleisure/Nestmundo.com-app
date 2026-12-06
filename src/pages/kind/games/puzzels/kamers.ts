// Cijferkamers: het rooster is verdeeld in kamers. Een kamer van 3 vakjes krijgt de cijfers 1, 2 en 3,
// een kamer van 5 vakjes 1 tot en met 5. Gelijke cijfers mogen elkaar niet raken, ook niet schuin.
// Puzzels worden hier gemaakt en hebben precies één oplossing.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { clampLevel, schud } from "./Kader";

export interface KamersCfg { w: number; h: number; maxKamer: number; leeg: number; stippen: boolean }

export function kamersConfig(band: AgeLevel, level: number): KamersCfg {
  const l = clampLevel(level);
  switch (band) {
    // Elk blokje van 2x2 raakt zichzelf helemaal, dus er zijn altijd minstens de cijfers 1-4 nodig.
    case "3-5": return { w: 4, h: l < 2 ? 2 : 3, maxKamer: 4, leeg: 2 + l, stippen: true };
    case "6-7": return { w: 4, h: 4, maxKamer: 4, leeg: 5 + 2 * l, stippen: false };
    case "8-9": return { w: 5, h: 5, maxKamer: 5, leeg: 12 + 2 * l, stippen: false };
    default: return { w: l < 2 ? 6 : 7, h: l < 2 ? 6 : 7, maxKamer: 5, leeg: 99, stippen: false };
  }
}

export interface Kamers { w: number; h: number; kamer: number[]; grootte: number[]; oplossing: number[]; gegeven: number[];
  leden: number[][]; buren: number[][] }

function buren8(w: number, h: number, i: number): number[] {
  const r = Math.floor(i / w), c = i % w, out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const y = r + dr, x = c + dc;
    if (y >= 0 && x >= 0 && y < h && x < w) out.push(y * w + x);
  }
  return out;
}
function buren4(w: number, h: number, i: number): number[] {
  const r = Math.floor(i / w), c = i % w, out: number[] = [];
  if (r > 0) out.push(i - w);
  if (r < h - 1) out.push(i + w);
  if (c > 0) out.push(i - 1);
  if (c < w - 1) out.push(i + 1);
  return out;
}

function verdeel(cfg: KamersCfg): number[] {
  const n = cfg.w * cfg.h;
  const kamer = new Array(n).fill(-1);
  let k = 0;
  for (const start of schud(Array.from({ length: n }, (_, i) => i))) {
    if (kamer[start] >= 0) continue;
    // Grotere kamers vaker dan kleine: dat maakt het puzzelen leuker.
    const doel = Math.max(1, cfg.maxKamer - Math.floor(Math.random() * Math.random() * cfg.maxKamer));
    const cells = [start];
    kamer[start] = k;
    while (cells.length < doel) {
      const rand = schud(cells.flatMap((c) => buren4(cfg.w, cfg.h, c)).filter((c) => kamer[c] < 0));
      if (!rand.length) break;
      kamer[rand[0]] = k;
      cells.push(rand[0]);
    }
    k++;
  }
  return kamer;
}

function opties(k: Kamers, g: number[], i: number): number[] {
  const out: number[] = [];
  for (let v = 1; v <= k.grootte[k.kamer[i]]; v++) {
    let ok = true;
    for (const j of k.leden[k.kamer[i]]) if (g[j] === v) { ok = false; break; }
    if (ok) for (const b of k.buren[i]) if (g[b] === v) { ok = false; break; }
    if (ok) out.push(v);
  }
  return out;
}

// Telt oplossingen tot `limit` (kiest steeds het vakje met de minste mogelijkheden).
export function telOplossingen(k: Kamers, g: number[], limit = 2, stappen = { n: 0 }): number {
  if (++stappen.n > 200000) return limit; // veiligheidsrem
  let best = -1, bestOpt: number[] = [];
  for (let i = 0; i < g.length; i++) {
    if (g[i]) continue;
    const o = opties(k, g, i);
    if (!o.length) return 0;
    if (best < 0 || o.length < bestOpt.length) { best = i; bestOpt = o; if (o.length === 1) break; }
  }
  if (best < 0) return 1;
  let tel = 0;
  for (const v of bestOpt) {
    g[best] = v;
    tel += telOplossingen(k, g, limit - tel, stappen);
    g[best] = 0;
    if (tel >= limit) break;
  }
  return tel;
}

function vul(k: Kamers, g: number[], stappen: { n: number }): boolean {
  if (++stappen.n > 20000) return false;
  let best = -1, bestOpt: number[] = [];
  for (let i = 0; i < g.length; i++) {
    if (g[i]) continue;
    const o = opties(k, g, i);
    if (!o.length) return false;
    if (best < 0 || o.length < bestOpt.length) { best = i; bestOpt = o; }
  }
  if (best < 0) return true;
  for (const v of schud(bestOpt)) {
    g[best] = v;
    if (vul(k, g, stappen)) return true;
    g[best] = 0;
  }
  return false;
}

export function maakKamers(cfg: KamersCfg): Kamers {
  for (let poging = 0; ; poging++) {
    const kamer = verdeel(cfg);
    const aantal = Math.max(...kamer) + 1;
    const grootte = Array.from({ length: aantal }, (_, k) => kamer.filter((x) => x === k).length);
    // Niet te veel losse vakjes van 1 (die zijn altijd "1").
    if (poging < 200 && grootte.filter((g) => g === 1).length > Math.max(1, Math.floor(cfg.w * cfg.h / 12))) continue;
    const leden = Array.from({ length: aantal }, (_, x) => kamer.flatMap((y, i) => (y === x ? [i] : [])));
    const buren = kamer.map((_, i) => buren8(cfg.w, cfg.h, i));
    const k: Kamers = { w: cfg.w, h: cfg.h, kamer, grootte, oplossing: [], gegeven: [], leden, buren };
    const g = new Array(cfg.w * cfg.h).fill(0);
    if (!vul(k, g, { n: 0 })) continue;
    k.oplossing = g;
    const gegeven = [...g];
    let weg = 0;
    for (const i of schud(Array.from({ length: g.length }, (_, x) => x))) {
      if (weg >= cfg.leeg) break;
      const oud = gegeven[i];
      gegeven[i] = 0;
      if (telOplossingen(k, [...gegeven]) === 1) weg++;
      else gegeven[i] = oud;
    }
    k.gegeven = gegeven;
    return k;
  }
}

// Vakjes die botsen met de regels (zelfde cijfer in de kamer, of raken elkaar), voor de rode markering.
export function botsingen(k: Kamers, g: number[]): Set<number> {
  const out = new Set<number>();
  g.forEach((v, i) => {
    if (!v) return;
    if (v > k.grootte[k.kamer[i]]) out.add(i);
    for (let j = 0; j < g.length; j++) {
      if (j !== i && g[j] === v && (k.kamer[j] === k.kamer[i] || buren8(k.w, k.h, i).includes(j))) out.add(i);
    }
  });
  return out;
}
