import { supabase } from "./supabase";
import { huidigeLeesTaal, pakket, ui } from "./taalpakket";
import type { Karakter } from "../huisstijl/karakters";

// Voorlezen met een menselijke stem (ElevenLabs, Eleven v4: Daantje in het Nederlands, Engels en Duits, Lydia in het Spaans),
// anders de stem van het toestel.
// 1. De app vraagt de serverfunctie `stem`: die maakt een zin één keer en bewaart hem voor iedereen.
// 2. Lukt dat niet (geen internet, daglimiet, een zin met een naam erin), dan leest het toestel zelf voor.
// Beluisterde opnames blijven op het toestel bewaard, zodat ze ook zonder internet klinken.

// "woord": een woord in de taal die het kind leert. Dat spreekt altijd een stem van die taal uit (in het Engels Emily),
// ook waar Nesto zelf een Nederlandse stem heeft, zodat "water" in het Engels ook Engels klinkt.
export type StemKarakter = Exclude<Karakter, "kiko"> | "woord";
const MENSELIJK = ["nl", "es", "en", "de"]; // talen met een gekozen stem
const CACHE = "nestmundo-stemmen";
const ONTHOUD = "nestmundo.stemmen.v6"; // v6: Engels en Duits opnieuw, met de taal erbij (zie functie stem)

// Waar de opname van een zin staat ("x" = persoonlijk, altijd het toestel).
let onthouden: Record<string, string> = {};
try { onthouden = JSON.parse(localStorage.getItem(ONTHOUD) ?? "{}"); } catch { onthouden = {}; }
function onthoud(k: string, v: string) {
  onthouden[k] = v;
  try { localStorage.setItem(ONTHOUD, JSON.stringify(onthouden)); } catch { /* vol: niet erg */ }
}

// Verbeterde opnames (taalcontrole): vraag welke teksten een nieuwe opname kregen sinds de vorige keer, en vergeet de
// oude opname van die teksten op dit toestel. De volgende keer haalt de app dan de verbeterde versie op.
const GESYNCT = "nestmundo.stemmen.gesynct";
async function vernieuwdeOpnames() {
  if (!navigator.onLine) return;
  try {
    const { data, error } = await supabase.rpc("stem_gewijzigd", { p_sinds: localStorage.getItem(GESYNCT) });
    if (error || !data) return;
    const d = data as { nu: string; teksten: { taal: string; tekst: string }[] };
    const weg = new Set(d.teksten.map((x) => `${x.taal}|${x.tekst}`));
    const urls: string[] = [];
    for (const k of Object.keys(onthouden)) {
      if (weg.has(k.slice(k.indexOf("|") + 1))) { if (onthouden[k] !== "x") urls.push(onthouden[k]); delete onthouden[k]; }
    }
    if (urls.length) {
      try { localStorage.setItem(ONTHOUD, JSON.stringify(onthouden)); } catch { /* vol: niet erg */ }
      const c = "caches" in window ? await caches.open(CACHE).catch(() => null) : null;
      await Promise.all(urls.map((u) => c?.delete(u).catch(() => false)));
    }
    localStorage.setItem(GESYNCT, d.nu);
  } catch { /* volgende keer */ }
}
if (typeof window !== "undefined") setTimeout(vernieuwdeOpnames, 4000);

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
// tempo: afspeelsnelheid van de opname (bijv. 0.75 = langzaam, om na te zeggen); ook de stem van het toestel gaat dan trager.
// Met toestel: true leest altijd het toestel voor (voor eigen tekst van een gezin, zoals de naam van een klusje:
// die hoort niet in de gedeelde opnames).
export function spreek(tekst: string, taal: string, o: { karakter?: StemKarakter; wacht?: boolean; snelheid?: number; tempo?: number; toestel?: boolean } = {}): Promise<void> {
  const t = schoon(tekst);
  if (!t) return Promise.resolve();
  if (!o.wacht) stilte();
  const mijn = beurt;
  rij = rij.then(() => (mijn === beurt ? zeg(t, taal.slice(0, 2).toLowerCase(), o.karakter ?? "nesto", o.snelheid, mijn, o.tempo ?? 1, o.toestel) : undefined));
  return rij;
}

async function zeg(t: string, taal: string, karakter: StemKarakter, snelheid: number | undefined, mijn: number, tempo: number, alleenToestel = false) {
  const url = MENSELIJK.includes(taal) && !alleenToestel ? await opnameVoor(t, taal, karakter) : null;
  if (mijn !== beurt) return;
  if (url && (await speel(url, mijn, tempo))) return;
  if (mijn === beurt) await toestel(t, taal, (snelheid ?? 0.88) * tempo);
}

async function opnameVoor(t: string, taal: string, karakter: StemKarakter): Promise<string | null> {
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
async function speel(url: string, mijn: number, tempo = 1): Promise<boolean> {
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
  a.defaultPlaybackRate = tempo;
  a.playbackRate = tempo;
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
    u.lang = pakket(taal)?.stem ?? taal;
    u.rate = snelheid;
    const v = speechSynthesis.getVoices().find((x) => x.lang?.toLowerCase().startsWith(taal));
    if (v) u.voice = v;
    const klok = setTimeout(klaar, 1500 + t.length * 120);
    u.onend = u.onerror = () => { clearTimeout(klok); klaar(); };
    speechSynthesis.speak(u);
  });
}

// Lange tekst (een bladzijde van een verhaal) in stukken van hele zinnen, elk onder de grens van de serverfunctie.
// Zo klinkt het als één doorlopend verhaal, en wordt elk stuk maar één keer voor iedereen gemaakt.
export function stukken(tekst: string, max = 280): string[] {
  const zinnen = schoon(tekst).match(/[^.!?…]+[.!?…]+["')]*\s*|[^.!?…]+$/g) ?? [];
  const uit: string[] = [];
  let nu = "";
  for (const z of zinnen.map((x) => x.trim()).filter(Boolean)) {
    if (nu && (nu + " " + z).length > max) { uit.push(nu); nu = z; } else nu = nu ? `${nu} ${z}` : z;
  }
  if (nu) uit.push(nu);
  return uit;
}

// De opnames (menselijke stem) van een lange tekst, stuk voor stuk, als adressen op dit toestel (blob:), met de tekst
// van elk stuk. Voor een speler die zelf afspeelt (zoals het voorleesboekje). Lukt één stuk niet (geen internet,
// daglimiet), dan null: dan leest het toestel de hele tekst voor. Ruim de adressen op met URL.revokeObjectURL.
export async function opnamesVoor(tekst: string, taal: string, karakter: StemKarakter = "nesto"): Promise<{ tekst: string; url: string }[] | null> {
  const t = taal.slice(0, 2).toLowerCase();
  if (!MENSELIJK.includes(t)) return null;
  const delen = stukken(tekst);
  if (!delen.length) return null;
  const c = "caches" in window ? await caches.open(CACHE).catch(() => null) : null;
  const uit: { tekst: string; url: string }[] = [];
  try {
    for (const d of delen) {
      const url = await opnameVoor(d, t, karakter);
      if (!url) throw new Error("geen opname");
      let r = await c?.match(url);
      if (!r) {
        r = await fetch(url);
        if (!r.ok) throw new Error("niet op te halen");
        c?.put(url, r.clone()).catch(() => {});
      }
      uit.push({ tekst: d, url: URL.createObjectURL(await r.blob()) });
    }
  } catch {
    uit.forEach((x) => URL.revokeObjectURL(x.url));
    return null;
  }
  return uit;
}

// Lees een lange tekst voor met de menselijke stem, stuk voor stuk. Klaar als alles is uitgesproken (of gestopt).
export function spreekLang(tekst: string, taal: string): Promise<void> {
  const delen = stukken(tekst);
  let laatste: Promise<void> = Promise.resolve();
  delen.forEach((d, i) => { laatste = spreek(d, taal, { wacht: i > 0 }); });
  return laatste;
}

// Haal de opnames van een verhaal alvast op en bewaar ze op het toestel, zodat het later ook zonder internet klinkt.
// Eén voor één, zodat de server niet overspoeld wordt. Stopt stil bij geen internet.
export async function haalVooraf(teksten: string[], taal: string, karakter: StemKarakter = "nesto") {
  const t = taal.slice(0, 2).toLowerCase();
  if (!MENSELIJK.includes(t) || !("caches" in window)) return;
  const c = await caches.open(CACHE).catch(() => null);
  for (const tekst of teksten) for (const deel of stukken(tekst)) {
    if (!navigator.onLine) return;
    const url = await opnameVoor(deel, t, karakter);
    if (!url || !c || (await c.match(url))) continue;
    try { const r = await fetch(url); if (r.ok) await c.put(url, r); } catch { /* volgende keer */ }
  }
}

// Feestmoment (alleen als alles goed is): een feestgeluid (vast bestand, wordt op het toestel bewaard),
// daarna roept Nesto iets leuks. Komt achter wat er nog gezegd wordt, zodat niets wordt afgebroken.
// Versie in de link: bij een ander geluid ophogen, anders blijft het oude op het toestel bewaard.
const FEEST = "/geluid/feest.mp3?v=3";
const JUICH = [ui("ui.lib.stem.woehoe_alles_goed"), ui("ui.lib.stem.joepie_alles_goed_wat_knap"), ui("ui.lib.stem.hoera_jij_bent_een_kanjer"), ui("ui.lib.stem.wauw_alles_goed_super_gedaan")];
export function juich() {
  const mijn = beurt;
  rij = rij.then(() => (mijn === beurt ? speel(FEEST, mijn).then(() => undefined) : undefined));
  // De juichzin staat in de taal van de schermen: zeg hem dan ook in die taal (niet altijd Nederlands).
  return spreek(JUICH[Math.floor(Math.random() * JUICH.length)], huidigeLeesTaal(), { wacht: true });
}

// Nieuwe sticker verdiend: een toverglitter-geluidje, daarna zegt Nesto wat er gebeurd is (voor kinderen die nog niet lezen).
// Komt achter het feestgeluid en de juichzin aan, als die er ook zijn.
const STICKER = "/geluid/sticker.mp3?v=1";
export function stickerFeest(zinnen: string[], taal: string) {
  const mijn = beurt;
  rij = rij.then(() => (mijn === beurt ? speel(STICKER, mijn).then(() => undefined) : undefined));
  for (const z of zinnen) void spreek(z, taal, { wacht: true });
}
