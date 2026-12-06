// Centrale indeling in leeftijdsgroepen. Alle leer- en spelonderdelen gebruiken deze groepen.
// Binnen elke groep loopt het niveau van 1 t/m 5 mee met wat het kind goed of fout doet
// (bijgehouden in de tabel learn_levels, aangepast door record_learning op de server).

export type AgeBand = "3-5" | "6-7" | "8-9" | "10-12";

export interface AgeBandInfo {
  key: AgeBand;
  label: string;        // voor ouders
  short: string;        // korte omschrijving
  canRead: boolean;     // teksten tonen of alles voorlezen en met plaatjes
  emoji: string;
}

export const AGE_BANDS: AgeBandInfo[] = [
  { key: "3-5", label: "3 tot 5 jaar", short: "Kleuters: nog niet lezen, alles met plaatjes en voorgelezen", canRead: false, emoji: "🧸" },
  { key: "6-7", label: "6 en 7 jaar", short: "Beginnende lezers: tellen tot 20, eerste woordjes", canRead: false, emoji: "✏️" },
  { key: "8-9", label: "8 en 9 jaar", short: "Lezen gaat vlot: tafels, rekenen met geld", canRead: true, emoji: "📖" },
  { key: "10-12", label: "10 tot 12 jaar", short: "Meer uitdaging: budgetteren, wereldkennis", canRead: true, emoji: "🧭" },
];

export const DEFAULT_BAND: AgeBand = "6-7";
export const MAX_LEVEL = 5;

export const bandInfo = (b?: string | null): AgeBandInfo =>
  AGE_BANDS.find((x) => x.key === b) ?? AGE_BANDS.find((x) => x.key === DEFAULT_BAND)!;
