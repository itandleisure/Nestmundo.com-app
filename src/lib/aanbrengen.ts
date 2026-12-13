// Aanbrengen (doorverwijzen): gezinnen nodigen andere gezinnen uit met hun eigen code, partners (bloggers, scholen,
// makelaars) met een partnercode. Het nieuwe gezin krijgt korting op het eerste jaar; wie aanbrengt krijgt een maand
// gratis (gezin) of commissie (partner). Regels en bedragen staan in de database (migratie 20261213070000_aanbrengen.sql).
//
// Een link met ?ref=CODE (www.nestmundo.com of app.nestmundo.com) bewaart de code op dit toestel, zodat hij na het
// aanmaken van het gezin vanzelf gekoppeld wordt. Dat is alleen de code die de ouder zelf meebracht; geen tracking.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { supabase } from "./supabase";

const Doorverwijzing = registerPlugin<{ lees(): Promise<{ referrer?: string }> }>("Doorverwijzing");

const OPSLAG = "nestmundo_ref";
const NETJES = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
// De landingspagina op de website (www.nestmundo.com/uitgenodigd/) in de taal van wie deelt; Engels voor talen zonder eigen pagina.
const LANDING: Record<string, string> = { nl: "uitgenodigd/", en: "en/invited/", es: "es/invitacion/", de: "de/eingeladen/" };
export const deelAdres = (code: string, taal = "nl") =>
  `https://www.nestmundo.com/${LANDING[taal.slice(0, 2)] ?? LANDING.en}?ref=${encodeURIComponent(code)}`;

/** Bij het openen van de app: staat er ?ref=CODE in het adres, dan onthouden we die code. */
export function refUitAdres() {
  try {
    const c = NETJES(new URLSearchParams(window.location.search).get("ref") ?? "");
    if (c.length >= 4) localStorage.setItem(OPSLAG, c);
  } catch { /* geen opslag: dan typt de ouder de code zelf in */ }
}
/** Android-app: de code uit de Google Play-link (install referrer), één keer na de installatie. */
export async function refUitWinkel() {
  if (Capacitor.getPlatform() !== "android") return;
  const GELEZEN = "nestmundo_ref_winkel";
  try {
    if (localStorage.getItem(GELEZEN)) return;
    const { referrer } = await Doorverwijzing.lees();
    localStorage.setItem(GELEZEN, "1");
    const c = NETJES(new URLSearchParams(referrer ?? "").get("ref") ?? "");
    if (c.length >= 4 && !localStorage.getItem(OPSLAG)) localStorage.setItem(OPSLAG, c);
  } catch { /* oude app zonder plug-in of geen Google Play: dan typt de ouder de code zelf in */ }
}
export const bewaardeRef = () => { try { return localStorage.getItem(OPSLAG); } catch { return null; } };
export const vergeetRef = () => { try { localStorage.removeItem(OPSLAG); } catch { /* niets */ } };

export interface MijnCode {
  code: string; actief: boolean; korting_centen: number; max_per_jaar: number;
  aangemeld: number; betaald: number; maanden_onderweg: number; maanden_gekregen: number;
}
export interface Koppeling {
  gekoppeld: boolean; code?: string; soort?: "gezin" | "partner"; korting?: boolean; korting_centen: number;
  standaard_korting_centen?: number;
  kan_koppelen?: boolean; kan_wijzigen?: boolean;
}
export type KoppelFout = "onbekend" | "eigen_code" | "al_klant" | "al_gekoppeld";

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const mijnCode = (gezin: string) => rpc<MijnCode>("aanbreng_mijn_code", { p_family: gezin });
export const mijnKoppeling = (gezin: string) => rpc<Koppeling>("aanbreng_mijn_koppeling", { p_family: gezin });
export const ontkoppelen = (gezin: string) => rpc<void>("aanbreng_ontkoppelen", { p_family: gezin });
export async function codeControleren(code: string): Promise<{ geldig: boolean; korting_centen?: number }> {
  return rpc("aanbreng_code_controleren", { p_code: NETJES(code) });
}
export async function koppelen(gezin: string, code: string): Promise<{ ok: boolean; fout?: KoppelFout; code?: string }> {
  return rpc("aanbreng_koppelen", { p_family: gezin, p_code: NETJES(code) });
}

/** Een meegebrachte code (uit een ?ref-link) koppelen zodra er een gezin is. Lukt het niet, dan vergeten we hem. */
export async function bewaardeRefKoppelen(gezin: string): Promise<void> {
  const c = bewaardeRef();
  if (!c) return;
  try {
    const k = await mijnKoppeling(gezin);
    if (!k.gekoppeld && k.kan_koppelen) await koppelen(gezin, c);
    vergeetRef();
  } catch { /* later opnieuw */ }
}

export interface PartnerOverzicht {
  code: string; naam: string | null; actief: boolean; commissie_pct: number; korting_centen: number;
  wachtdagen: number; commissie_maanden: number; min_uitbetaling_centen: number;
  aangemeld: number; betaald: number;
  per_munt: { munt: string; wacht: number | null; vrij: number | null; uitbetaald: number | null }[];
  maanden: { maand: string; betalingen: number; commissie: number | null }[];
  uitbetalingen: { op: string; munt: string; bedrag: number; kenmerk: string | null }[];
}
export const partnerOverzicht = (token: string) => rpc<PartnerOverzicht | null>("aanbreng_partner_overzicht", { p_token: token });

export const bedrag = (centen: number, taal: string, munt = "EUR") =>
  (centen / 100).toLocaleString(taal, { style: "currency", currency: munt, minimumFractionDigits: centen % 100 ? 2 : 0 });
