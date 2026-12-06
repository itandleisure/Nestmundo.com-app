// Zoek de verschillen: twee plaatjes die op een paar dingen na hetzelfde zijn. Elke keer een nieuw plaatje,
// samengesteld uit losse dingen op een eigen achtergrond (park, strand, boerderij, ruimte).
import type { AgeLevel } from "../../../../lib/ageLevel";
import { clampLevel, schud } from "./Kader";

export interface Ding { emoji: string; x: number; y: number; grootte: number; spiegel: boolean; tint: number }
export type Soort = "weg" | "anders" | "spiegel" | "grootte" | "kleur" | "verschoven";
export interface Verschil { index: number; soort: Soort; x: number; y: number; r: number }
export interface Plaat { thema: string; links: Ding[]; rechts: Ding[]; verschillen: Verschil[] }

export const THEMAS: Record<string, { lucht: string; grond: string; dingen: string[] }> = {
  park: { lucht: "#cfe9fb", grond: "#9fd58a", dingen: ["🌳", "🌷", "🌻", "🐶", "🐱", "🦋", "🐦", "⚽", "🪁", "🚲", "🍎", "🐞", "🌼", "🛝", "🐿️", "🍄"] },
  strand: { lucht: "#bfe6f5", grond: "#f6deaa", dingen: ["🐚", "🦀", "⛱️", "🏰", "🪣", "⭐", "🐬", "⛵", "🌴", "🕶️", "🍦", "🐢", "🏐", "🦩", "🐙", "🩴"] },
  boerderij: { lucht: "#d7ecfa", grond: "#b7d98b", dingen: ["🐄", "🐷", "🐔", "🐑", "🐴", "🚜", "🌾", "🥕", "🐐", "🦆", "🏡", "🌽", "🐇", "🍏", "🐓", "🪵"] },
  ruimte: { lucht: "#1b2a4a", grond: "#3b3f6b", dingen: ["🚀", "🪐", "🌙", "⭐", "👽", "🛸", "☄️", "🌍", "🛰️", "👩‍🚀", "🌟", "🔭", "🌕", "💫", "🌠", "🤖"] },
};

export interface VerschilCfg { dingen: number; verschillen: number; soorten: Soort[] }

export function verschilConfig(band: AgeLevel, level: number): VerschilCfg {
  const l = clampLevel(level);
  switch (band) {
    case "3-5": return { dingen: 6 + l, verschillen: 3, soorten: ["weg", "anders"] };
    case "6-7": return { dingen: 9 + l, verschillen: 4 + Math.floor(l / 2), soorten: ["weg", "anders", "spiegel", "grootte"] };
    case "8-9": return { dingen: 12 + l, verschillen: 6 + Math.floor(l / 2), soorten: ["weg", "anders", "spiegel", "grootte", "kleur"] };
    default: return { dingen: 15 + 2 * l, verschillen: 7 + l, soorten: ["weg", "anders", "spiegel", "grootte", "kleur", "verschoven"] };
  }
}

// Plaatje van 300 x 220. Dingen mogen elkaar niet te veel overlappen.
export function maakPlaat(cfg: VerschilCfg): Plaat {
  const thema = schud(Object.keys(THEMAS))[0];
  const pool = THEMAS[thema].dingen;
  const links: Ding[] = [];
  let poging = 0;
  while (links.length < cfg.dingen && poging++ < 2000) {
    const grootte = 26 + Math.random() * 18;
    const x = 22 + Math.random() * 256, y = 30 + Math.random() * 170;
    if (links.some((d) => Math.hypot(d.x - x, d.y - y) < (d.grootte + grootte) * 0.62)) continue;
    links.push({ emoji: pool[links.length % pool.length], x, y, grootte, spiegel: Math.random() < 0.3, tint: 0 });
  }
  const gemengd = schud(links.map((d) => d.emoji));
  links.forEach((d, i) => { d.emoji = gemengd[i]; });
  const rechts = links.map((d) => ({ ...d }));
  const verschillen: Verschil[] = [];
  for (const i of schud(links.map((_, i) => i)).slice(0, cfg.verschillen)) {
    const soort = cfg.soorten[Math.floor(Math.random() * cfg.soorten.length)];
    const d = rechts[i];
    if (soort === "anders") d.emoji = schud(pool.filter((e) => e !== links[i].emoji))[0];
    if (soort === "spiegel") d.spiegel = !d.spiegel;
    if (soort === "grootte") d.grootte = d.grootte * (Math.random() < 0.5 ? 0.6 : 1.45);
    if (soort === "kleur") d.tint = 90 + Math.floor(Math.random() * 180);
    if (soort === "verschoven") { d.x += (Math.random() < 0.5 ? -1 : 1) * 14; d.y += 8; }
    verschillen.push({ index: i, soort, x: links[i].x, y: links[i].y, r: Math.max(links[i].grootte, d.grootte) * 0.75 + 6 });
  }
  return { thema, links, rechts, verschillen };
}
