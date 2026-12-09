// Inspreken met een link (opa en oma zonder account). De link geeft alleen toegang tot de eigen opnames
// van dat gezinslid: lijst, beluisteren, opnemen en weghalen. Niets anders van het gezin.
// Gebruikt alleen fetch (geen extra pakketten), zodat de functie snel opstart.
import { corsHeaders, json } from "../_shared/cors.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BUCKET = "voorlezen";
const MAX_BYTES = 15 * 1024 * 1024; // maximaal 10 minuten per opname

const basis: Record<string, string> = { apikey: KEY };
if (KEY.startsWith("eyJ")) basis.Authorization = `Bearer ${KEY}`;

async function api(path: string, init: RequestInit & { json?: unknown } = {}) {
  const headers: Record<string, string> = { ...basis, ...(init.headers as Record<string, string> ?? {}) };
  let body = init.body;
  if (init.json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(init.json); }
  const res = await fetch(`${URL_}${path}`, { method: init.method ?? "GET", headers, body });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

const TYPES: Record<string, string> = { "audio/webm": "webm", "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/mpeg": "mp3" };

interface Lid { member_id: string; family_id: string; naam: string; avatar: string }

async function eigenOpname(lid: Lid, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const r = await api(`/rest/v1/voorlees_opnames?id=eq.${id}&member_id=eq.${lid.member_id}&select=id,bestand`);
  return (r.data as { id: string; bestand: string }[] | null)?.[0] ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  let velden: Record<string, string> = {};
  let bestand: File | null = null;
  if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    if (!form) return json(req, { error: "bad_request" }, 400);
    for (const [k, v] of form.entries()) {
      if (typeof v === "string") velden[k] = v; else if (k === "audio") bestand = v;
    }
  } else {
    velden = (await req.json().catch(() => null)) ?? {};
  }

  const check = await api("/rest/v1/rpc/gast_voorlezen_lid", { method: "POST", json: { p_token: String(velden.token ?? "") } });
  if (!check.ok) return json(req, { error: "server" }, 500);
  const lid = (check.data as Lid[] | null)?.[0];
  if (!lid) return json(req, { error: "link" }, 401);

  switch (velden.actie) {
    case "info": {
      const r = await api(`/rest/v1/voorlees_opnames?member_id=eq.${lid.member_id}&select=id,family_id,member_id,boek,pagina,bestand,duur_ms,tekst,created_at`);
      return json(req, { naam: lid.naam, avatar: lid.avatar, member_id: lid.member_id, family_id: lid.family_id, opnames: r.data ?? [] });
    }

    case "luister": {
      const o = await eigenOpname(lid, String(velden.id ?? ""));
      if (!o) return json(req, { error: "niet_gevonden" }, 404);
      const r = await api(`/storage/v1/object/sign/${BUCKET}/${o.bestand}`, { method: "POST", json: { expiresIn: 600 } });
      const pad = (r.data as { signedURL?: string } | null)?.signedURL;
      if (!r.ok || !pad) return json(req, { error: "server" }, 500);
      return json(req, { url: `${URL_}/storage/v1${pad}` });
    }

    case "upload": {
      const boek = String(velden.boek ?? "");
      const pagina = Number(velden.pagina);
      const duur = Math.max(0, Math.min(600000, Math.round(Number(velden.duur_ms) || 0)));
      const tekst = velden.tekst === undefined ? null : String(velden.tekst).trim().slice(0, 800);
      if (!/^[a-z0-9-]{1,40}$/.test(boek) || !Number.isInteger(pagina) || pagina < 0 || pagina > 40) return json(req, { error: "bad_request" }, 400);
      if (!bestand || bestand.size === 0 || bestand.size > MAX_BYTES) return json(req, { error: "bestand" }, 400);
      const type = Object.keys(TYPES).find((t) => bestand!.type.startsWith(t));
      if (!type) return json(req, { error: "bestand" }, 400);

      const naam = `${lid.family_id}/${lid.member_id}/${boek}-${pagina}-${crypto.randomUUID().slice(0, 8)}.${TYPES[type]}`;
      const up = await api(`/storage/v1/object/${BUCKET}/${naam}`, { method: "POST", headers: { "Content-Type": type }, body: bestand });
      if (!up.ok) return json(req, { error: "server" }, 500);

      const oud = await api(`/rest/v1/voorlees_opnames?member_id=eq.${lid.member_id}&boek=eq.${boek}&pagina=eq.${pagina}&select=bestand`);
      const rij = await api(`/rest/v1/voorlees_opnames?on_conflict=member_id,boek,pagina`, {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        json: { family_id: lid.family_id, member_id: lid.member_id, boek, pagina, bestand: naam, duur_ms: duur, tekst, created_at: new Date().toISOString() },
      });
      if (!rij.ok) {
        await api(`/storage/v1/object/${BUCKET}`, { method: "DELETE", json: { prefixes: [naam] } });
        return json(req, { error: "server" }, 500);
      }
      const vorige = (oud.data as { bestand: string }[] | null)?.[0]?.bestand;
      if (vorige) await api(`/storage/v1/object/${BUCKET}`, { method: "DELETE", json: { prefixes: [vorige] } });
      return json(req, { ok: true });
    }

    case "wis": {
      const o = await eigenOpname(lid, String(velden.id ?? ""));
      if (!o) return json(req, { error: "niet_gevonden" }, 404);
      const d = await api(`/rest/v1/voorlees_opnames?id=eq.${o.id}`, { method: "DELETE" });
      if (!d.ok) return json(req, { error: "server" }, 500);
      await api(`/storage/v1/object/${BUCKET}`, { method: "DELETE", json: { prefixes: [o.bestand] } });
      return json(req, { ok: true });
    }
  }
  return json(req, { error: "bad_request" }, 400);
});
