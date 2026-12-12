import { vertaald, ui, uiv, datumTaal } from "./taalpakket";
import { errText, supabase } from "./supabase";

// Taalcoaches: gedeelde teksten en hulpjes voor ouders, kinderen, coaches en het leslokaal.

export const GROEPEN = [
  { id: "3-5", label: uiv("ui.lib.coaches.leeftijd_jaar", { a: "3-5" }) },
  { id: "6-7", label: uiv("ui.lib.coaches.leeftijd_jaar", { a: "6-7" }) },
  { id: "8-9", label: uiv("ui.lib.coaches.leeftijd_jaar", { a: "8-9" }) },
  { id: "10-12", label: uiv("ui.lib.coaches.leeftijd_jaar", { a: "10-12" }) },
  { id: "ouders", label: ui("ui.lib.coaches.ouders") },
] as const;
export const groepLabel = (g: string) => GROEPEN.find((x) => x.id === g)?.label ?? g;

export const TALEN: Record<string, string> = vertaald("app.coaches.nederlands");
export const LAND: Record<string, string> = { ES: ui("ui.lib.coaches.woont_in_spanje"), NL: ui("ui.lib.coaches.woont_in_nederland"), anders: ui("ui.lib.coaches.woont_elders") };

export const REDENEN = [
  { id: "voelde_niet_goed", label: ui("ui.lib.coaches.het_voelde_niet_goed") },
  { id: "ongepast", label: ui("ui.lib.coaches.iets_ongepasts_gezegd_of_gedaan") },
  { id: "contact_buiten_app", label: ui("ui.lib.coaches.wilde_contact_buiten_de_app") },
  { id: "kwaliteit", label: ui("ui.lib.coaches.les_was_niet_goed") },
  { id: "anders", label: ui("ui.lib.coaches.iets_anders") },
] as const;

export const euro = (cent: number) => `€ ${(cent / 100).toFixed(2).replace(".", ",")}`;
// Een les duurt altijd 60 minuten (kennismaking 15). Gelijk aan coach_lesduur in de database.
export const lesduur = (_g?: string) => 60;
export const lesprijs = (uurprijs: number, duur: number) => Math.round((uurprijs * duur) / 60 / 50) * 50;

export const tijdTekst = (iso: string) =>
  new Date(iso).toLocaleString(datumTaal(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const uurTekst = (iso: string) => new Date(iso).toLocaleTimeString(datumTaal(), { hour: "2-digit", minute: "2-digit" });

// Serverfunctie aanroepen en een nette foutmelding teruggeven.
export async function serverFunctie<T = Record<string, unknown>>(naam: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(naam, { body });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const j = ctx && typeof ctx.json === "function" ? await ctx.json().catch(() => null) : null;
    throw new Error((j as { error?: string } | null)?.error ?? errText(error));
  }
  return data as T;
}

// Na een verslag of annulering: geld naar de coach of terug naar het gezin (stil, op de achtergrond).
export const verwerkGeld = () => serverFunctie("coach-stripe", { actie: "verwerk" }).catch(() => {});
