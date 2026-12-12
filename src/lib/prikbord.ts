import { huidigeLeesTaal, pakket, ui, uiv } from "./taalpakket";
// Prikbord per regio: ouders plaatsen een hulpvraag, een tip, iets om samen te doen, spullen te geef of te koop,
// of iets om te lenen. Alleen ouders zien het prikbord; kinderen nooit.

export const SOORTEN = [
  { id: "hulp", label: ui("ui.lib.prikbord.hulpvraag"), kort: ui("ui.lib.prikbord.hulp"), icoon: "🙋", kleur: "#1f4e79", bg: "#e6eef7" },
  { id: "tip", label: ui("ui.lib.prikbord.tip"), kort: ui("ui.lib.prikbord.tips"), icoon: "💡", kleur: "#8a6100", bg: "#fff4d6" },
  { id: "samen", label: ui("ui.lib.prikbord.samen_iets_doen"), kort: ui("ui.lib.prikbord.samen"), icoon: "👋", kleur: "#0a7a55", bg: "#e3f6ef" },
  { id: "spullen", label: ui("ui.lib.prikbord.te_geef_of_te_koop"), kort: ui("ui.lib.prikbord.spullen"), icoon: "🎁", kleur: "#b04a1f", bg: "#fdebe1" },
  { id: "lenen", label: ui("ui.lib.prikbord.lenen"), kort: ui("ui.lib.prikbord.lenen"), icoon: "🤝", kleur: "#5a4a8a", bg: "#eeeaf7" },
] as const;
export type Soort = (typeof SOORTEN)[number]["id"];
export const soortVan = (id: string | null | undefined) => SOORTEN.find((s) => s.id === id);

export const VOORBEELD: Record<Soort, { titel: string; tekst: string }> = {
  hulp: { titel: ui("ui.lib.prikbord.wie_kent_een_nederlandstalige_huisarts"), tekst: ui("ui.lib.prikbord.onze_dochter_heeft_oorpijn_en") },
  tip: { titel: ui("ui.lib.prikbord.gratis_zwemles_in_de_zomer"), tekst: ui("ui.lib.prikbord.het_gemeentelijk_zwembad_geeft_in") },
  samen: { titel: ui("ui.lib.prikbord.woensdagmiddag_naar_de_speeltuin"), tekst: ui("ui.lib.prikbord.wij_zijn_nieuw_hier_kinderen") },
  spullen: { titel: ui("ui.lib.prikbord.kinderfiets_20_inch_25"), tekst: ui("ui.lib.prikbord.ophalen_in_het_dorp_afrekenen") },
  lenen: { titel: ui("ui.lib.prikbord.autostoeltje_te_leen_voor_opa"), tekst: ui("ui.lib.prikbord.van_20_tot_27_december") },
};

// Voor nu één prikbord per land: Spanje, Nederland, Duitsland en Engeland. Spanjaarden geven tips over Spanje, Nederlanders over Nederland.
// Komen er veel berichten, dan kunnen we later per streek opsplitsen; de database kent de vorm "land-naam" al.
export type Regio = { id: string; naam: string; vlag: string };
export const REGIOS: Regio[] = [
  { id: "es-spanje", naam: ui("ui.lib.prikbord.spanje"), vlag: "🇪🇸" },
  { id: "nl-nederland", naam: ui("ui.lib.prikbord.nederland"), vlag: "🇳🇱" },
  { id: "de-duitsland", naam: ui("ui.lib.prikbord.duitsland"), vlag: "🇩🇪" },
  { id: "gb-engeland", naam: ui("ui.lib.prikbord.engeland"), vlag: "🇬🇧" },
];
export const STANDAARD_REGIO = REGIOS[0].id;
export const regioVan = (id: string | null | undefined) => REGIOS.find((r) => r.id === id);

// Zelfde controle als in de database.
export const REGIO_VORM = /^(es|nl|it|de|gb)-[a-z0-9-]{2,40}$/;


// "1 u", "3 dagen", "gisteren", of een datum.
export function hoeLang(iso: string, nu = Date.now()) {
  const min = Math.max(0, Math.round((nu - new Date(iso).getTime()) / 60000));
  if (min < 1) return ui("ui.lib.prikbord.net");
  if (min < 60) return uiv("ui.lib.prikbord.n_min", { n: min });
  const uur = Math.round(min / 60);
  if (uur < 24) return uiv("ui.lib.prikbord.n_u", { n: uur });
  const dag = Math.round(uur / 24);
  if (dag === 1) return ui("ui.lib.prikbord.gisteren");
  if (dag < 7) return uiv("ui.lib.prikbord.n_dagen", { n: dag });
  const taal = huidigeLeesTaal();
  return new Date(iso).toLocaleDateString(pakket(taal)?.stem ?? taal, { day: "numeric", month: "short" });
}
