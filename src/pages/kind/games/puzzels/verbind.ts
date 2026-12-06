// Verbind de stippen: eigen tekeningen (lijnen door punten op een vel van 100x100).
// Kleuters tellen tot 10, oudere kinderen tellen in sprongen (2, 5, 3, 7...) of terug.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { clampLevel, schud, type Tekst } from "./Kader";

type P = [number, number];
export interface Figuur { id: string; emoji: string; naam: Tekst; kleur: string; punten: P[]; glad?: boolean }

function rondje(n: number, f: (t: number) => P): P[] {
  return Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2));
}

export const FIGUREN: Figuur[] = [
  { id: "ster", emoji: "⭐", naam: { nl: "een ster", en: "a star", es: "una estrella" }, kleur: "#f4c430",
    punten: rondje(10, (t) => { const r = Math.round(t / (Math.PI / 5)) % 2 ? 19 : 44; return [50 + r * Math.sin(t), 52 - r * Math.cos(t)]; }) },
  { id: "huisje", emoji: "🏡", naam: { nl: "een huisje", en: "a little house", es: "una casita" }, kleur: "#c8643b",
    punten: [[20, 90], [20, 45], [50, 14], [80, 45], [80, 90]] },
  { id: "vlieger", emoji: "🪁", naam: { nl: "een vlieger", en: "a kite", es: "una cometa" }, kleur: "#14899a",
    punten: [[50, 6], [80, 40], [50, 94], [20, 40]] },
  { id: "ijsje", emoji: "🍦", naam: { nl: "een ijsje", en: "an ice cream", es: "un helado" }, kleur: "#f2a7c3",
    punten: [[30, 42], [50, 94], [70, 42], [68, 24], [50, 10], [32, 24]] },
  { id: "huis", emoji: "🏠", naam: { nl: "een huis", en: "a house", es: "una casa" }, kleur: "#e07f12",
    punten: [[18, 88], [18, 48], [50, 16], [82, 48], [82, 88], [60, 88], [60, 64], [40, 64], [40, 88]] },
  { id: "hart", emoji: "❤️", naam: { nl: "een hart", en: "a heart", es: "un corazón" }, kleur: "#d0517a", glad: true,
    punten: rondje(40, (t) => [50 + 2.5 * 16 * Math.sin(t) ** 3, 46 - 2.5 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]) },
  { id: "vis", emoji: "🐟", naam: { nl: "een vis", en: "a fish", es: "un pez" }, kleur: "#14899a",
    punten: [[10, 50], [22, 34], [40, 26], [58, 28], [72, 40], [90, 26], [86, 50], [90, 74], [72, 60], [58, 72], [40, 74], [22, 66]] },
  { id: "boot", emoji: "⛵", naam: { nl: "een zeilboot", en: "a sailboat", es: "un velero" }, kleur: "#1f4e79",
    punten: [[24, 88], [12, 70], [46, 70], [46, 10], [82, 62], [50, 62], [50, 70], [88, 70], [76, 88]] },
  { id: "boom", emoji: "🌲", naam: { nl: "een dennenboom", en: "a fir tree", es: "un abeto" }, kleur: "#0a7a55",
    punten: [[50, 6], [68, 30], [60, 30], [78, 52], [68, 52], [88, 76], [56, 76], [56, 94], [44, 94], [44, 76], [12, 76], [32, 52], [22, 52], [40, 30], [32, 30]] },
  { id: "raket", emoji: "🚀", naam: { nl: "een raket", en: "a rocket", es: "un cohete" }, kleur: "#b3261e",
    punten: [[50, 4], [62, 18], [66, 36], [66, 62], [80, 76], [80, 90], [64, 82], [36, 82], [20, 90], [20, 76], [34, 62], [34, 36], [38, 18]] },
  { id: "kat", emoji: "🐱", naam: { nl: "een kat", en: "a cat", es: "un gato" }, kleur: "#8a6d1d",
    punten: [[20, 14], [36, 32], [64, 32], [80, 14], [84, 46], [80, 68], [66, 84], [50, 88], [34, 84], [20, 68], [16, 46]] },
  { id: "paddenstoel", emoji: "🍄", naam: { nl: "een paddenstoel", en: "a mushroom", es: "una seta" }, kleur: "#c8643b",
    punten: [[10, 52], [16, 32], [32, 16], [50, 11], [68, 16], [84, 32], [90, 52], [62, 52], [64, 86], [36, 86], [38, 52]] },
  { id: "vliegtuig", emoji: "✈️", naam: { nl: "een vliegtuig", en: "a plane", es: "un avión" }, kleur: "#7a4ea3",
    punten: [[50, 4], [56, 14], [56, 36], [92, 56], [92, 64], [56, 54], [56, 76], [68, 86], [68, 92], [50, 86], [32, 92], [32, 86], [44, 76], [44, 54], [8, 64], [8, 56], [44, 36], [44, 14]] },
  { id: "vlinder", emoji: "🦋", naam: { nl: "een vlinder", en: "a butterfly", es: "una mariposa" }, kleur: "#d0517a",
    punten: [[50, 30], [62, 12], [86, 8], [92, 26], [80, 46], [64, 50], [82, 62], [84, 82], [68, 90], [54, 74], [50, 86], [46, 74], [32, 90], [16, 82], [18, 62], [36, 50], [20, 46], [8, 26], [14, 8], [38, 12]] },
  { id: "schildpad", emoji: "🐢", naam: { nl: "een schildpad", en: "a turtle", es: "una tortuga" }, kleur: "#5f8f2a",
    punten: [[6, 58], [12, 46], [24, 44], [32, 30], [50, 22], [68, 30], [78, 44], [94, 50], [90, 62], [78, 60], [80, 74], [68, 74], [64, 62], [36, 62], [32, 74], [20, 74], [22, 60]] },
];

// Extra punten op lange lijnen zetten tot het gewenste aantal (de hoeken blijven staan).
function vulAan(punten: P[], n: number, gesloten = true): P[] {
  const pts = [...punten];
  while (pts.length < n) {
    let best = 0, lang = -1;
    const max = gesloten ? pts.length : pts.length - 1;
    for (let i = 0; i < max; i++) {
      const [a, b] = [pts[i], pts[(i + 1) % pts.length]];
      const l = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (l > lang) { lang = l; best = i; }
    }
    const [a, b] = [pts[best], pts[(best + 1) % pts.length]];
    pts.splice(best + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  }
  return pts;
}
function dunUit(punten: P[], n: number): P[] {
  return Array.from({ length: n }, (_, i) => punten[Math.floor((i * punten.length) / n)]);
}

export interface VerbindCfg { aantal: [number, number]; sprong: number[]; terug: boolean }

export function verbindConfig(band: AgeLevel, level: number): VerbindCfg {
  const l = clampLevel(level);
  switch (band) {
    case "3-5": return { aantal: [5, 6 + l], sprong: [1], terug: false };
    case "6-7": return { aantal: [10, 12 + 2 * l], sprong: [1], terug: false };
    case "8-9": return { aantal: [16, 20 + 2 * l], sprong: l < 2 ? [1] : l < 4 ? [2, 5] : [2, 5, 10], terug: false };
    default: return { aantal: [22, 28 + 3 * l], sprong: l < 2 ? [3, 4] : [3, 4, 6, 7, 8, 9], terug: l >= 3 };
  }
}

export interface Verbind { figuur: Figuur; punten: P[]; labels: number[] }

export function maakVerbind(cfg: VerbindCfg, vorige?: string): Verbind {
  const [min, max] = cfg.aantal;
  const kies = schud(FIGUREN.filter((f) => f.id !== vorige && (f.glad || f.punten.length <= max)));
  const figuur = kies[0];
  const doel = Math.max(min, Math.min(max, figuur.glad ? max : Math.max(figuur.punten.length, min + Math.floor(Math.random() * (max - min + 1)))));
  const punten = figuur.punten.length >= doel ? dunUit(figuur.punten, doel) : vulAan(figuur.punten, doel, true);
  const sprong = cfg.sprong[Math.floor(Math.random() * cfg.sprong.length)];
  const start = sprong === 1 ? 1 : sprong;
  let labels = punten.map((_, i) => start + i * sprong);
  if (cfg.terug) labels = labels.reverse(); // aftellen: de eerste stip heeft het hoogste getal
  return { figuur, punten, labels };
}
