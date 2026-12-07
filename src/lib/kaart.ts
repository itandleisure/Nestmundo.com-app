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
}

// Speeltuin, minigolf of bowling uit OpenStreetMap (niet in onze database; foto's en tips erbij kan wel via plek_ref "osm:...").
export interface OsmPlek { ref: string; naam: string; soort: "Speeltuin" | "Minigolf" | "Bowling"; lat: number; lng: number; website: string }

// Eén legenda voor de hele kaart. Nieuwe soort? Ook toevoegen in de check van public.plekken.soort.
export const SOORTEN = [
  { id: "Speeltuin", icoon: "🛝", kleur: "#2e7d32" },
  { id: "Binnen spelen", kort: "Binnen", icoon: "🤸", kleur: "#00897b" },
  { id: "Pretpark", icoon: "🎢", kleur: "#8e24aa" },
  { id: "Minigolf", icoon: "⛳", kleur: "#43a047" },
  { id: "Bowling", icoon: "🎳", kleur: "#5e35b1" },
  { id: "Klimbos", kort: "Klimbos", icoon: "🧗", kleur: "#6d4c41" },
  { id: "Dieren", kort: "Dierentuin", icoon: "🦒", kleur: "#ef6c00" },
  { id: "Zwembad", icoon: "🏊", kleur: "#0277bd" },
  { id: "Strand", icoon: "🏖️", kleur: "#e0a100" },
  { id: "Natuur", icoon: "🌳", kleur: "#689f38" },
  { id: "Wandelen", icoon: "🥾", kleur: "#8d6e63" },
  { id: "Museum", icoon: "🏛️", kleur: "#3949ab" },
  { id: "Cultuur", icoon: "🏰", kleur: "#c2185b" },
  { id: "Restaurant met speelhoek", kort: "Eten + spelen", icoon: "🧸", kleur: "#f06292" },
  { id: "Restaurant", icoon: "🍽️", kleur: "#c4502b" },
  { id: "Overig", icoon: "📍", kleur: "#546e7a" },
] as const;
export type Soort = (typeof SOORTEN)[number];
export const soortVan = (id: string): Soort => SOORTEN.find((s) => s.id === id) ?? SOORTEN[SOORTEN.length - 1];
export const soortKort = (s: Soort) => ("kort" in s ? s.kort : s.id);

// Gratis of betaald. Een plek kan het zelf zeggen (prijs); anders kiezen we op soort.
// Cultuur en Overig: weten we niet, die tonen we alleen bij "Alles".
export type Prijs = "gratis" | "betaald";
const GRATIS_SOORTEN = ["Speeltuin", "Strand", "Natuur", "Wandelen"];
const BETAALD_SOORTEN = ["Pretpark", "Dieren", "Zwembad", "Minigolf", "Bowling", "Klimbos", "Binnen spelen", "Museum",
  "Restaurant met speelhoek", "Restaurant"];
export function standaardPrijs(soort: string): Prijs | null {
  if (GRATIS_SOORTEN.includes(soort)) return "gratis";
  if (BETAALD_SOORTEN.includes(soort)) return "betaald";
  return null;
}
export const prijsVan = (p: { soort: string; prijs?: Prijs | null }): Prijs | null => p.prijs ?? standaardPrijs(p.soort);
export const prijsTekst = (x: Prijs | null) => (x === "gratis" ? "Gratis" : x === "betaald" ? "Betaald" : "");

// Startpunt als we nog niets weten: de proefregio rond Málaga.
export const START: [number, number] = [36.72, -4.42];
export const START_ZOOM = 9;

// Kaarttegels. Later te vervangen door een betaalde aanbieder (MapTiler e.d.) via VITE_KAART_TEGELS.
export const TEGELS = import.meta.env.VITE_KAART_TEGELS || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TEGELS_BRON = import.meta.env.VITE_KAART_BRON
  || '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

export function leeftijdTekst(min: number | null, max: number | null) {
  if (min == null && max == null) return "alle leeftijden";
  if (min == null || min === 0) return max == null ? "alle leeftijden" : `tot ${max} jaar`;
  if (max == null) return `vanaf ${min} jaar`;
  return `${min}–${max} jaar`;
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
  const vraag = async (q: string) => {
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
  if (!res.ok) throw new Error("OpenStreetMap gaf geen antwoord");
  const d = await res.json();
  const lijst: OsmPlek[] = (d.elements ?? []).map((el: {
    type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string>;
  }) => {
    const soort = el.tags?.leisure === "miniature_golf" ? "Minigolf" : el.tags?.leisure === "bowling_alley" ? "Bowling" : "Speeltuin";
    return {
      ref: `osm:${el.type}/${el.id}`,
      naam: el.tags?.name || soort,
      soort,
      website: veiligeLink((el.tags?.website || el.tags?.["contact:website"] || "").replace(/^http:/, "https:")),
      lat: el.lat ?? el.center?.lat ?? 0,
      lng: el.lon ?? el.center?.lon ?? 0,
    } as OsmPlek;
  }).filter((p: OsmPlek) => p.lat && p.lng);
  osmCache.set(sleutel, lijst);
  return lijst;
}
