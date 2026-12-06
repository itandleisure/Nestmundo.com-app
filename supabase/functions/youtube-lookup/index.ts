// Zoekt een YouTube-kanaal op aan de hand van een link, @naam of kanaal-id.
// Alleen voor ingelogde gebruikers. Vereist de geheime sleutel YOUTUBE_API_KEY.
import { corsHeaders, json } from "../_shared/cors.ts";

const KEY = Deno.env.get("YOUTUBE_API_KEY");

function parse(input: string): { id?: string; handle?: string } {
  const s = input.trim();
  const id = s.match(/(UC[A-Za-z0-9_-]{22})/);
  if (id) return { id: id[1] };
  const handle = s.match(/@([A-Za-z0-9._-]{3,100})/);
  if (handle) return { handle: handle[1] };
  if (/^[A-Za-z0-9._-]{3,100}$/.test(s)) return { handle: s };
  return {};
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (!KEY) return json(req, { error: "not_configured" }, 503);

  const { query } = await req.json().catch(() => ({ query: "" }));
  const p = parse(String(query ?? ""));
  if (!p.id && !p.handle) return json(req, { error: "not_found" }, 404);

  const url = new URL("https://www.googleapis.com/youtube/v3/channels");
  url.searchParams.set("part", "snippet,status");
  url.searchParams.set("key", KEY);
  if (p.id) url.searchParams.set("id", p.id);
  else url.searchParams.set("forHandle", "@" + p.handle);

  const res = await fetch(url);
  if (!res.ok) return json(req, { error: "youtube" }, 502);
  const data = await res.json();
  const ch = data.items?.[0];
  if (!ch) return json(req, { error: "not_found" }, 404);

  return json(req, {
    channel_id: ch.id,
    title: ch.snippet?.title,
    thumbnail_url: ch.snippet?.thumbnails?.default?.url ?? null,
    made_for_kids: ch.status?.madeForKids ?? null,
  });
});
