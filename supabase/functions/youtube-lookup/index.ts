// Zoekt een YouTube-kanaal op aan de hand van een link, @naam of kanaal-id. Alleen voor ingelogde gebruikers.
// Alleen via de officiële YouTube Data API (geheime sleutel YOUTUBE_API_KEY in Supabase).
// We lezen geen YouTube-pagina's uit: dat staat de gebruiksvoorwaarden van YouTube niet toe.
import { corsHeaders, json } from "../_shared/cors.ts";

const KEY = Deno.env.get("YOUTUBE_API_KEY");
const API = "https://www.googleapis.com/youtube/v3/";

interface Kanaal { channel_id: string; title: string | null; thumbnail_url: string | null; made_for_kids: boolean | null }

// Wat is er geplakt? Een kanaal-id, een @naam, een oude /user/-naam of een andere naam.
function herken(input: string): { id?: string; handle?: string; user?: string; zoek?: string } {
  const s = input.trim();
  const id = s.match(/(UC[A-Za-z0-9_-]{22})/);
  if (id) return { id: id[1] };
  const handle = s.match(/@([A-Za-z0-9._\-À-ž]{2,100})/);
  if (handle) return { handle: handle[1] };
  const user = s.match(/youtube\.com\/user\/([A-Za-z0-9._-]{1,100})/);
  if (user) return { user: user[1] };
  const c = s.match(/youtube\.com\/c\/([^/?#]{1,100})/);
  if (c) return { zoek: decodeURIComponent(c[1]) };
  if (/^[A-Za-z0-9._-]{2,100}$/.test(s)) return { handle: s };
  if (s.length >= 2 && !/^https?:/i.test(s)) return { zoek: s.slice(0, 100) };
  return {};
}

async function api(pad: string, params: Record<string, string>) {
  const url = new URL(API + pad);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("key", KEY!);
  const r = await fetch(url).catch(() => null);
  return r?.ok ? await r.json() : null;
}

async function kanaal(params: Record<string, string>): Promise<Kanaal | null> {
  const ch = (await api("channels", { part: "snippet,status", ...params }))?.items?.[0];
  if (!ch) return null;
  return {
    channel_id: ch.id, title: ch.snippet?.title ?? null,
    thumbnail_url: ch.snippet?.thumbnails?.default?.url ?? null, made_for_kids: ch.status?.madeForKids ?? null,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (!KEY) return json(req, { error: "geen_sleutel" }, 503);
  const { query } = await req.json().catch(() => ({ query: "" }));
  const p = herken(String(query ?? "").slice(0, 300));

  let ch: Kanaal | null = null;
  if (p.id) ch = await kanaal({ id: p.id });
  else if (p.handle) ch = await kanaal({ forHandle: "@" + p.handle });
  else if (p.user) ch = await kanaal({ forUsername: p.user });
  if (!ch && (p.zoek || p.handle || p.user)) {
    // Laatste poging: zoeken op naam (kost meer API-tegoed, alleen als het niet anders lukt).
    const hit = (await api("search", { part: "snippet", type: "channel", maxResults: "1", q: p.zoek ?? p.handle ?? p.user! }))?.items?.[0];
    const id = hit?.snippet?.channelId ?? hit?.id?.channelId;
    if (id) ch = await kanaal({ id });
  }
  if (!ch) return json(req, { error: "not_found" }, 404);
  return json(req, ch);
});
