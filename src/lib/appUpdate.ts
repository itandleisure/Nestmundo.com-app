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

export async function startAppUpdates() {
  if (!Capacitor.isNativePlatform()) return;
  // Laat weten dat deze versie goed opstart; anders zet de app zelf de vorige versie terug.
  try { await CapacitorUpdater.notifyAppReady(); } catch { /* ingebouwde versie */ }
  try {
    const r = await fetch(LAATSTE, { cache: "no-store" });
    if (!r.ok) return;
    const l = (await r.json()) as Laatste;
    if (!l.id || l.id === __BUNDEL_ID__ || l.appVersie < APP_VERSIE) return;
    const { niveau } = await Kindermodus.appInfo();
    if (l.niveau > niveau) return; // heeft een nieuwere app uit de winkel nodig
    const lijst = await CapacitorUpdater.list().catch(() => ({ bundles: [] as { id: string; version: string; status: string }[] }));
    const al = lijst.bundles.find((b) => b.version === l.id && b.status !== "error");
    const bundel = al ?? (await CapacitorUpdater.download({ url: l.url, version: l.id }));
    await CapacitorUpdater.next({ id: bundel.id });
  } catch {
    // Geen internet of iets ging mis: volgende keer opnieuw.
  }
}
