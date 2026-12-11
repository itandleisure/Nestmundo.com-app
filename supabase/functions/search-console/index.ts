// Zoekstatistieken van www.nestmundo.com uit Google Search Console, alleen voor beheerders. Alleen lezen (webmasters.readonly).
// Twee manieren om te koppelen:
// 1. Inloggen met Google: een beheerder (eigenaar in Search Console) geeft één keer toestemming via de knop in het beheer.
//    Nodig: geheimen GSC_OAUTH_CLIENT_ID en GSC_OAUTH_CLIENT_SECRET (OAuth-client van het type "Webapplicatie" in Google Cloud),
//    met als doorverwijs-URI <SUPABASE_URL>/functions/v1/search-console. Alleen het vernieuwingstoken wordt bewaard
//    (tabel gsc_koppeling, alleen bereikbaar met de service-sleutel).
// 2. Een Google-serviceaccount: geheim GSC_SERVICE_ACCOUNT met de hele JSON-sleutel.
// Search Console geeft alleen opgetelde, anonieme cijfers; die bewaren we niet.
import { corsHeaders, json } from "../_shared/cors.ts";
import { gebruikerId, rpcAlsGebruiker } from "../_shared/db.ts";

const SLEUTEL = Deno.env.get("GSC_SERVICE_ACCOUNT");
const CLIENT_ID = Deno.env.get("GSC_OAUTH_CLIENT_ID");
const CLIENT_SECRET = Deno.env.get("GSC_OAUTH_CLIENT_SECRET");
const SUPA = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TERUG = `${SUPA}/functions/v1/search-console`;
const BEHEER = Deno.env.get("ADMIN_URL") ?? "https://admin.nestmundo.com";
const SITE = Deno.env.get("GSC_SITE") ?? "https://www.nestmundo.com/";
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

interface Sa { client_email: string; private_key: string; token_uri?: string }

const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer);
  let s = "";
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

// Tabellen lezen en schrijven met de service-sleutel.
function dienst(extra: Record<string, string> = {}) {
  const h: Record<string, string> = { apikey: SERVICE, "Content-Type": "application/json", ...extra };
  if (SERVICE.startsWith("eyJ")) h.Authorization = `Bearer ${SERVICE}`;
  return h;
}
async function tabel(pad: string, init: RequestInit = {}) {
  const r = await fetch(`${SUPA}/rest/v1/${pad}`, { ...init, headers: dienst((init.headers as Record<string, string>) ?? {}) });
  if (!r.ok) throw new Error("opslag_fout");
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
async function bewaardToken(): Promise<string | null> {
  const rij = await tabel("gsc_koppeling?select=refresh_token&id=eq.1").catch(() => null);
  return rij?.[0]?.refresh_token ?? null;
}

let token: { waarde: string; tot: number } | null = null;

async function tokenViaGoogleLogin(refresh: string): Promise<string> {
  if (token && token.tot > Date.now() + 60_000) return token.waarde;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh, client_id: CLIENT_ID!, client_secret: CLIENT_SECRET! }),
  });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d?.access_token) throw new Error(d?.error === "invalid_grant" ? "opnieuw_koppelen" : "google_inlog_mislukt");
  token = { waarde: d.access_token, tot: Date.now() + (d.expires_in ?? 3600) * 1000 };
  return token.waarde;
}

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

const html = (tekst: string) => new Response(
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><p style="font-family:sans-serif;padding:2rem">${tekst}</p>`,
  { status: 400, headers: { "Content-Type": "text/html; charset=utf-8" } },
);

// Google stuurt de beheerder hier terug na het geven van toestemming.
async function terugVanGoogle(url: URL): Promise<Response> {
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code");
  const terug = (uitkomst: string) => Response.redirect(`${BEHEER}/?tab=statistieken&google=${uitkomst}`, 302);
  if (!/^[a-f0-9]{64}$/.test(state)) return html("Deze link is ongeldig.");
  const rij = await tabel(`gsc_oauth_state?state=eq.${state}`, { method: "DELETE", headers: { Prefer: "return=representation" } }).catch(() => null);
  const s = rij?.[0];
  if (!s || Date.now() - new Date(s.aangemaakt).getTime() > 15 * 60_000) return html("Deze link is verlopen. Probeer het opnieuw vanuit het beheer.");
  if (!code) return terug("geweigerd");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: TERUG, client_id: CLIENT_ID!, client_secret: CLIENT_SECRET! }),
  });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d?.refresh_token) return terug("mislukt");
  if (!String(d.scope ?? "").includes("webmasters")) return terug("geen_toestemming");
  await tabel("gsc_koppeling?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ id: 1, refresh_token: d.refresh_token, gekoppeld_door: s.gebruiker, gekoppeld_op: new Date().toISOString() }),
  });
  token = null; cache.clear();
  return terug("ok");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method === "GET") {
    if (!CLIENT_ID || !CLIENT_SECRET) return html("Inloggen met Google is nog niet ingesteld.");
    return await terugVanGoogle(new URL(req.url)).catch(() => html("Er ging iets mis. Probeer het opnieuw vanuit het beheer."));
  }
  const admin = await rpcAlsGebruiker<boolean>(req, "is_platform_admin", {}).catch(() => false);
  if (admin !== true) return json(req, { error: "geen_toegang" }, 403);

  const body = await req.json().catch(() => ({}));
  const googleLogin = Boolean(CLIENT_ID && CLIENT_SECRET);

  if (body.actie === "koppelen") {
    if (!googleLogin) return json(req, { error: "google_login_niet_ingesteld" });
    const uid = await gebruikerId(req);
    if (!uid) return json(req, { error: "geen_toegang" }, 403);
    const state = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
    await tabel("gsc_oauth_state?aangemaakt=lt." + new Date(Date.now() - 3600_000).toISOString(), { method: "DELETE" }).catch(() => null);
    await tabel("gsc_oauth_state", { method: "POST", body: JSON.stringify({ state, gebruiker: uid }) });
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: CLIENT_ID!, redirect_uri: TERUG, response_type: "code", scope: SCOPE,
      access_type: "offline", prompt: "consent", include_granted_scopes: "false", state,
    }).toString();
    return json(req, { url: url.toString() });
  }
  if (body.actie === "ontkoppelen") {
    const refresh = await bewaardToken();
    if (refresh) await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token: refresh }) }).catch(() => null);
    await tabel("gsc_koppeling?id=eq.1", { method: "DELETE" }).catch(() => null);
    token = null; cache.clear();
    return json(req, { ok: true });
  }

  const refresh = googleLogin ? await bewaardToken() : null;
  let sa: Sa | null = null;
  if (!refresh) {
    if (!SLEUTEL) return json(req, { error: "niet_gekoppeld", google_login: googleLogin });
    try { sa = JSON.parse(SLEUTEL); } catch { return json(req, { error: "sleutel_onleesbaar", google_login: googleLogin }); }
  }
  const via = refresh ? "google" : "serviceaccount";

  const d = body.dagen;
  const dagen = [7, 28, 90].includes(Number(d)) ? Number(d) : 28;
  const c = cache.get(dagen);
  if (c && c.tot > Date.now()) return json(req, c.data);

  // Search Console loopt ongeveer twee dagen achter.
  const eind = new Date(Date.now() - 2 * 86400_000);
  const start = new Date(eind.getTime() - (dagen - 1) * 86400_000);
  const basis = { startDate: dag(start), endDate: dag(eind), dataState: "final" };

  try {
    const t = refresh ? await tokenViaGoogleLogin(refresh) : await googleToken(sa!);
    const [totaal, perDag, zoekwoorden, paginas, landen, apparaten] = await Promise.all([
      vraag(t, { ...basis }),
      vraag(t, { ...basis, dimensions: ["date"], rowLimit: 100 }),
      vraag(t, { ...basis, dimensions: ["query"], rowLimit: 50 }),
      vraag(t, { ...basis, dimensions: ["page"], rowLimit: 25 }),
      vraag(t, { ...basis, dimensions: ["country"], rowLimit: 10 }),
      vraag(t, { ...basis, dimensions: ["device"], rowLimit: 5 }),
    ]);
    const data = {
      site: SITE, via, van: basis.startDate, tot: basis.endDate, dagen,
      totaal: totaal[0] ? rond(totaal[0]) : { klikken: 0, vertoningen: 0, ctr: 0, positie: 0 },
      per_dag: perDag.map(rond), zoekwoorden: zoekwoorden.map(rond), paginas: paginas.map(rond),
      landen: landen.map(rond), apparaten: apparaten.map(rond),
    };
    cache.set(dagen, { tot: Date.now() + 3600_000, data });
    return json(req, data);
  } catch (e) {
    return json(req, { error: (e as Error).message, via, google_login: googleLogin }, 200);
  }
});
