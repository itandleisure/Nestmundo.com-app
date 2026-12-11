// Regelmatig verversen, maar alleen als het scherm in beeld is. Staat de app op de achtergrond of is de tablet
// op slot, dan vragen we niets aan de server. Komt het scherm terug in beeld, dan verversen we meteen één keer.
// Zo blijft de server rustig, ook met tienduizenden gezinnen tegelijk.
export function verversInBeeld(fn: () => void, ms: number): () => void {
  const t = window.setInterval(() => { if (document.visibilityState === "visible") fn(); }, ms);
  const terug = () => { if (document.visibilityState === "visible") fn(); };
  document.addEventListener("visibilitychange", terug);
  return () => { window.clearInterval(t); document.removeEventListener("visibilitychange", terug); };
}
