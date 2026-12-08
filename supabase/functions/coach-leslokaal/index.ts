// Leslokaal voor de taalcoaches: maakt de videokamer (Whereby, Europese aanbieder, geen opnames) en geeft
// iedereen de juiste link: de coach als host, de leerling als deelnemer, een meekijkende ouder als kijker
// (zonder microfoon en camera). De database (functie leslokaal) bepaalt wie wanneer binnen mag.
// Geheime sleutel in Supabase: WHEREBY_API_KEY.
import { corsHeaders, json } from "../_shared/cors.ts";
import { rpcAlsGebruiker, rpcService } from "../_shared/db.ts";

const WHEREBY = Deno.env.get("WHEREBY_API_KEY");

type Lokaal = {
  les_id: string; rol: "coach" | "leerling" | "kijker"; naam: string; andere_naam: string; start_at: string; eind_at: string;
  open: boolean; wacht_op_ouder: boolean; ouder_kijkt_mee: boolean; kamer_bestaat: boolean; url: string | null;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const body = await req.json().catch(() => ({})) as { les_id?: string; meekijken?: boolean };
  const args = { p_les_id: body.les_id, p_meekijken: !!body.meekijken };
  try {
    let l = (await rpcAlsGebruiker<Lokaal[]>(req, "leslokaal", args))[0];
    if (!l) return json(req, { error: "Les niet gevonden" }, 404);
    const magErin = l.open && !l.wacht_op_ouder && (l.rol !== "kijker" || body.meekijken);
    if (magErin && !l.kamer_bestaat) {
      if (!WHEREBY) return json(req, { ...l, error: "Het leslokaal is nog niet ingesteld." }, 503);
      const eind = new Date(new Date(l.eind_at).getTime() + 30 * 60_000).toISOString();
      const r = await fetch("https://api.whereby.dev/v1/meetings", {
        method: "POST",
        headers: { Authorization: `Bearer ${WHEREBY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ endDate: eind, roomMode: "group", roomNamePrefix: "nestmundo-les", fields: ["hostRoomUrl", "viewerRoomUrl"] }),
      });
      if (!r.ok) return json(req, { ...l, error: "Het leslokaal kon niet worden geopend. Probeer het zo opnieuw." }, 502);
      const m = await r.json() as { meetingId: string; roomUrl: string; hostRoomUrl: string; viewerRoomUrl: string };
      await rpcService("bewaar_leskamer", {
        p_les_id: l.les_id, p_kamer_id: m.meetingId, p_url: m.roomUrl, p_host_url: m.hostRoomUrl, p_kijker_url: m.viewerRoomUrl,
      });
      l = (await rpcAlsGebruiker<Lokaal[]>(req, "leslokaal", args))[0];
    }
    return json(req, l);
  } catch (e) {
    return json(req, { error: (e as Error).message }, 400);
  }
});
