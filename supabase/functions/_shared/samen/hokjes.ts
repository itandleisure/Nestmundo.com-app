// Hokjespik: om de beurt trek je één streepje tussen twee stippen. Maak je een hokje dicht, dan is het
// van jou en mag je nog een keer. Wie de meeste hokjes heeft, wint. Eigen naam en ontwerp van Nestmundo.
import { ander, kies, SpelFout, type Groep, type Niveau, type Speler, type SpelRegels } from "./types.ts";

export interface HokjesStaat {
  b: number; // hokjes in de breedte
  h: number; // hokjes in de hoogte
  hor: number[]; // liggende streepjes: index r * b + c, r = 0..h; -1 = nog niet getrokken, anders speler
  ver: number[]; // staande streepjes: index r * (b + 1) + c, r = 0..h-1
  hok: number[]; // eigenaar per hokje, index r * b + c; -1 = nog van niemand
  beurt: Speler;
  score: [number, number];
  klaar: boolean;
  winnaar: Speler | null;
  laatste: HokjesZet | null;
}
export interface HokjesZet { soort: "h" | "v"; i: number }

const MAAT: Record<Groep, [number, number]> = { "3-5": [3, 3], "6-7": [4, 4], "8-9": [5, 5], "10-12": [6, 6] };

export function zijden(s: HokjesStaat, r: number, c: number): number {
  return [s.hor[r * s.b + c], s.hor[(r + 1) * s.b + c], s.ver[r * (s.b + 1) + c], s.ver[r * (s.b + 1) + c + 1]]
    .filter((v) => v !== -1).length;
}

// Hokjes die aan dit streepje grenzen.
function buren(s: HokjesStaat, z: HokjesZet): [number, number][] {
  const uit: [number, number][] = [];
  if (z.soort === "h") {
    const r = Math.floor(z.i / s.b), c = z.i % s.b;
    if (r > 0) uit.push([r - 1, c]);
    if (r < s.h) uit.push([r, c]);
  } else {
    const r = Math.floor(z.i / (s.b + 1)), c = z.i % (s.b + 1);
    if (c > 0) uit.push([r, c - 1]);
    if (c < s.b) uit.push([r, c]);
  }
  return uit;
}

function doe(s: HokjesStaat, wie: Speler, z: HokjesZet): HokjesStaat {
  const n: HokjesStaat = { ...s, hor: [...s.hor], ver: [...s.ver], hok: [...s.hok], score: [...s.score] as [number, number], laatste: z };
  (z.soort === "h" ? n.hor : n.ver)[z.i] = wie;
  let dicht = 0;
  for (const [r, c] of buren(n, z)) {
    if (n.hok[r * n.b + c] === -1 && zijden(n, r, c) === 4) { n.hok[r * n.b + c] = wie; n.score[wie]++; dicht++; }
  }
  if (!n.hok.includes(-1)) {
    n.klaar = true;
    n.winnaar = n.score[0] === n.score[1] ? null : n.score[0] > n.score[1] ? 0 : 1;
  } else if (!dicht) n.beurt = ander(wie);
  return n;
}

export function vrijeStreepjes(s: HokjesStaat): HokjesZet[] {
  const uit: HokjesZet[] = [];
  s.hor.forEach((v, i) => { if (v === -1) uit.push({ soort: "h", i }); });
  s.ver.forEach((v, i) => { if (v === -1) uit.push({ soort: "v", i }); });
  return uit;
}

const maaktDicht = (s: HokjesStaat, z: HokjesZet) => buren(s, z).some(([r, c]) => zijden(s, r, c) === 3);
const geeftWeg = (s: HokjesStaat, z: HokjesZet) => buren(s, z).some(([r, c]) => zijden(s, r, c) === 2);

// Hoeveel hokjes kan de ander achter elkaar pakken als ik dit streepje trek?
function verlies(s: HokjesStaat, wie: Speler, z: HokjesZet): number {
  let t = doe({ ...s, beurt: wie }, wie, z);
  const tegen = ander(wie);
  let aantal = 0;
  for (;;) {
    const pak = vrijeStreepjes(t).find((x) => maaktDicht(t, x));
    if (!pak) return aantal;
    const voor = t.score[tegen];
    t = doe({ ...t, beurt: tegen }, tegen, pak);
    aantal += t.score[tegen] - voor;
  }
}

export const HOKJES: SpelRegels<HokjesStaat, HokjesZet> = {
  id: "hokjes",
  nieuw(groep) {
    const [b, h] = MAAT[groep];
    return {
      b, h, hor: Array((h + 1) * b).fill(-1), ver: Array(h * (b + 1)).fill(-1), hok: Array(b * h).fill(-1),
      beurt: 0, score: [0, 0], klaar: false, winnaar: null, laatste: null,
    };
  },
  zet(s, wie, z) {
    if (s.klaar) throw new SpelFout("Het spel is al klaar.");
    if (s.beurt !== wie) throw new SpelFout("Je bent niet aan de beurt.");
    const soort = z?.soort, i = Number(z?.i);
    const lijst = soort === "h" ? s.hor : soort === "v" ? s.ver : null;
    if (!lijst || !Number.isInteger(i) || i < 0 || i >= lijst.length) throw new SpelFout("Dat streepje bestaat niet.");
    if (lijst[i] !== -1) throw new SpelFout("Dat streepje is er al.");
    return doe(s, wie, { soort, i });
  },
  beurt: (s) => s.beurt,
  uitslag: (s) => ({ klaar: s.klaar, winnaar: s.winnaar }),
  zicht: (s) => s,
  computer(s, wie, niveau: Niveau) {
    const vrij = vrijeStreepjes(s);
    const pak = vrij.filter((z) => maaktDicht(s, z));
    if (pak.length && (niveau !== "makkelijk" || Math.random() < 0.7)) return kies(pak);
    const veilig = vrij.filter((z) => !maaktDicht(s, z) && !geeftWeg(s, z));
    if (veilig.length && (niveau !== "makkelijk" || Math.random() < 0.5)) return kies(veilig);
    if (niveau === "slim") {
      let minst = Infinity, keuzes: HokjesZet[] = [];
      for (const z of vrij) {
        const v = verlies(s, wie, z);
        if (v < minst) { minst = v; keuzes = [z]; } else if (v === minst) keuzes.push(z);
      }
      return kies(keuzes);
    }
    return kies(vrij);
  },
};
