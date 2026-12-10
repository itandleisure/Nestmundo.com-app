// Drie op een Tak: om de beurt zet je een vogeltje op een tak in het 3 bij 3 vak. Drie op een rij wint.
// Voor de jongste kinderen; eigen naam en ontwerp van Nestmundo.
import { ander, kies, SpelFout, type Niveau, type Speler, type SpelRegels } from "./types.ts";

export interface DrieStaat {
  bord: number[]; // 9 vakjes, -1 = leeg
  beurt: Speler;
  klaar: boolean;
  winnaar: Speler | null;
  lijn: number[];
  laatste: number;
}
export interface DrieZet { vak: number }

const LIJNEN = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

function doe(s: DrieStaat, wie: Speler, vak: number): DrieStaat {
  const bord = [...s.bord];
  bord[vak] = wie;
  const lijn = LIJNEN.find((l) => l.every((i) => bord[i] === wie)) ?? [];
  if (lijn.length) return { ...s, bord, klaar: true, winnaar: wie, lijn, laatste: vak };
  if (!bord.includes(-1)) return { ...s, bord, klaar: true, winnaar: null, lijn: [], laatste: vak };
  return { ...s, bord, beurt: ander(wie), laatste: vak };
}

function minimax(s: DrieStaat, wie: Speler): number {
  if (s.klaar) return s.winnaar === null ? 0 : s.winnaar === wie ? 1 : -1;
  let beste = -2;
  for (let i = 0; i < 9; i++) if (s.bord[i] === -1) beste = Math.max(beste, -minimax(doe(s, s.beurt, i), ander(wie)));
  return beste;
}

export const DRIE: SpelRegels<DrieStaat, DrieZet> = {
  id: "drie",
  nieuw: () => ({ bord: Array(9).fill(-1), beurt: 0, klaar: false, winnaar: null, lijn: [], laatste: -1 }),
  zet(s, wie, z) {
    if (s.klaar) throw new SpelFout("Het spel is al klaar.");
    if (s.beurt !== wie) throw new SpelFout("Je bent niet aan de beurt.");
    const vak = Number(z?.vak);
    if (!Number.isInteger(vak) || vak < 0 || vak > 8 || s.bord[vak] !== -1) throw new SpelFout("Daar mag je niet.");
    return doe(s, wie, vak);
  },
  beurt: (s) => s.beurt,
  uitslag: (s) => ({ klaar: s.klaar, winnaar: s.winnaar }),
  zicht: (s) => s,
  computer(s, wie, niveau: Niveau) {
    const vrij = s.bord.map((v, i) => (v === -1 ? i : -1)).filter((i) => i >= 0);
    for (const i of vrij) if (doe(s, wie, i).winnaar === wie) return { vak: i };
    if (niveau !== "makkelijk" || Math.random() < 0.6) {
      for (const i of vrij) if (doe({ ...s, beurt: ander(wie) }, ander(wie), i).winnaar === ander(wie)) return { vak: i };
    }
    if (niveau === "slim") {
      let beste = -2, keuzes: number[] = [];
      for (const i of vrij) {
        const v = -minimax(doe(s, wie, i), ander(wie));
        if (v > beste) { beste = v; keuzes = [i]; } else if (v === beste) keuzes.push(i);
      }
      return { vak: kies(keuzes) };
    }
    if (niveau === "gewoon" && s.bord[4] === -1) return { vak: 4 };
    return { vak: kies(vrij) };
  },
};
