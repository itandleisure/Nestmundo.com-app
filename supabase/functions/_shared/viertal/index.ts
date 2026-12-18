import { KAART } from "./kaart.ts";
import { PAD } from "./pad.ts";
import type { Regels } from "./types.ts";

export * from "./types.ts";
export * from "./kaart.ts";
export * from "./pad.ts";

export type ViertalSpelId = "kaart" | "pad";
export const VIERTAL_SPELLEN: ViertalSpelId[] = ["kaart", "pad"];
// deno-lint-ignore no-explicit-any
export const VIERTAL_REGELS: Record<ViertalSpelId, Regels<any, any>> = { kaart: KAART, pad: PAD };
export const isViertalSpel = (x: unknown): x is ViertalSpelId => typeof x === "string" && (VIERTAL_SPELLEN as string[]).includes(x);
