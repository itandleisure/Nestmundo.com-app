// De vaste karakters van Nestmundo (docs/huisstijl.md, "Karakters"). Namen die in elke taal hetzelfde klinken.
// Alleen opa en oma krijgen per taal een eigen aanspreekwoord.
import { pakket, tekst } from "../lib/taalpakket";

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

// "Oma" en "Opa" staan in de taalpakketten (karakter.oma, karakter.opa).

// Zoals een kind het karakter noemt, in de gegeven taal (standaard Nederlands).
export function karakterNaam(k: Karakter, taal = "nl") {
  if (k === "oma") return `${tekst(pakket(taal) ? taal : "nl", "karakter.oma")} ${KARAKTERS.oma.naam}`;
  if (k === "opa") return `${tekst(pakket(taal) ? taal : "nl", "karakter.opa")} ${KARAKTERS.opa.naam}`;
  return KARAKTERS[k].naam;
}
