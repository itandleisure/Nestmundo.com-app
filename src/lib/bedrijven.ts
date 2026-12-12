import { taalnaam, ui } from "./taalpakket";
// Partners van NestMundo: per land en regio een paar betaalde, door NestMundo gekozen bedrijven (gestor, advocaat, accountant).
// Alleen de beheerder voegt ze toe. De soorten moeten gelijk blijven aan de controle in
// supabase/migrations/20261213010000_partners.sql.

export const PARTNER_SOORTEN = [
  { id: "gestoria", icoon: "📋", get label() { return ui("ui.partners.soort.gestoria"); }, get uitleg() { return ui("ui.partners.soort.gestoria_uitleg"); } },
  { id: "advocaat", icoon: "⚖️", get label() { return ui("ui.partners.soort.advocaat"); }, get uitleg() { return ui("ui.partners.soort.advocaat_uitleg"); } },
  { id: "accountant", icoon: "💶", get label() { return ui("ui.partners.soort.accountant"); }, get uitleg() { return ui("ui.partners.soort.accountant_uitleg"); } },
  { id: "overig", icoon: "✨", get label() { return ui("ui.partners.soort.overig"); }, get uitleg() { return ""; } },
] as const;
export type PartnerSoort = (typeof PARTNER_SOORTEN)[number]["id"];
export const partnerSoortVan = (id: string | null | undefined) => PARTNER_SOORTEN.find((s) => s.id === id);

export const GIDS_LANDEN = [
  { id: "ES", naam: ui("ui.lib.bedrijven.spanje"), vlag: "🇪🇸" },
  { id: "IT", naam: ui("ui.lib.bedrijven.italie"), vlag: "🇮🇹" },
  { id: "NL", naam: ui("ui.lib.bedrijven.nederland"), vlag: "🇳🇱" },
  { id: "DE", naam: ui("ui.lib.verhuisgids.duitsland"), vlag: "🇩🇪" },
  { id: "GB", naam: ui("ui.lib.verhuisgids.engeland"), vlag: "🇬🇧" },
] as const;
export type GidsLand = (typeof GIDS_LANDEN)[number]["id"];

export const taalVanPartner = (code: string) => taalnaam(code) ?? code;

export interface Partner {
  id: string; regio: string; soort: string; naam: string; plaats: string | null; adres: string | null;
  telefoon: string | null; email: string | null; website: string | null; talen: string[]; omschrijving: Record<string, string>;
}

/** De omschrijving in de taal van de lezer, anders Nederlands, anders de eerste die er is. */
export const omschrijvingVan = (p: Partner, taal: string) =>
  p.omschrijving?.[taal] || p.omschrijving?.nl || Object.values(p.omschrijving ?? {})[0] || "";

// Bij welke stap van de Verhuisgids past welke soort partner?
const PER_STAP: Record<string, PartnerSoort> = {
  gestoria: "gestoria", nie: "gestoria", "registro-ue": "gestoria", "auto-es": "gestoria", rijbewijs: "gestoria",
  renta: "accountant", "m-formulier": "accountant", "de-steuer-wegzug": "accountant", "es-hacienda": "accountant", "it-tasse": "accountant", "it-hulp": "accountant",
  "nl-aangifte": "accountant", "anders-belasting": "accountant",
  hypotheek: "advocaat",
};
export const partnerSoortVanStap = (stapId: string) => partnerSoortVan(PER_STAP[stapId]);

export const belLink = (tel: string) => `tel:${tel.replace(/[^\d+]/g, "")}`;
export const routeNaar = (p: Pick<Partner, "naam" | "adres" | "plaats">) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.naam, p.adres, p.plaats].filter(Boolean).join(", "))}`;
