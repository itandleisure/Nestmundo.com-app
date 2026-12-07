// Rekenkleuren: in de vakjes staan uitkomsten, op de verfpotjes staan sommen.
// Het kind rekent de som uit om te weten welk potje bij welk getal hoort.
import type { AgeLevel } from "../../../../lib/ageLevel";

export interface Potje { getal: number; som: string }

const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

// Eén som met uitkomst tussen 1 en 99, passend bij groep en niveau (1-5).
function maakSom(band: AgeLevel, niveau: number): [string, number] {
  switch (band) {
    case "3-5":
    case "6-7": {
      if (niveau <= 2) { const a = rnd(1, 5), b = rnd(1, 5); return [`${a} + ${b}`, a + b]; }
      if (niveau <= 4 || Math.random() < 0.5) { const a = rnd(2, 12), b = rnd(1, 20 - a); return [`${a} + ${b}`, a + b]; }
      const a = rnd(6, 20), b = rnd(1, a - 1); return [`${a} − ${b}`, a - b];
    }
    case "8-9": {
      if (niveau <= 2) { const t = [1, 2, 3, 4, 5, 10][rnd(0, 5)], a = rnd(1, 10); return [`${a} × ${t}`, a * t]; }
      if (niveau <= 4 || Math.random() < 0.6) { const t = rnd(2, 9), a = rnd(2, 10); return [`${a} × ${t}`, a * t]; }
      const t = rnd(2, 9), a = rnd(2, 10); return [`${a * t} : ${t}`, a];
    }
    case "10-12": {
      const soort = niveau <= 2 ? rnd(0, 1) : niveau <= 4 ? rnd(0, 3) : rnd(1, 4);
      if (soort === 0) { const t = rnd(3, 9), a = rnd(3, 11); return [`${a} × ${t}`, a * t]; }
      if (soort === 1) { const t = rnd(3, 12), a = rnd(2, 9); return [`${a * t} : ${t}`, a]; }
      if (soort === 2) { const a = rnd(2, 9); return [`${a}²`, a * a]; }
      if (soort === 3) { const pct = [10, 20, 25, 50, 75][rnd(0, 4)], basis = [20, 40, 60, 80, 100, 120][rnd(0, 5)]; const u = (pct * basis) / 100; return u < 100 && Number.isInteger(u) ? [`${pct}% van ${basis}`, u] : [`${basis} : 4`, basis / 4]; }
      const a = rnd(11, 40), b = rnd(11, 50); return a + b < 100 ? [`${a} + ${b}`, a + b] : [`${a + b} − ${b}`, a];
    }
  }
}

// Voor elke kleur een som met een andere uitkomst.
export function maakPotjes(aantal: number, band: AgeLevel, niveau: number): Potje[] {
  const gezien = new Set<number>();
  const uit: Potje[] = [];
  let pogingen = 0;
  while (uit.length < aantal && pogingen < 2000) {
    pogingen++;
    const [som, getal] = maakSom(band, pogingen > 600 ? 5 : niveau);
    if (getal < 1 || getal > 99 || gezien.has(getal)) continue;
    gezien.add(getal);
    uit.push({ getal, som });
  }
  // Noodgeval (te weinig verschillende uitkomsten): gewone nummers erbij.
  for (let g = 1; uit.length < aantal; g++) if (!gezien.has(g)) { gezien.add(g); uit.push({ getal: g, som: String(g) }); }
  return uit;
}

// Gewone kleurplaat: nummer 1, 2, 3...
export const gewonePotjes = (aantal: number): Potje[] => Array.from({ length: aantal }, (_, i) => ({ getal: i + 1, som: String(i + 1) }));
