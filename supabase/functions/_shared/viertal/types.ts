// Viertal: gedeelde spelregels voor spellen met 2 tot 4 spelers (een kaartspel, later het feestbord en een tegelspel).
// Deze bestanden worden gebruikt door de app (offline tegen Nesto, Lina en Kiko, of samen op één tablet) én door de
// serverfunctie `viertal` (online, elk op een eigen tablet). Daarom: geen React, geen netwerk, geen imports van
// buiten deze map, en imports met de extensie .ts (nodig voor Deno).

export type Groep = "3-5" | "6-7" | "8-9" | "10-12";
export const GROEPEN: Groep[] = ["3-5", "6-7", "8-9", "10-12"];
export const isGroep = (x: unknown): x is Groep => typeof x === "string" && (GROEPEN as string[]).includes(x);

// Computerspelers uit de Nestmundo-familie die aanvullen tot vier.
export type Bot = "nesto" | "lina" | "kiko";
export const BOTS: Bot[] = ["nesto", "lina", "kiko"];

export interface Deelnemer { bot: Bot | null }

export interface Regels<S, Z> {
  id: string;
  min: number; // minimaal aantal spelers
  nieuw(spelers: Deelnemer[], groep: Groep): S;
  // Nieuwe spelstand, of een SpelFout als de zet niet mag.
  zet(s: S, wie: number, z: Z): S;
  // Wie moet nu iets doen? (leeg als het spel klaar is)
  wachtOp(s: S): number[];
  // Uitslag als het spel klaar is: groepjes spelers van eerste naar laatste plek. Anders null.
  klaar(s: S): number[][] | null;
  // Wat deze speler mag zien (de kaarten van de anderen zijn geheim).
  zicht(s: S, wie: number): unknown;
  // Een zet van de computer. Wordt ook gebruikt als een speler te lang wegblijft.
  bot(s: S, wie: number): Z;
}

export class SpelFout extends Error {}

export function schud<T>(lijst: T[]): T[] {
  const a = [...lijst];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Laat de computerspelers zetten tot er een mens aan de beurt is (of het spel klaar is).
// deno-lint-ignore no-explicit-any
export function botsSpelen<S>(r: Regels<S, any>, s: S, spelers: Deelnemer[], max = 400): S {
  for (let n = 0; n < max; n++) {
    if (r.klaar(s)) return s;
    const bot = r.wachtOp(s).find((i) => spelers[i]?.bot);
    if (bot === undefined) return s;
    s = r.zet(s, bot, r.bot(s, bot));
  }
  return s;
}
