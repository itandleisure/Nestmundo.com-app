// Plaatjes-kruiswoord: de omschrijving is een plaatje (en voor 10-12 ook het woord in een andere taal).
// Kleuters en beginnende lezers kiezen per vakje uit drie letters; oudere kinderen typen.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { clampLevel, schud } from "./Kader";
import { bouwKruis, type Kruis } from "./kruis";
import { ALFABET, lexicon, type LexWoord, type Taal } from "./lexicon";

export interface KruiswoordCfg { n: number; woorden: number; lengtes: number[]; kiezen: boolean; vertaal: boolean }

export function kruiswoordConfig(band: AgeLevel, level: number): KruiswoordCfg {
  const l = clampLevel(level);
  switch (band) {
    case "3-5": return { n: 5, woorden: 2 + (l >= 2 ? 1 : 0), lengtes: [3, 4], kiezen: true, vertaal: false };
    case "6-7": return { n: 6, woorden: 3 + Math.floor(l / 2), lengtes: [3, 4, 5], kiezen: true, vertaal: false };
    case "8-9": return { n: 8, woorden: 5 + l, lengtes: [3, 4, 5, 6, 7], kiezen: false, vertaal: false };
    default: return { n: 10, woorden: 8 + l, lengtes: [3, 4, 5, 6, 7, 8, 9], kiezen: false, vertaal: true };
  }
}

export function maakKruiswoord(cfg: KruiswoordCfg, taal: Taal): Kruis<LexWoord> {
  const woorden = lexicon(taal).filter((w) => cfg.lengtes.includes(w.letters.length));
  return bouwKruis<LexWoord>(cfg.n, cfg.n, cfg.woorden, cfg.lengtes, (patroon, gebruikt) =>
    woorden.filter((w) => w.letters.length === patroon.length && !gebruikt.has(w.letters) &&
      patroon.every((p, i) => p === null || p === w.letters[i])).map((w) => ({ tekst: w.letters, ref: w })));
}

// Drie letters om uit te kiezen: de goede en twee andere.
export function drieLetters(goed: string, taal: Taal): string[] {
  const andere = schud([...ALFABET[taal]].filter((l) => l !== goed)).slice(0, 2);
  return schud([goed, ...andere]);
}

// Voor 10-12: de omschrijving in een andere taal (Spaans bij Nederlands, anders Nederlands).
export const vertaalTaal = (taal: Taal): Taal => (taal === "nl" ? "es" : "nl");
