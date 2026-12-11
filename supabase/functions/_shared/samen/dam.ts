// Dam in het Nest: dammen met eitjes. Schuif schuin vooruit, spring over een eitje van de ander om het te pakken.
// Haal je de overkant, dan krijg je een kroontje (een dam). Wie niets meer kan of heeft, verliest.
// Eigen naam en ontwerp van Nestmundo; de spelregels lopen op met de leeftijd:
// 3-5: bord van 6 bij 6, slaan mag maar hoeft niet, alleen vooruit slaan, dam zet één stapje.
// 6-7: bord van 8 bij 8, verder hetzelfde.
// 8-9: slaan moet, ook achteruit slaan.  10-12: bovendien de "vliegende" dam die ver kan schuiven.
import { ander, kies, SpelFout, type Groep, type Niveau, type Speler, type SpelRegels } from "./types.ts";

export interface DamStaat {
  n: number;
  bord: number[];        // -1 leeg, 0/1 eitje van speler 0/1, 2/3 dam van speler 0/1
  verplicht: boolean;    // slaan moet
  achteruit: boolean;    // gewone eitjes mogen ook achteruit slaan
  vliegend: boolean;     // een dam mag ver schuiven en van ver slaan
  beurt: Speler;
  verder: number;        // na slaan: met dit eitje moet je verder slaan (-1 = niet)
  stil: number;          // zetten zonder slaan (bij 60 is het gelijkspel)
  klaar: boolean;
  winnaar: Speler | null;
  laatste: [number, number] | null;
}
export interface DamZet { van: number; naar: number }
interface Stap { van: number; naar: number; slaat: number }

const OPZET: Record<Groep, { n: number; rijen: number; verplicht: boolean; achteruit: boolean; vliegend: boolean }> = {
  "3-5": { n: 6, rijen: 2, verplicht: false, achteruit: false, vliegend: false },
  "6-7": { n: 8, rijen: 3, verplicht: false, achteruit: false, vliegend: false },
  "8-9": { n: 8, rijen: 3, verplicht: true, achteruit: true, vliegend: false },
  "10-12": { n: 8, rijen: 3, verplicht: true, achteruit: true, vliegend: true },
};

const van = (v: number) => (v < 0 ? -1 : (v % 2) as Speler);
const isDam = (v: number) => v >= 2;
const RICHTINGEN = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

function stappenVan(s: DamStaat, i: number): Stap[] {
  const v = s.bord[i];
  if (v < 0) return [];
  const wie = van(v) as Speler;
  const r0 = Math.floor(i / s.n), c0 = i % s.n;
  const vooruit = wie === 0 ? -1 : 1;
  const binnen = (r: number, c: number) => r >= 0 && r < s.n && c >= 0 && c < s.n;
  const uit: Stap[] = [];
  for (const [dr, dc] of RICHTINGEN) {
    if (isDam(v) && s.vliegend) {
      let r = r0 + dr, c = c0 + dc;
      while (binnen(r, c) && s.bord[r * s.n + c] === -1) { uit.push({ van: i, naar: r * s.n + c, slaat: -1 }); r += dr; c += dc; }
      if (binnen(r, c) && van(s.bord[r * s.n + c]) === ander(wie)) {
        const geslagen = r * s.n + c;
        r += dr; c += dc;
        while (binnen(r, c) && s.bord[r * s.n + c] === -1) { uit.push({ van: i, naar: r * s.n + c, slaat: geslagen }); r += dr; c += dc; }
      }
      continue;
    }
    const r1 = r0 + dr, c1 = c0 + dc;
    if (!binnen(r1, c1)) continue;
    const doel = r1 * s.n + c1;
    if (s.bord[doel] === -1) {
      if (isDam(v) || dr === vooruit) uit.push({ van: i, naar: doel, slaat: -1 });
    } else if (van(s.bord[doel]) === ander(wie) && (isDam(v) || dr === vooruit || s.achteruit)) {
      const r2 = r1 + dr, c2 = c1 + dc;
      if (binnen(r2, c2) && s.bord[r2 * s.n + c2] === -1) uit.push({ van: i, naar: r2 * s.n + c2, slaat: doel });
    }
  }
  return uit;
}

export function damZetten(s: DamStaat): Stap[] {
  if (s.klaar) return [];
  const stukken = s.verder >= 0 ? [s.verder] : s.bord.map((_, i) => i).filter((i) => van(s.bord[i]) === s.beurt);
  let alle = stukken.flatMap((i) => stappenVan(s, i));
  if (s.verder >= 0) return alle.filter((z) => z.slaat >= 0);
  if (s.verplicht && alle.some((z) => z.slaat >= 0)) alle = alle.filter((z) => z.slaat >= 0);
  return alle;
}

function doe(s: DamStaat, z: Stap): DamStaat {
  const bord = [...s.bord];
  const wie = van(bord[z.van]) as Speler;
  bord[z.naar] = bord[z.van];
  bord[z.van] = -1;
  if (z.slaat >= 0) bord[z.slaat] = -1;
  let n: DamStaat = { ...s, bord, verder: -1, stil: z.slaat >= 0 ? 0 : s.stil + 1, laatste: [z.van, z.naar] };
  // Kan hetzelfde eitje nog een keer slaan? Dan blijf je aan de beurt.
  if (z.slaat >= 0 && stappenVan(n, z.naar).some((x) => x.slaat >= 0)) return { ...n, verder: z.naar };
  // Overkant gehaald: een kroontje.
  const rij = Math.floor(z.naar / s.n);
  if (!isDam(bord[z.naar]) && ((wie === 0 && rij === 0) || (wie === 1 && rij === s.n - 1))) bord[z.naar] += 2;
  n = { ...n, bord, beurt: ander(wie) };
  if (damZetten(n).length === 0) return { ...n, klaar: true, winnaar: wie };
  if (n.stil >= 60) return { ...n, klaar: true, winnaar: null };
  return n;
}

export const DAM: SpelRegels<DamStaat, DamZet> = {
  id: "dam",
  nieuw(groep) {
    const o = OPZET[groep] ?? OPZET["6-7"];
    const bord = Array(o.n * o.n).fill(-1);
    for (let r = 0; r < o.n; r++) for (let c = 0; c < o.n; c++) {
      if ((r + c) % 2 === 0) continue;               // alleen op de donkere vakjes
      if (r < o.rijen) bord[r * o.n + c] = 1;
      else if (r >= o.n - o.rijen) bord[r * o.n + c] = 0;
    }
    return { n: o.n, bord, verplicht: o.verplicht, achteruit: o.achteruit, vliegend: o.vliegend, beurt: 0, verder: -1, stil: 0, klaar: false, winnaar: null, laatste: null };
  },
  zet(s, wie, z) {
    if (s.klaar) throw new SpelFout("Het spel is al klaar.");
    if (s.beurt !== wie) throw new SpelFout("Je bent niet aan de beurt.");
    const stap = damZetten(s).find((x) => x.van === Number(z?.van) && x.naar === Number(z?.naar));
    if (!stap) {
      if (s.verder >= 0) throw new SpelFout("Je moet verder springen met hetzelfde eitje.");
      throw new SpelFout(s.verplicht && damZetten(s).some((x) => x.slaat >= 0) ? "Je moet slaan!" : "Dat mag niet.");
    }
    return doe(s, stap);
  },
  beurt: (s) => s.beurt,
  uitslag: (s) => ({ klaar: s.klaar, winnaar: s.winnaar }),
  zicht: (s) => s,
  computer(s, _wie, niveau: Niveau) {
    const zetten = damZetten(s);
    const slaan = zetten.filter((z) => z.slaat >= 0);
    if (slaan.length && niveau !== "makkelijk") return kies(slaan);
    return kies(zetten);
  },
};
