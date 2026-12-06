// Bouwt een kruiswoordrooster: woorden (of getallen) die elkaar kruisen, met de gewone regels:
// woorden raken elkaar alleen waar ze kruisen. Gebruikt door Kruiswoord en Cijferleggen.
import { schud } from "./Kader";

export interface Slot<T> { id: number; cells: number[]; dir: "H" | "V"; tekst: string; ref: T }
export interface Kruis<T> { w: number; h: number; slots: Slot<T>[]; letters: (string | null)[] }

// bedenk(patroon) geeft kandidaten die op het patroon passen (null = vrij vakje).
export function bouwKruis<T>(w: number, h: number, aantal: number, lengtes: number[],
  bedenk: (patroon: (string | null)[], gebruikt: Set<string>) => { tekst: string; ref: T }[]): Kruis<T> {
  let beste: Kruis<T> | null = null;
  for (let poging = 0; poging < 40; poging++) {
    const letters: (string | null)[] = new Array(w * h).fill(null);
    const richting: string[] = new Array(w * h).fill(""); // welke richtingen al door dit vakje lopen
    const slots: Slot<T>[] = [];
    const gebruikt = new Set<string>();

    const past = (cells: number[], dir: "H" | "V"): boolean => {
      const stap = dir === "H" ? 1 : w;
      const [eerste, laatste] = [cells[0], cells[cells.length - 1]];
      const voor = eerste - stap, na = laatste + stap;
      const zelfdeRij = (a: number, b: number) => dir === "V" || Math.floor(a / w) === Math.floor(b / w);
      if (voor >= 0 && zelfdeRij(voor, eerste) && letters[voor] !== null) return false;
      if (na < w * h && zelfdeRij(na, laatste) && letters[na] !== null) return false;
      for (const c of cells) {
        if (richting[c].includes(dir)) return false;
        if (letters[c] !== null) continue; // kruising
        const zij = dir === "H" ? [c - w, c + w] : [c % w > 0 ? c - 1 : -1, c % w < w - 1 ? c + 1 : -1];
        if (zij.some((z) => z >= 0 && z < w * h && letters[z] !== null)) return false;
      }
      return true;
    };
    const zet = (cells: number[], dir: "H" | "V", k: { tekst: string; ref: T }) => {
      cells.forEach((c, i) => { letters[c] = k.tekst[i]; richting[c] += dir; });
      slots.push({ id: slots.length, cells, dir, tekst: k.tekst, ref: k.ref });
      gebruikt.add(k.tekst);
    };

    // Eerste woord horizontaal ongeveer in het midden.
    const L0 = schud(lengtes.filter((l) => l <= w))[0];
    const r0 = Math.floor(h / 2) - (Math.random() < 0.5 ? 1 : 0), c0 = Math.floor(Math.random() * (w - L0 + 1));
    const cells0 = Array.from({ length: L0 }, (_, i) => r0 * w + c0 + i);
    const k0 = schud(bedenk(cells0.map(() => null), gebruikt))[0];
    if (!k0) continue;
    zet(cells0, "H", k0);

    let mislukt = 0;
    while (slots.length < aantal && mislukt < 300) {
      const s = slots[Math.floor(Math.random() * slots.length)];
      const kruis = s.cells[Math.floor(Math.random() * s.cells.length)];
      const dir = s.dir === "H" ? "V" : "H";
      const L = lengtes[Math.floor(Math.random() * lengtes.length)];
      const i = Math.floor(Math.random() * L);
      const r = Math.floor(kruis / w) - (dir === "V" ? i : 0), c = (kruis % w) - (dir === "H" ? i : 0);
      if (r < 0 || c < 0 || (dir === "H" && c + L > w) || (dir === "V" && r + L > h)) { mislukt++; continue; }
      const cells = Array.from({ length: L }, (_, j) => (dir === "H" ? r * w + c + j : (r + j) * w + c));
      if (!past(cells, dir)) { mislukt++; continue; }
      const k = schud(bedenk(cells.map((x) => letters[x]), gebruikt))[0];
      if (!k) { mislukt++; continue; }
      zet(cells, dir, k);
    }
    const kruisData = { w, h, slots, letters };
    if (!beste || slots.length > beste.slots.length) beste = kruisData;
    if (slots.length >= aantal) break;
  }
  return beste!;
}

// Nummering zoals in een kruiswoordpuzzel: van links naar rechts, van boven naar beneden.
export function nummers<T>(k: Kruis<T>): Map<number, number> {
  const starts = [...new Set(k.slots.map((s) => s.cells[0]))].sort((a, b) => a - b);
  return new Map(starts.map((c, i) => [c, i + 1]));
}
