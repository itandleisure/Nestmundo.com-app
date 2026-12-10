// Vier in het Nest: om de beurt laat je een eitje in een rek vallen. Wie er als eerste genoeg op een rij heeft
// (recht, schuin of omhoog), wint. Eigen spel van Nestmundo met eigen naam en ontwerp.
// 3-5 jaar: klein rek en 3 op een rij. 6-7: iets groter, 4 op een rij. 8-12: het grote rek.
import { ander, kies, SpelFout, type Groep, type Niveau, type Speler, type SpelRegels, type Uitslag } from "./types.ts";

export interface VierStaat {
  kol: number;
  rij: number;
  nodig: number;
  bord: number[]; // index = rij * kol + kolom, rij 0 is boven; -1 = leeg, anders speler 0 of 1
  beurt: Speler;
  klaar: boolean;
  winnaar: Speler | null;
  lijn: number[]; // de vakjes van de winnende rij
  laatste: number; // vakje van de laatste zet (-1 = nog geen)
}
export interface VierZet { kolom: number }

const MATEN: Record<Groep, [number, number, number]> = {
  "3-5": [5, 4, 3],
  "6-7": [6, 5, 4],
  "8-9": [7, 6, 4],
  "10-12": [7, 6, 4],
};

export function vrijeRij(s: VierStaat, kolom: number): number {
  for (let r = s.rij - 1; r >= 0; r--) if (s.bord[r * s.kol + kolom] === -1) return r;
  return -1;
}

function lijnVan(s: VierStaat, bord: number[], idx: number): number[] {
  const wie = bord[idx];
  const r0 = Math.floor(idx / s.kol), c0 = idx % s.kol;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const cellen = [idx];
    for (const richting of [1, -1]) {
      let r = r0 + dr * richting, c = c0 + dc * richting;
      while (r >= 0 && r < s.rij && c >= 0 && c < s.kol && bord[r * s.kol + c] === wie) {
        cellen.push(r * s.kol + c);
        r += dr * richting; c += dc * richting;
      }
    }
    if (cellen.length >= s.nodig) return cellen;
  }
  return [];
}

function doe(s: VierStaat, wie: Speler, kolom: number): VierStaat {
  const r = vrijeRij(s, kolom);
  const idx = r * s.kol + kolom;
  const bord = [...s.bord];
  bord[idx] = wie;
  const lijn = lijnVan(s, bord, idx);
  if (lijn.length) return { ...s, bord, klaar: true, winnaar: wie, lijn, laatste: idx };
  if (!bord.includes(-1)) return { ...s, bord, klaar: true, winnaar: null, lijn: [], laatste: idx };
  return { ...s, bord, beurt: ander(wie), laatste: idx };
}

const vrijeKolommen = (s: VierStaat) => Array.from({ length: s.kol }, (_, c) => c).filter((c) => vrijeRij(s, c) >= 0);

// Hoe goed staat deze speler? Telt stukjes van rijen waar nog alleen eigen eitjes in liggen.
function waarde(s: VierStaat, wie: Speler): number {
  let score = 0;
  const midden = Math.floor(s.kol / 2);
  for (let r = 0; r < s.rij; r++) if (s.bord[r * s.kol + midden] === wie) score += 3;
  for (let r = 0; r < s.rij; r++) for (let c = 0; c < s.kol; c++) {
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const er = r + dr * (s.nodig - 1), ec = c + dc * (s.nodig - 1);
      if (er < 0 || er >= s.rij || ec < 0 || ec >= s.kol) continue;
      let mijn = 0, zijn = 0;
      for (let k = 0; k < s.nodig; k++) {
        const v = s.bord[(r + dr * k) * s.kol + (c + dc * k)];
        if (v === wie) mijn++; else if (v !== -1) zijn++;
      }
      if (zijn === 0) score += [0, 1, 5, 50, 1000][mijn] ?? 1000;
      if (mijn === 0) score -= [0, 1, 6, 60, 1000][zijn] ?? 1000;
    }
  }
  return score;
}

function negamax(s: VierStaat, diepte: number, a: number, b: number, wie: Speler): number {
  if (s.klaar) return s.winnaar === null ? 0 : s.winnaar === wie ? 100000 + diepte : -100000 - diepte;
  if (diepte === 0) return waarde(s, wie);
  let beste = -Infinity;
  const midden = (s.kol - 1) / 2;
  const kols = vrijeKolommen(s).sort((x, y) => Math.abs(x - midden) - Math.abs(y - midden));
  for (const c of kols) {
    const v = -negamax(doe(s, wie, c), diepte - 1, -b, -a, ander(wie));
    if (v > beste) beste = v;
    if (v > a) a = v;
    if (a >= b) break;
  }
  return beste;
}

export const VIER: SpelRegels<VierStaat, VierZet> = {
  id: "vier",
  nieuw(groep) {
    const [kol, rij, nodig] = MATEN[groep];
    return { kol, rij, nodig, bord: Array(kol * rij).fill(-1), beurt: 0, klaar: false, winnaar: null, lijn: [], laatste: -1 };
  },
  zet(s, wie, z) {
    if (s.klaar) throw new SpelFout("Het spel is al klaar.");
    if (s.beurt !== wie) throw new SpelFout("Je bent niet aan de beurt.");
    const kolom = Number(z?.kolom);
    if (!Number.isInteger(kolom) || kolom < 0 || kolom >= s.kol) throw new SpelFout("Dat rijtje bestaat niet.");
    if (vrijeRij(s, kolom) < 0) throw new SpelFout("Dat rijtje is vol.");
    return doe(s, wie, kolom);
  },
  beurt: (s) => s.beurt,
  uitslag: (s): Uitslag => ({ klaar: s.klaar, winnaar: s.winnaar }),
  zicht: (s) => s,
  computer(s, wie, niveau) {
    const kols = vrijeKolommen(s);
    // Kan ik winnen? Dan doen.
    for (const c of kols) if (doe(s, wie, c).winnaar === wie) return { kolom: c };
    // De ander tegenhouden (een makkelijke vogel ziet het niet altijd).
    if (niveau !== "makkelijk" || Math.random() < 0.5) {
      for (const c of kols) if (doe(s, ander(wie), c).winnaar === ander(wie)) return { kolom: c };
    }
    if (niveau === "makkelijk") return { kolom: kies(kols) };
    const diepte = niveau === "slim" ? 5 : 2;
    let beste = -Infinity, keuzes: number[] = [];
    for (const c of kols) {
      const v = -negamax(doe(s, wie, c), diepte - 1, -Infinity, Infinity, ander(wie)) + Math.random() * (niveau === "slim" ? 1 : 30);
      if (v > beste) { beste = v; keuzes = [c]; } else if (v === beste) keuzes.push(c);
    }
    return { kolom: kies(keuzes) };
  },
};
