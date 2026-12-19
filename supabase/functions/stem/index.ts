// Menselijke stem (ElevenLabs, geheime sleutel ELEVENLABS_API_KEY in Supabase).
// Een vaste app-zin wordt per taal en per karakter maar één keer gemaakt en bewaard in de openbare bucket 'stemmen';
// daarna krijgt elk gezin dezelfde opname terug en kost hij niets meer.
// Privacy: zinnen met de naam van een gezinslid gaan nooit naar ElevenLabs (antwoord "persoonlijk": het toestel leest
// ze zelf voor). Naar ElevenLabs gaat alleen de zin zelf, zonder gebruiker of gezin.
// Daglimiet: STEM_DAGLIMIET tekens per dag voor nieuwe opnames (standaard 100000).
import { corsHeaders, json } from "../_shared/cors.ts";
import { gebruikerId, rpcService } from "../_shared/db.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SLEUTEL = Deno.env.get("ELEVENLABS_API_KEY");
const DAGLIMIET = Number(Deno.env.get("STEM_DAGLIMIET") ?? "100000");
// Vooraf opnemen (beheer): met een tijdelijke beheersleutel in de kop x-stem-vooraf kan de beheerder nieuwe app-teksten
// alvast laten inspreken, zodat kinderen ze meteen met de menselijke stem horen. In de database staat alleen de SHA-256
// van die sleutel, met een einddatum (tabel stem_vooraf, alleen voor de server). Alleen vaste teksten uit de
// taalpakketten, nooit tekst van een gezin; de daglimiet geldt dan niet (wel meegeteld).
async function voorafToegestaan(req: Request): Promise<boolean> {
  const k = req.headers.get("x-stem-vooraf") ?? "";
  if (k.length < 32) return false;
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k));
  const h = [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const nu = encodeURIComponent(new Date().toISOString());
  const r = await fetch(`${URL_}/rest/v1/stem_vooraf?select=sleutel_hash&sleutel_hash=eq.${h}&geldig_tot=gt.${nu}`, { headers: dienst() }).catch(() => null);
  return !!r?.ok && ((await r.json()) as unknown[]).length > 0;
}
const MODEL = "eleven_v4";
const INSTELLINGEN = { stability: 0.5, similarity_boost: 0.75 };
const TAAL_ERBIJ = ["en", "de"]; // talen waarvoor we ElevenLabs de taal meegeven (zie hieronder)

// Stem per karakter en taal (voice_id uit ElevenLabs). Nesto is de gids en spreekt alles zonder eigen karakter.
// Nesto: Daantje (NL en EN) en Lydia (ES). Model: Eleven v4. Casting gekozen door Frans op 10-12-2026,
// Engels en Duits op 12-12-2026: elk figuur houdt ook in het Engels en Duits zijn eigen stem (Nesto: Daantje).
// Elk ander figuur houdt in beide talen dezelfde stem, zodat je het figuur blijft herkennen: Mila en Teo
// spreken Spaans met een Nederlandse klank (ze leren het nog), Lina spreekt Nederlands met een Spaanse klank.
// Engels sinds 17-12-2026: echte Engelse moedertaalstemmen (gekozen door Frans), zodat niemand Engels met een
// Nederlandse of Spaanse klank spreekt. Nesto: Cozy Storyteller, Mila: Jessica, Teo: Valf, Lina: Ella, Oma: Nan,
// Opa: Michael. Duits sinds 17/18-12-2026: Nesto Lumi, Mila Milly Maple, Teo Tibble Tink, Lina Lotte, Oma Irene,
// Opa Opa Johann.
const NESTO = { nl: "5pgkLSuItdAOUCjok3EW", es: "SDVJaMLoJa7wc3s2sn7d", en: "PLlb1XaXXh5kRitDNgCT", de: "zndmYEEoWWxRYyEL2ZZY" };
const beide = (id: string, en = id, de = id) => ({ nl: id, es: id, en, de });
const STEMMEN: Record<string, Record<string, string>> = {
  nesto: NESTO,
  mila: beide("L8qZJEV989Y3D0xnaVCa", "cgSgspJ2msm6clMCkdW9", "VD1if7jDVYtAKs4P0FIY"), // Mette, Engels: Jessica, Duits: Milly Maple
  teo: beide("awkQxhhcMytABHFHH3TX", "loY1uopAz31XyhAEhNSa", "kWMPlWxejKeWQl1yXPc7"),  // Devin, Engels: Valf, Duits: Tibble Tink
  lina: beide("lK0ONLTrmcFYJ2Of0rej", "kC1WIuSSgwH2T8iOV4iJ", "Hd5gIq4mVkoFXV4qmsRZ"), // Candela, Engels: Ella, Duits: Lotte
  oma: beide("F6nGuJbivpy6qJE45XFS", "jVMsZEw3hfmEAe9OUUtS", "6BJSwM3QRbAChpMT6OLF"),  // Johanna, Engels: Nan, Duits: Irene
  // Woordjes in de leertaal: een stem van die taal, zodat het kind de echte uitspraak hoort. Daantje las Engelse
  // woorden die ook Nederlands zijn ("water") met een Nederlandse uitspraak, ook met de taal erbij (17-12-2026).
  // Engels: Emily (Amerikaans, voor kinderen). Duits: Lumi, de Duitse stem van Nesto.
  woord: { ...NESTO, en: "d8WcCpplp8meHt10UhL8" },
  opa: beide("4ClinlRko5CbUgYm5jsb", "PerZoH0r6nxBZXCoIPpv", "R3XXDwKMU2YHwBcuYUH3"),  // Jeroen, Engels: Michael, Duits: Opa Johann
};

function dienst(extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { apikey: SERVICE, ...extra };
  if (SERVICE.startsWith("eyJ")) h.Authorization = `Bearer ${SERVICE}`;
  return h;
}

async function sha1(t: string) {
  const b = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 20);
}

const openbaar = (pad: string) => `${URL_}/storage/v1/object/public/stemmen/${pad}`;

// Namen van de gezinsleden van deze gebruiker (om persoonlijke zinnen te herkennen).
async function gezinsnamen(uid: string): Promise<string[]> {
  const r = await fetch(`${URL_}/rest/v1/family_members?select=family_id&user_id=eq.${uid}`, { headers: dienst() });
  const eigen = r.ok ? ((await r.json()) as { family_id: string }[]).map((x) => x.family_id) : [];
  if (!eigen.length) return [];
  const q = `family_id=in.(${eigen.join(",")})`;
  const n = await fetch(`${URL_}/rest/v1/family_members?select=display_name&${q}`, { headers: dienst() });
  return n.ok ? ((await n.json()) as { display_name: string }[]).map((x) => x.display_name) : [];
}

// Uitspraak en versie uit de taalcontrole (zie migratie 20261213120000_taalcontrole.sql). Zonder rij: versie 1, de tekst zelf.
async function uitspraak(taal: string, tekst: string): Promise<{ spreektekst: string | null; versie: number }> {
  const q = `taal=eq.${encodeURIComponent(taal)}&tekst=eq.${encodeURIComponent(tekst)}`;
  const r = await fetch(`${URL_}/rest/v1/stem_uitspraak?select=spreektekst,versie&${q}`, { headers: dienst() }).catch(() => null);
  const rij = r?.ok ? ((await r.json()) as { spreektekst: string | null; versie: number }[])[0] : undefined;
  return { spreektekst: rij?.spreektekst ?? null, versie: Math.max(1, rij?.versie ?? 1) };
}

const klein = (s: string) => s.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function bevatNaam(tekst: string, namen: string[]) {
  const t = ` ${klein(tekst).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  return namen.some((n) => {
    const w = klein(n).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    return w.length >= 2 && t.includes(` ${w} `);
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  const body = await req.json().catch(() => null) as { tekst?: string; taal?: string; karakter?: string } | null;
  const tekst = String(body?.tekst ?? "").replace(/\s+/g, " ").trim();
  const taal = String(body?.taal ?? "").slice(0, 2).toLowerCase();
  const karakter = STEMMEN[String(body?.karakter ?? "nesto")] ? String(body?.karakter ?? "nesto") : "nesto";
  const stem = STEMMEN[karakter][taal];
  if (!tekst || tekst.length > 300 || !stem) return json(req, { error: "bad_request" }, 400);

  const vooraf = await voorafToegestaan(req);
  const uid = vooraf ? null : await gebruikerId(req);
  if (!vooraf && !uid) return json(req, { error: "geen_toegang" }, 401);

  // Engels en Duits spreekt Daantje (een Nederlandse stem). Zonder taal erbij las ElevenLabs losse woorden die ook
  // Nederlands zijn ("tree", "bed", "school") als Nederlands. Daarom geven we de taal mee, en hebben die opnames een
  // nieuwe sleutel: zo worden de oude, verkeerd uitgesproken opnames vanzelf opnieuw gemaakt.
  const metTaal = TAAL_ERBIJ.includes(taal);
  // Taalcontrole (beheer): een controleur kan een opname afkeuren. Dan staat er voor deze tekst een uitspraak
  // (wat de stem leest in plaats van de tekst) en/of een hoger versienummer (= een nieuwe opname) in stem_uitspraak.
  const u = await uitspraak(taal, tekst);
  const extra = u.versie > 1 ? `|v${u.versie}` : "";
  const sleutel = await sha1(`${taal}|${tekst}|${stem}|${MODEL}${metTaal ? "|taal" : ""}${extra}`);
  const pad = `${taal}/${sleutel}.mp3`;

  // Al eens gemaakt? Dan direct terug.
  const bestaand = await fetch(`${URL_}/rest/v1/stem_opnames?select=bestand&sleutel=eq.${sleutel}`, { headers: dienst() });
  if (bestaand.ok && ((await bestaand.json()) as unknown[]).length) return json(req, { url: openbaar(pad) });

  if (uid && bevatNaam(tekst, await gezinsnamen(uid))) return json(req, { persoonlijk: true });
  if (!SLEUTEL) return json(req, { error: "geen_sleutel" }, 503);

  const totaal = await rpcService<number>("stem_tel", { p_tekens: tekst.length }).catch(() => Infinity);
  if (totaal > DAGLIMIET && !vooraf) return json(req, { limiet: true });

  const maak = (taalCode?: string) => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${stem}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": SLEUTEL, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text: u.spreektekst || tekst, model_id: MODEL, voice_settings: INSTELLINGEN, seed: 7 + u.versie - 1, ...(taalCode ? { language_code: taalCode } : {}) }),
  }).catch(() => null);
  // Kent het model language_code niet, dan zonder (liever een opname dan geen).
  let e = await maak(metTaal ? taal : undefined);
  if (metTaal && e && !e.ok && e.status < 500) e = await maak();
  if (!e?.ok) return json(req, { error: "stem_mislukt" }, 502);
  const mp3 = new Uint8Array(await e.arrayBuffer());

  const up = await fetch(`${URL_}/storage/v1/object/stemmen/${pad}`, {
    method: "POST",
    headers: dienst({ "Content-Type": "audio/mpeg", "x-upsert": "true", "Cache-Control": "31536000" }),
    body: mp3,
  });
  if (!up.ok) return json(req, { error: "opslaan_mislukt" }, 500);

  await fetch(`${URL_}/rest/v1/stem_opnames`, {
    method: "POST",
    headers: dienst({ "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates" }),
    body: JSON.stringify({ sleutel, taal, karakter, tekst, stem, model: MODEL, bestand: pad, tekens: tekst.length }),
  });
  return json(req, { url: openbaar(pad) });
});
