// Hulpgesprek: een beheerder belt een ouder van een testgezin om samen te kijken waar die tegenaan loopt.
// Deze functie maakt de videokamer (Whereby, Europese aanbieder, geen opnames), stuurt de ouder een pushbericht
// ("... van NestMundo belt je") en haalt de kamer na het ophangen weer weg. Alleen beheerders kunnen bellen;
// de database (admin_hulp_bel) controleert dat. De ouder kiest in de app zelf of die opneemt.
// Geheime sleutel in Supabase: WHEREBY_API_KEY. De pushsleutels zijn dezelfde als voor ouder-melding.
import webpush from "npm:web-push@3.6.7";
import { corsHeaders, json } from "../_shared/cors.ts";
import { rpcAlsGebruiker, rpcService } from "../_shared/db.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WHEREBY = Deno.env.get("WHEREBY_API_KEY");
const CONTACT = Deno.env.get("PUSH_CONTACT") ?? "https://www.nestmundo.com/";

async function rest<T>(pad: string, init: RequestInit = {}): Promise<T> {
  const h: Record<string, string> = { apikey: SERVICE, "Content-Type": "application/json", ...((init.headers as Record<string, string>) ?? {}) };
  if (SERVICE.startsWith("eyJ")) h.Authorization = `Bearer ${SERVICE}`;
  const r = await fetch(`${URL_}/rest/v1/${pad}`, { ...init, headers: h });
  const t = await r.text();
  if (!r.ok) throw new Error(t || `rest_${r.status}`);
  return (t ? JSON.parse(t) : null) as T;
}

async function kamerWeg(id: string | null) {
  if (!id || !WHEREBY) return;
  await fetch(`https://api.whereby.dev/v1/meetings/${encodeURIComponent(id)}`, {
    method: "DELETE", headers: { Authorization: `Bearer ${WHEREBY}` },
  }).catch(() => {});
}

// Pushbericht naar elk toestel van de ouder, in de taal van de ouder (taalpakketten). Mislukt het, dan ziet de
// ouder de oproep alsnog zodra de app openstaat.
async function meld(ouder: string, naam: string) {
  const abos = await rest<{ endpoint: string; p256dh: string; auth: string; family_id: string }[]>(
    `ouder_push_abonnementen?select=endpoint,p256dh,auth,family_id&user_id=eq.${ouder}`);
  if (!abos.length) return 0;
  const sleutel = (await rest<{ publiek: string; prive: string }[]>("admin_push_sleutel?select=publiek,prive&id=eq.1"))[0];
  if (!sleutel) return 0;
  webpush.setVapidDetails(CONTACT, sleutel.publiek, sleutel.prive);
  const lid = (await rest<{ language: string | null; family_id: string }[]>(
    `family_members?select=language,family_id&user_id=eq.${ouder}&role=in.(owner,parent)&limit=1`))[0];
  const gezin = lid ? (await rest<{ language: string | null }[]>(`families?select=language&id=eq.${lid.family_id}`))[0] : null;
  const taal = lid?.language || gezin?.language || "nl";
  const rijen = await rest<{ taal: string; teksten: Record<string, string> }[]>(`taalpakketten?select=taal,teksten&taal=in.(${taal},en,nl)`);
  const p = Object.fromEntries(rijen.map((r) => [r.taal, r.teksten ?? {}]));
  const tekst = (k: string) => (p[taal]?.[k] ?? p.en?.[k] ?? p.nl?.[k] ?? k).replace(/\{naam\}/g, naam);
  const bericht = JSON.stringify({ title: tekst("ui.push.hulp_titel"), body: tekst("ui.push.hulp_tekst"), url: "/", tag: "hulpgesprek" });
  let n = 0;
  for (const a of abos) {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, bericht, { TTL: 120, urgency: "high" });
      n++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await rest(`ouder_push_abonnementen?endpoint=eq.${encodeURIComponent(a.endpoint)}`, { method: "DELETE" }).catch(() => {});
    }
  }
  return n;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const body = (await req.json().catch(() => ({}))) as { actie?: string; testgezin_id?: number; id?: string };
  try {
    if (body.actie === "bel") {
      if (typeof body.testgezin_id !== "number") return json(req, { error: "Welk gezin?" }, 400);
      if (!WHEREBY) return json(req, { error: "Videobellen is nog niet ingesteld (WHEREBY_API_KEY)." }, 503);
      const g = await rpcAlsGebruiker<{ id: string; ouder_id: string }>(req, "admin_hulp_bel", { p_testgezin_id: body.testgezin_id });
      const eind = new Date(Date.now() + 3 * 3600_000).toISOString();
      const r = await fetch("https://api.whereby.dev/v1/meetings", {
        method: "POST",
        headers: { Authorization: `Bearer ${WHEREBY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ endDate: eind, roomMode: "normal", roomNamePrefix: "nestmundo-hulp", fields: ["hostRoomUrl"] }),
      });
      if (!r.ok) {
        await rpcAlsGebruiker(req, "admin_hulp_ophangen", { p_id: g.id }).catch(() => {});
        return json(req, { error: "De videokamer kon niet worden geopend. Probeer het zo opnieuw." }, 502);
      }
      const m = await r.json() as { meetingId: string; roomUrl: string; hostRoomUrl: string };
      await rpcService("bewaar_hulpkamer", { p_id: g.id, p_kamer_id: m.meetingId, p_url: m.roomUrl, p_host_url: m.hostRoomUrl });
      const naam = (await rest<{ beheerder_naam: string }[]>(`hulpgesprekken?select=beheerder_naam&id=eq.${g.id}`))[0]?.beheerder_naam ?? "NestMundo";
      const push = await meld(g.ouder_id, naam).catch(() => 0);
      return json(req, { id: g.id, push });
    }
    if (body.actie === "ophangen") {
      if (!body.id || !/^[0-9a-f-]{36}$/i.test(body.id)) return json(req, { error: "Welk gesprek?" }, 400);
      const kamer = await rpcAlsGebruiker<string | null>(req, "admin_hulp_ophangen", { p_id: body.id });
      await kamerWeg(kamer);
      return json(req, { ok: true });
    }
    return json(req, { error: "Onbekende actie" }, 400);
  } catch (e) {
    return json(req, { error: (e as Error).message }, 400);
  }
});
