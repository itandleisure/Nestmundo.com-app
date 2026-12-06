// Leeftijdsniveaus voor spelletjes. Het niveau volgt uit het (optionele) geboortejaar van het kind;
// zonder geboortejaar beginnen we op 6-7 jaar. Het kind kan in een spel zelf makkelijker of moeilijker kiezen.

export const AGE_LEVELS = ["3-5", "6-7", "8-9", "10-12"] as const;
export type AgeLevel = (typeof AGE_LEVELS)[number];

export function ageLevel(birthYear: number | null | undefined): AgeLevel {
  if (!birthYear) return "6-7";
  const age = new Date().getFullYear() - birthYear;
  if (age <= 5) return "3-5";
  if (age <= 7) return "6-7";
  if (age <= 9) return "8-9";
  return "10-12";
}
