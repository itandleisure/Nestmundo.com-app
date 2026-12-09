import { supabase } from "./supabase";
import type { Karakter } from "../huisstijl/karakters";

// Voorlezen met een menselijke stem (ElevenLabs), anders de stem van het toestel.
// 1. Opnames uit het leren-portaal (public/geluid, Ruth en Lydia): kosten niets, werken meteen.
// 2. Anders vraagt de app de serverfunctie `stem`: die maakt een zin één keer en bewaart hem voor iedereen.
// 3. Lukt dat niet (geen internet, daglimiet, een zin met een naam erin), dan leest het toestel zelf voor.
// Beluisterde opnames blijven op het toestel bewaard, zodat ze ook zonder internet klinken.

export type StemKarakter = Exclude<Karakter, "kiko">;
const MENSELIJK = ["nl", "es"]; // talen met een gekozen stem
const BCP47: Record<string, string> = { nl: "nl-NL", es: "es-ES", en: "en-GB", de: "de-DE", fr: "fr-FR", it: "it-IT", pt: "pt-PT" };
const CACHE = "nestmundo-stemmen";
const ONTHOUD = "nestmundo.stemmen";

type Lijst = Record<string, Record<string, { f: string }>>;
let lijst: Lijst | null = null;
const lijstBelofte: Promise<Lijst | null> = typeof window === "undefined" ? Promise.resolve(null)
  : fetch("/geluid/lijst.json").then((r) => (r.ok ? r.json() : null)).catch(() => null).then((l) => (lijst = l));

// Waar de opname van een zin staat ("x" = persoonlijk, altijd het toestel).
let onthouden: Record<string, string> = {};
try { onthouden = JSON.parse(localStorage.getItem(ONTHOUD) ?? "{}"); } catch { onthouden = {}; }
function onthoud(k: string, v: string) {
  onthouden[k] = v;
  try { localStorage.setItem(ONTHOUD, JSON.stringify(onthouden)); } catch { /* vol: niet erg */ }
}

// Eén vaste speler. iOS laat geluid pas toe na een tik; die eerste tik "ontgrendelt" de speler,
// zodat een opname die even op zich laat wachten daarna toch mag spelen.
let speler: HTMLAudioElement | null = null;
function geefSpeler() {
  speler ??= new Audio();
  return speler;
}
if (typeof window !== "undefined") {
  const ontgrendel = () => {
    const a = geefSpeler();
    a.muted = true;
    a.play().then(() => { a.pause(); a.muted = false; }).catch(() => { a.muted = false; });
    window.removeEventListener("pointerdown", ontgrendel);
  };
  window.addEventListener("pointerdown", ontgrendel);
}

let beurt = 0;
let rij: Promise<void> = Promise.resolve();
let blobUrl: string | null = null;

export function stilte() {
  beurt++;
  rij = Promise.resolve();
  const a = speler;
  if (a) { a.onended = a.onerror = null; a.pause(); }
  if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; }
  try { if ("speechSynthesis" in window) speechSynthesis.cancel(); } catch { /* geen spraak */ }
}

const schoon = (t: string) => t.replace(/\p{Extended_Pictographic}/gu, "").replace(/[«»]/g, "").replace(/→/g, ",")
  .replace(/️/g, "").replace(/\s+/g, " ").trim();

// Zeg een zin. Standaard stopt wat er nog klonk; met wacht: true komt hij erachteraan.
export function spreek(tekst: string, taal: string, o: { karakter?: StemKarakter; wacht?: boolean; snelheid?: number } = {}): Promise<void> {
  const t = schoon(tekst);
  if (!t) return Promise.resolve();
  if (!o.wacht) stilte();
  const mijn = beurt;
  rij = rij.then(() => (mijn === beurt ? zeg(t, taal.slice(0, 2).toLowerCase(), o.karakter ?? "nesto", o.snelheid, mijn) : undefined));
  return rij;
}

async function zeg(t: string, taal: string, karakter: StemKarakter, snelheid: number | undefined, mijn: number) {
  const url = MENSELIJK.includes(taal) ? await opnameVoor(t, taal, karakter) : null;
  if (mijn !== beurt) return;
  if (url && (await speel(url, mijn))) return;
  if (mijn === beurt) await toestel(t, taal, snelheid);
}

async function opnameVoor(t: string, taal: string, karakter: StemKarakter): Promise<string | null> {
  if (karakter === "nesto") {
    const l = lijst ?? (await Promise.race([lijstBelofte, new Promise<null>((ok) => setTimeout(() => ok(null), 1500))]));
    const e = l?.[taal]?.[t];
    if (e) return `/geluid/${e.f}`;
  }
  const k = `${karakter}|${taal}|${t}`;
  if (onthouden[k]) return onthouden[k] === "x" ? null : onthouden[k];
  if (!navigator.onLine) return null;
  try {
    const { data } = await Promise.race([
      supabase.functions.invoke("stem", { body: { tekst: t, taal, karakter } }),
      new Promise<{ data: null }>((ok) => setTimeout(() => ok({ data: null }), 8000)),
    ]);
    const d = data as { url?: string; persoonlijk?: boolean } | null;
    if (d?.persoonlijk) onthoud(k, "x");
    if (d?.url) { onthoud(k, d.url); return d.url; }
  } catch { /* niet erg: dan het toestel */ }
  return null;
}

// Speel een opname, eerst van het toestel. Geeft false terug als het niet lukt.
async function speel(url: string, mijn: number): Promise<boolean> {
  let blob: Blob | null = null;
  try {
    const c = "caches" in window ? await caches.open(CACHE) : null;
    let r = await c?.match(url);
    if (!r) {
      r = await fetch(url);
      if (!r.ok) return false;
      c?.put(url, r.clone()).catch(() => {});
    }
    blob = await r.blob();
  } catch { return false; }
  if (mijn !== beurt) return true;
  const a = geefSpeler();
  if (blobUrl) URL.revokeObjectURL(blobUrl);
  blobUrl = URL.createObjectURL(blob);
  a.src = blobUrl;
  return new Promise<boolean>((klaar) => {
    let gedaan = false;
    const einde = (ok: boolean) => { if (!gedaan) { gedaan = true; a.onended = a.onerror = null; klaar(ok); } };
    a.onended = () => einde(true);
    a.onerror = () => einde(false);
    a.play().catch(() => einde(false));
  });
}

// De stem van het toestel. Klaar als de zin is uitgesproken (of na een veiligheidstijd).
function toestel(t: string, taal: string, snelheid = 0.88) {
  return new Promise<void>((klaar) => {
    if (!("speechSynthesis" in window)) return klaar();
    const u = new SpeechSynthesisUtterance(t);
    u.lang = BCP47[taal] ?? taal;
    u.rate = snelheid;
    const v = speechSynthesis.getVoices().find((x) => x.lang?.toLowerCase().startsWith(taal));
    if (v) u.voice = v;
    const klok = setTimeout(klaar, 1500 + t.length * 120);
    u.onend = u.onerror = () => { clearTimeout(klok); klaar(); };
    speechSynthesis.speak(u);
  });
}
