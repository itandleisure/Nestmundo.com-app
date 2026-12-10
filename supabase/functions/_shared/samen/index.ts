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
