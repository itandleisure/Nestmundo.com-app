import { TIJDZONES_PER_LAND } from "./tijdzonesData";
import { huidigeLeesTaal } from "./taalpakket";

// Land en tijdzone van een gezin. De dag (speeltijd, klusjes, stickers) begint om middernacht in de tijdzone van het gezin.

export const browserTijdzone = (): string => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "Europe/Madrid"; }
};

// Landnamen in de taal van de app (Spaans gezin ziet "España", "Países Bajos"). Per taal een eigen vertaler.
const namen = new Map<string, Intl.DisplayNames>();
export function landNaam(code: string, taal = huidigeLeesTaal()): string {
  try {
    let n = namen.get(taal);
    if (!n) { n = new Intl.DisplayNames([taal, "nl"], { type: "region" }); namen.set(taal, n); }
    return n.of(code) ?? code;
  } catch { return code; }
}

// Alle landen, op naam gesorteerd. Nederland, België, Spanje, Duitsland en Portugal bovenaan voor snel kiezen.
const BOVENAAN = ["NL", "BE", "ES", "DE", "PT", "FR", "IT", "GB"];
export function alleLanden(taal = huidigeLeesTaal()): { code: string; naam: string }[] {
  const rest = Object.keys(TIJDZONES_PER_LAND).filter((c) => !BOVENAAN.includes(c))
    .map((code) => ({ code, naam: landNaam(code, taal) }))
    .sort((a, b) => a.naam.localeCompare(b.naam, taal));
  return [...BOVENAAN.map((code) => ({ code, naam: landNaam(code, taal) })), ...rest];
}
export const BOVENAAN_AANTAL = BOVENAAN.length;

export const tijdzonesVan = (land: string): string[] => TIJDZONES_PER_LAND[land] ?? [];

// Leesbare naam van een tijdzone: "America/Argentina/Buenos_Aires" wordt "Buenos Aires".
export const tijdzoneNaam = (tz: string) => tz.split("/").pop()!.replace(/_/g, " ");

// Raad het land uit de tijdzone van het toestel (bijv. Europe/Madrid -> ES).
export function raadLand(tz = browserTijdzone()): string | null {
  for (const [land, zones] of Object.entries(TIJDZONES_PER_LAND)) if (zones.includes(tz)) return land;
  return null;
}

// Tijdzone bij een land: die van het toestel als die in dat land ligt, anders de hoofdtijdzone van het land.
export function tijdzoneVoor(land: string, huidig?: string | null): string {
  const zones = tijdzonesVan(land);
  if (huidig && zones.includes(huidig)) return huidig;
  const toestel = browserTijdzone();
  return zones.includes(toestel) ? toestel : zones[0] ?? "Europe/Madrid";
}
