// Alle spelletjes met de leeftijdsgroepen waarvoor ze bedoeld zijn.
// Een kind ziet standaard alleen de spellen van zijn eigen groep. Een ouder kan in Beheer > Leerstof
// per kind spellen aan- of uitzetten (family_members.games; leeg = volgens de leeftijdsgroep).
import type { Member } from "./supabase";
import type { AgeLevel } from "./ageLevel";

export type SpelId = "paartjes" | "ballonnen" | "poetsen" | "vlieguit" | "kiezels" | "puzzels" | "pixels" | "salto" | "oogst" | "landjepik"
  | "samen" | "vier" | "zee" | "hokjes" | "drie";
export const ALLE_GROEPEN: AgeLevel[] = ["3-5", "6-7", "8-9", "10-12"];

export const SPELLEN: { id: SpelId; emoji: string; naam: string; groepen: AgeLevel[] }[] = [
  { id: "paartjes", emoji: "🃏", naam: "Paartjes zoeken", groepen: ALLE_GROEPEN },
  { id: "ballonnen", emoji: "🎈", naam: "Ballonnen prikken", groepen: ["3-5", "6-7"] },
  { id: "poetsen", emoji: "🪥", naam: "Tanden poetsen", groepen: ["3-5", "6-7"] },
  { id: "vlieguit", emoji: "🪺", naam: "Vlieg Uit!", groepen: ALLE_GROEPEN },
  { id: "kiezels", emoji: "🪨", naam: "Kiezels", groepen: ALLE_GROEPEN },
  { id: "puzzels", emoji: "🧩", naam: "Puzzels", groepen: ALLE_GROEPEN },
  { id: "pixels", emoji: "🎨", naam: "Pixelnest", groepen: ALLE_GROEPEN },
  { id: "salto", emoji: "🧃", naam: "Hup Pakkie!", groepen: ALLE_GROEPEN },
  { id: "oogst", emoji: "🚜", naam: "Oogstmeester", groepen: ALLE_GROEPEN },
  { id: "landjepik", emoji: "🟩", naam: "Landjepik", groepen: ALLE_GROEPEN },
  // Spellen voor twee spelers: tegen een vogel, samen op de tablet of online met een vriendje (src/pages/kind/games/samen/).
  { id: "samen", emoji: "🌍", naam: "Samen spelen", groepen: ALLE_GROEPEN },
  { id: "vier", emoji: "🥚", naam: "Vier Eitjes", groepen: ALLE_GROEPEN },
  { id: "zee", emoji: "⛵", naam: "Zeezoeker", groepen: ALLE_GROEPEN },
  { id: "hokjes", emoji: "🔲", naam: "Hokjespik", groepen: ALLE_GROEPEN },
  { id: "drie", emoji: "🐦", naam: "Drie op een Tak", groepen: ["3-5", "6-7"] },
];

export const standaardSpellen = (band: AgeLevel): SpelId[] => SPELLEN.filter((s) => s.groepen.includes(band)).map((s) => s.id);

// Welke spellen ziet dit kind (of deze ouder die zelf speelt in een gekozen groep)?
export function zichtbareSpellen(member: Member | null | undefined, band: AgeLevel): SpelId[] {
  const eigen = member?.role === "child" ? member.games : null;
  return (eigen as SpelId[] | null | undefined) ?? standaardSpellen(band);
}

export const groepenTekst = (g: AgeLevel[]) =>
  g.length === ALLE_GROEPEN.length ? "alle leeftijden" : `${g[0].split("-")[0]} tot ${g[g.length - 1].split("-")[1]} jaar`;
