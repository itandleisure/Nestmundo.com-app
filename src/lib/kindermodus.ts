// Kindermodus op een Android-tablet (alleen in de Nestmundo-app, niet in de browser):
// Nestmundo wordt het startscherm en haalt zichzelf terug als een kind een andere app opent.
// Uitzetten kan alleen met de ouderpincode van het gezin.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { supabase } from "./supabase";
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

/** Ouderpincode controleren op de tablet (met de apparaatcode; er is hier geen ouder ingelogd). */
export async function controleerOuderpincode(deviceToken: string, pin: string): Promise<PinUitslag> {
  const { data, error } = await supabase.rpc("device_check_parent_pin", { p_device_token: deviceToken, p_pin: pin });
  if (error) {
    // Geen internet: dan de kopie op deze tablet.
    const kopie = await klooptKopie(pin);
    if (kopie === true) return { ok: true };
    if (kopie === false) return { ok: false, fout: ui("ui.lib.kindermodus.pincode_klopt_niet") };
    return { ok: false, fout: ui("ui.lib.kindermodus.controleren_lukt_niet") };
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
