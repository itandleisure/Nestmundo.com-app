// Gedeelde bouwstenen voor de eigen Nestmundo-spellen (Vlieg Uit! en Kiezels).
// De spelregels zelf staan in pure functies zonder React of netwerk, zodat de spelstand
// later ook gedeeld kan worden (bijvoorbeeld samen spelen met opa en oma tijdens het videobellen).

export type Kleur = "zee" | "zon" | "bes" | "veer";
export const KLEUREN: Kleur[] = ["zee", "zon", "bes", "veer"];

// Eigen kleuren en plaatjes, zodat ook kinderen die nog niet lezen ze uit elkaar houden.
export const KLEUR_INFO: Record<Kleur, { naam: string; kleur: string; licht: string; icoon: string }> = {
  zee: { naam: ui("ui.kind.games.spelbasis.shared.zee"), kleur: "#14899a", licht: "#dcf3f5", icoon: "🌊" },
  zon: { naam: ui("ui.kind.games.spelbasis.shared.zon"), kleur: "#e07f12", licht: "#fdf0dc", icoon: "☀️" },
  bes: { naam: ui("ui.kind.games.spelbasis.shared.bes"), kleur: "#7a4ea3", licht: "#efe6f7", icoon: "🫐" },
  veer: { naam: ui("ui.kind.games.spelbasis.shared.veer"), kleur: "#d0517a", licht: "#fbe6ed", icoon: "🪶" },
};

export type Niveau = "makkelijk" | "gewoon" | "slim";
export const NIVEAUS: { id: Niveau; naam: string; uitleg: string }[] = [
  { id: "makkelijk", naam: ui("ui.kind.games.spelbasis.shared.makkelijk"), uitleg: ui("ui.kind.games.spelbasis.shared.voor_kleine_kinderen") },
  { id: "gewoon", naam: ui("ui.kind.games.spelbasis.shared.gewoon"), uitleg: ui("ui.kind.games.spelbasis.shared.een_eerlijk_potje") },
  { id: "slim", naam: ui("ui.kind.games.spelbasis.shared.slim"), uitleg: ui("ui.kind.games.spelbasis.shared.de_computer_denkt_goed_na") },
];

// Computerspelers: vogels uit het nest.
export const COMPUTER_SPELERS = [
  { naam: ui("ui.kind.games.spelbasis.shared.uil"), icoon: "🦉" },
  { naam: ui("ui.kind.games.spelbasis.shared.mus"), icoon: "🐦" },
  { naam: ui("ui.kind.games.spelbasis.shared.kuiken"), icoon: "🐥" },
];
import { ui } from "../../../../lib/taalpakket";

export function schud<T>(lijst: T[]): T[] {
  const a = [...lijst];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Leeftijdsgroepen komen uit src/lib/ageLevel.ts (gedeeld met de andere spelletjes).
export { AGE_LEVELS as LEEFTIJDEN, type AgeLevel as Leeftijd } from "../../../../lib/ageLevel";
import type { AgeLevel } from "../../../../lib/ageLevel";
export const LEEFTIJD_NIVEAU: Record<AgeLevel, Niveau> = { "3-5": "makkelijk", "6-7": "makkelijk", "8-9": "gewoon", "10-12": "slim" };
