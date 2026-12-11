// Paartjes Samen: om de beurt draai je twee kaartjes om. Een paartje? Dan is het van jou en mag je nog een keer.
// Wie de meeste paartjes vindt, wint. Eigen naam en ontwerp van Nestmundo (plaatjes, geen tekst: ook voor kleuters).
// 3-5 jaar: 6 paartjes, 6-7: 8, 8-9: 10, 10-12: 12.
import { ander, kies, schud, SpelFout, type Groep, type Niveau, type Speler, type SpelRegels } from "./types.ts";

export interface PaarStaat {
  kaarten: string[];       // plaatje per kaartje; in zicht() "" voor een kaartje dat dicht ligt
  gevonden: number[];      // per kaartje: -1 = nog niet, anders speler 0 of 1
  open: number[];          // kaartjes die nu open liggen (1 tijdens een beurt, of 2 na een misser tot de volgende zet)
  mis: boolean;            // de twee open kaartjes waren geen paartje
  score: [number, number];
  beurt: Speler;
  klaar: boolean;
  winnaar: Speler | null;
  gezien: number[];        // kaartjes die al eens open hebben gelegen (voor de computer)
}
export interface PaarZet { kaart: number }

const PLAATJES = ["🐶", "🐱", "🐰", "🦊", "🐻", "🐼", "🐸", "🐵", "🦁", "🐯", "🐮", "🐷", "🐔", "🐧", "🐢", "🐟", "🦋", "🐝",
  "🍎", "🍌", "🍓", "🍉", "🌻", "🌳", "⭐", "🌙", "☀️", "🚗", "🚀", "⛵", "🎈", "⚽"];
const PAREN: Record<Groep, number> = { "3-5": 6, "6-7": 8, "8-9": 10, "10-12": 12 };

export const PAAR: SpelRegels<PaarStaat, PaarZet> = {
  id: "paar",
  nieuw(groep) {
    const n = PAREN[groep] ?? 8;
    const gekozen = schud(PLAATJES).slice(0, n);
    const kaarten = schud([...gekozen, ...gekozen]);
    return { kaarten, gevonden: kaarten.map(() => -1), open: [], mis: false, score: [0, 0], beurt: 0, klaar: false, winnaar: null, gezien: [] };
  },
  zet(s, wie, z) {
    if (s.klaar) throw new SpelFout("Het spel is al klaar.");
    if (s.beurt !== wie) throw new SpelFout("Je bent niet aan de beurt.");
    const k = Number(z?.kaart);
    // Na een misser liggen er nog twee kaartjes open: die gaan eerst weer dicht.
    const open = s.mis || s.open.length >= 2 ? [] : [...s.open];
    if (!Number.isInteger(k) || k < 0 || k >= s.kaarten.length || s.gevonden[k] !== -1 || open.includes(k)) {
      throw new SpelFout("Kies een ander kaartje.");
    }
    open.push(k);
    const gezien = s.gezien.includes(k) ? s.gezien : [...s.gezien, k];
    if (open.length === 1) return { ...s, open, mis: false, gezien };
    const [a, b] = open;
    if (s.kaarten[a] === s.kaarten[b]) {
      const gevonden = [...s.gevonden]; gevonden[a] = wie; gevonden[b] = wie;
      const score: [number, number] = [...s.score]; score[wie]++;
      const klaar = !gevonden.includes(-1);
      const winnaar = klaar ? (score[0] === score[1] ? null : score[0] > score[1] ? 0 : 1) : null;
      return { ...s, gevonden, score, open, mis: false, klaar, winnaar, gezien };
    }
    return { ...s, open, mis: true, beurt: ander(wie), gezien };
  },
  beurt: (s) => s.beurt,
  uitslag: (s) => ({ klaar: s.klaar, winnaar: s.winnaar }),
  // Dichte kaartjes zijn geheim: anders kun je in het antwoord van de server spieken.
  zicht: (s) => ({ ...s, kaarten: s.kaarten.map((p, i) => (s.gevonden[i] !== -1 || s.open.includes(i) ? p : "")) }),
  computer(s, _wie, niveau: Niveau) {
    const open = s.mis || s.open.length >= 2 ? [] : s.open;
    const dicht = s.kaarten.map((_, i) => i).filter((i) => s.gevonden[i] === -1 && !open.includes(i));
    const onthoud = niveau === "slim" ? 1 : niveau === "gewoon" ? 0.6 : 0.25;
    const bekend = s.gezien.filter((i) => s.gevonden[i] === -1 && Math.random() < onthoud);
    if (open.length === 1) {
      const paar = bekend.find((i) => i !== open[0] && s.kaarten[i] === s.kaarten[open[0]] && s.kaarten[i] !== "");
      return { kaart: paar ?? kies(dicht.filter((i) => i !== open[0])) };
    }
    return { kaart: kies(dicht) };
  },
};
