import { taalnaam } from "./taalpakket";
// Aanbevolen bedrijven: gestorías, artsen, makelaars en meer, aanbevolen door gezinnen. Nooit te koop.
// De soorten moeten gelijk blijven aan de controle in supabase/migrations/20261211100000_aanbevolen_bedrijven.sql.

export const BEDRIJF_SOORTEN = [
  { id: "gestoria", label: "Gestoría", meervoud: "gestorías", icoon: "📋", uitleg: "papieren, NIE, auto, inschrijvingen" },
  { id: "belasting", label: "Belastingadviseur", meervoud: "belastingadviseurs", icoon: "💶", uitleg: "aangifte in twee landen" },
  { id: "juridisch", label: "Advocaat of notaris", meervoud: "advocaten en notarissen", icoon: "⚖️", uitleg: "huis kopen, contracten" },
  { id: "vertaler", label: "Beëdigd vertaler", meervoud: "beëdigd vertalers", icoon: "🌐", uitleg: "akten en diploma's vertalen" },
  { id: "huisarts", label: "Huisarts", meervoud: "huisartsen", icoon: "🩺", uitleg: "médico de cabecera" },
  { id: "kinderarts", label: "Kinderarts", meervoud: "kinderartsen", icoon: "🧸", uitleg: "pediatra" },
  { id: "tandarts", label: "Tandarts", meervoud: "tandartsen", icoon: "🦷", uitleg: "ook orthodontist" },
  { id: "zorg", label: "Andere zorg", meervoud: "zorgverleners", icoon: "💊", uitleg: "fysio, psycholoog, logopedist" },
  { id: "makelaar", label: "Makelaar", meervoud: "makelaars", icoon: "🏠", uitleg: "huren of kopen" },
  { id: "verhuizer", label: "Verhuizer", meervoud: "verhuizers", icoon: "📦", uitleg: "internationaal verhuizen" },
  { id: "verzekering", label: "Verzekeringen", meervoud: "verzekeringsadviseurs", icoon: "🛡️", uitleg: "zorg, huis, auto" },
  { id: "garage", label: "Garage", meervoud: "garages", icoon: "🚗", uitleg: "onderhoud, ITV-keuring" },
  { id: "vakman", label: "Vakman", meervoud: "vaklui", icoon: "🔧", uitleg: "loodgieter, elektricien, klusjes" },
  { id: "overig", label: "Overig", meervoud: "bedrijven", icoon: "✨", uitleg: "iets anders" },
] as const;
export type BedrijfSoort = (typeof BEDRIJF_SOORTEN)[number]["id"];
export const bedrijfSoortVan = (id: string | null | undefined) => BEDRIJF_SOORTEN.find((s) => s.id === id);

export const GIDS_LANDEN = [
  { id: "ES", naam: "Spanje", vlag: "🇪🇸" },
  { id: "IT", naam: "Italië", vlag: "🇮🇹" },
  { id: "NL", naam: "Nederland", vlag: "🇳🇱" },
] as const;
export type GidsLand = (typeof GIDS_LANDEN)[number]["id"];

// Namen komen uit de taalpakketten (taal.<code>).
const gidsTaal = <T extends string>(id: T, vlag: string) => ({ id, vlag, get naam() { return taalnaam(id) ?? id; } });
export const GIDS_TALEN = [
  gidsTaal("nl", "🇳🇱"), gidsTaal("en", "🇬🇧"), gidsTaal("es", "🇪🇸"), gidsTaal("it", "🇮🇹"),
  gidsTaal("de", "🇩🇪"), gidsTaal("fr", "🇫🇷"), gidsTaal("pt", "🇵🇹"),
] as const;

export interface GidsBedrijf {
  id: string; naam: string; soort: string; plaats: string; adres: string | null; telefoon: string | null; website: string | null;
  talen: string[]; aantal: number; door_ons: boolean; status: string; van_ons: boolean;
  tip: string | null; tip_vertaling: string | null; laatste: string | null;
}

// Bij welke stap van de Verhuisgids past welke soort bedrijf?
const PER_STAP: Record<string, BedrijfSoort> = {
  gestoria: "gestoria", nie: "gestoria", "registro-ue": "gestoria", "auto-es": "gestoria", rijbewijs: "gestoria",
  renta: "belasting", "m-formulier": "belasting", "es-hacienda": "belasting", "it-tasse": "belasting", "it-hulp": "belasting",
  "nl-aangifte": "belasting", "anders-belasting": "belasting",
  hypotheek: "makelaar", akten: "vertaler", "anders-akten": "vertaler",
  "zorg-es": "huisarts", "it-ssn": "huisarts", "nl-huisarts": "huisarts",
  verhuizer: "verhuizer", verzekeringen: "verzekering", "zorg-regelen": "verzekering", "it-zorg-regelen": "verzekering",
  "it-auto": "garage",
};
export const bedrijfSoortVanStap = (stapId: string) => bedrijfSoortVan(PER_STAP[stapId]);

// Normaliseren om te zoeken (zonder accenten en hoofdletters): "Málaga" vindt ook "malaga".
export const zoekVorm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export const belLink = (tel: string) => `tel:${tel.replace(/[^\d+]/g, "")}`;
export const routeNaarBedrijf = (b: Pick<GidsBedrijf, "naam" | "adres" | "plaats">) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([b.naam, b.adres, b.plaats].filter(Boolean).join(", "))}`;
