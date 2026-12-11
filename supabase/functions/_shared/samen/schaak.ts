// Koningsjacht: schaken in een kindvriendelijke versie. Alle stukken lopen zoals bij schaken, maar je wint door de
// koning van de ander te pakken (geen schaak en schaakmat uitrekenen). Een pion die de overkant haalt wordt een
// koningin. Geen rokade en geen en passant, zodat de regels goed te volgen zijn. Eigen naam en ontwerp van Nestmundo.
// Vanaf 6 jaar. Speler 0 (onder) begint, zoals wit.
import { ander, kies, SpelFout, type Niveau, type Speler, type SpelRegels } from "./types.ts";

export type Stuk = "K" | "D" | "T" | "L" | "P" | "p"; // koning, dame, toren, loper, paard, pion
export interface SchaakStaat {
  bord: string[];        // 64 vakjes: "" of speler + stuk, bijv. "0K" of "1p"
  beurt: Speler;
  stil: number;          // zetten zonder slaan of pionzet (bij 80 gelijkspel)
  klaar: boolean;
  winnaar: Speler | null;
  laatste: [number, number] | null;
  geslagen: [string[], string[]]; // wat elke speler heeft gepakt
}
export interface SchaakZet { van: number; naar: number }

const START = ["T", "P", "L", "D", "K", "L", "P", "T"];
const WAARDE: Record<string, number> = { K: 100, D: 9, T: 5, L: 3, P: 3, p: 1 };
const wieVan = (v: string) => (v ? (Number(v[0]) as Speler) : -1);

export function schaakZetten(s: SchaakStaat, vak?: number): SchaakZet[] {
  if (s.klaar) return [];
  const uit: SchaakZet[] = [];
  const wie = s.beurt;
  const binnen = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;
  for (let i = 0; i < 64; i++) {
    if (vak !== undefined && i !== vak) continue;
    const v = s.bord[i];
    if (wieVan(v) !== wie) continue;
    const stuk = v[1], r0 = Math.floor(i / 8), c0 = i % 8;
    const probeer = (r: number, c: number, magSlaan = true, magLeeg = true) => {
      if (!binnen(r, c)) return false;
      const d = s.bord[r * 8 + c];
      if (!d) { if (magLeeg) uit.push({ van: i, naar: r * 8 + c }); return true; }
      if (magSlaan && wieVan(d) !== wie) uit.push({ van: i, naar: r * 8 + c });
      return false;
    };
    const lijn = (richtingen: number[][]) => {
      for (const [dr, dc] of richtingen) { let r = r0 + dr, c = c0 + dc; while (probeer(r, c)) { r += dr; c += dc; } }
    };
    const recht = [[1, 0], [-1, 0], [0, 1], [0, -1]], schuin = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    if (stuk === "T") lijn(recht);
    else if (stuk === "L") lijn(schuin);
    else if (stuk === "D") lijn([...recht, ...schuin]);
    else if (stuk === "K") for (const [dr, dc] of [...recht, ...schuin]) probeer(r0 + dr, c0 + dc);
    else if (stuk === "P") for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) probeer(r0 + dr, c0 + dc);
    else if (stuk === "p") {
      const dr = wie === 0 ? -1 : 1, startRij = wie === 0 ? 6 : 1;
      if (probeer(r0 + dr, c0, false, true) && r0 === startRij) probeer(r0 + 2 * dr, c0, false, true);
      for (const dc of [-1, 1]) probeer(r0 + dr, c0 + dc, true, false);
    }
  }
  return uit;
}

function doe(s: SchaakStaat, z: SchaakZet): SchaakStaat {
  const bord = [...s.bord];
  const wie = s.beurt;
  const pak = bord[z.naar];
  let stuk = bord[z.van];
  const rij = Math.floor(z.naar / 8);
  if (stuk[1] === "p" && (rij === 0 || rij === 7)) stuk = `${wie}D`;
  bord[z.naar] = stuk; bord[z.van] = "";
  const geslagen: [string[], string[]] = [[...s.geslagen[0]], [...s.geslagen[1]]];
  if (pak) geslagen[wie].push(pak[1]);
  const stil = pak || s.bord[z.van][1] === "p" ? 0 : s.stil + 1;
  const n: SchaakStaat = { ...s, bord, beurt: ander(wie), stil, laatste: [z.van, z.naar], geslagen };
  if (pak && pak[1] === "K") return { ...n, klaar: true, winnaar: wie };
  const over = bord.filter(Boolean);
  if (stil >= 80 || over.length === 2) return { ...n, klaar: true, winnaar: null };
  if (schaakZetten(n).length === 0) return { ...n, klaar: true, winnaar: null };
  return n;
}

export const SCHAAK: SpelRegels<SchaakStaat, SchaakZet> = {
  id: "schaak",
  nieuw() {
    const bord = Array(64).fill("");
    START.forEach((st, c) => { bord[c] = `1${st}`; bord[56 + c] = `0${st}`; bord[8 + c] = "1p"; bord[48 + c] = "0p"; });
    return { bord, beurt: 0, stil: 0, klaar: false, winnaar: null, laatste: null, geslagen: [[], []] };
  },
  zet(s, wie, z) {
    if (s.klaar) throw new SpelFout("Het spel is al klaar.");
    if (s.beurt !== wie) throw new SpelFout("Je bent niet aan de beurt.");
    const ok = schaakZetten(s, Number(z?.van)).find((x) => x.naar === Number(z?.naar));
    if (!ok) throw new SpelFout("Zo mag dat stuk niet lopen.");
    return doe(s, ok);
  },
  beurt: (s) => s.beurt,
  uitslag: (s) => ({ klaar: s.klaar, winnaar: s.winnaar }),
  zicht: (s) => s,
  computer(s, _wie, niveau: Niveau) {
    const zetten = schaakZetten(s);
    if (niveau === "makkelijk") return kies(zetten);
    let beste = -1, keuzes: SchaakZet[] = [];
    for (const z of zetten) {
      const w = s.bord[z.naar] ? WAARDE[s.bord[z.naar][1]] : 0;
      if (w > beste) { beste = w; keuzes = [z]; } else if (w === beste) keuzes.push(z);
    }
    return kies(keuzes);
  },
};
