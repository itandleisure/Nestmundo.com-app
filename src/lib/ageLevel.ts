// Leeftijdsgroepen voor spelletjes. De groep staat bij het kind (family_members.age_band, door ouders gekozen).
// Zie src/lib/ageBands.ts voor de centrale indeling en omschrijving per groep.
import type { AgeBand } from "./ageBands";

export const AGE_LEVELS = ["3-5", "6-7", "8-9", "10-12"] as const;
export type AgeLevel = AgeBand;

// Oude manier: uit een geboortejaar (alleen nog als terugval).
export function ageLevel(birthYear: number | null | undefined): AgeLevel {
  if (!birthYear) return "6-7";
  const age = new Date().getFullYear() - birthYear;
  if (age <= 5) return "3-5";
  if (age <= 7) return "6-7";
  if (age <= 9) return "8-9";
  return "10-12";
}

// Gebruik deze: de leeftijdsgroep van een kind.
export function memberAgeLevel(m: { age_band?: string | null; birth_year?: number | null } | null | undefined): AgeLevel {
  const b = m?.age_band;
  if (b && (AGE_LEVELS as readonly string[]).includes(b)) return b as AgeLevel;
  return ageLevel(m?.birth_year);
}
