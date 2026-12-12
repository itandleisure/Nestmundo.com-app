import type { Session } from "@supabase/supabase-js";
import { ui } from "./taalpakket";
import { Capacitor } from "@capacitor/core";

// Hulp voor gebruik zonder internet. Alleen gegevens van de eigen gebruiker blijven op dit toestel.

// Is dit een fout omdat er geen internet is (en niet omdat iets echt mis is)?
export function isNetwerkFout(e: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const x = e as { name?: string; message?: string } | null;
  if (x?.name === "AuthRetryableFetchError") return true;
  return /failed to fetch|load failed|networkerror|network request failed/i.test(String(x?.message ?? e ?? ""));
}

// Zonder (goed) internet kan een vraag aan de server lang blijven hangen. Na een paar seconden geven we op
// en doen we alsof er geen internet is, zodat de app terugvalt op wat er op het toestel staat.
export async function metLimiet<T extends { error: unknown }>(vraag: PromiseLike<T>, ms = 8000): Promise<T> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return { data: null, error: { message: ui("ui.lib.offline.failed_to_fetch_offline") } } as unknown as T;
  let klok: ReturnType<typeof setTimeout> | undefined;
  const opgeven = new Promise<T>((ok) => {
    klok = setTimeout(() => ok({ data: null, error: { message: ui("ui.lib.offline.failed_to_fetch_te_traag") } } as unknown as T), ms);
  });
  try { return await Promise.race([Promise.resolve(vraag), opgeven]); } finally { clearTimeout(klok); }
}

// De inlogsessie zoals Supabase die op dit toestel bewaart. Zonder internet kan Supabase een verlopen
// sessie niet vernieuwen en geeft dan "geen sessie"; dan gebruiken we deze, tot er weer internet is.
export function bewaardeSessie(): Session | null {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !/^sb-.+-auth-token$/.test(k)) continue;
      const s = JSON.parse(localStorage.getItem(k) || "null");
      if (s?.user?.id && s?.refresh_token) return s as Session;
    }
  } catch { /* niets */ }
  return null;
}

// Kleine stukjes tekst (geen foto's) op dit toestel bewaren, per gebruiker, zodat Uitjes ook zonder internet werkt.
// Bij uitloggen gaat alles weer weg (zie wisOffline).
const PREFIX = "nestmundo.offline.";
export type Bewaard<T> = { uid: string; tijd: string; data: T };
export function leesOffline<T>(uid: string, naam: string): Bewaard<T> | null {
  try {
    const x = JSON.parse(localStorage.getItem(PREFIX + naam) || "null") as Bewaard<T> | null;
    return x && x.uid === uid ? x : null;
  } catch { return null; }
}
export function bewaarOffline<T>(uid: string, naam: string, data: T) {
  try { localStorage.setItem(PREFIX + naam, JSON.stringify({ uid, tijd: new Date().toISOString(), data })); } catch { /* toestel vol: dan maar niet */ }
}
// Per uitje (tips, eigen notitie): alleen de laatst geopende uitjes bewaren.
const MAX_PER_UITJE = 60;
export function leesUitje<T>(uid: string, naam: string, ref: string): Bewaard<T> | null {
  const alles = leesOffline<Record<string, { tijd: string; data: T }>>(uid, naam)?.data ?? {};
  const x = alles[ref];
  return x ? { uid, tijd: x.tijd, data: x.data } : null;
}
export function bewaarUitje<T>(uid: string, naam: string, ref: string, data: T) {
  const alles = { ...(leesOffline<Record<string, { tijd: string; data: T }>>(uid, naam)?.data ?? {}) };
  alles[ref] = { tijd: new Date().toISOString(), data };
  const sleutels = Object.keys(alles).sort((a, b) => alles[b].tijd.localeCompare(alles[a].tijd));
  for (const k of sleutels.slice(MAX_PER_UITJE)) delete alles[k];
  bewaarOffline(uid, naam, alles);
}
export function wisOffline() {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k?.startsWith(PREFIX)) localStorage.removeItem(k);
  }
  // Bewaarde voorleesstemmen (zie lib/voorlezen.ts) ook weg.
  if (typeof caches !== "undefined") caches.delete("nestmundo-voorlezen").catch(() => {});
}

// Service worker aanmelden, zodat de app ook zonder internet opent (alleen in de echte app, niet tijdens ontwikkelen).
export function startOffline() {
  // In de Android/iOS-app zit alles al op het toestel en regelt appUpdate.ts nieuwe versies; daar geen service worker.
  if (!import.meta.env.PROD || !("serviceWorker" in navigator) || Capacitor.isNativePlatform()) return;
  window.addEventListener("load", () => { navigator.serviceWorker.register("/sw.js").catch(() => {}); });
}
