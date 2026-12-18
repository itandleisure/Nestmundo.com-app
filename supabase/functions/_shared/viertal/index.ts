// Alle spellen voor 2 tot 4 spelers (Viertal). Online via de serverfunctie `viertal`, offline in de app.
import { KAART } from "./kaart.ts";
import type { Regels } from "./types.ts";

export * from "./types.ts";
export * from "./kaart.ts";

export type ViertalSpelId = "kaart";
export const VIERTAL_SPELLEN: ViertalSpelId[] = ["kaart"];
// deno-lint-ignore no-explicit-any
export const VIERTAL_REGELS: Record<ViertalSpelId, Regels<any, any>> = { kaart: KAART };
export const isViertalSpel = (x: unknown): x is ViertalSpelId => typeof x === "string" && (VIERTAL_SPELLEN as string[]).includes(x);
