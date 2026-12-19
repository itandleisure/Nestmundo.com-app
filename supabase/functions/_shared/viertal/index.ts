import { KAART } from "./kaart.ts";
import { PAD } from "./pad.ts";
import { TEGEL } from "./tegel.ts";
import type { Regels } from "./types.ts";

export * from "./types.ts";
export * from "./kaart.ts";
export * from "./pad.ts";
export * from "./tegel.ts";

export type ViertalSpelId = "kaart" | "pad" | "tegel";
export const VIERTAL_SPELLEN: ViertalSpelId[] = ["kaart", "pad", "tegel"];
// deno-lint-ignore no-explicit-any
export const VIERTAL_REGELS: Record<ViertalSpelId, Regels<any, any>> = { kaart: KAART, pad: PAD, tegel: TEGEL };
export const isViertalSpel = (x: unknown): x is ViertalSpelId => typeof x === "string" && (VIERTAL_SPELLEN as string[]).includes(x);
