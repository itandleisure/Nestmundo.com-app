// Vertaalt de tips bij één plek (plek_ref), de community-vragen in één onderwerp (onderwerp, of "alle"), de aanbevelingen bij
// één bedrijf (bedrijf_id) of het prikbord van één regio (prikbord_regio; nooit privéreacties) naar de taal van de lezer, via DeepL (geheime sleutel DEEPL_API_KEY in Supabase).
// Elke tip wordt per taal maar één keer vertaald; daarna komt de vertaling uit de database.
// Privacy: naar DeepL gaat alleen de tekst van de tip, zonder naam, gezin of plek.
// Gebruik voor echte gezinnen DeepL API Pro: dan bewaart DeepL de teksten niet en traint er niet mee.
import { corsHeaders, json } from "../_shared/cors.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const DEEPL = Deno.env.get("DEEPL_API_KEY");
const DEEPL_URL = DEEPL?.endsWith(":fx") ? "https://api-free.deepl.com/v2/translate" : "https://api.deepl.com/v2/translate";
const DOEL: Record<string, string> = { nl: "NL", es: "ES", en: "EN-GB", de: "DE", fr: "FR", pt: "PT-PT", it: "IT" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  if (!DEEPL) return json(req, { error: "geen_sleutel" }, 503);

  const body = await req.json().catch(() => null) as { plek_ref?: string; onderwerp?: string; bedrijf_id?: string; prikbord_regio?: string; taal?: string } | null;
  const plekRef = String(body?.plek_ref ?? "").slice(0, 120);
  const regio = String(body?.prikbord_regio ?? "").slice(0, 50);
  const onderwerp = String(body?.onderwerp ?? "").slice(0, 20);
  const bedrijfId = String(body?.bedrijf_id ?? "");
  const taal = String(body?.taal ?? "").toLowerCase();
  if (!DOEL[taal]) return json(req, { error: "bad_request" }, 400);
  if (regio) return prikbord(req, regio, taal);
  const bedrijf = /^[0-9a-f-]{36}$/i.test(bedrijfId);
  if (!plekRef && !onderwerp && !bedrijf) return json(req, { error: "bad_request" }, 400);
  const gids = !plekRef && !bedrijf;
  const soort = bedrijf ? "bedrijf" : gids ? "gids" : "plek";
  const TE_VERTALEN = { bedrijf: "aanbevelingen_te_vertalen", gids: "community_te_vertalen", plek: "tips_te_vertalen" }[soort];
  const BEWAAR = { bedrijf: "bewaar_aanbeveling_vertalingen", gids: "bewaar_gids_vertalingen", plek: "bewaar_tip_vertalingen" }[soort];

  // Namens de lezer vragen welke tips nog vertaald moeten worden (de database controleert of dat mag).
  const r = await fetch(`${URL_}/rest/v1/rpc/${TE_VERTALEN}`, {
    method: "POST",
    headers: {
      apikey: req.headers.get("apikey") ?? "",
      Authorization: req.headers.get("authorization") ?? "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(bedrijf ? { p_bedrijf_id: bedrijfId, p_taal: taal }
      : gids ? { p_onderwerp: onderwerp === "alle" ? null : onderwerp, p_taal: taal } : { p_plek_ref: plekRef, p_taal: taal }),
  });
  if (!r.ok) return json(req, { error: "geen_toegang" }, 403);
  const tips = (await r.json()) as { id: string; tekst: string }[];
  if (!tips.length) return json(req, { vertaald: 0 });

  const d = await fetch(DEEPL_URL, {
    method: "POST",
    headers: { Authorization: `DeepL-Auth-Key ${DEEPL}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text: tips.map((t) => t.tekst), target_lang: DOEL[taal] }),
  }).catch(() => null);
  if (!d?.ok) return json(req, { error: "vertalen_mislukt" }, 502);
  const res = (await d.json()) as { translations: { detected_source_language: string; text: string }[] };

  const items = tips.map((t, i) => ({
    id: t.id, taal,
    bron: (res.translations[i]?.detected_source_language ?? "").slice(0, 2).toLowerCase(),
    tekst: res.translations[i]?.text ?? "",
  })).filter((x) => x.tekst);

  const headers: Record<string, string> = { apikey: SERVICE, "Content-Type": "application/json" };
  if (SERVICE.startsWith("eyJ")) headers.Authorization = `Bearer ${SERVICE}`;
  const s = await fetch(`${URL_}/rest/v1/rpc/${BEWAAR}`, {
    method: "POST", headers, body: JSON.stringify({ p_items: items }),
  });
  if (!s.ok) return json(req, { error: "opslaan_mislukt" }, 500);
  return json(req, { vertaald: items.length });
});

function serviceHeaders() {
  const headers: Record<string, string> = { apikey: SERVICE, "Content-Type": "application/json" };
  if (SERVICE.startsWith("eyJ")) headers.Authorization = `Bearer ${SERVICE}`;
  return headers;
}

// Prikbord: berichten hebben een titel en een tekst, reacties alleen een tekst. Beide in één vraag aan DeepL.
async function prikbord(req: Request, regio: string, taal: string) {
  const r = await fetch(`${URL_}/rest/v1/rpc/prikbord_te_vertalen`, {
    method: "POST",
    headers: {
      apikey: req.headers.get("apikey") ?? "",
      Authorization: req.headers.get("authorization") ?? "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_regio: regio, p_taal: taal }),
  });
  if (!r.ok) return json(req, { error: "geen_toegang" }, 403);
  const rijen = (await r.json()) as { id: string; titel: string | null; tekst: string }[];
  if (!rijen.length) return json(req, { vertaald: 0 });

  const teksten: string[] = [];
  const plek = rijen.map((x) => {
    const t = x.titel ? teksten.push(x.titel) - 1 : -1;
    return { t, b: teksten.push(x.tekst) - 1 };
  });
  const d = await fetch(DEEPL_URL, {
    method: "POST",
    headers: { Authorization: `DeepL-Auth-Key ${DEEPL}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text: teksten, target_lang: DOEL[taal] }),
  }).catch(() => null);
  if (!d?.ok) return json(req, { error: "vertalen_mislukt" }, 502);
  const res = (await d.json()) as { translations: { detected_source_language: string; text: string }[] };

  const items = rijen.map((x, i) => {
    const tekst = res.translations[plek[i].b];
    return {
      id: x.id, taal,
      bron: (tekst?.detected_source_language ?? "").slice(0, 2).toLowerCase(),
      titel: plek[i].t >= 0 ? res.translations[plek[i].t]?.text ?? "" : "",
      tekst: tekst?.text ?? "",
    };
  }).filter((x) => x.tekst);

  const s = await fetch(`${URL_}/rest/v1/rpc/bewaar_prikbord_vertalingen`, {
    method: "POST", headers: serviceHeaders(), body: JSON.stringify({ p_items: items }),
  });
  if (!s.ok) return json(req, { error: "opslaan_mislukt" }, 500);
  return json(req, { vertaald: items.length });
}
