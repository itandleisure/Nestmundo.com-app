// Doolhof: elke keer een nieuw doolhof (gemaakt met een "graaf-gangen"-methode), groter naarmate het kind ouder is.
// Vanaf 8-9 jaar (niveau 3) moet je eerst de sleutel pakken voordat de deur opengaat.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { clampLevel, schud } from "./Kader";

export interface DoolhofCfg { w: number; h: number; sleutel: boolean; lussen: number }

export function doolhofConfig(band: AgeLevel, level: number): DoolhofCfg {
  const l = clampLevel(level);
  switch (band) {
    case "3-5": return { w: 3 + Math.floor(l / 2), h: 3 + Math.floor(l / 2), sleutel: false, lussen: 0 };
    case "6-7": return { w: 5 + l, h: 5 + l, sleutel: false, lussen: 0 };
    case "8-9": return { w: 9 + l, h: 9 + l, sleutel: l >= 2, lussen: 2 };
    default: return { w: 13 + 2 * l, h: 13 + 2 * l, sleutel: true, lussen: 4 + l };
  }
}

// Open kanten per vakje: 1 = boven, 2 = rechts, 4 = onder, 8 = links.
export const BOVEN = 1, RECHTS = 2, ONDER = 4, LINKS = 8;
const STAP: [number, number, number, number][] = [[BOVEN, -1, 0, ONDER], [RECHTS, 0, 1, LINKS], [ONDER, 1, 0, BOVEN], [LINKS, 0, -1, RECHTS]];

export interface Doolhof { w: number; h: number; open: number[]; start: number; doel: number; sleutel: number | null; kortste: number }

export function buren(d: { w: number; h: number; open: number[] }, i: number): number[] {
  const r = Math.floor(i / d.w), c = i % d.w, out: number[] = [];
  for (const [bit, dr, dc] of STAP) if (d.open[i] & bit) out.push((r + dr) * d.w + c + dc);
  return out;
}

function afstanden(d: { w: number; h: number; open: number[] }, van: number): number[] {
  const dist = new Array(d.w * d.h).fill(-1);
  dist[van] = 0;
  const rij = [van];
  while (rij.length) {
    const x = rij.shift()!;
    for (const y of buren(d, x)) if (dist[y] < 0) { dist[y] = dist[x] + 1; rij.push(y); }
  }
  return dist;
}

export function maakDoolhof(cfg: DoolhofCfg): Doolhof {
  const { w, h } = cfg;
  const open = new Array(w * h).fill(0);
  const bezocht = new Array(w * h).fill(false);
  const stapel = [0];
  bezocht[0] = true;
  while (stapel.length) {
    const x = stapel[stapel.length - 1], r = Math.floor(x / w), c = x % w;
    const opties = schud(STAP).filter(([, dr, dc]) => {
      const y = r + dr, z = c + dc;
      return y >= 0 && z >= 0 && y < h && z < w && !bezocht[y * w + z];
    });
    if (!opties.length) { stapel.pop(); continue; }
    const [bit, dr, dc, terug] = opties[0];
    const n = (r + dr) * w + c + dc;
    open[x] |= bit; open[n] |= terug; bezocht[n] = true;
    stapel.push(n);
  }
  // Een paar extra doorgangen: dan zijn er meer wegen en is het minder voorspelbaar.
  for (let k = 0; k < cfg.lussen; k++) {
    const x = Math.floor(Math.random() * w * h), r = Math.floor(x / w), c = x % w;
    const [bit, dr, dc, terug] = STAP[Math.floor(Math.random() * 4)];
    const y = r + dr, z = c + dc;
    if (y >= 0 && z >= 0 && y < h && z < w) { open[x] |= bit; open[y * w + z] |= terug; }
  }
  const d = { w, h, open };
  const start = 0;
  // Doel: het verste vakje in de onderste rij of rechterkolom.
  const dist = afstanden(d, start);
  const rand = Array.from({ length: w * h }, (_, i) => i).filter((i) => Math.floor(i / w) === h - 1 || i % w === w - 1);
  const doel = rand.reduce((a, b) => (dist[b] > dist[a] ? b : a));
  let sleutel: number | null = null;
  let kortste = dist[doel];
  if (cfg.sleutel) {
    // Sleutel op een plek die een flinke omweg is.
    const vanDoel = afstanden(d, doel);
    sleutel = Array.from({ length: w * h }, (_, i) => i).filter((i) => i !== start && i !== doel)
      .reduce((a, b) => (dist[b] + vanDoel[b] > dist[a] + vanDoel[a] ? b : a));
    kortste = dist[sleutel] + vanDoel[sleutel];
  }
  return { w, h, open, start, doel, sleutel, kortste };
}

export const FIGUREN = [
  { wie: "🐭", doel: "🧀" }, { wie: "🐰", doel: "🥕" }, { wie: "🐝", doel: "🌻" }, { wie: "🐶", doel: "🦴" },
  { wie: "🐢", doel: "🥬" }, { wie: "🐿️", doel: "🌰" }, { wie: "🐵", doel: "🍌" }, { wie: "🐧", doel: "🐟" },
];
