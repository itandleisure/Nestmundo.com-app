// Geeft de nieuwste video's van een YouTube-kanaal, gesplitst in gewone filmpjes en Shorts.
// Alleen voor ingelogde gebruikers. Werkt zonder API-sleutel via de openbare RSS-feed van YouTube.
// Staat de geheime sleutel YOUTUBE_API_KEY ingesteld, dan halen we meer gewone filmpjes op via de officiële API.
import { corsHeaders, json } from "../_shared/cors.ts";

const KEY = Deno.env.get("YOUTUBE_API_KEY");
const KANAAL_ID = /^UC[A-Za-z0-9_-]{22}$/;
const KOP = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "Accept-Language": "nl-NL,nl;q=0.9,en;q=0.8",
};

interface Video { id: string; title: string; thumbnail: string; published: string | null }

const ontsnap = (s: string) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

const plaatje = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

// Leest een RSS-feed van YouTube. Shorts herkennen we aan de link naar /shorts/.
async function feed(param: string): Promise<{ videos: Video[]; shorts: Video[] } | null> {
  const r = await fetch("https://www.youtube.com/feeds/videos.xml?" + param, { headers: KOP }).catch(() => null);
  if (!r?.ok) return null;
  const xml = await r.text();
  const videos: Video[] = [];
  const shorts: Video[] = [];
  for (const e of xml.split("<entry>").slice(1)) {
    const id = e.match(/<yt:videoId>([A-Za-z0-9_-]{11})<\/yt:videoId>/)?.[1];
    if (!id) continue;
    const title = ontsnap(e.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "").trim();
    const published = e.match(/<published>([^<]+)<\/published>/)?.[1] ?? null;
    const link = e.match(/<link rel="alternate" href="([^"]+)"/)?.[1] ?? "";
    const v = { id, title, thumbnail: plaatje(id), published };
    (link.includes("/shorts/") ? shorts : videos).push(v);
  }
  return { videos, shorts };
}

// Met API-sleutel: tot 30 gewone filmpjes uit de lijst "alleen video's" (UULF…).
async function viaApi(kanaal: string): Promise<Video[] | null> {
  if (!KEY) return null;
  const url = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("maxResults", "30");
  url.searchParams.set("playlistId", "UULF" + kanaal.slice(2));
  url.searchParams.set("key", KEY);
  const r = await fetch(url).catch(() => null);
  if (!r?.ok) return null;
  const items = (await r.json()).items ?? [];
  return items
    .map((it: { snippet?: { title?: string; publishedAt?: string; resourceId?: { videoId?: string } } }) => {
      const id = it.snippet?.resourceId?.videoId ?? "";
      return { id, title: it.snippet?.title ?? "", thumbnail: plaatje(id), published: it.snippet?.publishedAt ?? null };
    })
    .filter((v: Video) => /^[A-Za-z0-9_-]{11}$/.test(v.id) && v.title !== "Private video" && v.title !== "Deleted video");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  const { channel_id } = await req.json().catch(() => ({ channel_id: "" }));
  const kanaal = String(channel_id ?? "");
  if (!KANAAL_ID.test(kanaal)) return json(req, { error: "ongeldig kanaal" }, 400);

  const rest = kanaal.slice(2);
  // Vaste lijsten van YouTube: UULF… = alleen gewone filmpjes, UUSH… = alleen Shorts.
  const [lang, kort] = await Promise.all([feed("playlist_id=UULF" + rest), feed("playlist_id=UUSH" + rest)]);
  let videos = (await viaApi(kanaal)) ?? lang?.videos ?? [];
  let shorts = kort ? [...kort.videos, ...kort.shorts] : [];
  // Lukt dat niet, dan de gewone kanaalfeed; Shorts herkennen we daar aan de link.
  if (!lang && !kort) {
    const basis = await feed("channel_id=" + kanaal);
    if (!basis && videos.length === 0) return json(req, { error: "niet_gelukt" }, 502);
    if (videos.length === 0) videos = basis?.videos ?? [];
    shorts = basis?.shorts ?? [];
  }
  return json(req, { videos, shorts });
});
