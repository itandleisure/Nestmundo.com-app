import { ui, uiv } from "./taalpakket";
// Uitjes (kaart met leuke plekken): soorten, hulpjes en de koppelingen met OpenStreetMap.
// Privacy: de app stuurt nooit gegevens van het gezin naar een kaartdienst. Alleen de kaarttegels,
// de zoekvraag "naam + plaats" van een plek en (voor speeltuinen) het kaartvak dat je bekijkt.

export interface KaartPlek {
  id: string; naam: string; soort: string; plaats: string; omschrijving: string;
  leeftijd_min: number | null; leeftijd_max: number | null;
  lat: number | null; lng: number | null; info_link: string;
  van_ons: boolean; van_nestmundo: boolean; status: "zichtbaar" | "verborgen"; mag_terugzetten: boolean;
  duimpjes: number; mijn_duim: boolean; fotos: number; created_at: string;
  reacties?: number;
  prijs?: "gratis" | "betaald" | null;
  kenmerken?: string[];
}

// Speeltuin, minigolf of bowling uit OpenStreetMap (niet in onze database; foto's en tips erbij kan wel via plek_ref "osm:...").
export interface OsmPlek { ref: string; naam: string; soort: "Speeltuin" | "Minigolf" | "Bowling"; lat: number; lng: number; website: string }

// Eén legenda voor de hele kaart. Nieuwe soort? Ook toevoegen in de check van public.plekken.soort.
// `id` staat zo in de database (Nederlands, niet vertalen); `label` en `kort` zijn de namen op het scherm.
export const SOORTEN = [
  { id: "Speeltuin", label: ui("ui.lib.kaart.speeltuin"), icoon: "🛝", kleur: "#2e7d32" },
  { id: "Indoor speelparadijs", label: ui("ui.lib.kaart.indoor_speelparadijs"), kort: ui("ui.lib.kaart.speelparadijs"), icoon: "🤸", kleur: "#00897b" },
  { id: "Trampolinepark", label: ui("ui.lib.kaart.trampolinepark"), kort: ui("ui.lib.kaart.trampoline"), icoon: "🦘", kleur: "#d81b60" },
  { id: "Pretpark", label: ui("ui.lib.kaart.pretpark"), icoon: "🎢", kleur: "#8e24aa" },
  { id: "Waterpark", label: ui("ui.lib.kaart.waterpark"), icoon: "💦", kleur: "#039be5" },
  { id: "Minigolf", label: ui("ui.lib.kaart.minigolf"), icoon: "⛳", kleur: "#43a047" },
  { id: "Bowling", label: ui("ui.lib.kaart.bowling"), icoon: "🎳", kleur: "#5e35b1" },
  { id: "Klimbos", label: ui("ui.lib.kaart.klimbos"), icoon: "🧗", kleur: "#6d4c41" },
  { id: "Klimhal", label: ui("ui.lib.kaart.klimhal"), icoon: "🪨", kleur: "#795548" },
  { id: "Skatepark", label: ui("ui.lib.kaart.skatepark"), icoon: "🛹", kleur: "#455a64" },
  { id: "IJsbaan", label: ui("ui.lib.kaart.ijsbaan"), icoon: "⛸️", kleur: "#4fc3f7" },
  { id: "Dieren", label: ui("ui.lib.kaart.dieren"), kort: ui("ui.lib.kaart.dierentuin"), icoon: "🦒", kleur: "#ef6c00" },
  { id: "Kinderboerderij", label: ui("ui.lib.kaart.kinderboerderij"), icoon: "🐐", kleur: "#9e9d24" },
  { id: "Zwembad", label: ui("ui.lib.kaart.zwembad"), icoon: "🏊", kleur: "#0277bd" },
  { id: "Strand", label: ui("ui.lib.kaart.strand"), icoon: "🏖️", kleur: "#e0a100" },
  { id: "Natuur", label: ui("ui.lib.kaart.natuur"), icoon: "🌳", kleur: "#689f38" },
  { id: "Wandelen", label: ui("ui.lib.kaart.wandelen"), icoon: "🥾", kleur: "#8d6e63" },
  { id: "Museum", label: ui("ui.lib.kaart.museum"), icoon: "🏛️", kleur: "#3949ab" },
  { id: "Cultuur", label: ui("ui.lib.kaart.cultuur"), icoon: "🏰", kleur: "#c2185b" },
  { id: "Kindvriendelijk restaurant", label: ui("ui.lib.kaart.kindvriendelijk_restaurant"), kort: ui("ui.lib.kaart.kindvr_eten"), icoon: "🧸", kleur: "#f06292" },
  { id: "Restaurant", label: ui("ui.lib.kaart.restaurant"), icoon: "🍽️", kleur: "#c4502b" },
  { id: "Overig", label: ui("ui.lib.kaart.overig"), icoon: "📍", kleur: "#546e7a" },
] as const;
export type Soort = (typeof SOORTEN)[number];
export const soortVan = (id: string): Soort => SOORTEN.find((s) => s.id === id) ?? SOORTEN[SOORTEN.length - 1];
/** Korte naam op het scherm (tegels, chips). */
export const soortKort = (s: Soort) => ("kort" in s ? s.kort : s.label);
/** Volledige naam op het scherm bij een soort-id uit de database. */
export const soortNaam = (id: string) => SOORTEN.find((s) => s.id === id)?.label ?? id;

// Gratis of betaald. Een plek kan het zelf zeggen (prijs); anders kiezen we op soort.
// Cultuur en Overig: weten we niet, die tonen we alleen bij "Alles".
export type Prijs = "gratis" | "betaald";
// Soort-id's uit de database (niet vertalen).
const GRATIS_SOORTEN = ["Speeltuin", "Skatepark", "Strand", "Natuur", "Wandelen"];
const BETAALD_SOORTEN = ["Pretpark", "Waterpark", "Dieren", "Zwembad", "Minigolf", "Bowling", "Klimbos", "Klimhal", "IJsbaan", "Indoor speelparadijs",
  "Trampolinepark", "Museum", "Kindvriendelijk restaurant", "Restaurant"];
// Oude namen van soorten (bewaarde filters).
export const OUDE_SOORT: Record<string, string> = {
  Midgetgolf: "Minigolf", "Binnen spelen": "Indoor speelparadijs", "Restaurant met speelhoek": "Kindvriendelijk restaurant",
};

// Kenmerken (badges) naast de soort; hiermee deel je bv. stranden verder op. Zelfde lijst als in public.schone_kenmerken.
export const KENMERKEN = [
  { id: "kinderen", icoon: "🧒", tekst: ui("ui.lib.kaart.speciaal_voor_kinderen") },
  { id: "kinderfeestjes", icoon: "🎉", tekst: ui("ui.lib.kaart.kinderfeestjes") },
  { id: "regen", icoon: "🌧️", tekst: ui("ui.lib.kaart.ook_bij_regen") },
  { id: "speelplek", icoon: "🛝", tekst: ui("ui.lib.kaart.speelplek_erbij") },
  { id: "ondiep", icoon: "🌊", tekst: ui("ui.lib.kaart.rustig_ondiep_water") },
  { id: "schaduw", icoon: "🌳", tekst: ui("ui.lib.kaart.veel_schaduw") },
  { id: "skatepark", icoon: "🛹", tekst: ui("ui.lib.kaart.skatepark_erbij") },
] as const;
// Een kenmerk dat ook als soort telt: een speeltuin met "Skatepark erbij" komt ook bij het filter Skatepark.
const KENMERK_ALS_SOORT: Record<string, string> = { skatepark: "Skatepark" };
export const ookSoorten = (p: { kenmerken?: string[] }) =>
  (p.kenmerken ?? []).map((k) => KENMERK_ALS_SOORT[k]).filter(Boolean);
export const kenmerkVan = (id: string) => KENMERKEN.find((k) => k.id === id);

// Leeftijdsgroepen van Nestmundo. Een plek past als de leeftijden elkaar overlappen.
export const LEEFTIJDSGROEPEN = [
  { id: "3-5", min: 3, max: 5, tekst: uiv("ui.lib.kaart.min_max_jaar", { min: 3, max: 5 }) },
  { id: "6-7", min: 6, max: 7, tekst: uiv("ui.lib.kaart.min_max_jaar", { min: 6, max: 7 }) },
  { id: "8-9", min: 8, max: 9, tekst: uiv("ui.lib.kaart.min_max_jaar", { min: 8, max: 9 }) },
  { id: "10-12", min: 10, max: 12, tekst: uiv("ui.lib.kaart.min_max_jaar", { min: 10, max: 12 }) },
] as const;
export function pastBijLeeftijd(p: { leeftijd_min: number | null; leeftijd_max: number | null }, groepId: string) {
  const g = LEEFTIJDSGROEPEN.find((x) => x.id === groepId);
  if (!g) return true;
  return (p.leeftijd_min == null || p.leeftijd_min <= g.max) && (p.leeftijd_max == null || p.leeftijd_max >= g.min);
}
export function standaardPrijs(soort: string): Prijs | null {
  if (GRATIS_SOORTEN.includes(soort)) return "gratis";
  if (BETAALD_SOORTEN.includes(soort)) return "betaald";
  return null;
}
export const prijsVan = (p: { soort: string; prijs?: Prijs | null }): Prijs | null => p.prijs ?? standaardPrijs(p.soort);
export const prijsTekst = (x: Prijs | null) => (x === "gratis" ? ui("ui.lib.kaart.gratis") : x === "betaald" ? ui("ui.lib.kaart.betaald") : "");

// Startpunt als we nog niets weten: de proefregio rond Málaga.
export const START: [number, number] = [36.72, -4.42];
export const START_ZOOM = 9;

// Kaarttegels en adressen zoeken. De gratis diensten van OpenStreetMap verbieden druk gebruik door apps.
// Staat VITE_MAPTILER_KEY in Vercel (MapTiler, Zwitsers, AVG-proof), dan gebruiken we MapTiler voor tegels en zoeken.
// Zonder sleutel blijft alles werken op OpenStreetMap, goed genoeg voor de proef met een paar gezinnen.
// VITE_KAART_TEGELS kan elke andere aanbieder instellen (een URL met {z}/{x}/{y}).
const MAPTILER = (import.meta.env.VITE_MAPTILER_KEY as string | undefined)?.trim() || "";
const OSM_BRON = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';
export const TEGELS = import.meta.env.VITE_KAART_TEGELS
  || (MAPTILER ? `https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=${MAPTILER}` : "https://tile.openstreetmap.org/{z}/{x}/{y}.png");
export const TEGELS_BRON = import.meta.env.VITE_KAART_BRON
  || (MAPTILER ? `<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noreferrer">© MapTiler</a> ${OSM_BRON}` : OSM_BRON);

export function leeftijdTekst(min: number | null, max: number | null) {
  if (min == null && max == null) return ui("ui.lib.kaart.alle_leeftijden");
  if (min == null || min === 0) return max == null ? ui("ui.lib.kaart.alle_leeftijden") : uiv("ui.lib.kaart.tot_max_jaar", { max });
  if (max == null) return uiv("ui.lib.kaart.vanaf_min_jaar", { min });
  return uiv("ui.lib.kaart.min_max_jaar", { min, max });
}

export const veiligeLink = (u: string) => (/^https:\/\/[^\s"'<>]+$/i.test(u.trim()) ? u.trim() : "");
export const routeLink = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lng.toFixed(6)}`;
export const plekRef = (id: string) => `plek:${id}`;
export const plekUrl = (ref: string, naam: string, site = "") =>
  `/plek/${encodeURIComponent(ref)}?naam=${encodeURIComponent(naam)}${site ? `&site=${encodeURIComponent(site)}` : ""}`;
// Geen eigen website bekend? Dan zoeken we op naam en plaats (DuckDuckGo: volgt je niet).
export const zoekLink = (naam: string, plaats = "") =>
  `https://duckduckgo.com/?q=${encodeURIComponent([naam, plaats].filter(Boolean).join(" "))}`;

// Afstand in km (voor de lijst als je locatie bekend is; die locatie blijft op het toestel).
export function afstandKm(a: [number, number], b: [number, number]) {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// Coördinaten uit een kaartlink (Google Maps of OpenStreetMap), zonder iets op te vragen.
export function uitKaartLink(adres: string): { naam: string | null; ll: [number, number] | null } | null {
  let u: URL;
  try { u = new URL(adres.trim()); } catch { return null; }
  const s = decodeURIComponent(u.href.replace(/\+/g, " "));
  const naam = s.match(/\/maps\/place\/([^/@]+)/)?.[1]?.trim().slice(0, 120) ?? null;
  const getal = "(-?\\d{1,3}\\.\\d+)";
  const m = s.match(new RegExp(`!3d${getal}!4d${getal}`))
    ?? s.match(new RegExp(`@${getal},${getal}`))
    ?? s.match(new RegExp(`[?&](?:q|query|ll|destination|mlat)=${getal},\\s*${getal}`))
    ?? s.match(new RegExp(`#map=\\d+/${getal}/${getal}`));
  let ll: [number, number] | null = m ? [Number(m[1]), Number(m[2])] : null;
  if (!ll && u.searchParams.get("mlat") && u.searchParams.get("mlon")) {
    ll = [Number(u.searchParams.get("mlat")), Number(u.searchParams.get("mlon"))];
  }
  if (ll && (Math.abs(ll[0]) > 90 || Math.abs(ll[1]) > 180)) ll = null;
  return { naam, ll };
}

// Plek zonder speld (startplekken van Nestmundo) één keer opzoeken op naam en plaats.
// Het antwoord blijft op dit toestel bewaard, zodat we OpenStreetMap niet steeds opnieuw vragen.
const ZOEK_KEY = "kaart.gevonden.v1";
export function gevondenPlekken(): Record<string, [number, number] | null> {
  try { return JSON.parse(localStorage.getItem(ZOEK_KEY) || "{}"); } catch { return {}; }
}
export async function zoekOpNaam(naam: string, plaats: string): Promise<[number, number] | null> {
  const vraag = async (q: string): Promise<[number, number] | null> => {
    if (MAPTILER) {
      const r = await fetch(`https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json?limit=1&language=nl&key=${MAPTILER}`);
      const d = r.ok ? await r.json() : null;
      const c = d?.features?.[0]?.center;
      return Array.isArray(c) ? [Number(c[1]), Number(c[0])] : null;
    }
    const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=nl&q="
      + encodeURIComponent(q));
    const d = r.ok ? await r.json() : [];
    return d[0] ? [Number(d[0].lat), Number(d[0].lon)] as [number, number] : null;
  };
  return (await vraag(`${naam}, ${plaats}`)) ?? (plaats ? await vraag(plaats) : null);
}
export function bewaarGevonden(id: string, ll: [number, number] | null) {
  const g = gevondenPlekken();
  g[id] = ll;
  localStorage.setItem(ZOEK_KEY, JSON.stringify(g));
}

// Speeltuinen, minigolf- en bowlingbanen uit OpenStreetMap in het kaartvak (alleen als je ver genoeg ingezoomd bent).
const osmCache = new Map<string, OsmPlek[]>();
export async function osmPlekken(s: number, w: number, n: number, e: number): Promise<OsmPlek[]> {
  const r = (x: number) => x.toFixed(2);
  const sleutel = [r(s), r(w), r(n), r(e)].join(",");
  const bekend = osmCache.get(sleutel);
  if (bekend) return bekend;
  const q = `[out:json][timeout:15];(nwr["leisure"="playground"](${sleutel});nwr["leisure"="miniature_golf"](${sleutel});nwr["leisure"="bowling_alley"](${sleutel}););out center 400;`;
  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST", body: new URLSearchParams({ data: q }),
  });
  if (!res.ok) throw new Error(ui("ui.lib.kaart.openstreetmap_gaf_geen_antwoord"));
  const d = await res.json();
  const lijst: OsmPlek[] = (d.elements ?? []).map((el: {
    type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string>;
  }) => {
    const soort = el.tags?.leisure === "miniature_golf" ? "Minigolf" : el.tags?.leisure === "bowling_alley" ? "Bowling" : "Speeltuin";
    return {
      ref: `osm:${el.type}/${el.id}`,
      naam: el.tags?.name || soortNaam(soort),
      soort,
      website: veiligeLink((el.tags?.website || el.tags?.["contact:website"] || "").replace(/^http:/, "https:")),
      lat: el.lat ?? el.center?.lat ?? 0,
      lng: el.lon ?? el.center?.lon ?? 0,
    } as OsmPlek;
  }).filter((p: OsmPlek) => p.lat && p.lng);
  osmCache.set(sleutel, lijst);
  return lijst;
}
