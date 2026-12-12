import { ui } from "./taalpakket";
// Community: vragen van gezinnen per onderwerp. Staat los van de Verhuisgids; stappen linken naar hun onderwerp.
export const ONDERWERPEN = [
  { id: "papieren", label: ui("ui.lib.community.papieren"), icoon: "📄" },
  { id: "verhuizen", label: ui("ui.lib.community.verhuizen"), icoon: "📦" },
  { id: "wonen", label: ui("ui.lib.community.wonen"), icoon: "🏠" },
  { id: "school", label: ui("ui.lib.community.school"), icoon: "🎒" },
  { id: "zorg", label: ui("ui.lib.community.zorg"), icoon: "🩺" },
  { id: "geld", label: ui("ui.lib.community.geld_en_belasting"), icoon: "💶" },
  { id: "auto", label: ui("ui.lib.community.auto"), icoon: "🚗" },
  { id: "taal", label: ui("ui.lib.community.taal"), icoon: "🗣️" },
  { id: "overig", label: ui("ui.lib.community.overig"), icoon: "💬" },
] as const;
export type Onderwerp = (typeof ONDERWERPEN)[number]["id"];

// Eerst kies je het land waar je vraag over gaat, daarna het onderwerp. Zelfde lijst als de check op gids_berichten.land.
export const LANDEN = [
  { id: "es", naam: ui("ui.lib.community.spanje"), vlag: "🇪🇸" },
  { id: "nl", naam: ui("ui.lib.community.nederland"), vlag: "🇳🇱" },
  { id: "de", naam: ui("ui.lib.community.duitsland"), vlag: "🇩🇪" },
  { id: "gb", naam: ui("ui.lib.community.engeland"), vlag: "🇬🇧" },
] as const;
export type Land = (typeof LANDEN)[number]["id"];
export const landVan = (id: string | null | undefined) => LANDEN.find((l) => l.id === id);
const LAND_KEY = "nestmundo.community.land";
export const bewaardLand = () => { try { return landVan(localStorage.getItem(LAND_KEY))?.id ?? null; } catch { return null; } };
export const bewaarLand = (id: string) => { try { localStorage.setItem(LAND_KEY, id); } catch { /* niets */ } };

// "Ik ken dit land": hoe je een land kent. Bij je antwoord staat dan bv. "woonde in Nederland" (nooit je naam).
export const HOE = [
  { id: "woon", tekst: ui("ui.lib.community.ik_woon_er"), label: ui("ui.lib.community.woont_in") },
  { id: "gewoond", tekst: ui("ui.lib.community.ik_heb_er_gewoond"), label: ui("ui.lib.community.woonde_in") },
  { id: "geboren", tekst: ui("ui.lib.community.ik_kom_er_vandaan"), label: ui("ui.lib.community.komt_uit") },
] as const;
export type Hoe = (typeof HOE)[number]["id"];
export type Kennis = { land: string; hoe: Hoe; voorstel?: boolean };
export function kennerTekst(kenner: string | null | undefined) {
  const [l, h] = (kenner ?? "").split(":");
  const land = landVan(l), hoe = HOE.find((x) => x.id === h);
  return land && hoe ? `${land.vlag} ${hoe.label} ${land.naam}` : "";
}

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
  "de-taal-kinderen": "taal", "de-kita": "school", "de-school": "school", "de-zorg-regelen": "zorg", "de-anmeldung": "papieren", "de-bank": "geld", "de-arzt": "zorg", "de-steuer-id": "geld", "de-kindergeld": "geld", "de-rundfunkbeitrag": "wonen", "de-haftpflicht": "geld", "de-auto": "auto", "de-deutsch": "taal", "de-steuererklaerung": "geld", "de-schule-abmelden": "school", "de-auto-uit": "auto", "de-krankenkasse-uit": "zorg", "de-familienkasse": "geld", "de-vertraege": "wonen", "de-abmeldung": "papieren", "de-rente-uit": "geld", "de-online-zugaenge": "papieren", "de-post-nachsenden": "papieren", "de-steuer-wegzug": "geld", "de-deutsch-bijhouden": "taal", "de-pass-ausland": "papieren", "gb-taal-kinderen": "taal", "gb-visum": "papieren", "gb-kinderopvang": "school", "gb-huis": "wonen", "gb-school": "school", "gb-gp": "zorg", "gb-bank": "geld", "gb-ni-nummer": "geld", "gb-council-tax": "wonen", "gb-auto": "auto", "gb-engels": "taal", "gb-child-benefit": "geld", "gb-belasting": "geld", "gb-rijbewijs": "auto", "gb-school-uit": "school", "gb-auto-uit": "auto", "gb-hmrc-uit": "geld", "gb-council-uit": "wonen", "gb-nhs-uit": "zorg",
};
export const onderwerpVanStap = (stapId: string): Onderwerp => PER_STAP[stapId] ?? "overig";
