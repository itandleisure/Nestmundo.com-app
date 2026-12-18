// Zoekt een YouTube-kanaal op aan de hand van een link, @naam of kanaal-id. Alleen voor ingelogde gebruikers.
// Met { zoek: "Stuk TV" } geeft hij een korte lijst kanalen die bij die naam passen (YouTube-zoeken, streng gefilterd).
// Er gaat alleen de zoektekst naar YouTube, nooit iets over het gezin of het kind.
// Alleen via de officiële YouTube Data API (geheime sleutel YOUTUBE_API_KEY in Supabase).
// We lezen geen YouTube-pagina's uit: dat staat de gebruiksvoorwaarden van YouTube niet toe.
import { corsHeaders, json } from "../_shared/cors.ts";

const KEY = Deno.env.get("YOUTUBE_API_KEY");
const API = "https://www.googleapis.com/youtube/v3/";

interface Kanaal { channel_id: string; title: string | null; thumbnail_url: string | null; made_for_kids: boolean | null; subscribers?: number | null }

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

// Zoeken op naam: maximaal 6 kanalen, met plaatje, abonnees en of het kanaal voor kinderen is gemaakt.
async function zoekKanalen(q: string): Promise<Kanaal[]> {
  const p = herken(q);
  // Een geplakte link, @naam of kanaal-id: dat ene kanaal.
  if (p.id || /^@/.test(q.trim()) || /^https?:/i.test(q.trim())) {
    const ch = p.id ? await kanaal({ id: p.id }) : p.handle ? await kanaal({ forHandle: "@" + p.handle }) : p.user ? await kanaal({ forUsername: p.user }) : null;
    if (ch) return [ch];
  }
  const hits = (await api("search", { part: "snippet", type: "channel", maxResults: "6", safeSearch: "strict", q: q.slice(0, 100) }))?.items ?? [];
  const ids = hits.map((h: { snippet?: { channelId?: string }; id?: { channelId?: string } }) => h.snippet?.channelId ?? h.id?.channelId).filter(Boolean);
  if (ids.length === 0) return [];
  const items = (await api("channels", { part: "snippet,status,statistics", id: ids.join(",") }))?.items ?? [];
  // deno-lint-ignore no-explicit-any
  const per = new Map(items.map((c: any) => [c.id, c]));
  // deno-lint-ignore no-explicit-any
  return ids.map((id: string) => per.get(id)).filter(Boolean).map((c: any) => ({
    channel_id: c.id, title: c.snippet?.title ?? null, thumbnail_url: c.snippet?.thumbnails?.default?.url ?? null,
    made_for_kids: c.status?.madeForKids ?? null,
    subscribers: c.statistics?.hiddenSubscriberCount ? null : Number(c.statistics?.subscriberCount ?? 0) || null,
  }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (!KEY) return json(req, { error: "geen_sleutel" }, 503);
  const body = await req.json().catch(() => ({}));
  if (typeof body?.zoek === "string") {
    const q = body.zoek.trim().slice(0, 300);
    if (q.length < 2) return json(req, { results: [] });
    return json(req, { results: await zoekKanalen(q) });
  }
  const query = body?.query ?? "";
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
