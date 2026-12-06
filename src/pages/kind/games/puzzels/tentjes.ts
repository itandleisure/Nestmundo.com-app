// Tentjes: bij elke boom hoort één tent, recht ernaast (boven, onder, links of rechts).
// Tenten raken elkaar nergens, ook niet schuin. Vanaf 6-7 jaar staan langs de rand getallen:
// zoveel tenten staan er in die rij of kolom. Puzzels met getallen hebben (bijna altijd) één oplossing;
// het spel keurt elke oplossing goed die aan de regels voldoet.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { clampLevel, schud } from "./Kader";

export interface TentCfg { n: number; bomen: number; getallen: boolean }

export function tentConfig(band: AgeLevel, level: number): TentCfg {
  const l = clampLevel(level);
  switch (band) {
    case "3-5": return { n: 4, bomen: 2 + Math.floor(l / 2), getallen: false };
    case "6-7": return { n: 5, bomen: 3 + Math.floor(l / 2), getallen: true };
    case "8-9": return { n: l < 2 ? 6 : 7, bomen: 6 + l, getallen: true };
    default: return { n: l < 2 ? 8 : 9, bomen: 11 + 2 * l, getallen: true };
  }
}

export interface Tentjes { n: number; bomen: number[]; tenten: number[]; rij: number[]; kol: number[]; getallen: boolean }

const naast4 = (n: number, i: number) => {
  const r = Math.floor(i / n), c = i % n, out: number[] = [];
  if (r > 0) out.push(i - n);
  if (r < n - 1) out.push(i + n);
  if (c > 0) out.push(i - 1);
  if (c < n - 1) out.push(i + 1);
  return out;
};
const raakt = (n: number, a: number, b: number) =>
  Math.abs(Math.floor(a / n) - Math.floor(b / n)) <= 1 && Math.abs((a % n) - (b % n)) <= 1;

// Kan elke boom precies één eigen tent krijgen? (koppeling boom-tent)
export function koppeling(n: number, bomen: number[], tenten: number[]): boolean {
  if (bomen.length !== tenten.length) return false;
  const tentVan = new Map<number, number>(); // tent -> boom
  const zoek = (boom: number, gezien: Set<number>): boolean => {
    for (const t of naast4(n, boom)) {
      if (!tenten.includes(t) || gezien.has(t)) continue;
      gezien.add(t);
      const ander = tentVan.get(t);
      if (ander === undefined || zoek(ander, gezien)) { tentVan.set(t, boom); return true; }
    }
    return false;
  };
  return bomen.every((b) => zoek(b, new Set()));
}

export function klopt(p: Tentjes, tenten: number[]): boolean {
  for (let i = 0; i < tenten.length; i++) for (let j = i + 1; j < tenten.length; j++) if (raakt(p.n, tenten[i], tenten[j])) return false;
  if (p.getallen) {
    for (let k = 0; k < p.n; k++) {
      if (tenten.filter((t) => Math.floor(t / p.n) === k).length !== p.rij[k]) return false;
      if (tenten.filter((t) => t % p.n === k).length !== p.kol[k]) return false;
    }
  }
  return koppeling(p.n, p.bomen, tenten);
}

function telOplossingen(p: Tentjes, limit = 2): number {
  const n = p.n;
  const kandidaat = Array.from({ length: n * n }, (_, i) => i)
    .filter((i) => !p.bomen.includes(i) && naast4(n, i).some((b) => p.bomen.includes(b)));
  const rij = new Array(n).fill(0), kol = new Array(n).fill(0);
  const rijRest = new Array(n).fill(0), kolRest = new Array(n).fill(0);
  kandidaat.forEach((i) => { rijRest[Math.floor(i / n)]++; kolRest[i % n]++; });
  const gekozen: number[] = [];
  let tel = 0;
  const stap = (k: number) => {
    if (tel >= limit) return;
    if (k === kandidaat.length) {
      if (rij.every((x, r) => x === p.rij[r]) && kol.every((x, c) => x === p.kol[c]) && koppeling(n, p.bomen, gekozen)) tel++;
      return;
    }
    const i = kandidaat[k], r = Math.floor(i / n), c = i % n;
    rijRest[r]--; kolRest[c]--;
    // wel een tent
    if (rij[r] < p.rij[r] && kol[c] < p.kol[c] && !gekozen.some((t) => raakt(n, t, i))) {
      rij[r]++; kol[c]++; gekozen.push(i);
      stap(k + 1);
      rij[r]--; kol[c]--; gekozen.pop();
    }
    // geen tent: kan de rij/kolom dan nog vol?
    if (rij[r] + rijRest[r] >= p.rij[r] && kol[c] + kolRest[c] >= p.kol[c]) stap(k + 1);
    rijRest[r]++; kolRest[c]++;
  };
  stap(0);
  return tel;
}

export function maakTentjes(cfg: TentCfg): Tentjes {
  const n = cfg.n;
  let beste: Tentjes | null = null;
  for (let poging = 0; poging < 300; poging++) {
    const tenten: number[] = [], bomen: number[] = [];
    for (const i of schud(Array.from({ length: n * n }, (_, x) => x))) {
      if (tenten.length >= cfg.bomen) break;
      if (bomen.includes(i) || tenten.some((t) => raakt(n, t, i))) continue;
      const plek = schud(naast4(n, i)).find((b) => !bomen.includes(b) && !tenten.includes(b));
      if (plek === undefined) continue;
      tenten.push(i); bomen.push(plek);
    }
    if (tenten.length < cfg.bomen || tenten.some((t) => bomen.includes(t))) continue;
    const p: Tentjes = {
      n, bomen, tenten, getallen: cfg.getallen,
      rij: Array.from({ length: n }, (_, r) => tenten.filter((t) => Math.floor(t / n) === r).length),
      kol: Array.from({ length: n }, (_, c) => tenten.filter((t) => t % n === c).length),
    };
    if (!cfg.getallen) return p;
    beste ??= p;
    if (telOplossingen(p) === 1) return p;
  }
  return beste!;
}
