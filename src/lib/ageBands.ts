import { ui } from "./taalpakket";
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
  { key: "3-5", label: ui("ui.lib.agebands.3_tot_5_jaar"), short: ui("ui.lib.agebands.kleuters_nog_niet_lezen_alles"), canRead: false, emoji: "🧸" },
  { key: "6-7", label: ui("ui.lib.agebands.6_en_7_jaar"), short: ui("ui.lib.agebands.beginnende_lezers_tellen_tot_20"), canRead: false, emoji: "✏️" },
  { key: "8-9", label: ui("ui.lib.agebands.8_en_9_jaar"), short: ui("ui.lib.agebands.lezen_gaat_vlot_tafels_rekenen"), canRead: true, emoji: "📖" },
  { key: "10-12", label: ui("ui.lib.agebands.10_tot_12_jaar"), short: ui("ui.lib.agebands.meer_uitdaging_budgetteren_wereldkennis"), canRead: true, emoji: "🧭" },
];

export const DEFAULT_BAND: AgeBand = "6-7";
export const MAX_LEVEL = 5;

export const bandInfo = (b?: string | null): AgeBandInfo =>
  AGE_BANDS.find((x) => x.key === b) ?? AGE_BANDS.find((x) => x.key === DEFAULT_BAND)!;
