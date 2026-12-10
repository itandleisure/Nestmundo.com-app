// Zeezoeker: allebei verstop je bootjes in je eigen zee. Om de beurt tik je op een vakje in de zee van de
// ander. Raak? Dan mag je nog een keer. Wie als eerste alle bootjes van de ander vindt, wint.
// Eigen naam en ontwerp van Nestmundo. De bootjes worden vanzelf neergelegd; met "Schudden" leg je ze
// opnieuw neer, zolang je nog niet geschoten hebt.
import { ander, kies, schud, SpelFout, type Groep, type Niveau, type Speler, type SpelRegels } from "./types.ts";

export interface ZeeStaat {
  n: number; // zee van n bij n vakjes
  maten: number[]; // lengtes van de bootjes
  boten: [number[][], number[][]]; // per speler: bootjes als lijst van vakjes (index r * n + c)
  schoten: [number[], number[]]; // per speler: waar hij in de zee van de ander heeft getikt
  raak: [number[], number[]]; // per speler: welke van die schoten raak waren
  beurt: Speler;
  klaar: boolean;
  winnaar: Speler | null;
  laatste: { wie: Speler; vak: number; raak: boolean; gezonken: boolean } | null;
}
export type ZeeZet = { vak: number } | { schud: true };

const OPZET: Record<Groep, [number, number[]]> = {
  "3-5": [5, [2, 2, 1]],
  "6-7": [6, [3, 2, 2]],
  "8-9": [8, [4, 3, 3, 2]],
  "10-12": [10, [5, 4, 3, 3, 2]],
};

export function legBoten(n: number, maten: number[]): number[][] {
  for (let poging = 0; poging < 200; poging++) {
    const ruimte = poging < 150; // eerst met water tussen de bootjes, anders mogen ze elkaar raken
    const bezet = new Set<number>();
    const boten: number[][] = [];
    let gelukt = true;
    for (const lengte of maten) {
      let boot: number[] | null = null;
      for (let p = 0; p < 100 && !boot; p++) {
        const liggend = Math.random() < 0.5;
        const r = Math.floor(Math.random() * (liggend ? n : n - lengte + 1));
        const c = Math.floor(Math.random() * (liggend ? n - lengte + 1 : n));
        const vakken = Array.from({ length: lengte }, (_, k) => (liggend ? r * n + c + k : (r + k) * n + c));
        if (vakken.every((v) => !bezet.has(v))) boot = vakken;
      }
      if (!boot) { gelukt = false; break; }
      boten.push(boot);
      for (const v of boot) {
        bezet.add(v);
        if (!ruimte) continue;
        const r = Math.floor(v / n), c = v % n;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && rr < n && cc >= 0 && cc < n) bezet.add(rr * n + cc);
        }
      }
    }
    if (gelukt) return boten;
  }
  throw new Error("bootjes passen niet");
}

export const gezonken = (boot: number[], raak: number[]) => boot.every((v) => raak.includes(v));

export const ZEE: SpelRegels<ZeeStaat, ZeeZet> = {
  id: "zee",
  nieuw(groep) {
    const [n, maten] = OPZET[groep];
    return {
      n, maten, boten: [legBoten(n, maten), legBoten(n, maten)], schoten: [[], []], raak: [[], []],
      beurt: 0, klaar: false, winnaar: null, laatste: null,
    };
  },
  zet(s, wie, z) {
    if (s.klaar) throw new SpelFout("Het spel is al klaar.");
    if (z && "schud" in z) {
      if (s.schoten[wie].length) throw new SpelFout("Je hebt al geschoten; de bootjes liggen vast.");
      const boten = [...s.boten] as ZeeStaat["boten"];
      boten[wie] = legBoten(s.n, s.maten);
      return { ...s, boten };
    }
    if (s.beurt !== wie) throw new SpelFout("Je bent niet aan de beurt.");
    const vak = Number((z as { vak: number })?.vak);
    if (!Number.isInteger(vak) || vak < 0 || vak >= s.n * s.n) throw new SpelFout("Dat vakje bestaat niet.");
    if (s.schoten[wie].includes(vak)) throw new SpelFout("Daar heb je al getikt.");
    const tegen = ander(wie);
    const schoten = [...s.schoten] as ZeeStaat["schoten"];
    const raakLijst = [...s.raak] as ZeeStaat["raak"];
    schoten[wie] = [...s.schoten[wie], vak];
    const boot = s.boten[tegen].find((b) => b.includes(vak));
    if (boot) raakLijst[wie] = [...s.raak[wie], vak];
    const zonk = !!boot && gezonken(boot, raakLijst[wie]);
    const alles = s.boten[tegen].every((b) => gezonken(b, raakLijst[wie]));
    return {
      ...s, schoten, raak: raakLijst,
      beurt: boot ? wie : tegen, // raak = nog een keer
      klaar: alles, winnaar: alles ? wie : null,
      laatste: { wie, vak, raak: !!boot, gezonken: zonk },
    };
  },
  beurt: (s) => s.beurt,
  uitslag: (s) => ({ klaar: s.klaar, winnaar: s.winnaar }),
  // De bootjes van de ander zie je pas als ze gezonken zijn (of als het spel klaar is).
  zicht(s, wie) {
    if (s.klaar) return s;
    const tegen = ander(wie);
    const boten = [...s.boten] as ZeeStaat["boten"];
    boten[tegen] = s.boten[tegen].filter((b) => gezonken(b, s.raak[wie]));
    return { ...s, boten };
  },
  computer(volledig, wie, niveau: Niveau) {
    const s = ZEE.zicht(volledig, wie);
    const n = s.n;
    const geschoten = new Set(s.schoten[wie]);
    const vrij = Array.from({ length: n * n }, (_, i) => i).filter((i) => !geschoten.has(i));
    // Raak, maar die boot is nog niet gezonken: zoek ernaast verder.
    const gezonkenVakken = new Set(s.boten[ander(wie)].flat());
    const open = s.raak[wie].filter((v) => !gezonkenVakken.has(v));
    const buren = (v: number) => {
      const r = Math.floor(v / n), c = v % n;
      return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]
        .filter(([rr, cc]) => rr >= 0 && rr < n && cc >= 0 && cc < n).map(([rr, cc]) => rr * n + cc).filter((x) => !geschoten.has(x));
    };
    if (open.length && (niveau !== "makkelijk" || Math.random() < 0.5)) {
      if (open.length >= 2 && niveau !== "makkelijk") {
        // Twee keer raak op een rij: ga in die richting verder.
        const liggend = open.every((v) => Math.floor(v / n) === Math.floor(open[0] / n));
        const staand = open.every((v) => v % n === open[0] % n);
        if (liggend || staand) {
          const sorted = [...open].sort((a, b) => a - b);
          const stap = liggend ? 1 : n;
          const kandidaten = [sorted[0] - stap, sorted[sorted.length - 1] + stap].filter((v) =>
            v >= 0 && v < n * n && !geschoten.has(v) && (!liggend || Math.floor(v / n) === Math.floor(sorted[0] / n)));
          if (kandidaten.length) return { vak: kies(kandidaten) };
        }
      }
      const naast = schud(open).flatMap(buren);
      if (naast.length) return { vak: kies(naast) };
    }
    if (niveau === "slim") {
      const kleinste = Math.min(...s.maten);
      const raster = vrij.filter((i) => (Math.floor(i / n) + (i % n)) % Math.max(2, kleinste) === 0);
      if (raster.length) return { vak: kies(raster) };
    }
    return { vak: kies(vrij) };
  },
};
