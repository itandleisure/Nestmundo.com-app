// Opa en oma: videobellen met de kleinkinderen (met een spelletje erbij), zien wat ze leren en iets geven.
// Werkt voor een ingelogd kind, opa/oma met een account én opa/oma met alleen een opa/oma-link (zonder account).
// De database bepaalt wat mag (opa_oma_toegang, door de ouders ingesteld). De video draait bij Whereby
// (Europese aanbieder, geen opnames); alleen deze functie kent de link van de kamer.
// Spelletjes tijdens het bellen: dezelfde spelregels als Samen spelen (../_shared/samen), de server is scheidsrechter.
// Geheime sleutel in Supabase: WHEREBY_API_KEY.
import { corsHeaders, json } from "../_shared/cors.ts";
import { gebruikerId } from "../_shared/db.ts";
import { BEL_REGELS, isBelSpel, isGroep, SpelFout, type Speler } from "../_shared/samen/index.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WHEREBY = Deno.env.get("WHEREBY_API_KEY");
const basis: Record<string, string> = { apikey: KEY };
if (KEY.startsWith("eyJ")) basis.Authorization = `Bearer ${KEY}`;

async function api(path: string, method = "GET", body?: unknown, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { ...basis, ...extra };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${URL_}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}
class Fout extends Error { constructor(msg: string, public status = 400) { super(msg); } }
async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await api(`/rest/v1/rpc/${fn}`, "POST", args);
  if (!r.ok) {
    const msg = (r.data as { message?: string } | null)?.message ?? "server";
    throw new Fout(msg === "geen_toegang" ? "Dat mag (nog) niet." : msg === "bezet" ? "bezet" : msg, msg === "geen_toegang" ? 403 : 409);
  }
  return r.data as T;
}
const uuid = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x);

interface Gesprek {
  id: string; family_id: string; kind_id: string; opa_id: string; status: string; kamer_id: string | null; kamer_url: string | null;
  spel: string | null; spel_groep: string | null; spel_staat: unknown; spel_status: string | null; spel_beurt: number | null;
  spel_winnaar: number | null; versie: number;
}
interface Info { id: string; status: string; ik: Speler; alleen_geluid: boolean; versie: number; [k: string]: unknown }

async function laadGesprek(id: string, actor: string): Promise<Gesprek> {
  const r = await api(`/rest/v1/gesprekken?id=eq.${id}&select=*`);
  const g = (r.data as Gesprek[] | null)?.[0];
  if (!g || (g.kind_id !== actor && g.opa_id !== actor)) throw new Fout("Dit gesprek bestaat niet (meer).", 404);
  return g;
}

// Wat deze speler van het spel mag zien (bij Zeezoeker zijn de bootjes van de ander geheim tot het einde).
function spelZicht(g: Gesprek, wie: Speler) {
  if (!g.spel || !g.spel_staat) return null;
  // deno-lint-ignore no-explicit-any
  const regels = BEL_REGELS[g.spel as keyof typeof BEL_REGELS] as any;
  return {
    spel: g.spel, groep: g.spel_groep, status: g.spel_status, beurt: g.spel_beurt, winnaar: g.spel_winnaar, versie: g.versie,
    staat: g.spel_status === "bezig" ? regels.zicht(g.spel_staat, wie) : g.spel_staat,
  };
}

// Bewaar alleen als niemand anders tussendoor iets veranderde (versie).
async function bewaar(g: Gesprek, wijziging: Partial<Gesprek>): Promise<Gesprek | null> {
  const r = await api(`/rest/v1/gesprekken?id=eq.${g.id}&versie=eq.${g.versie}&status=eq.bezig`, "PATCH",
    { ...wijziging, versie: g.versie + 1 }, { Prefer: "return=representation" });
  return (r.data as Gesprek[] | null)?.[0] ?? null;
}

async function kamerWeg(id: string | null) {
  if (!id || !WHEREBY) return;
  await fetch(`https://api.whereby.dev/v1/meetings/${encodeURIComponent(id)}`, {
    method: "DELETE", headers: { Authorization: `Bearer ${WHEREBY}` },
  }).catch(() => {});
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return json(req, { error: "bad_request" }, 400);

  try {
    // Wie doet dit? Opa/oma met een link (token), of een ingelogd kind of opa/oma met een account.
    let actor: string;
    if (typeof body.token === "string" && body.token) {
      const lid = (await rpc<{ member_id: string }[]>("gast_voorlezen_lid", { p_token: body.token }))[0];
      if (!lid) return json(req, { error: "link" }, 401);
      actor = lid.member_id;
    } else {
      const uid = await gebruikerId(req);
      if (!uid) return json(req, { error: "Log opnieuw in." }, 401);
      if (!uuid(body.ik)) return json(req, { error: "bad_request" }, 400);
      const r = await api(`/rest/v1/family_members?id=eq.${body.ik}&user_id=eq.${uid}&role=in.(child,grandparent)&select=id`);
      if (!r.ok) { console.error("family_members", r.status, r.data); return json(req, { error: "server" }, 500); }
      if (!(r.data as unknown[] | null)?.length) return json(req, { error: "Dat mag (nog) niet." }, 403);
      actor = body.ik as string;
    }

    switch (body.actie) {
      case "overzicht":
        return json(req, await rpc("oo_overzicht", { p_actor: actor }));
      case "kleinkinderen":
        return json(req, await rpc("oo_kleinkinderen", { p_actor: actor }));
      case "geef":
        if (!uuid(body.kind) || typeof body.soort !== "string") return json(req, { error: "bad_request" }, 400);
        return json(req, await rpc("oo_geef", { p_actor: actor, p_kind: body.kind, p_soort: body.soort, p_minuten: body.minuten ?? null }));
      case "bel":
        if (!uuid(body.ander)) return json(req, { error: "bad_request" }, 400);
        return json(req, await rpc("oo_bel", { p_actor: actor, p_ander: body.ander }));
    }

    if (!uuid(body.gesprek)) return json(req, { error: "bad_request" }, 400);
    const gid = body.gesprek;

    switch (body.actie) {
      case "antwoord":
        return json(req, await rpc("oo_antwoord", { p_actor: actor, p_gesprek: gid, p_ja: !!body.ja }));

      case "ophangen": {
        const kamer = await rpc<string | null>("oo_ophangen", { p_actor: actor, p_gesprek: gid });
        await kamerWeg(kamer);
        return json(req, { ok: true });
      }

      // Om de paar seconden: telt de beltijd, en geeft de stand van het gesprek en het spelletje.
      case "ping": {
        const info = await rpc<Info>("oo_ping", { p_actor: actor, p_gesprek: gid });
        const g = await laadGesprek(gid, actor);
        if (["klaar", "gemist", "geweigerd"].includes(g.status) && g.kamer_id) {
          await api(`/rest/v1/gesprekken?id=eq.${g.id}`, "PATCH", { kamer_id: null, kamer_url: null });
          await kamerWeg(g.kamer_id);
        }
        return json(req, { ...info, spel_info: spelZicht(g, info.ik) });
      }

      // De link van de videokamer, alleen voor de twee mensen in het gesprek en alleen tijdens het gesprek.
      case "kamer": {
        let g = await laadGesprek(gid, actor);
        if (!["belt", "bezig"].includes(g.status)) return json(req, { error: "Het gesprek is voorbij." }, 409);
        if (!g.kamer_url) {
          if (!WHEREBY) return json(req, { error: "Videobellen is nog niet ingesteld." }, 503);
          const eind = new Date(Date.now() + 4 * 3600_000).toISOString();
          const r = await fetch("https://api.whereby.dev/v1/meetings", {
            method: "POST",
            headers: { Authorization: `Bearer ${WHEREBY}`, "Content-Type": "application/json" },
            body: JSON.stringify({ endDate: eind, roomMode: "normal", roomNamePrefix: "nestmundo-opa-oma", fields: [] }),
          });
          if (!r.ok) return json(req, { error: "Bellen lukte niet. Probeer het zo nog eens." }, 502);
          const m = await r.json() as { meetingId: string; roomUrl: string };
          // Alleen invullen als er nog geen kamer is (de ander kan tegelijk een kamer hebben gemaakt).
          const u = await api(`/rest/v1/gesprekken?id=eq.${g.id}&kamer_url=is.null`, "PATCH",
            { kamer_id: m.meetingId, kamer_url: m.roomUrl }, { Prefer: "return=representation" });
          if (!(u.data as unknown[] | null)?.length) await kamerWeg(m.meetingId);
          g = await laadGesprek(gid, actor);
        }
        return json(req, { url: g.kamer_url });
      }

      // Een spelletje kiezen (ook een nieuw potje). Speler 0 = het kind, speler 1 = opa/oma.
      case "spel": {
        const g = await laadGesprek(gid, actor);
        if (g.status !== "bezig") return json(req, { error: "Neem eerst op." }, 409);
        if (!isBelSpel(body.spel)) return json(req, { error: "bad_request" }, 400);
        const kind = await api(`/rest/v1/family_members?id=eq.${g.kind_id}&select=age_band`);
        const band = (kind.data as { age_band: string | null }[] | null)?.[0]?.age_band;
        const groep = isGroep(band) ? band : "6-7";
        if (body.spel === "schaak" && groep === "3-5") return json(req, { error: "Koningsjacht is vanaf 6 jaar." }, 400);
        const staat = BEL_REGELS[body.spel].nieuw(groep);
        const n = await bewaar(g, { spel: body.spel, spel_groep: groep, spel_staat: staat, spel_status: "bezig",
          spel_beurt: BEL_REGELS[body.spel].beurt(staat), spel_winnaar: null });
        if (!n) return json(req, { error: "opnieuw" }, 409);
        return json(req, { spel_info: spelZicht(n, g.kind_id === actor ? 0 : 1) });
      }

      case "zet": {
        const g = await laadGesprek(gid, actor);
        const wie: Speler = g.kind_id === actor ? 0 : 1;
        if (g.status !== "bezig" || g.spel_status !== "bezig" || !g.spel) return json(req, { error: "Er is geen spelletje bezig." }, 409);
        if (typeof body.versie === "number" && body.versie !== g.versie) return json(req, { error: "opnieuw" }, 409);
        // deno-lint-ignore no-explicit-any
        const regels = BEL_REGELS[g.spel as keyof typeof BEL_REGELS] as any;
        const staat = regels.zet(g.spel_staat, wie, body.zet);
        const u = regels.uitslag(staat);
        const n = await bewaar(g, { spel_staat: staat, spel_beurt: regels.beurt(staat),
          ...(u.klaar ? { spel_status: "klaar", spel_winnaar: u.winnaar } : {}) });
        if (!n) return json(req, { error: "opnieuw" }, 409);
        return json(req, { spel_info: spelZicht(n, wie) });
      }

      case "spel_stop": {
        const g = await laadGesprek(gid, actor);
        if (!g.spel) return json(req, { spel_info: null });
        const n = await bewaar(g, { spel: null, spel_staat: null, spel_status: null, spel_beurt: null, spel_winnaar: null, spel_groep: null });
        return json(req, { spel_info: n ? null : spelZicht(g, g.kind_id === actor ? 0 : 1) });
      }
    }
    return json(req, { error: "bad_request" }, 400);
  } catch (e) {
    if (e instanceof SpelFout) return json(req, { error: e.message }, 422);
    if (e instanceof Fout) return json(req, { error: e.message }, e.status);
    console.error(e);
    return json(req, { error: "server" }, 500);
  }
});
