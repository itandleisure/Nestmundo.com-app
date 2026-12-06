// Zoekt een YouTube-kanaal op aan de hand van een link, @naam of kanaal-id. Alleen voor ingelogde gebruikers.
// Werkt zonder API-sleutel: we lezen de openbare kanaalpagina (naam, plaatje, kanaal-id).
// Staat de geheime sleutel YOUTUBE_API_KEY wel ingesteld, dan gebruiken we eerst de officiële API.
import { corsHeaders, json } from "../_shared/cors.ts";

const KEY = Deno.env.get("YOUTUBE_API_KEY");
const KANAAL_ID = /^UC[A-Za-z0-9_-]{22}$/;
const KOP = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "Accept-Language": "nl-NL,nl;q=0.9,en;q=0.8",
  "Cookie": "SOCS=CAI; CONSENT=YES+1", // geen pagina voor cookie-toestemming
};

interface Kanaal { channel_id: string; title: string | null; thumbnail_url: string | null; made_for_kids: boolean | null }

const ontsnap = (s: string) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

// Wat is er geplakt? Een kanaal-id, of een pagina die we kunnen openen.
function herken(input: string): { id?: string; handle?: string; pagina?: string } {
  const s = input.trim();
  const id = s.match(/(UC[A-Za-z0-9_-]{22})/);
  if (id) return { id: id[1] };
  const handle = s.match(/@([A-Za-z0-9._\-À-ž]{2,100})/);
  if (handle) return { handle: handle[1], pagina: "https://www.youtube.com/@" + encodeURIComponent(handle[1]) };
  const pad = s.match(/youtube\.com\/(c|user)\/([A-Za-z0-9._-]{1,100})/);
  if (pad) return { pagina: `https://www.youtube.com/${pad[1]}/${pad[2]}` };
  if (/^[A-Za-z0-9._-]{2,100}$/.test(s)) return { handle: s, pagina: "https://www.youtube.com/@" + s };
  return {};
}

async function viaApi(p: { id?: string; handle?: string }): Promise<Kanaal | null> {
  if (!KEY || (!p.id && !p.handle)) return null;
  const url = new URL("https://www.googleapis.com/youtube/v3/channels");
  url.searchParams.set("part", "snippet,status");
  url.searchParams.set("key", KEY);
  if (p.id) url.searchParams.set("id", p.id);
  else url.searchParams.set("forHandle", "@" + p.handle);
  const res = await fetch(url).catch(() => null);
  if (!res?.ok) return null;
  const ch = (await res.json()).items?.[0];
  if (!ch) return null;
  return {
    channel_id: ch.id, title: ch.snippet?.title ?? null,
    thumbnail_url: ch.snippet?.thumbnails?.default?.url ?? null, made_for_kids: ch.status?.madeForKids ?? null,
  };
}

async function viaPagina(url: string): Promise<Kanaal | null> {
  const r = await fetch(url, { headers: KOP, redirect: "follow" }).catch(() => null);
  if (!r?.ok) return null;
  const t = await r.text();
  const id = t.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})"/)?.[1]
    ?? t.match(/<meta itemprop="identifier" content="(UC[A-Za-z0-9_-]{22})"/)?.[1]
    ?? t.match(/"externalId":"(UC[A-Za-z0-9_-]{22})"/)?.[1]
    ?? t.match(/"browseId":"(UC[A-Za-z0-9_-]{22})"/)?.[1];
  if (!id || !KANAAL_ID.test(id)) return null;
  const naam = t.match(/<meta property="og:title" content="([^"]*)"/)?.[1];
  const plaatje = t.match(/<meta property="og:image" content="([^"]*)"/)?.[1];
  const kids = t.match(/"isFamilySafe":(true|false)/)?.[1];
  return {
    channel_id: id, title: naam ? ontsnap(naam) : null,
    thumbnail_url: plaatje ? ontsnap(plaatje).replace(/=s\d+-/, "=s176-") : null,
    made_for_kids: kids ? kids === "true" : null,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  const { query } = await req.json().catch(() => ({ query: "" }));
  const p = herken(String(query ?? "").slice(0, 300));
  if (!p.id && !p.handle && !p.pagina) return json(req, { error: "not_found" }, 404);

  const ch = await viaApi(p)
    ?? (p.pagina ? await viaPagina(p.pagina) : null)
    ?? (p.id ? await viaPagina("https://www.youtube.com/channel/" + p.id) : null);
  if (!ch) return json(req, { error: "not_found" }, 404);
  return json(req, ch);
});
