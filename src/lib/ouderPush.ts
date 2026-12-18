import { Capacitor } from "@capacitor/core";
import { supabase } from "./supabase";

// Pushberichten voor ouders: een berichtje op de telefoon zodra er een tekening of klusje ter beoordeling staat.
// Werkt in de browser en als web-app op het beginscherm (Android, en iPhone vanaf iOS 16.4 via "Zet op beginscherm").
// In de Android-app zelf (nog) niet: daar draait geen service worker.

const b64 = (s: string) => {
  const p = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export const pushKan = () => !Capacitor.isNativePlatform() && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const pushInApp = () => Capacitor.isNativePlatform();
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const opBeginscherm = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

const registratie = () => navigator.serviceWorker.register("/sw.js");

/** Staat push aan op dit toestel? null = weten we (nog) niet. */
export async function pushStaatAan(): Promise<boolean> {
  if (!pushKan()) return false;
  try { return !!(await (await registratie()).pushManager.getSubscription()); } catch { return false; }
}

export class PushFout extends Error { constructor(public soort: "niet_toegestaan" | "mislukt") { super(soort); } }

export async function pushAanzetten(familyId: string) {
  if ((await Notification.requestPermission()) !== "granted") throw new PushFout("niet_toegestaan");
  try {
    const { data, error } = await supabase.functions.invoke("ouder-melding", { body: { actie: "sleutel" } });
    if (error || !data?.publiek) throw error ?? new Error("geen sleutel");
    const reg = await registratie();
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ??
      await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(data.publiek) });
    const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
    const apparaat = isIos() ? "iPhone/iPad" : /android/i.test(navigator.userAgent) ? "Android" : "Computer";
    const { error: e2 } = await supabase.rpc("ouder_push_aanmelden",
      { p_family_id: familyId, p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_apparaat: apparaat });
    if (e2) throw e2;
  } catch (e) {
    console.warn(e);
    throw new PushFout("mislukt");
  }
}

export async function pushUitzetten() {
  const sub = await (await registratie()).pushManager.getSubscription();
  if (sub) {
    await supabase.rpc("ouder_push_afmelden", { p_endpoint: sub.endpoint });
    await sub.unsubscribe();
  }
}

export async function pushTest(): Promise<number> {
  const { data, error } = await supabase.functions.invoke("ouder-melding", { body: { actie: "test" } });
  if (error) throw error;
  return (data?.verstuurd as number) ?? 0;
}

/** Na het versturen van een tekening of klusje: laat de server de ouders een berichtje sturen. Fouten negeren. */
export function meldOuders() {
  supabase.functions.invoke("ouder-melding", { body: {} }).catch(() => {});
}

/** Getal op het app-icoon (web-app op het beginscherm). 0 haalt het weg. */
export function zetAppGetal(n: number) {
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  if (n > 0) nav.setAppBadge?.(n).catch(() => {});
  else nav.clearAppBadge?.().catch(() => {});
}
