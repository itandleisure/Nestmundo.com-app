// Geeft de nieuwste video's van een YouTube-kanaal, gesplitst in gewone filmpjes en Shorts.
// Alleen voor ingelogde gebruikers. Alleen via de officiële YouTube Data API (geheime sleutel YOUTUBE_API_KEY).
// YouTube heeft per kanaal vaste lijsten: UULF… = alleen gewone filmpjes, UUSH… = alleen Shorts.
import { corsHeaders, json } from "../_shared/cors.ts";

const KEY = Deno.env.get("YOUTUBE_API_KEY");
const KANAAL_ID = /^UC[A-Za-z0-9_-]{22}$/;

interface Video { id: string; title: string; thumbnail: string; published: string | null }
interface Item { snippet?: { title?: string; publishedAt?: string; resourceId?: { videoId?: string };
  thumbnails?: Record<string, { url?: string }> } }

async function lijst(playlistId: string, max: number): Promise<Video[] | null> {
  const url = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("maxResults", String(max));
  url.searchParams.set("playlistId", playlistId);
  url.searchParams.set("key", KEY!);
  const r = await fetch(url).catch(() => null);
  if (!r) return null;
  if (r.status === 404) return []; // kanaal heeft dit soort filmpjes niet
  if (!r.ok) return null;
  const items: Item[] = (await r.json()).items ?? [];
  return items.map((it) => {
    const s = it.snippet ?? {};
    const id = s.resourceId?.videoId ?? "";
    const t = s.thumbnails ?? {};
    // Plaatje en titel tonen we zoals YouTube ze geeft (niet aanpassen).
    const thumbnail = t.medium?.url ?? t.high?.url ?? t.default?.url ?? "";
    return { id, title: s.title ?? "", thumbnail, published: s.publishedAt ?? null };
  }).filter((v) => /^[A-Za-z0-9_-]{11}$/.test(v.id) && v.title !== "Private video" && v.title !== "Deleted video");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (!KEY) return json(req, { error: "geen_sleutel" }, 503);
  const { channel_id } = await req.json().catch(() => ({ channel_id: "" }));
  const kanaal = String(channel_id ?? "");
  if (!KANAAL_ID.test(kanaal)) return json(req, { error: "ongeldig kanaal" }, 400);

  const rest = kanaal.slice(2);
  const [videos, shorts] = await Promise.all([lijst("UULF" + rest, 30), lijst("UUSH" + rest, 30)]);
  if (videos === null && shorts === null) return json(req, { error: "niet_gelukt" }, 502);
  return json(req, { videos: videos ?? [], shorts: shorts ?? [] });
});
