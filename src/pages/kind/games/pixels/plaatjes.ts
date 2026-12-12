import { meertalig, perTaal, tekst } from "../../../../lib/taalpakket";
// Pixelnest: eigen plaatjes, getekend met eenvoudige vormen in een vierkant van 0 tot 1.
// Omdat het vormen zijn en geen vaste pixels, kan elk plaatje op elke grootte worden gemaakt:
// 8x8 voor kleuters, 32x32 of groter voor de oudste kinderen. De rand en schaduw maakt de code zelf.

// De namen van kleuren en plaatjes staan in de taalpakketten (src/taal/*.json, "kleur.<id>" en "plaatje.<id>").
export type Kleur = { hex: string; nl: string; es: string; en: string; [taal: string]: string };
type Namen = { nl: string; es: string; en: string; [taal: string]: string };
const kleur = (id: string, hex: string) => meertalig("kleur." + id, { hex }) as Kleur;
const donkerNaam = (k: Kleur) => perTaal((p) => tekst(p.taal, "kleur.donker").replace("{k}", k[p.taal] as string)) as Kleur;
const naam = (id: string) => meertalig("plaatje." + id, {}) as Namen;

export const KLEUREN = {
  rood: kleur("rood", "#e5484d"),
  oranje: kleur("oranje", "#f08c2e"),
  geel: kleur("geel", "#f7c948"),
  groen: kleur("groen", "#46a758"),
  donkergroen: kleur("donkergroen", "#2b7a3d"),
  lichtgroen: kleur("lichtgroen", "#9bd38a"),
  lichtblauw: kleur("lichtblauw", "#9fd8f2"),
  blauw: kleur("blauw", "#3e7fd6"),
  nachtblauw: kleur("nachtblauw", "#26386b"),
  paars: kleur("paars", "#8e5cc4"),
  roze: kleur("roze", "#f29bc0"),
  bruin: kleur("bruin", "#9a6236"),
  lichtbruin: kleur("lichtbruin", "#d9a066"),
  wit: kleur("wit", "#ffffff"),
  creme: kleur("creme", "#fff0cf"),
  grijs: kleur("grijs", "#a3abb5"),
  zwart: kleur("zwart", "#30303a"),
} satisfies Record<string, Kleur>;
export type KleurNaam = keyof typeof KLEUREN;
export const RANDKLEUR = "#1d1d26";

type Basis = { k: KleurNaam; stip?: boolean; geenRand?: boolean };
export type Vorm =
  | (Basis & { t: "c"; x: number; y: number; r: number })
  | (Basis & { t: "e"; x: number; y: number; rx: number; ry: number; boven?: boolean })
  | (Basis & { t: "r"; x: number; y: number; w: number; h: number })
  | (Basis & { t: "p"; p: number[] });

export interface Plaatje {
  id: string;
  naam: Namen;
  emoji: string;
  achtergrond?: KleurNaam;
  binnenlijnen?: boolean; // false: geen lijntjes tussen de vormen (bijv. dunne banen van een regenboog)
  vormen: Vorm[];
}

const c = (x: number, y: number, r: number, k: KleurNaam, extra: Partial<Basis> = {}): Vorm => ({ t: "c", x, y, r, k, ...extra });
const e = (x: number, y: number, rx: number, ry: number, k: KleurNaam, extra: Partial<Basis> & { boven?: boolean } = {}): Vorm => ({ t: "e", x, y, rx, ry, k, ...extra });
const r = (x: number, y: number, w: number, h: number, k: KleurNaam, extra: Partial<Basis> = {}): Vorm => ({ t: "r", x, y, w, h, k, ...extra });
const p = (k: KleurNaam, pts: number[], extra: Partial<Basis> = {}): Vorm => ({ t: "p", p: pts, k, ...extra });

export const PLAATJES: Plaatje[] = [
  {
    id: "vogeltje", emoji: "🐣", naam: naam("vogeltje"),
    vormen: [
      e(0.5, 0.76, 0.42, 0.17, "bruin"),
      p("geel", [0.44, 0.27, 0.5, 0.15, 0.57, 0.27]),
      c(0.5, 0.5, 0.26, "geel"),
      e(0.38, 0.56, 0.13, 0.08, "oranje"),
      p("oranje", [0.73, 0.44, 0.88, 0.5, 0.73, 0.56]),
      e(0.5, 0.83, 0.44, 0.12, "lichtbruin"),
      c(0.6, 0.43, 0.04, "zwart", { stip: true }),
    ],
  },
  {
    id: "vis", emoji: "🐟", naam: naam("vis"), achtergrond: "lichtblauw",
    vormen: [
      p("oranje", [0.68, 0.5, 0.94, 0.28, 0.94, 0.72]),
      p("geel", [0.38, 0.33, 0.52, 0.17, 0.6, 0.34]),
      e(0.44, 0.5, 0.32, 0.21, "oranje"),
      e(0.47, 0.5, 0.06, 0.19, "wit"),
      c(0.24, 0.45, 0.045, "zwart", { stip: true }),
      c(0.12, 0.2, 0.05, "wit", { geenRand: true }),
      c(0.2, 0.09, 0.035, "wit", { geenRand: true, stip: true }),
    ],
  },
  {
    id: "paddenstoel", emoji: "🍄", naam: naam("paddenstoel"), achtergrond: "lichtblauw",
    vormen: [
      r(0, 0.86, 1, 0.14, "groen", { geenRand: true }),
      r(0.38, 0.5, 0.24, 0.37, "creme"),
      e(0.5, 0.52, 0.43, 0.37, "rood", { boven: true }),
      c(0.34, 0.36, 0.065, "wit"),
      c(0.58, 0.27, 0.055, "wit"),
      c(0.7, 0.44, 0.05, "wit"),
      c(0.46, 0.46, 0.045, "wit"),
    ],
  },
  {
    id: "huisje", emoji: "🏠", naam: naam("huisje"), achtergrond: "lichtblauw",
    vormen: [
      c(0.86, 0.14, 0.1, "geel", { geenRand: true }),
      r(0, 0.85, 1, 0.15, "groen", { geenRand: true }),
      r(0.64, 0.18, 0.08, 0.18, "bruin"),
      r(0.2, 0.45, 0.6, 0.41, "creme"),
      p("rood", [0.1, 0.48, 0.5, 0.14, 0.9, 0.48]),
      r(0.44, 0.62, 0.14, 0.24, "bruin"),
      r(0.26, 0.55, 0.12, 0.12, "blauw"),
      r(0.64, 0.55, 0.11, 0.12, "blauw"),
    ],
  },
  {
    id: "appel", emoji: "🍎", naam: naam("appel"),
    vormen: [
      r(0.48, 0.12, 0.05, 0.2, "bruin"),
      e(0.64, 0.19, 0.13, 0.06, "groen"),
      c(0.37, 0.54, 0.27, "rood"),
      c(0.63, 0.54, 0.27, "rood"),
      e(0.5, 0.72, 0.3, 0.2, "rood"),
      e(0.33, 0.46, 0.05, 0.09, "wit", { stip: true }),
    ],
  },
  {
    id: "raket", emoji: "🚀", naam: naam("raket"), achtergrond: "nachtblauw",
    vormen: [
      c(0.14, 0.15, 0.03, "geel", { stip: true, geenRand: true }),
      c(0.86, 0.26, 0.03, "geel", { stip: true, geenRand: true }),
      c(0.2, 0.7, 0.03, "geel", { stip: true, geenRand: true }),
      c(0.84, 0.78, 0.03, "geel", { stip: true, geenRand: true }),
      c(0.72, 0.07, 0.03, "geel", { stip: true, geenRand: true }),
      p("oranje", [0.41, 0.8, 0.5, 0.98, 0.59, 0.8]),
      p("geel", [0.45, 0.8, 0.5, 0.9, 0.55, 0.8]),
      p("rood", [0.36, 0.56, 0.2, 0.82, 0.38, 0.8]),
      p("rood", [0.64, 0.56, 0.8, 0.82, 0.62, 0.8]),
      e(0.5, 0.5, 0.16, 0.34, "wit"),
      p("rood", [0.37, 0.3, 0.5, 0.1, 0.63, 0.3]),
      c(0.5, 0.45, 0.075, "lichtblauw"),
    ],
  },
  {
    id: "kat", emoji: "🐱", naam: naam("kat"),
    vormen: [
      p("oranje", [0.16, 0.45, 0.2, 0.08, 0.46, 0.3]),
      p("oranje", [0.84, 0.45, 0.8, 0.08, 0.54, 0.3]),
      p("roze", [0.22, 0.38, 0.24, 0.17, 0.39, 0.3]),
      p("roze", [0.78, 0.38, 0.76, 0.17, 0.61, 0.3]),
      e(0.5, 0.56, 0.37, 0.31, "oranje"),
      e(0.5, 0.69, 0.16, 0.11, "creme"),
      c(0.36, 0.5, 0.065, "groen"),
      c(0.64, 0.5, 0.065, "groen"),
      c(0.36, 0.5, 0.025, "zwart", { stip: true }),
      c(0.64, 0.5, 0.025, "zwart", { stip: true }),
      p("roze", [0.45, 0.62, 0.55, 0.62, 0.5, 0.67], { stip: true }),
    ],
  },
  {
    id: "bloem", emoji: "🌸", naam: naam("bloem"),
    vormen: [
      r(0.47, 0.45, 0.06, 0.5, "groen"),
      e(0.36, 0.76, 0.12, 0.055, "groen"),
      e(0.64, 0.68, 0.12, 0.055, "groen"),
      ...[0, 1, 2, 3, 4, 5].map((i) => c(0.5 + 0.17 * Math.cos((i * Math.PI) / 3), 0.34 + 0.17 * Math.sin((i * Math.PI) / 3), 0.12, "roze")),
      c(0.5, 0.34, 0.1, "geel"),
    ],
  },
  {
    id: "ijsje", emoji: "🍦", naam: naam("ijsje"),
    vormen: [
      p("lichtbruin", [0.3, 0.52, 0.7, 0.52, 0.5, 0.96]),
      c(0.5, 0.45, 0.21, "roze"),
      c(0.5, 0.26, 0.16, "creme"),
      c(0.5, 0.09, 0.055, "rood"),
    ],
  },
  {
    id: "schildpad", emoji: "🐢", naam: naam("schildpad"),
    vormen: [
      p("groen", [0.14, 0.58, 0.04, 0.64, 0.16, 0.66]),
      e(0.3, 0.7, 0.07, 0.11, "groen"),
      e(0.66, 0.7, 0.07, 0.11, "groen"),
      c(0.84, 0.52, 0.11, "groen"),
      e(0.48, 0.6, 0.34, 0.3, "donkergroen", { boven: true }),
      c(0.38, 0.47, 0.07, "lichtgroen"),
      c(0.58, 0.47, 0.07, "lichtgroen"),
      c(0.48, 0.38, 0.06, "lichtgroen"),
      r(0.13, 0.59, 0.7, 0.06, "geel"),
      c(0.88, 0.49, 0.025, "zwart", { stip: true }),
    ],
  },
  {
    id: "regenboog", emoji: "🌈", naam: naam("regenboog"), achtergrond: "lichtblauw", binnenlijnen: false,
    vormen: [
      c(0.5, 0.86, 0.46, "rood"),
      c(0.5, 0.86, 0.4, "oranje"),
      c(0.5, 0.86, 0.34, "geel"),
      c(0.5, 0.86, 0.28, "groen"),
      c(0.5, 0.86, 0.22, "blauw"),
      c(0.5, 0.86, 0.16, "lichtblauw", { geenRand: true }),
      r(0, 0.86, 1, 0.14, "groen", { geenRand: true }),
      c(0.12, 0.84, 0.1, "wit"),
      c(0.25, 0.8, 0.12, "wit"),
      c(0.75, 0.8, 0.12, "wit"),
      c(0.88, 0.84, 0.1, "wit"),
    ],
  },
  {
    id: "boot", emoji: "⛵", naam: naam("boot"), achtergrond: "lichtblauw",
    vormen: [
      c(0.15, 0.15, 0.08, "geel", { geenRand: true }),
      r(0, 0.74, 1, 0.26, "blauw", { geenRand: true }),
      r(0.48, 0.14, 0.04, 0.5, "bruin"),
      p("wit", [0.54, 0.16, 0.54, 0.58, 0.84, 0.58]),
      p("rood", [0.46, 0.26, 0.46, 0.58, 0.22, 0.58]),
      p("bruin", [0.12, 0.62, 0.88, 0.62, 0.74, 0.8, 0.26, 0.8]),
    ],
  },
  {
    id: "uil", emoji: "🦉", naam: naam("uil"),
    vormen: [
      p("bruin", [0.22, 0.32, 0.26, 0.1, 0.42, 0.26]),
      p("bruin", [0.78, 0.32, 0.74, 0.1, 0.58, 0.26]),
      e(0.5, 0.57, 0.31, 0.37, "bruin"),
      e(0.5, 0.7, 0.18, 0.2, "lichtbruin"),
      c(0.37, 0.4, 0.11, "wit"),
      c(0.63, 0.4, 0.11, "wit"),
      c(0.38, 0.41, 0.045, "zwart", { stip: true }),
      c(0.62, 0.41, 0.045, "zwart", { stip: true }),
      p("oranje", [0.45, 0.5, 0.55, 0.5, 0.5, 0.59], { stip: true }),
      e(0.41, 0.95, 0.07, 0.035, "oranje"),
      e(0.59, 0.95, 0.07, 0.035, "oranje"),
    ],
  },
  {
    id: "vlinder", emoji: "🦋", naam: naam("vlinder"),
    vormen: [
      c(0.29, 0.34, 0.21, "paars"),
      c(0.71, 0.34, 0.21, "paars"),
      c(0.33, 0.69, 0.15, "roze"),
      c(0.67, 0.69, 0.15, "roze"),
      c(0.26, 0.32, 0.075, "geel"),
      c(0.74, 0.32, 0.075, "geel"),
      e(0.5, 0.52, 0.055, 0.32, "bruin"),
    ],
  },
  {
    id: "taart", emoji: "🎂", naam: naam("taart"),
    vormen: [
      e(0.5, 0.88, 0.44, 0.06, "grijs"),
      r(0.17, 0.5, 0.66, 0.38, "lichtbruin"),
      r(0.17, 0.47, 0.66, 0.11, "roze"),
      ...[0.27, 0.43, 0.59, 0.74].map((x) => c(x, 0.58, 0.045, "roze")),
      r(0.46, 0.28, 0.08, 0.2, "blauw"),
      e(0.5, 0.22, 0.045, 0.065, "geel"),
    ],
  },
  {
    id: "auto", emoji: "🚗", naam: naam("auto"),
    vormen: [
      r(0, 0.84, 1, 0.16, "grijs", { geenRand: true }),
      p("rood", [0.24, 0.52, 0.33, 0.3, 0.66, 0.3, 0.77, 0.52]),
      r(0.08, 0.5, 0.84, 0.22, "rood"),
      p("lichtblauw", [0.3, 0.5, 0.37, 0.35, 0.48, 0.35, 0.48, 0.5]),
      p("lichtblauw", [0.53, 0.5, 0.53, 0.35, 0.63, 0.35, 0.71, 0.5]),
      c(0.28, 0.73, 0.11, "zwart"),
      c(0.72, 0.73, 0.11, "zwart"),
      c(0.28, 0.73, 0.045, "grijs"),
      c(0.72, 0.73, 0.045, "grijs"),
      c(0.89, 0.56, 0.03, "geel", { stip: true }),
    ],
  },
];

// ---------- Van vormen naar pixels ----------

function binnen(v: Vorm, x: number, y: number): boolean {
  switch (v.t) {
    case "c": return (x - v.x) ** 2 + (y - v.y) ** 2 <= v.r ** 2;
    case "e": return (!v.boven || y <= v.y) && ((x - v.x) / v.rx) ** 2 + ((y - v.y) / v.ry) ** 2 <= 1;
    case "r": return x >= v.x && x <= v.x + v.w && y >= v.y && y <= v.y + v.h;
    case "p": {
      let in_ = false;
      const q = v.p;
      for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) {
        const [xi, yi, xj, yj] = [q[i], q[i + 1], q[j], q[j + 1]];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) in_ = !in_;
      }
      return in_;
    }
  }
}

function midden(v: Vorm): [number, number] {
  if (v.t === "r") return [v.x + v.w / 2, v.y + v.h / 2];
  if (v.t === "p") {
    let sx = 0, sy = 0;
    for (let i = 0; i < v.p.length; i += 2) { sx += v.p[i]; sy += v.p[i + 1]; }
    return [sx / (v.p.length / 2), sy / (v.p.length / 2)];
  }
  return [v.x, v.y];
}

export function donkerder(hex: string, f = 0.78): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return "#" + ch.map((v) => v.toString(16).padStart(2, "0")).join("");
}

// Een kleurplaat: per vakje welke kleur (index in kleuren), of -1 = al ingekleurd (rand) / -2 = leeg.
export interface Kleurplaat {
  n: number;
  vakjes: number[]; // index in kleuren, -1 = rand (zwart, staat er al), -2 = leeg wit vakje
  kleuren: { hex: string; naam: { nl: string; es: string; en: string; [taal: string]: string } }[];
}

export const RAND = -1;
export const LEEG = -2;

// Maakt van een plaatje een kleurplaat van n bij n vakjes. Met rand: zwarte lijntjes om de vormen.
// Met schaduw: rechtsonder in elke vorm een donkerder tint (meer kleuren, meer uitdaging).
export function maakKleurplaat(pl: Plaatje, n: number, opties: { rand: boolean; schaduw: boolean }): Kleurplaat {
  const vorm = new Array<number>(n * n).fill(-1);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const px = (x + 0.5) / n, py = (y + 0.5) / n;
    for (let i = pl.vormen.length - 1; i >= 0; i--) if (binnen(pl.vormen[i], px, py)) { vorm[y * n + x] = i; break; }
  }
  // Kleine stipjes (ogen) altijd minstens één vakje, ook op een klein raster.
  pl.vormen.forEach((v, i) => {
    if (!v.stip) return;
    const [mx, my] = midden(v);
    const x = Math.min(n - 1, Math.floor(mx * n)), y = Math.min(n - 1, Math.floor(my * n));
    vorm[y * n + x] = i;
  });

  const objectMetRand = (t: number) => t >= 0 && !pl.vormen[t].geenRand;
  const buren = (i: number) => {
    const x = i % n, y = Math.floor(i / n);
    return [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => [x + dx, y + dy])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < n && ny < n)
      .map(([nx, ny]) => ny * n + nx);
  };
  // Buitenrand: het lege vakje (of een achtergrondvorm) naast een vorm wordt zwart, zodat de vorm zelf heel blijft.
  // Binnenlijnen (alleen op grote rasters): tussen twee vormen met een andere kleur, op de bovenste vorm.
  const binnen_ = opties.rand && n >= 24 && pl.binnenlijnen !== false;
  const isRand = (i: number): boolean => {
    const s = vorm[i];
    if (s < 0 || pl.vormen[s].geenRand) return buren(i).some((b) => objectMetRand(vorm[b]));
    if (!binnen_) return false;
    const v = pl.vormen[s];
    if (v.stip) return false;
    return buren(i).some((b) => {
      const t = vorm[b];
      return t >= 0 && t < s && !pl.vormen[t].geenRand && !pl.vormen[t].stip && pl.vormen[t].k !== v.k;
    });
  };

  const kleuren: Kleurplaat["kleuren"] = [];
  const index = new Map<string, number>();
  const kleurIndex = (hex: string, naam: Kleurplaat["kleuren"][number]["naam"]) => {
    if (!index.has(hex)) { index.set(hex, kleuren.length); kleuren.push({ hex, naam }); }
    return index.get(hex)!;
  };
  const stap = Math.max(1, Math.round(n / 14)) / n;
  const vakjes = vorm.map((s, i) => {
    if (opties.rand && isRand(i)) return RAND;
    if (s < 0) {
      if (!pl.achtergrond) return LEEG;
      const k = KLEUREN[pl.achtergrond];
      return kleurIndex(k.hex, k);
    }
    const v = pl.vormen[s];
    const k = KLEUREN[v.k];
    if (opties.schaduw && !v.stip && !v.geenRand) {
      const x = i % n, y = Math.floor(i / n);
      const sx = (x + 0.5) / n + stap, sy = (y + 0.5) / n + stap;
      if (!binnen(v, sx, sy)) {
        return kleurIndex(donkerder(k.hex), donkerNaam(k));
      }
    }
    return kleurIndex(k.hex, k);
  });
  return sorteer({ n, vakjes, kleuren });
}

// Nummer 1 is de kleur die het vaakst voorkomt.
export function sorteer(kp: Kleurplaat): Kleurplaat {
  const tel = kp.kleuren.map(() => 0);
  kp.vakjes.forEach((v) => { if (v >= 0) tel[v]++; });
  const volgorde = kp.kleuren.map((_, i) => i).filter((i) => tel[i] > 0).sort((a, b) => tel[b] - tel[a]);
  const nieuw = new Map(volgorde.map((oud, i) => [oud, i]));
  return {
    n: kp.n,
    kleuren: volgorde.map((i) => kp.kleuren[i]),
    vakjes: kp.vakjes.map((v) => (v >= 0 ? nieuw.get(v)! : v)),
  };
}
