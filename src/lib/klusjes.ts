import { supabase } from "./supabase";
import { ui } from "./taalpakket";

export type Band = "3-5" | "6-7" | "8-9" | "10-12";
export type Pot = "uitgeven" | "sparen" | "geven";
// Vorm van de beloning die ouders per kind kiezen. Leeg (null) = volgens de leeftijdsgroep.
export type Vorm = "muntjes" | "euros" | "speeltijd" | null;
export const VORMEN: { id: Vorm; label: string; uitleg: string }[] = [
  { id: null, label: ui("ui.lib.klusjes.volgens_leeftijd"), uitleg: ui("ui.lib.klusjes.zoals_past_bij_de_leeftijdsgroep") },
  { id: "muntjes", label: "🪙 Muntjes", uitleg: ui("ui.lib.klusjes.muntjes_tellen_geen_bedragen") },
  { id: "euros", label: ui("ui.lib.klusjes.euro_s_en_centen"), uitleg: ui("ui.lib.klusjes.bedragen_met_komma_zoals_0") },
  { id: "speeltijd", label: ui("ui.lib.klusjes.alleen_speeltijd"), uitleg: ui("ui.lib.klusjes.klusjes_leveren_extra_speeltijd_op") },
];

// Hoe het kind geld ziet: de leeftijdsgroep, of de vorm die de ouders kozen.
// Muntjes: kleuters zonder bedragen, oudere kinderen muntjes met getallen. Euro's: met komma; 10-12 houdt de potjes.
export function weergave(band: Band | null | undefined, vorm: Vorm | undefined): Band | null | undefined {
  if (vorm === "muntjes") return band === "3-5" ? "3-5" : "6-7";
  if (vorm === "euros") return band === "10-12" ? "10-12" : "8-9";
  return band;
}

// Een klusje zoals het kind het vandaag ziet (functie klusjes_vandaag).
export interface KlusVandaag {
  id: string; picto: string; titel: string; eigen_titel: boolean;
  bedrag_cent: number; minuten: number; eenmalig: boolean;
  status: "wacht" | "goed" | "opnieuw" | null; bericht: string | null;
  kreeg_cent: number | null; kreeg_minuten: number | null;
  stickers?: number; kreeg_stickers?: number | null;
}

// Een klusje zoals de ouder het beheert (tabel klusjes).
export interface Klus {
  id: string; family_id: string; picto: string; titel: string; eigen_titel: boolean;
  member_ids: string[] | null; dagen: number[] | null; eenmalig: boolean;
  bedrag_cent: number; minuten: number; stickers?: number; actief: boolean; created_at: string;
}

export interface Boeking { id: number; pot: Pot; bedrag_cent: number; soort: string; omschrijving: string | null; created_at: string }

export interface Spaarpot {
  actief: boolean;
  vorm: Vorm;
  rente_pct: number;
  rente_max_cent: number;
  potjes: Record<Pot, number>;
  totaal: number;
  week_cent: number;
  weekdag: number;
  deel_sparen: number;
  deel_geven: number;
  doel: { naam: string | null; picto: string | null; cent: number } | null;
  boekingen: Boeking[];
}

export const DAGEN = ["ma", "di", "wo", "do", "vr", "za", "zo"];
export const DAG_LANG = ["maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"];
export const POT_NAAM: Record<Pot, string> = { uitgeven: ui("ui.lib.klusjes.uitgeven"), sparen: ui("ui.lib.klusjes.sparen"), geven: ui("ui.lib.klusjes.geven") };

// Bedrag zoals een volwassene het leest: € 2,50.
export function euro(cent: number): string {
  const neg = cent < 0;
  const a = Math.abs(cent);
  return `${neg ? "- " : ""}€ ${Math.floor(a / 100)},${String(a % 100).padStart(2, "0")}`;
}

// Bedrag zoals het kind het leest, per leeftijdsgroep:
// 3-5 en 6-7 hele euro's en centen los ("3 euro en 50 cent"), 8-12 met komma ("€ 3,50").
export function geldVoorKind(cent: number, band: Band | null | undefined): string {
  if (band === "8-9" || band === "10-12") return euro(cent);
  const e = Math.floor(Math.abs(cent) / 100);
  const c = Math.abs(cent) % 100;
  if (!e && !c) return "0 euro";
  return [e ? `${e} euro` : "", c ? `${c} cent` : ""].filter(Boolean).join(" en ");
}

// Hoeveel weken nog sparen voor een doel.
export function wekenTotDoel(nog: number, perWeek: number): number | null {
  if (nog <= 0) return 0;
  if (perWeek <= 0) return null;
  return Math.ceil(nog / perWeek);
}

export async function haalSpaarpot(memberId: string): Promise<Spaarpot | null> {
  const { data, error } = await supabase.rpc("zakgeld_status", { p_member_id: memberId });
  if (error) { console.warn("spaarpot", error); return null; }
  return data as Spaarpot;
}

export async function haalKlusjesVandaag(memberId: string): Promise<KlusVandaag[] | null> {
  const { data, error } = await supabase.rpc("klusjes_vandaag", { p_member_id: memberId });
  if (error) { console.warn("klusjes", error); return null; }
  return (data as KlusVandaag[]) ?? [];
}

// Welke goedgekeurde klusjes het kind al gezien heeft (voor het feestje), alleen op dit toestel.
const GEZIEN = (memberId: string) => `nm.klusjes.gezien.${memberId}`;
export function nieuwGoedgekeurd(memberId: string, lijst: KlusVandaag[]): KlusVandaag[] {
  let gezien: string[] = [];
  try { gezien = JSON.parse(localStorage.getItem(GEZIEN(memberId)) ?? "[]"); } catch { gezien = []; }
  const dag = new Date().toLocaleDateString("sv-SE");
  const sleutels = lijst.filter((k) => k.status === "goed").map((k) => `${dag}:${k.id}`);
  const nieuw = lijst.filter((k) => k.status === "goed" && !gezien.includes(`${dag}:${k.id}`));
  try { localStorage.setItem(GEZIEN(memberId), JSON.stringify(sleutels)); } catch { /* vol */ }
  return nieuw;
}
