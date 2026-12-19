// Updates van de app zonder de Play Store / App Store (alleen in de Android/iOS-app).
// Bij elke start kijkt de app op de achtergrond op app.nestmundo.com of er een nieuwere versie van de webapp is.
// Zo ja, dan haalt hij die op; de volgende keer dat de app opstart, draait de nieuwe versie. Zonder internet
// gebeurt er niets en werkt de app gewoon met de versie die er al is.
// Een nieuwe versie die meer van de telefoon vraagt dan deze app kan (een hoger "app-niveau"), wordt overgeslagen:
// daarvoor is een gewone update in de winkel nodig.
import { Capacitor } from "@capacitor/core";
import { CapacitorUpdater } from "@capgo/capacitor-updater";
import { APP_VERSIE } from "../version";
import { Kindermodus } from "./kindermodus";

declare const __BUNDEL_ID__: string;
const LAATSTE = "https://app.nestmundo.com/app-bundel/laatste.json";

interface Laatste { id: string; appVersie: number; niveau: number; url: string }

export type AppUpdateUitslag = "klaar" | "actueel" | "offline" | "winkel";

// Een opgehaalde nieuwe versie die nog niet draait. Op een kindertablet (Nestmundo is daar het startscherm)
// start de app bijna nooit opnieuw; daarom zet het kinderscherm hem erop op een rustig moment (zie zetUpdateErop).
let klaarId: string | null = null;
const GEPROBEERD = "nestmundo.appupdate.geprobeerd";

/** Kijkt op app.nestmundo.com of er een nieuwere versie is en haalt die op. Zet hem nog niet aan. */
export async function zoekAppUpdate(): Promise<AppUpdateUitslag> {
  if (!Capacitor.isNativePlatform()) return "actueel";
  try {
    const r = await fetch(LAATSTE, { cache: "no-store" });
    if (!r.ok) return "offline";
    const l = (await r.json()) as Laatste;
    if (!l.id || l.id === __BUNDEL_ID__ || l.appVersie < APP_VERSIE) return "actueel";
    const { niveau } = await Kindermodus.appInfo();
    if (l.niveau > niveau) return "winkel"; // heeft een nieuwere app uit de winkel nodig
    const lijst = await CapacitorUpdater.list().catch(() => ({ bundles: [] as { id: string; version: string; status: string }[] }));
    const al = lijst.bundles.find((b) => b.version === l.id && b.status !== "error");
    const bundel = al ?? (await CapacitorUpdater.download({ url: l.url, version: l.id }));
    await CapacitorUpdater.next({ id: bundel.id });
    klaarId = bundel.id;
    return "klaar";
  } catch {
    return "offline";
  }
}

/** Staat er een opgehaalde nieuwe versie klaar die nog niet draait? */
export function updateKlaar(): boolean {
  if (!klaarId) return false;
  try { return localStorage.getItem(GEPROBEERD) !== klaarId; } catch { return true; }
}

/** De opgehaalde versie nu aanzetten (de app laadt opnieuw). Eén poging per versie, zodat hij nooit blijft herladen. */
export async function zetUpdateErop(): Promise<void> {
  if (!updateKlaar() || !klaarId) return;
  try { localStorage.setItem(GEPROBEERD, klaarId); } catch { /* vol */ }
  try { await CapacitorUpdater.set({ id: klaarId }); } catch { /* dan bij de volgende start */ }
}

export async function startAppUpdates() {
  if (!Capacitor.isNativePlatform()) return;
  // Laat weten dat deze versie goed opstart; anders zet de app zelf de vorige versie terug.
  try { await CapacitorUpdater.notifyAppReady(); } catch { /* ingebouwde versie */ }
  // Bij het starten kijken, en daarna ook als de tablet weer aangaat (hooguit eens per uur).
  let laatst = Date.now();
  void zoekAppUpdate();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || Date.now() - laatst < 60 * 60_000) return;
    laatst = Date.now();
    void zoekAppUpdate();
  });
  // Een kindertablet kan dagen aan blijven: dan ook af en toe tussendoor kijken.
  window.setInterval(() => { if (Date.now() - laatst >= 3 * 60 * 60_000) { laatst = Date.now(); void zoekAppUpdate(); } }, 15 * 60_000);
}

/**
 * Voor de knop "Zoek naar updates" (ouder) en "Nieuwe versie?" (kind): zoeken en, als er iets is, meteen aanzetten.
 * voorHetHerstarten: gebeurt vlak voordat de app opnieuw laadt (bijv. Nesto die zegt dat er iets nieuws is).
 */
export async function zoekEnZetErop(voorHetHerstarten?: () => Promise<void>): Promise<AppUpdateUitslag> {
  const r = await zoekAppUpdate();
  if (r === "klaar") {
    try { localStorage.removeItem(GEPROBEERD); } catch { /* vol */ }
    if (voorHetHerstarten) await voorHetHerstarten().catch(() => {});
    await zetUpdateErop();
  }
  return r;
}
