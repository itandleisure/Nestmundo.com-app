// Cijferleggen: getallen op de goede plek leggen in een kruiswoordrooster. Eén getal ligt er al.
// Elke oplossing waarbij alle getallen passen en de kruisingen kloppen is goed.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { clampLevel, schud } from "./Kader";
import { bouwKruis, type Kruis } from "./kruis";

export interface CijferCfg { n: number; getallen: number; lengtes: number[] }

export function cijferConfig(band: AgeLevel, level: number): CijferCfg {
  const l = clampLevel(level);
  switch (band) {
    case "3-5": return { n: 4, getallen: 3 + (l >= 2 ? 1 : 0), lengtes: [2] };
    case "6-7": return { n: 6, getallen: 4 + Math.floor(l / 2), lengtes: [2, 3] };
    case "8-9": return { n: 8, getallen: 8 + l, lengtes: [3, 4] };
    default: return { n: 10, getallen: 12 + l, lengtes: [3, 4, 5] };
  }
}

export interface Cijfers { k: Kruis<null>; gegeven: number; lijst: string[] } // gegeven = slot-id dat al ingevuld is

export function maakCijfers(cfg: CijferCfg): Cijfers {
  const k = bouwKruis<null>(cfg.n, cfg.n, cfg.getallen, cfg.lengtes, (patroon, gebruikt) => {
    for (let p = 0; p < 20; p++) {
      const tekst = patroon.map((c, i) => c ?? String(i === 0 ? 1 + Math.floor(Math.random() * 9) : Math.floor(Math.random() * 10))).join("");
      if (tekst[0] !== "0" && !gebruikt.has(tekst)) return [{ tekst, ref: null }];
    }
    return [];
  });
  const gegeven = Math.floor(Math.random() * k.slots.length);
  const lijst = schud(k.slots.filter((s) => s.id !== gegeven).map((s) => s.tekst)).sort((a, b) => a.length - b.length || Number(a) - Number(b));
  return { k, gegeven, lijst };
}
