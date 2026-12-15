// Alle spelletjes met de leeftijdsgroepen waarvoor ze bedoeld zijn.
// Een kind ziet standaard alleen de spellen van zijn eigen groep. Een ouder kan in Beheer > Leerstof
// per kind spellen aan- of uitzetten (family_members.games; leeg = volgens de leeftijdsgroep).
import type { Member } from "./supabase";
import type { AgeLevel } from "./ageLevel";
import { ui } from "./taalpakket";

export type SpelId = "paartjes" | "ballonnen" | "poetsen" | "vlieguit" | "kiezels" | "puzzels" | "pixels" | "salto" | "oogst" | "landjepik" | "feest" | "kast"
  | "samen" | "zee" | "hokjes";
export const ALLE_GROEPEN: AgeLevel[] = ["3-5", "6-7", "8-9", "10-12"];

export const SPELLEN: { id: SpelId; emoji: string; naam: string; groepen: AgeLevel[] }[] = [
  { id: "paartjes", emoji: "🃏", naam: ui("ui.lib.games.paartjes_zoeken"), groepen: ALLE_GROEPEN },
  { id: "ballonnen", emoji: "🎈", naam: ui("ui.lib.games.ballonnen_prikken"), groepen: ["3-5", "6-7"] },
  { id: "poetsen", emoji: "🪥", naam: ui("ui.lib.games.tanden_poetsen"), groepen: ["3-5", "6-7"] },
  { id: "vlieguit", emoji: "🪺", naam: ui("ui.lib.games.vlieg_uit"), groepen: ALLE_GROEPEN },
  { id: "kiezels", emoji: "🪨", naam: ui("ui.lib.games.kiezels"), groepen: ALLE_GROEPEN },
  { id: "kast", emoji: "🎲", naam: ui("ui.lib.games.spellenkast"), groepen: ALLE_GROEPEN },
  { id: "puzzels", emoji: "🧩", naam: ui("ui.lib.games.puzzels"), groepen: ALLE_GROEPEN },
  { id: "pixels", emoji: "🎨", naam: ui("ui.lib.games.pixelnest"), groepen: ALLE_GROEPEN },
  { id: "salto", emoji: "🧃", naam: ui("ui.lib.games.hup_pakkie"), groepen: ALLE_GROEPEN },
  { id: "oogst", emoji: "🚜", naam: ui("ui.lib.games.oogstmeester"), groepen: ALLE_GROEPEN },
  { id: "landjepik", emoji: "🟩", naam: ui("ui.lib.games.landjepik"), groepen: ALLE_GROEPEN },
  // Feestspel: korte minigames voor 1 tot 4 spelers op één tablet (src/pages/kind/games/feest/).
  { id: "feest", emoji: "🎉", naam: ui("ui.lib.games.feestspel"), groepen: ALLE_GROEPEN },
  // Spellen voor twee spelers: online met broertjes, zusjes en vriendjes (src/pages/kind/games/samen/).
  // Vier in het Nest en Drie op een Tak tegen de computer staan in de Spellenkast; online in Samen spelen.
  { id: "samen", emoji: "🌍", naam: ui("ui.lib.games.samen_spelen"), groepen: ALLE_GROEPEN },
  { id: "zee", emoji: "⛵", naam: ui("ui.lib.games.zeezoeker"), groepen: ALLE_GROEPEN },
  { id: "hokjes", emoji: "🔲", naam: ui("ui.lib.games.hokjespik"), groepen: ALLE_GROEPEN },
];

export const standaardSpellen = (band: AgeLevel): SpelId[] => SPELLEN.filter((s) => s.groepen.includes(band)).map((s) => s.id);

// Welke spellen ziet dit kind (of deze ouder die zelf speelt in een gekozen groep)?
export function zichtbareSpellen(member: Member | null | undefined, band: AgeLevel): SpelId[] {
  const eigen = member?.role === "child" ? member.games : null;
  return (eigen as SpelId[] | null | undefined) ?? standaardSpellen(band);
}

export const groepenTekst = (g: AgeLevel[]) =>
  g.length === ALLE_GROEPEN.length ? ui("ui.lib.games.alle_leeftijden") : `${g[0].split("-")[0]} tot ${g[g.length - 1].split("-")[1]} jaar`;
