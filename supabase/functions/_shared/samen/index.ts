// Alle spellen die je samen (online, tijdens het bellen met opa en oma, of tegen een vogel) kunt spelen.
import { VIER } from "./vier.ts";
import { DRIE } from "./drie.ts";
import { HOKJES } from "./hokjes.ts";
import { ZEE } from "./zee.ts";
import { PAAR } from "./paar.ts";
import { DAM } from "./dam.ts";
import { SCHAAK } from "./schaak.ts";
import { TEKEN } from "./teken.ts";
import type { SpelRegels } from "./types.ts";

export * from "./types.ts";
export * from "./vier.ts";
export * from "./drie.ts";
export * from "./hokjes.ts";
export * from "./zee.ts";
export * from "./paar.ts";
export * from "./dam.ts";
export * from "./schaak.ts";
export * from "./teken.ts";

// Online Samen spelen en bellen met opa en oma gebruiken dezelfde acht spellen.
export type SamenSpelId = "vier" | "zee" | "hokjes" | "drie" | "paar" | "dam" | "schaak" | "teken";
export const SAMEN_SPELLEN: SamenSpelId[] = ["vier", "zee", "hokjes", "drie", "paar", "dam", "schaak", "teken"];

// deno-lint-ignore no-explicit-any
export const REGELS: Record<SamenSpelId, SpelRegels<any, any>> = {
  vier: VIER, zee: ZEE, hokjes: HOKJES, drie: DRIE, paar: PAAR, dam: DAM, schaak: SCHAAK, teken: TEKEN,
};

export const isSamenSpel = (x: unknown): x is SamenSpelId => typeof x === "string" && (SAMEN_SPELLEN as string[]).includes(x);

// Online tegen elkaar (elk op een eigen tablet, om de beurt). Teken en Raad niet: dat speel je live samen
// (de één tekent terwijl de ander kijkt), dus alleen tijdens het bellen.
export const ONLINE_SPELLEN: SamenSpelId[] = ["zee", "vier", "hokjes", "drie", "paar", "dam", "schaak"];
export const isOnlineSpel = (x: unknown): x is SamenSpelId => typeof x === "string" && (ONLINE_SPELLEN as string[]).includes(x);

// Spelletjes tijdens het bellen met opa en oma (zelfde lijst, in de volgorde van het belscherm).
export type BelSpelId = SamenSpelId;
export const BEL_SPELLEN: BelSpelId[] = ["vier", "drie", "paar", "teken", "zee", "hokjes", "dam", "schaak"];
export const BEL_REGELS = REGELS;
export const isBelSpel = isSamenSpel;
