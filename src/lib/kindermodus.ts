// Kindermodus op een Android-tablet (alleen in de Nestmundo-app, niet in de browser):
// Nestmundo wordt het startscherm en haalt zichzelf terug als een kind een andere app opent.
// Uitzetten kan alleen met de ouderpincode van het gezin.
import { Capacitor, registerPlugin } from "@capacitor/core";
import bcrypt from "bcryptjs";
import { supabase } from "./supabase";
import { isNetwerkFout, metLimiet } from "./offline";
import { ui, uiv } from "./taalpakket";

export interface KindermodusStatus {
  aan: boolean;
  startscherm: boolean;
  gebruikstoegang: boolean;
  overAndereApps: boolean;
}

interface KindermodusPlugin {
  status(): Promise<KindermodusStatus>;
  kiesStartscherm(): Promise<void>;
  vraagGebruikstoegang(): Promise<void>;
  vraagOverAndereApps(): Promise<void>;
  zetAan(): Promise<void>;
  zetUit(): Promise<void>;
  appInfo(): Promise<{ niveau: number }>;
}

export const Kindermodus = registerPlugin<KindermodusPlugin>("Kindermodus");

/** Kan deze tablet de kindermodus gebruiken? Alleen in de Android-app. */
export const kindermodusMogelijk = (): boolean => Capacitor.getPlatform() === "android";

export const allesKlaar = (s: KindermodusStatus | null) => !!s && s.startscherm && s.gebruikstoegang && s.overAndereApps;

// --- Ouderpincode -------------------------------------------------------------------------------------------
// De echte controle gebeurt op de server. Lukt die (of het zetten van de pincode) op deze tablet, dan bewaren we
// een versleutelde kopie, zodat een ouder er ook zonder internet uit kan.
const CACHE = "nestmundo.ouderpin";

async function sha(tekst: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(tekst));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function bewaarKopie(pin: string) {
  const zout = crypto.getRandomValues(new Uint32Array(2)).join("-");
  localStorage.setItem(CACHE, JSON.stringify({ zout, hash: await sha(`${zout}:${pin}`) }));
}

async function klooptKopie(pin: string): Promise<boolean | null> {
  try {
    const raw = localStorage.getItem(CACHE);
    if (!raw) return null;
    const { zout, hash } = JSON.parse(raw) as { zout: string; hash: string };
    return (await sha(`${zout}:${pin}`)) === hash;
  } catch {
    return null;
  }
}

export const pinGeldig = (pin: string) => /^[0-9]{4,6}$/.test(pin);

/** Ouderpincode instellen of wijzigen (ouder is ingelogd). */
export async function zetOuderpincode(familyId: string, pin: string): Promise<string | null> {
  const { error } = await supabase.rpc("set_parent_pin", { p_family_id: familyId, p_pin: pin });
  if (error) return error.message;
  await bewaarKopie(pin);
  return null;
}

export async function heeftOuderpincode(familyId: string): Promise<boolean> {
  const { data } = await supabase.rpc("has_parent_pin", { p_family_id: familyId });
  return data === true;
}

export type PinUitslag = { ok: true } | { ok: false; fout: string };

// --- Ouderpincode zonder internet -----------------------------------------------------------------------------
// De tablet bewaart de versleutelde pincode van de server (bcrypt). Zo kan een ouder ook zonder internet (in het
// vliegtuig) de pincode intikken. Ververst zodra de tablet internet heeft, dus een nieuwe pincode werkt vanzelf.
// Ook hier: na 5 keer fout een kwartier wachten.
const HASH = "nestmundo.ouderpin.bcrypt";
const POGINGEN = "nestmundo.ouderpin.fout";

/** Haal de versleutelde ouderpincode op voor deze tablet (stil; zonder internet gebeurt er niets). */
export async function verversOuderpincodeKopie(deviceToken: string): Promise<void> {
  const { data, error } = await metLimiet(supabase.rpc("device_parent_pin_hash", { p_device_token: deviceToken }));
  if (error) return;
  try {
    const nieuw = typeof data === "string" && data.startsWith("$2") ? data : null;
    // Andere pincode dan we kenden (de ouder heeft hem gewijzigd): de oude kopie weg, zodat alleen de nieuwe werkt.
    if (nieuw !== localStorage.getItem(HASH)) { localStorage.removeItem(CACHE); localStorage.removeItem(POGINGEN); }
    if (nieuw) localStorage.setItem(HASH, nieuw); else localStorage.removeItem(HASH);
  } catch { /* vol */ }
}

function foutePogingen(): number[] {
  try { return (JSON.parse(localStorage.getItem(POGINGEN) || "[]") as number[]).filter((t) => t > Date.now() - 15 * 60_000); } catch { return []; }
}

/** Pincode controleren op de tablet zelf. null = er is geen kopie op deze tablet. */
async function controleerOpTablet(pin: string): Promise<PinUitslag | null> {
  const fout = foutePogingen();
  if (fout.length >= 5) return { ok: false, fout: ui("ui.lib.kindermodus.te_vaak_geprobeerd") };
  // De kopie van de server (altijd de nieuwste pincode) gaat voor; anders de oudere kopie van deze tablet.
  const hash = localStorage.getItem(HASH);
  let goed: boolean | null = null;
  if (hash) { try { goed = await bcrypt.compare(pin, hash); } catch { goed = null; } }
  if (goed === null) goed = await klooptKopie(pin);
  if (goed === null) return null;
  if (goed) { try { localStorage.removeItem(POGINGEN); } catch { /* vol */ } return { ok: true }; }
  try { localStorage.setItem(POGINGEN, JSON.stringify([...fout, Date.now()])); } catch { /* vol */ }
  const over = 4 - fout.length;
  return { ok: false, fout: ui("ui.lib.kindermodus.pincode_klopt_niet") + (over > 0 ? uiv("ui.lib.kindermodus.nog_n_keer", { n: over }) : "") };
}

/** Ouderpincode controleren op de tablet (met de apparaatcode; er is hier geen ouder ingelogd). */
export async function controleerOuderpincode(deviceToken: string, pin: string): Promise<PinUitslag> {
  const { data, error } = await supabase.rpc("device_check_parent_pin", { p_device_token: deviceToken, p_pin: pin });
  if (error) {
    // Geen internet: dan de kopie op deze tablet.
    return (await controleerOpTablet(pin)) ?? { ok: false, fout: ui("ui.lib.kindermodus.controleren_lukt_niet") };
  }
  const r = data as { ok: boolean; reason?: string; attempts_left?: number };
  if (r.ok) {
    await bewaarKopie(pin);
    return { ok: true };
  }
  if (r.reason === "locked") return { ok: false, fout: ui("ui.lib.kindermodus.te_vaak_geprobeerd") };
  if (r.reason === "nopin") return { ok: false, fout: ui("ui.lib.kindermodus.geen_ouderpincode") };
  if (r.reason === "device") return { ok: false, fout: ui("ui.lib.kindermodus.tablet_niet_meer_klaargezet") };
  return { ok: false, fout: ui("ui.lib.kindermodus.pincode_klopt_niet") + (r.attempts_left != null ? uiv("ui.lib.kindermodus.nog_n_keer", { n: r.attempts_left }) : "") };
}

export type ExtraUitslag = { ok: true; offline: boolean } | { ok: false; fout: string };

/**
 * Extra speeltijd geven met de ouderpincode, op de tablet van het kind.
 * Met internet controleert de server de pincode en telt de minuten meteen mee.
 * Zonder internet controleert de tablet de pincode en bewaart `bewaarOffline` de minuten tot er weer internet is.
 */
export async function geefExtraMetPincode(
  deviceToken: string, memberId: string, minuten: number, pin: string, bewaarOffline: (id: string) => void,
): Promise<ExtraUitslag> {
  const id = crypto.randomUUID();
  const { data, error } = await metLimiet(supabase.rpc("device_grant_bonus", {
    p_device_token: deviceToken, p_pin: pin, p_member_id: memberId, p_minutes: minuten, p_client_id: id,
  }));
  if (error) {
    if (!isNetwerkFout(error) && navigator.onLine) return { ok: false, fout: ui("ui.lib.kindermodus.controleren_lukt_niet") };
    const r = await controleerOpTablet(pin);
    if (!r) return { ok: false, fout: ui("ui.lib.kindermodus.extra_geen_kopie") };
    if (!r.ok) return r;
    bewaarOffline(id);
    return { ok: true, offline: true };
  }
  const r = data as { ok: boolean; reason?: string; attempts_left?: number };
  if (r.ok) { await bewaarKopie(pin); return { ok: true, offline: false }; }
  if (r.reason === "locked") return { ok: false, fout: ui("ui.lib.kindermodus.te_vaak_geprobeerd") };
  if (r.reason === "nopin") return { ok: false, fout: ui("ui.lib.kindermodus.geen_ouderpincode") };
  if (r.reason === "device") return { ok: false, fout: ui("ui.lib.kindermodus.tablet_niet_meer_klaargezet") };
  return { ok: false, fout: ui("ui.lib.kindermodus.pincode_klopt_niet") + (r.attempts_left != null ? uiv("ui.lib.kindermodus.nog_n_keer", { n: r.attempts_left }) : "") };
}

// --- Instellen in één keer ------------------------------------------------------------------------------------
// Tijdens het instellen kan Android Nestmundo opnieuw starten (vooral bij "startscherm"). Met deze vlag gaat het
// instellen daarna gewoon verder, in plaats van dat de ouder opnieuw moet inloggen of beginnen.
const BEZIG = "nestmundo.kindermodus.instellen";
export const instellenBezig = (): boolean => { try { return localStorage.getItem(BEZIG) === "1"; } catch { return false; } };
export function zetInstellenBezig(bezig: boolean) {
  try { if (bezig) localStorage.setItem(BEZIG, "1"); else localStorage.removeItem(BEZIG); } catch { /* vol */ }
}

export type KindermodusStap = "overAndereApps" | "gebruikstoegang" | "startscherm";
/** Volgorde: eerst "weergeven over andere apps" (dan komt Nestmundo vanzelf terug), het startscherm als laatste. */
export const STAPPEN: KindermodusStap[] = ["overAndereApps", "gebruikstoegang", "startscherm"];
export const volgendeStap = (s: KindermodusStatus | null): KindermodusStap | null =>
  s ? STAPPEN.find((k) => !s[k]) ?? null : null;
export function vraagStap(k: KindermodusStap): Promise<void> {
  if (k === "overAndereApps") return Kindermodus.vraagOverAndereApps();
  if (k === "gebruikstoegang") return Kindermodus.vraagGebruikstoegang();
  return Kindermodus.kiesStartscherm();
}
