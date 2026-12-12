import { taalnaam, ui } from "./taalpakket";
// Aanbevolen bedrijven: gestorías, artsen, makelaars en meer, aanbevolen door gezinnen. Nooit te koop.
// De soorten moeten gelijk blijven aan de controle in supabase/migrations/20261211100000_aanbevolen_bedrijven.sql.

export const BEDRIJF_SOORTEN = [
  { id: "gestoria", label: ui("ui.lib.bedrijven.gestoria"), meervoud: "gestorías", icoon: "📋", uitleg: ui("ui.lib.bedrijven.papieren_nie_auto_inschrijvingen") },
  { id: "belasting", label: ui("ui.lib.bedrijven.belastingadviseur"), meervoud: "belastingadviseurs", icoon: "💶", uitleg: ui("ui.lib.bedrijven.aangifte_in_twee_landen") },
  { id: "juridisch", label: ui("ui.lib.bedrijven.advocaat_of_notaris"), meervoud: ui("ui.lib.bedrijven.advocaten_en_notarissen"), icoon: "⚖️", uitleg: ui("ui.lib.bedrijven.huis_kopen_contracten") },
  { id: "vertaler", label: ui("ui.lib.bedrijven.beedigd_vertaler"), meervoud: ui("ui.lib.bedrijven.beedigd_vertalers"), icoon: "🌐", uitleg: ui("ui.lib.bedrijven.akten_en_diploma_s_vertalen") },
  { id: "huisarts", label: ui("ui.lib.bedrijven.huisarts"), meervoud: "huisartsen", icoon: "🩺", uitleg: ui("ui.lib.bedrijven.medico_de_cabecera") },
  { id: "kinderarts", label: ui("ui.lib.bedrijven.kinderarts"), meervoud: "kinderartsen", icoon: "🧸", uitleg: "pediatra" },
  { id: "tandarts", label: ui("ui.lib.bedrijven.tandarts"), meervoud: "tandartsen", icoon: "🦷", uitleg: ui("ui.lib.bedrijven.ook_orthodontist") },
  { id: "zorg", label: ui("ui.lib.bedrijven.andere_zorg"), meervoud: "zorgverleners", icoon: "💊", uitleg: "fysio, psycholoog, logopedist" },
  { id: "makelaar", label: ui("ui.lib.bedrijven.makelaar"), meervoud: "makelaars", icoon: "🏠", uitleg: ui("ui.lib.bedrijven.huren_of_kopen") },
  { id: "verhuizer", label: ui("ui.lib.bedrijven.verhuizer"), meervoud: "verhuizers", icoon: "📦", uitleg: ui("ui.lib.bedrijven.internationaal_verhuizen") },
  { id: "verzekering", label: ui("ui.lib.bedrijven.verzekeringen"), meervoud: "verzekeringsadviseurs", icoon: "🛡️", uitleg: "zorg, huis, auto" },
  { id: "garage", label: ui("ui.lib.bedrijven.garage"), meervoud: "garages", icoon: "🚗", uitleg: ui("ui.lib.bedrijven.onderhoud_itv_keuring") },
  { id: "vakman", label: ui("ui.lib.bedrijven.vakman"), meervoud: "vaklui", icoon: "🔧", uitleg: "loodgieter, elektricien, klusjes" },
  { id: "overig", label: ui("ui.lib.bedrijven.overig"), meervoud: "bedrijven", icoon: "✨", uitleg: ui("ui.lib.bedrijven.iets_anders") },
] as const;
export type BedrijfSoort = (typeof BEDRIJF_SOORTEN)[number]["id"];
export const bedrijfSoortVan = (id: string | null | undefined) => BEDRIJF_SOORTEN.find((s) => s.id === id);

export const GIDS_LANDEN = [
  { id: "ES", naam: ui("ui.lib.bedrijven.spanje"), vlag: "🇪🇸" },
  { id: "IT", naam: ui("ui.lib.bedrijven.italie"), vlag: "🇮🇹" },
  { id: "NL", naam: ui("ui.lib.bedrijven.nederland"), vlag: "🇳🇱" },
  { id: "DE", naam: ui("ui.lib.verhuisgids.duitsland"), vlag: "🇩🇪" },
  { id: "GB", naam: ui("ui.lib.verhuisgids.engeland"), vlag: "🇬🇧" },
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
