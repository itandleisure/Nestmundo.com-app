// Community: vragen van gezinnen per onderwerp. Staat los van de Verhuisgids; stappen linken naar hun onderwerp.
export const ONDERWERPEN = [
  { id: "papieren", label: "Papieren", icoon: "📄" },
  { id: "verhuizen", label: "Verhuizen", icoon: "📦" },
  { id: "wonen", label: "Wonen", icoon: "🏠" },
  { id: "school", label: "School", icoon: "🎒" },
  { id: "zorg", label: "Zorg", icoon: "🩺" },
  { id: "geld", label: "Geld en belasting", icoon: "💶" },
  { id: "auto", label: "Auto", icoon: "🚗" },
  { id: "taal", label: "Taal", icoon: "🗣️" },
  { id: "overig", label: "Overig", icoon: "💬" },
] as const;
export type Onderwerp = (typeof ONDERWERPEN)[number]["id"];

export const onderwerpVan = (id: string | null | undefined) => ONDERWERPEN.find((o) => o.id === id);

// Bij welk onderwerp hoort een stap van de Verhuisgids? Onbekende stappen: Overig.
const PER_STAP: Record<string, Onderwerp> = {
  "id-geldig": "papieren", nie: "papieren", akten: "papieren", uitschrijven: "papieren", empadronamiento: "papieren",
  "registro-ue": "papieren", digid: "papieren", "adres-nl": "papieren", "paspoort-buitenland": "papieren", gestoria: "papieren",
  verhuizer: "verhuizen", opruimen: "verhuizen", huisdieren: "verhuizen", abonnementen: "verhuizen",
  hypotheek: "wonen", verzekeringen: "wonen", buurt: "wonen",
  "school-kiezen": "school", leerplicht: "school", "school-start": "school", "school-evaluatie": "school",
  "zorg-regelen": "zorg", "zorg-stoppen": "zorg", "zorg-es": "zorg", medisch: "zorg",
  svb: "geld", toeslagen: "geld", "bank-es": "geld", "m-formulier": "geld", renta: "geld",
  "auto-nl": "auto", "auto-es": "auto", rijbewijs: "auto",
  "spaans-kinderen": "taal", "nederlands-bijhouden": "taal",
  // Andere routes (zie LANDEN in src/lib/verhuisgids.ts)
  "anders-id-geldig": "papieren", "anders-akten": "papieren", "anders-afmelden": "papieren", "anders-belasting": "geld",
  "es-school-baja": "school", "es-auto-uit": "auto", "es-hacienda": "geld", "es-suministros": "verhuizen", "es-padron-baja": "papieren",
  "it-scuola-uit": "school", "it-aire": "papieren",
  "it-taal-kinderen": "taal", "it-codice-fiscale": "papieren", "it-scuola": "school", "it-zorg-regelen": "zorg", "it-hulp": "papieren",
  "it-residenza": "papieren", "it-banca": "geld", "it-ssn": "zorg", "it-auto": "auto", "it-buurt-taal": "taal", "it-tasse": "geld",
  "it-rijbewijs": "auto",
  "nl-taal-kinderen": "taal", "nl-school": "school", "nl-inschrijven": "papieren", "nl-zorgverzekering": "zorg", "nl-bank": "geld",
  "nl-digid": "papieren", "nl-huisarts": "zorg", "nl-kinderbijslag": "geld", "nl-toeslagen": "geld", "nl-auto": "auto",
  "nl-aangifte": "geld", "nl-rijbewijs": "auto",
};
export const onderwerpVanStap = (stapId: string): Onderwerp => PER_STAP[stapId] ?? "overig";
