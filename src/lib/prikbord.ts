// Prikbord per regio: ouders plaatsen een hulpvraag, een tip, iets om samen te doen, spullen te geef of te koop,
// of iets om te lenen. Alleen ouders zien het prikbord; kinderen nooit.

export const SOORTEN = [
  { id: "hulp", label: "Hulpvraag", kort: "Hulp", icoon: "🙋", kleur: "#1f4e79", bg: "#e6eef7" },
  { id: "tip", label: "Tip", kort: "Tips", icoon: "💡", kleur: "#8a6100", bg: "#fff4d6" },
  { id: "samen", label: "Samen iets doen", kort: "Samen", icoon: "👋", kleur: "#0a7a55", bg: "#e3f6ef" },
  { id: "spullen", label: "Te geef of te koop", kort: "Spullen", icoon: "🎁", kleur: "#b04a1f", bg: "#fdebe1" },
  { id: "lenen", label: "Lenen", kort: "Lenen", icoon: "🤝", kleur: "#5a4a8a", bg: "#eeeaf7" },
] as const;
export type Soort = (typeof SOORTEN)[number]["id"];
export const soortVan = (id: string | null | undefined) => SOORTEN.find((s) => s.id === id);

export const VOORBEELD: Record<Soort, { titel: string; tekst: string }> = {
  hulp: { titel: "Wie kent een Nederlandstalige huisarts?", tekst: "Onze dochter heeft oorpijn en ons Spaans is nog niet zo goed." },
  tip: { titel: "Gratis zwemles in de zomer", tekst: "Het gemeentelijk zwembad geeft in juli gratis les aan kinderen tot 12 jaar." },
  samen: { titel: "Woensdagmiddag naar de speeltuin?", tekst: "Wij zijn nieuw hier, kinderen van 5 en 7. Wie gaat mee?" },
  spullen: { titel: "Kinderfiets 20 inch, €25", tekst: "Ophalen in het dorp. Afrekenen regelen we zelf." },
  lenen: { titel: "Autostoeltje te leen voor opa en oma", tekst: "Van 20 tot 27 december, ze komen op bezoek." },
};

// Voor nu één prikbord per land: Spanje, Nederland, Duitsland en Engeland. Spanjaarden geven tips over Spanje, Nederlanders over Nederland.
// Komen er veel berichten, dan kunnen we later per streek opsplitsen; de database kent de vorm "land-naam" al.
export type Regio = { id: string; naam: string; vlag: string };
export const REGIOS: Regio[] = [
  { id: "es-spanje", naam: "Spanje", vlag: "🇪🇸" },
  { id: "nl-nederland", naam: "Nederland", vlag: "🇳🇱" },
  { id: "de-duitsland", naam: "Duitsland", vlag: "🇩🇪" },
  { id: "gb-engeland", naam: "Engeland", vlag: "🇬🇧" },
];
export const STANDAARD_REGIO = REGIOS[0].id;
export const regioVan = (id: string | null | undefined) => REGIOS.find((r) => r.id === id);

// Zelfde controle als in de database.
export const REGIO_VORM = /^(es|nl|it|de|gb)-[a-z0-9-]{2,40}$/;

export const TAALNAAM: Record<string, string> = {
  nl: "het Nederlands", es: "het Spaans", en: "het Engels", de: "het Duits", fr: "het Frans", pt: "het Portugees", it: "het Italiaans",
};

// "1 u", "3 dagen", "gisteren", of een datum.
export function hoeLang(iso: string, nu = Date.now()) {
  const min = Math.max(0, Math.round((nu - new Date(iso).getTime()) / 60000));
  if (min < 1) return "net";
  if (min < 60) return `${min} min`;
  const uur = Math.round(min / 60);
  if (uur < 24) return `${uur} u`;
  const dag = Math.round(uur / 24);
  if (dag === 1) return "gisteren";
  if (dag < 7) return `${dag} dagen`;
  return new Date(iso).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
}
