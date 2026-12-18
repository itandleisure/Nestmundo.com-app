import { supabase } from "../../../../lib/supabase";
import { isSelfPlay } from "../../../../lib/session";
import { boom, type Blok, type Punt, type Wereld } from "./banen";

// Zelf bouwen in Wolkenwereld: wat een kind neerzet (blokken, springkussens, lava, vlaggetjes, de ster, munten,
// bomen en de plek waar je begint) en hoe dat een speelbare wereld wordt.
//
// Bewaren: altijd eerst op dit toestel (bouwen en spelen werkt zonder internet). Met internet gaat het ook naar
// Supabase (tabel wolkenwereld_banen), zodat broers, zussen en ouders uit hetzelfde gezin de wereld kunnen spelen.
// Alleen het eigen gezin kan een gedeelde wereld zien (beveiligingsregels in de database). Geen vreemden, geen chat.

export type BouwSoort = "blok" | "veer" | "lava" | "vlag" | "ster" | "munt" | "boom" | "start";
export interface Bouwsel { t: BouwSoort; x: number; y: number; z: number; k?: number }

export const C = 2;        // breedte van een vakje (meter)
export const H = 1;        // hoogte van een laag: precies op te springen
export const VLOER = 5;    // het grasveld loopt van vakje -5 tot 5
export const RAND = 8;     // verder dan dit mag je niet bouwen
export const HOOGTE = 10;  // zoveel lagen hoog
export const MAX = 400;    // zoveel dingen in één wereld
export const BOUW_KLEUREN = [0x3d8fd1, 0xefc56b, 0xeba07a, 0x8e5bd6, 0x3aa66a, 0xc8643b, 0xf4f1ea, 0x5a5f6a];
/** Dingen waar je op kunt staan en op kunt bouwen. */
export const VAST: BouwSoort[] = ["blok", "lava", "vlag", "ster"];
/** Hiervan is er maar één: opnieuw neerzetten verplaatst hem. */
export const EEN: BouwSoort[] = ["start", "ster"];

export const sleutel = (x: number, y: number, z: number) => `${x},${y},${z}`;

/** Het blok dat bij een bouwsel hoort (munten en de startplek zijn geen blok). */
export function bouwBlok(it: Bouwsel, nr = 0): Blok | null {
  const x = it.x * C, z = it.z * C, y = it.y * H;
  const kubus = { x, y: y + H / 2, z, sx: C / 2, sy: H / 2, sz: C / 2 };
  switch (it.t) {
    case "blok": return { ...kubus, soort: "steen", kleur: BOUW_KLEUREN[it.k ?? 0] ?? BOUW_KLEUREN[0] };
    case "lava": return { ...kubus, soort: "lava" };
    case "vlag": return { ...kubus, soort: "check", nr };
    case "ster": return { ...kubus, soort: "finish" };
    case "veer": return { x, y: y + 0.1, z, sx: 0.8, sy: 0.1, sz: 0.8, soort: "veer" };
    case "boom": return boom(x, z, y);
    default: return null;
  }
}

/** De vloer: een groot grasveld, een zwevend eiland. */
export function vloerBlok(): Blok {
  const half = VLOER * C + C / 2;
  return { x: 0, y: -0.5, z: 0, sx: half, sy: 0.5, sz: half, soort: "gras", eiland: true };
}

/** Een zelfgebouwde wereld omzetten naar een wereld voor de 3D-motor. */
export function wereldUitBouw(items: Bouwsel[]): Wereld {
  const blokken: Blok[] = [vloerBlok()];
  const munten: Punt[] = [];
  let nr = 0, finish: Punt | undefined, start: Bouwsel | undefined;
  for (const it of items) {
    if (it.t === "munt") { munten.push({ x: it.x * C, y: it.y * H + 0.8, z: it.z * C }); continue; }
    if (it.t === "start") { start = it; continue; }
    if (it.t === "vlag") nr++;
    const b = bouwBlok(it, nr);
    if (!b) continue;
    if (it.t === "ster") finish = { x: b.x, y: b.y + b.sy, z: b.z };
    blokken.push(b);
  }
  // Zonder startplek begin je in het midden, bovenop wat daar staat.
  let s = start ?? { t: "start", x: 0, y: 0, z: 0 };
  const vast = new Set(items.filter((i) => VAST.includes(i.t)).map((i) => sleutel(i.x, i.y, i.z)));
  while (vast.has(sleutel(s.x, s.y, s.z)) && s.y < HOOGTE + 1) s = { ...s, y: s.y + 1 };
  const sp = { x: s.x * C, y: s.y * H, z: s.z * C };
  return {
    blokken, start: sp, munten, vlaggen: nr, finish, lina: { x: sp.x + 2, y: 0, z: sp.z + 2 },
    tijd: 0, levens: 0, valTijd: 0.7, terugTijd: 3, bodem: -10,
  };
}

/** Een nieuwe wereld begint met een klein trapje, een vlaggetje en de ster, zodat je meteen ziet hoe het werkt. */
export function beginWereld(): Bouwsel[] {
  return [
    { t: "start", x: 0, y: 0, z: -3 },
    { t: "blok", x: 0, y: 0, z: 0, k: 0 },
    { t: "blok", x: 0, y: 0, z: 1, k: 1 },
    { t: "blok", x: 0, y: 1, z: 1, k: 1 },
    { t: "munt", x: 0, y: 2, z: 1 },
    { t: "ster", x: 0, y: 0, z: 3 },
  ];
}

/** Alleen wat klopt (een wereld van de server of uit het geheugen kan oud of kapot zijn). */
export function schoon(data: unknown): Bouwsel[] {
  if (!Array.isArray(data)) return [];
  const soorten: BouwSoort[] = ["blok", "veer", "lava", "vlag", "ster", "munt", "boom", "start"];
  const heel = (n: unknown, min: number, max: number) => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
  return data.filter((i): i is Bouwsel => !!i && soorten.includes(i.t) && heel(i.x, -RAND, RAND) && heel(i.z, -RAND, RAND) && heel(i.y, 0, HOOGTE - 1)
    && (i.k === undefined || heel(i.k, 0, BOUW_KLEUREN.length - 1))).slice(0, MAX);
}

// ---------- bewaren ----------

export interface EigenWereld {
  id: string; naam: string; data: Bouwsel[]; gedeeld: boolean; bijgewerkt: string;
  maker?: string; makerNaam?: string; // bij werelden van een gezinslid
  nogSturen?: boolean;                // nog niet in Supabase (geen internet)
}

const sMijn = (m?: string) => `nm.wolkenwereld.eigen.${m ?? "anoniem"}`;
const sGezin = (m?: string) => `nm.wolkenwereld.gezin.${m ?? "anoniem"}`;
const sWeg = (m?: string) => `nm.wolkenwereld.weg.${m ?? "anoniem"}`;
const lees = <T,>(k: string, leeg: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "") as T; } catch { return leeg; } };
const schrijf = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* vol */ } };
const metServer = (memberId?: string, familyId?: string) => !!memberId && !!familyId && !isSelfPlay();

export const mijnWerelden = (memberId?: string) => lees<EigenWereld[]>(sMijn(memberId), []);
export const gezinWerelden = (memberId?: string) => lees<EigenWereld[]>(sGezin(memberId), []);

export function nieuwId(): string {
  try { return crypto.randomUUID(); } catch {
    return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16));
  }
}

/** Bewaar een eigen wereld (op het toestel, en als het kan ook in het gezin). */
export async function bewaarWereld(memberId: string | undefined, familyId: string | undefined, w: EigenWereld): Promise<void> {
  const nu = { ...w, bijgewerkt: new Date().toISOString(), nogSturen: metServer(memberId, familyId) };
  schrijf(sMijn(memberId), [nu, ...mijnWerelden(memberId).filter((x) => x.id !== w.id)]);
  if (nu.nogSturen) await stuur(memberId!, familyId!, nu);
}

export async function gooiWeg(memberId: string | undefined, familyId: string | undefined, id: string): Promise<void> {
  schrijf(sMijn(memberId), mijnWerelden(memberId).filter((x) => x.id !== id));
  if (!metServer(memberId, familyId)) return;
  schrijf(sWeg(memberId), [...new Set([...lees<string[]>(sWeg(memberId), []), id])]);
  await stuurWeg(memberId!);
}

async function stuur(memberId: string, familyId: string, w: EigenWereld): Promise<boolean> {
  if (!navigator.onLine) return false;
  const { error } = await supabase.from("wolkenwereld_banen").upsert({
    id: w.id, family_id: familyId, member_id: memberId, naam: w.naam.slice(0, 40) || "…", data: w.data, gedeeld: w.gedeeld, updated_at: w.bijgewerkt,
  });
  if (error) return false;
  schrijf(sMijn(memberId), mijnWerelden(memberId).map((x) => (x.id === w.id && x.bijgewerkt === w.bijgewerkt ? { ...x, nogSturen: false } : x)));
  return true;
}

async function stuurWeg(memberId: string) {
  if (!navigator.onLine) return;
  const ids = lees<string[]>(sWeg(memberId), []);
  if (!ids.length) return;
  const { error } = await supabase.from("wolkenwereld_banen").delete().in("id", ids);
  if (!error) schrijf(sWeg(memberId), []);
}

interface Rij { id: string; naam: string; data: Bouwsel[]; gedeeld: boolean; updated_at: string; member_id: string; family_members: { display_name: string } | null }

/**
 * Bijwerken met internet: eerst wat nog verstuurd moest worden, dan de werelden van het gezin ophalen.
 * Geeft de nieuwe lijsten terug (of null zonder internet: dan blijft de kopie op het toestel staan).
 */
export async function bijwerken(memberId?: string, familyId?: string): Promise<{ mijn: EigenWereld[]; gezin: EigenWereld[] } | null> {
  if (!metServer(memberId, familyId) || !navigator.onLine) return null;
  await stuurWeg(memberId!);
  for (const w of mijnWerelden(memberId).filter((x) => x.nogSturen)) await stuur(memberId!, familyId!, w);
  const { data, error } = await supabase.from("wolkenwereld_banen")
    .select("id, naam, data, gedeeld, updated_at, member_id, family_members(display_name)")
    .eq("family_id", familyId!).order("updated_at", { ascending: false }).limit(200);
  if (error || !data) return null;
  const rijen = data as unknown as Rij[];
  const weg = new Set(lees<string[]>(sWeg(memberId), []));
  const lokaal = mijnWerelden(memberId);
  const mijn: EigenWereld[] = [...lokaal];
  for (const r of rijen.filter((x) => x.member_id === memberId && !weg.has(x.id))) {
    const i = mijn.findIndex((x) => x.id === r.id);
    const w: EigenWereld = { id: r.id, naam: r.naam, data: schoon(r.data), gedeeld: r.gedeeld, bijgewerkt: r.updated_at };
    if (i < 0) mijn.push(w);
    else if (!mijn[i].nogSturen && new Date(r.updated_at) > new Date(mijn[i].bijgewerkt)) mijn[i] = w;
  }
  mijn.sort((a, b) => b.bijgewerkt.localeCompare(a.bijgewerkt));
  // Van het gezin: alleen wat een ander gezinslid zelf heeft gedeeld.
  const gezin: EigenWereld[] = rijen.filter((x) => x.member_id !== memberId && x.gedeeld).map((r) => ({
    id: r.id, naam: r.naam, data: schoon(r.data), gedeeld: true, bijgewerkt: r.updated_at, maker: r.member_id, makerNaam: r.family_members?.display_name ?? "",
  }));
  schrijf(sMijn(memberId), mijn);
  schrijf(sGezin(memberId), gezin);
  return { mijn, gezin };
}
