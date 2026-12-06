// Eilandbruggen: verbind de eilanden met bruggen. Het getal op een eiland zegt hoeveel bruggen eraan vastzitten.
// Bruggen gaan recht (horizontaal of verticaal), kruisen elkaar niet, en tussen twee eilanden liggen hooguit
// twee bruggen. Samen moeten alle eilanden één geheel vormen. Elke oplossing die aan de regels voldoet is goed.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { clampLevel, schud } from "./Kader";

export interface BrugCfg { n: number; eilanden: number; dubbel: boolean }

export function brugConfig(band: AgeLevel, level: number): BrugCfg {
  const l = clampLevel(level);
  switch (band) {
    case "3-5": return { n: 4, eilanden: 3 + Math.floor(l / 2), dubbel: false };
    case "6-7": return { n: 5, eilanden: 4 + l, dubbel: l >= 2 };
    case "8-9": return { n: 7, eilanden: 8 + l, dubbel: true };
    default: return { n: l < 2 ? 8 : 9, eilanden: 13 + 2 * l, dubbel: true };
  }
}

export interface Eiland { id: number; r: number; c: number; getal: number }
export interface Brug { a: number; b: number; aantal: number } // a < b (eiland-id's)
export interface Bruggen { n: number; eilanden: Eiland[]; oplossing: Brug[]; dubbel: boolean }

export const sleutel = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

// Vakjes waar een brug tussen twee eilanden overheen loopt (zonder de eilanden zelf).
export function pad(e1: Eiland, e2: Eiland): [number, number][] {
  const out: [number, number][] = [];
  if (e1.r === e2.r) for (let c = Math.min(e1.c, e2.c) + 1; c < Math.max(e1.c, e2.c); c++) out.push([e1.r, c]);
  else if (e1.c === e2.c) for (let r = Math.min(e1.r, e2.r) + 1; r < Math.max(e1.r, e2.r); r++) out.push([r, e1.c]);
  return out;
}

// Mag er een brug tussen a en b? Op één lijn, geen eiland ertussen, en geen andere brug die kruist.
export function magBrug(p: { eilanden: Eiland[] }, bruggen: Brug[], a: number, b: number): boolean {
  const e1 = p.eilanden[a], e2 = p.eilanden[b];
  if (a === b || (e1.r !== e2.r && e1.c !== e2.c)) return false;
  const vakjes = pad(e1, e2);
  const bezet = new Set(vakjes.map(([r, c]) => `${r},${c}`));
  if (p.eilanden.some((e) => bezet.has(`${e.r},${e.c}`))) return false;
  for (const br of bruggen) {
    if (sleutel(br.a, br.b) === sleutel(a, b) || br.aantal === 0) continue;
    const andere = pad(p.eilanden[br.a], p.eilanden[br.b]);
    const horizontaal1 = e1.r === e2.r, horizontaal2 = p.eilanden[br.a].r === p.eilanden[br.b].r;
    if (horizontaal1 === horizontaal2) continue; // evenwijdig: kan niet kruisen (eilanden zitten ertussen)
    if (andere.some(([r, c]) => bezet.has(`${r},${c}`))) return false;
  }
  return true;
}

export function klopt(p: Bruggen, bruggen: Brug[]): boolean {
  const telling = new Array(p.eilanden.length).fill(0);
  for (const b of bruggen) { telling[b.a] += b.aantal; telling[b.b] += b.aantal; }
  if (telling.some((t, i) => t !== p.eilanden[i].getal)) return false;
  // Alles één geheel?
  const gezien = new Set([0]), rij = [0];
  while (rij.length) {
    const x = rij.pop()!;
    for (const b of bruggen) {
      if (!b.aantal) continue;
      const y = b.a === x ? b.b : b.b === x ? b.a : -1;
      if (y >= 0 && !gezien.has(y)) { gezien.add(y); rij.push(y); }
    }
  }
  return gezien.size === p.eilanden.length;
}

export function maakBruggen(cfg: BrugCfg): Bruggen {
  const n = cfg.n;
  const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  let beste: Bruggen | null = null;
  for (let poging = 0; poging < 200; poging++) {
    const eilanden: Eiland[] = [{ id: 0, r: Math.floor(Math.random() * n), c: Math.floor(Math.random() * n), getal: 0 }];
    const bruggen: Brug[] = [];
    const op = (r: number, c: number) => eilanden.find((e) => e.r === r && e.c === c);
    let mislukt = 0;
    while (eilanden.length < cfg.eilanden && mislukt < 300) {
      const van = eilanden[Math.floor(Math.random() * eilanden.length)];
      const [dr, dc] = dirs[Math.floor(Math.random() * 4)];
      const afstand = 2 + Math.floor(Math.random() * Math.max(1, n / 2));
      const r = van.r + dr * afstand, c = van.c + dc * afstand;
      // Nieuw eiland: binnen het rooster, niet naast een ander eiland (dan is het te druk).
      if (r < 0 || c < 0 || r >= n || c >= n || eilanden.some((e) => Math.abs(e.r - r) + Math.abs(e.c - c) <= 1)) { mislukt++; continue; }
      if (bruggen.some((b) => pad(eilanden[b.a], eilanden[b.b]).some(([y, x]) => y === r && x === c))) { mislukt++; continue; }
      const nieuw: Eiland = { id: eilanden.length, r, c, getal: 0 };
      const tijdelijk = { eilanden: [...eilanden, nieuw] };
      if (pad(van, nieuw).some(([y, x]) => op(y, x)) || !magBrug(tijdelijk, bruggen, van.id, nieuw.id)) { mislukt++; continue; }
      eilanden.push(nieuw);
      bruggen.push({ a: van.id, b: nieuw.id, aantal: cfg.dubbel && Math.random() < 0.4 ? 2 : 1 });
    }
    if (eilanden.length < cfg.eilanden) continue;
    // Een paar extra bruggen tussen eilanden die toevallig op één lijn liggen: dan wordt het een echte puzzel.
    for (let a = 0; a < eilanden.length; a++) for (let b = a + 1; b < eilanden.length; b++) {
      if (bruggen.some((x) => sleutel(x.a, x.b) === sleutel(a, b))) continue;
      if (Math.random() < 0.5 && magBrug({ eilanden }, bruggen, a, b)) bruggen.push({ a, b, aantal: cfg.dubbel && Math.random() < 0.3 ? 2 : 1 });
    }
    for (const b of bruggen) { eilanden[b.a].getal += b.aantal; eilanden[b.b].getal += b.aantal; }
    beste = { n, eilanden, oplossing: bruggen, dubbel: cfg.dubbel };
    break;
  }
  return beste ?? maakBruggen({ ...cfg, eilanden: Math.max(3, cfg.eilanden - 2) });
}
