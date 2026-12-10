// Zoekstatistieken van www.nestmundo.com uit Google Search Console, alleen voor beheerders.
// Werkt met een Google-serviceaccount (geheim GSC_SERVICE_ACCOUNT in Supabase: de hele JSON-sleutel)
// dat in Search Console als gebruiker met leesrechten is toegevoegd. Alleen lezen (webmasters.readonly).
// Search Console geeft zelf alleen opgetelde, anonieme cijfers; we bewaren niets.
import { corsHeaders, json } from "../_shared/cors.ts";
import { rpcAlsGebruiker } from "../_shared/db.ts";

const SLEUTEL = Deno.env.get("GSC_SERVICE_ACCOUNT");
const SITE = Deno.env.get("GSC_SITE") ?? "https://www.nestmundo.com/";
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

interface Sa { client_email: string; private_key: string; token_uri?: string }

const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer);
  let s = "";
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

let token: { waarde: string; tot: number } | null = null;
async function googleToken(sa: Sa): Promise<string> {
  if (token && token.tot > Date.now() + 60_000) return token.waarde;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const nu = Math.floor(Date.now() / 1000);
  const aud = sa.token_uri ?? "https://oauth2.googleapis.com/token";
  const inhoud = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(JSON.stringify({ iss: sa.client_email, scope: SCOPE, aud, iat: nu, exp: nu + 3600 }))}`;
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(inhoud));
  const r = await fetch(aud, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${inhoud}.${b64url(sig)}` }),
  });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d?.access_token) throw new Error("google_inlog_mislukt");
  token = { waarde: d.access_token, tot: Date.now() + (d.expires_in ?? 3600) * 1000 };
  return token.waarde;
}

interface Rij { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number }
async function vraag(t: string, body: Record<string, unknown>): Promise<Rij[]> {
  const r = await fetch(`https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json().catch(() => null);
  if (r.status === 403) throw new Error("geen_rechten");
  if (!r.ok) throw new Error(d?.error?.message ?? "search_console_fout");
  return d?.rows ?? [];
}

const dag = (d: Date) => d.toISOString().slice(0, 10);
const rond = (r: Rij) => ({
  sleutel: r.keys?.[0] ?? "", klikken: r.clicks, vertoningen: r.impressions,
  ctr: Math.round(r.ctr * 1000) / 10, positie: Math.round(r.position * 10) / 10,
});

// Eén uur bewaren in het geheugen: Search Console werkt zelf maar een paar keer per dag bij.
const cache = new Map<number, { tot: number; data: unknown }>();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  const admin = await rpcAlsGebruiker<boolean>(req, "is_platform_admin", {}).catch(() => false);
  if (admin !== true) return json(req, { error: "geen_toegang" }, 403);
  if (!SLEUTEL) return json(req, { error: "niet_gekoppeld" }, 200);

  let sa: Sa;
  try { sa = JSON.parse(SLEUTEL); } catch { return json(req, { error: "sleutel_onleesbaar" }, 200); }

  const { dagen: d } = await req.json().catch(() => ({}));
  const dagen = [7, 28, 90].includes(Number(d)) ? Number(d) : 28;
  const c = cache.get(dagen);
  if (c && c.tot > Date.now()) return json(req, c.data);

  // Search Console loopt ongeveer twee dagen achter.
  const eind = new Date(Date.now() - 2 * 86400_000);
  const start = new Date(eind.getTime() - (dagen - 1) * 86400_000);
  const basis = { startDate: dag(start), endDate: dag(eind), dataState: "final" };

  try {
    const t = await googleToken(sa);
    const [totaal, perDag, zoekwoorden, paginas, landen, apparaten] = await Promise.all([
      vraag(t, { ...basis }),
      vraag(t, { ...basis, dimensions: ["date"], rowLimit: 100 }),
      vraag(t, { ...basis, dimensions: ["query"], rowLimit: 50 }),
      vraag(t, { ...basis, dimensions: ["page"], rowLimit: 25 }),
      vraag(t, { ...basis, dimensions: ["country"], rowLimit: 10 }),
      vraag(t, { ...basis, dimensions: ["device"], rowLimit: 5 }),
    ]);
    const data = {
      site: SITE, van: basis.startDate, tot: basis.endDate, dagen,
      totaal: totaal[0] ? rond(totaal[0]) : { klikken: 0, vertoningen: 0, ctr: 0, positie: 0 },
      per_dag: perDag.map(rond), zoekwoorden: zoekwoorden.map(rond), paginas: paginas.map(rond),
      landen: landen.map(rond), apparaten: apparaten.map(rond),
    };
    cache.set(dagen, { tot: Date.now() + 3600_000, data });
    return json(req, data);
  } catch (e) {
    return json(req, { error: (e as Error).message }, 200);
  }
});
