import { APP_VERSIE } from "../version";

// Vraagt bij de server het nieuwste versienummer op (zonder cache).
export async function nieuwsteVersie(): Promise<number | null> {
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return null;
    const j = (await r.json()) as { versie?: number };
    return typeof j.versie === "number" ? j.versie : null;
  } catch {
    return null;
  }
}

// Herladen via een adres met ?v=<nummer>, zodat een telefoon niet de oude pagina uit zijn geheugen pakt.
export function laadVersie(v: number) {
  const u = new URL(location.href);
  u.searchParams.set("v", String(v));
  location.replace(u.toString());
}

// Kijkt of er een nieuwe versie is; zo ja, dan herladen. Geeft terug wat er gebeurde.
export async function zoekUpdate(): Promise<"nieuw" | "actueel" | "offline"> {
  const v = await nieuwsteVersie();
  if (v == null) return "offline";
  if (v > APP_VERSIE) {
    // Niet blijven herladen als de nieuwe versie nog niet overal klaarstaat.
    if (sessionStorage.getItem("nestmundo.herladen") === String(v)) return "actueel";
    sessionStorage.setItem("nestmundo.herladen", String(v));
    laadVersie(v);
    return "nieuw";
  }
  return "actueel";
}

// Bij openen en bij terugkomen in de app vanzelf kijken (hooguit eens per 10 minuten).
export function startUpdateControle() {
  const u = new URL(location.href);
  if (u.searchParams.has("v")) { u.searchParams.delete("v"); history.replaceState(history.state, "", u.toString()); }
  let laatst = 0;
  const kijk = () => {
    if (Date.now() - laatst < 10 * 60_000) return;
    laatst = Date.now();
    zoekUpdate();
  };
  kijk();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") kijk(); });
}
