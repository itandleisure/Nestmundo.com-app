// Ouder op de kindertablet: inloggen met de ouderpincode (zie supabase/functions/ouder-pincode).
// Zo'n sessie op de kindertablet stopt vanzelf na 10 minuten niets doen, zodat een kind niet als ouder verder kan.
const KEY = "nestmundo.tabletouder";
export const TABLET_OUDER_MINUTEN = 10;

export function markeerTabletOuder() { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* vol */ } }
export function wisTabletOuder() { try { localStorage.removeItem(KEY); } catch { /* vol */ } }
export function isTabletOuder(): boolean { try { return !!localStorage.getItem(KEY); } catch { return false; } }
export function tabletOuderActief() { if (isTabletOuder()) markeerTabletOuder(); }
export function tabletOuderVerlopen(): boolean {
  try {
    const t = Number(localStorage.getItem(KEY) || 0);
    return !!t && Date.now() - t > TABLET_OUDER_MINUTEN * 60_000;
  } catch { return false; }
}
