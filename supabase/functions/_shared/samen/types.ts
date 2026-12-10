// Samen spelen: gedeelde spelregels voor spellen met twee spelers.
// Deze bestanden worden gebruikt door de app (tegen een vogel of samen op één tablet) én door de
// serverfunctie `samenspelen` (online tegen een vriendje). Daarom: geen React, geen netwerk, geen imports
// van buiten deze map, en imports met de extensie .ts (nodig voor Deno).

export type Groep = "3-5" | "6-7" | "8-9" | "10-12";
export const GROEPEN: Groep[] = ["3-5", "6-7", "8-9", "10-12"];
export type Niveau = "makkelijk" | "gewoon" | "slim";
export type Speler = 0 | 1;

export interface Uitslag {
  klaar: boolean;
  winnaar: Speler | null; // klaar en geen winnaar = gelijkspel
}

export interface SpelRegels<S, Z> {
  id: string;
  nieuw(groep: Groep): S;
  // Geeft een nieuwe spelstand terug, of gooit een SpelFout als de zet niet mag.
  zet(s: S, wie: Speler, z: Z): S;
  beurt(s: S): Speler;
  uitslag(s: S): Uitslag;
  // Wat deze speler mag zien (bij Zeezoeker zijn de bootjes van de ander geheim).
  zicht(s: S, wie: Speler): S;
  // Een zet van de computer (een vogel uit het nest). Kijkt alleen naar zicht(s, wie): de vogel speelt eerlijk.
  computer(s: S, wie: Speler, niveau: Niveau): Z;
}

export class SpelFout extends Error {}

export const ander = (w: Speler): Speler => (w === 0 ? 1 : 0);
export const kies = <T>(lijst: T[]): T => lijst[Math.floor(Math.random() * lijst.length)];
export function schud<T>(lijst: T[]): T[] {
  const a = [...lijst];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function isGroep(g: unknown): g is Groep {
  return typeof g === "string" && (GROEPEN as string[]).includes(g);
}
