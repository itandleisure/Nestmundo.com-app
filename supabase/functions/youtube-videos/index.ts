// Geeft de nieuwste video's van een YouTube-kanaal, gesplitst in gewone filmpjes en Shorts.
// Alleen voor ingelogde gebruikers. Alleen via de officiële YouTube Data API (geheime sleutel YOUTUBE_API_KEY).
// YouTube heeft per kanaal vaste lijsten: UULF… = alleen gewone filmpjes, UUSH… = alleen Shorts.
// De lijsten bewaren we per kanaal in youtube_kanaal_cache en vragen we hooguit eens per 6 uur opnieuw op.
// Zo blijft het YouTube-quotum genoeg, hoeveel kinderen hetzelfde kanaal ook kijken.
import { corsHeaders, json } from "../_shared/cors.ts";

const KEY = Deno.env.get("YOUTUBE_API_KEY");
const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VERS_UUR = Number(Deno.env.get("YOUTUBE_VERS_UUR") ?? "6");

function db(extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { apikey: SERVICE, "Content-Type": "application/json", ...extra };
  if (SERVICE.startsWith("eyJ")) h.Authorization = `Bearer ${SERVICE}`;
  return h;
}

interface Bewaard { videos: Video[]; shorts: Video[]; opgehaald_at: string }
async function uitCache(kanaal: string): Promise<Bewaard | null> {
  const r = await fetch(`${URL_}/rest/v1/youtube_kanaal_cache?channel_id=eq.${kanaal}&select=videos,shorts,opgehaald_at`,
    { headers: db() }).catch(() => null);
  if (!r?.ok) return null;
  const rijen = await r.json().catch(() => []);
  return rijen[0] ?? null;
}
async function bewaar(kanaal: string, videos: Video[], shorts: Video[]) {
  await fetch(`${URL_}/rest/v1/youtube_kanaal_cache?on_conflict=channel_id`, {
    method: "POST", headers: db({ Prefer: "resolution=merge-duplicates,return=minimal" }),
    body: JSON.stringify({ channel_id: kanaal, videos, shorts, opgehaald_at: new Date().toISOString() }),
  }).catch(() => null);
}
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
  const { channel_id } = await req.json().catch(() => ({ channel_id: "" }));
  const kanaal = String(channel_id ?? "");
  if (!KANAAL_ID.test(kanaal)) return json(req, { error: "ongeldig kanaal" }, 400);

  const bewaard = await uitCache(kanaal);
  const vers = bewaard && Date.now() - new Date(bewaard.opgehaald_at).getTime() < VERS_UUR * 3600_000;
  if (bewaard && (vers || !KEY)) return json(req, { videos: bewaard.videos, shorts: bewaard.shorts });
  if (!KEY) return json(req, { error: "geen_sleutel" }, 503);

  const rest = kanaal.slice(2);
  const [videos, shorts] = await Promise.all([lijst("UULF" + rest, 30), lijst("UUSH" + rest, 30)]);
  if (videos === null && shorts === null) {
    // YouTube geeft even niets (quotum op of storing): toon dan de laatst bewaarde lijst.
    if (bewaard) return json(req, { videos: bewaard.videos, shorts: bewaard.shorts });
    return json(req, { error: "niet_gelukt" }, 502);
  }
  const v = videos ?? bewaard?.videos ?? [], sh = shorts ?? bewaard?.shorts ?? [];
  await bewaar(kanaal, v, sh);
  return json(req, { videos: v, shorts: sh });
});
