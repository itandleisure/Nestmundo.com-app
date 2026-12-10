// De vaste karakters van Nestmundo (docs/huisstijl.md, "Karakters"). Namen die in elke taal hetzelfde klinken.
// Alleen opa en oma krijgen per taal een eigen aanspreekwoord.
export type Karakter = "nesto" | "mila" | "teo" | "kiko" | "oma" | "opa" | "lina";

export const KARAKTERS: Record<Karakter, { naam: string; wie: string }> = {
  nesto: { naam: "Nesto", wie: "de nestvogel, gids in de hele app" },
  mila: { naam: "Mila", wie: "8 jaar, grote zus, avontuurlijk" },
  teo: { naam: "Teo", wie: "5 jaar, kleine broer, kan nog niet lezen" },
  kiko: { naam: "Kiko", wie: "de hond van het gezin, alleen blafjes" },
  oma: { naam: "Rosa", wie: "oma, woont in het oude land" },
  opa: { naam: "Max", wie: "opa, woont met oma Rosa in het oude land" },
  lina: { naam: "Lina", wie: "9 jaar, buurmeisje in het nieuwe land" },
};

const OMA: Record<string, string> = { nl: "Oma", de: "Oma", es: "Abuela", it: "Nonna", en: "Grandma", fr: "Mamie", pt: "Avó" };
export const OPA: Record<string, string> = { nl: "Opa", de: "Opa", es: "Abuelo", it: "Nonno", en: "Grandpa", fr: "Papi", pt: "Avô" };

// Zoals een kind het karakter noemt, in de gegeven taal (standaard Nederlands).
export function karakterNaam(k: Karakter, taal = "nl") {
  if (k === "oma") return `${OMA[taal] ?? OMA.nl} ${KARAKTERS.oma.naam}`;
  if (k === "opa") return `${OPA[taal] ?? OPA.nl} ${KARAKTERS.opa.naam}`;
  return KARAKTERS[k].naam;
}
