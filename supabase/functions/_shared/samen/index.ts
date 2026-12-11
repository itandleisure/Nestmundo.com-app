// Alle spellen die je samen (of tegen een vogel) kunt spelen.
import { VIER } from "./vier.ts";
import { DRIE } from "./drie.ts";
import { HOKJES } from "./hokjes.ts";
import { ZEE } from "./zee.ts";
import type { SpelRegels } from "./types.ts";

export * from "./types.ts";
export * from "./vier.ts";
export * from "./drie.ts";
export * from "./hokjes.ts";
export * from "./zee.ts";

export type SamenSpelId = "vier" | "zee" | "hokjes" | "drie";
export const SAMEN_SPELLEN: SamenSpelId[] = ["vier", "zee", "hokjes", "drie"];

// deno-lint-ignore no-explicit-any
export const REGELS: Record<SamenSpelId, SpelRegels<any, any>> = { vier: VIER, zee: ZEE, hokjes: HOKJES, drie: DRIE };

export const isSamenSpel = (x: unknown): x is SamenSpelId => typeof x === "string" && (SAMEN_SPELLEN as string[]).includes(x);

// Spelletjes tijdens het bellen met opa en oma: de vier van Samen spelen plus een paar extra.
import { PAAR } from "./paar.ts";
import { DAM } from "./dam.ts";
import { SCHAAK } from "./schaak.ts";
import { TEKEN } from "./teken.ts";
export * from "./paar.ts";
export * from "./dam.ts";
export * from "./schaak.ts";
export * from "./teken.ts";

export type BelSpelId = SamenSpelId | "paar" | "dam" | "schaak" | "teken";
export const BEL_SPELLEN: BelSpelId[] = ["vier", "drie", "paar", "teken", "zee", "hokjes", "dam", "schaak"];
// deno-lint-ignore no-explicit-any
export const BEL_REGELS: Record<BelSpelId, SpelRegels<any, any>> = { ...REGELS, paar: PAAR, dam: DAM, schaak: SCHAAK, teken: TEKEN };
export const isBelSpel = (x: unknown): x is BelSpelId => typeof x === "string" && (BEL_SPELLEN as string[]).includes(x);
