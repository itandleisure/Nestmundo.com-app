// Samen spelen: online spellen tussen twee kinderen (broertjes/zusjes of door beide ouders goedgekeurde vriendjes).
// De server is de scheidsrechter: elke zet wordt hier gecontroleerd met dezelfde spelregels als in de app
// (../_shared/samen), de uitslag en de punten voor het klassement worden hier bepaald, en de geheime delen
// van de spelstand (waar de bootjes liggen) gaan nooit naar de ander.
// Gebruikt alleen fetch (geen extra pakketten), zodat de functie snel opstart.
import { corsHeaders, json } from "../_shared/cors.ts";
import { gebruikerId } from "../_shared/db.ts";
import { isGroep, isOnlineSpel, REGELS, SpelFout, type Speler } from "../_shared/samen/index.ts";

const GRATIS_PER_DAG = 3; // potjes per dag tussen twee kinderen die allebei een gratis speelvriend-account hebben

const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const basis: Record<string, string> = { apikey: KEY };
if (KEY.startsWith("eyJ")) basis.Authorization = `Bearer ${KEY}`;

async function api(path: string, method = "GET", body?: unknown, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { ...basis, ...extra };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${URL_}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}
const rpc = (fn: string, args: Record<string, unknown>) => api(`/rest/v1/rpc/${fn}`, "POST", args);
const uuid = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x);

interface Partij {
  id: string; spel: string; groep: string; speler_a: string; speler_b: string; status: string;
  beurt: number; winnaar: number | null; punten_a: number; punten_b: number; versie: number; updated_at: string;
  klaar_op?: string | null;
  reactie_a?: string | null; reactie_b?: string | null;
}

// Punten voor het klassement: winnen 3, gelijk 2, verliezen 1 (meedoen telt ook). Opgeven: 0.
// Na 10 spellen per dag tussen dezelfde twee kinderen tellen de punten niet meer mee (tegen eindeloos spelen voor punten).
async function punten(p: Partij, winnaar: Speler | null, opgever: Speler | null): Promise<[number, number]> {
  const vandaag = new Date(); vandaag.setUTCHours(0, 0, 0, 0);
  const paar = `or=(and(speler_a.eq.${p.speler_a},speler_b.eq.${p.speler_b}),and(speler_a.eq.${p.speler_b},speler_b.eq.${p.speler_a}))`;
  const r = await api(`/rest/v1/samen_partijen?select=id&${paar}&klaar_op=gte.${vandaag.toISOString()}`);
  if (((r.data as unknown[]) ?? []).length >= 10) return [0, 0];
  if (opgever !== null) return opgever === 0 ? [0, 3] : [3, 0];
  if (winnaar === null) return [2, 2];
  return winnaar === 0 ? [3, 1] : [1, 3];
}

async function laad(id: string): Promise<{ partij: Partij; staat: unknown } | null> {
  const [p, s] = await Promise.all([
    api(`/rest/v1/samen_partijen?id=eq.${id}&select=*`),
    api(`/rest/v1/samen_staat?partij_id=eq.${id}&select=staat`),
  ]);
  const partij = (p.data as Partij[] | null)?.[0];
  const staat = (s.data as { staat: unknown }[] | null)?.[0]?.staat;
  return partij && staat ? { partij, staat } : null;
}

// Bewaar alleen als niemand anders tussendoor iets veranderde (versie).
async function bewaar(p: Partij, wijziging: Partial<Partij>, staat?: unknown): Promise<Partij | null> {
  const r = await api(`/rest/v1/samen_partijen?id=eq.${p.id}&versie=eq.${p.versie}`, "PATCH",
    { ...wijziging, versie: p.versie + 1, updated_at: new Date().toISOString() }, { Prefer: "return=representation" });
  const nieuw = (r.data as Partij[] | null)?.[0];
  if (!nieuw) return null;
  if (staat !== undefined) await api(`/rest/v1/samen_staat?partij_id=eq.${p.id}`, "PATCH", { staat });
  return nieuw;
}

function antwoord(req: Request, p: Partij, staat: unknown, wie: Speler) {
  // deno-lint-ignore no-explicit-any
  const regels = REGELS[p.spel as keyof typeof REGELS] as any;
  // Tijdens het spel alleen wat deze speler mag zien; na afloop alles (dan zie je waar de bootjes lagen).
  const open = p.status === "uitnodiging" || p.status === "bezig";
  return json(req, { partij: p, ik: wie, staat: open ? regels.zicht(staat, wie) : staat });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  const uid = await gebruikerId(req);
  if (!uid) return json(req, { error: "Log opnieuw in.", code: "inloggen" }, 401);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || !uuid(body.ik)) return json(req, { error: "bad_request" }, 400);

  // Het kind moet zelf zijn ingelogd (niet een ouder die meekijkt).
  const ikR = await api(`/rest/v1/family_members?id=eq.${body.ik}&user_id=eq.${uid}&role=eq.child&select=id,family_id,age_band`);
  const ik = (ikR.data as { id: string; family_id: string; age_band: string | null }[] | null)?.[0];
  if (!ik) return json(req, { error: "Samen spelen kan alleen als het kind zelf is ingelogd.", code: "kind_zelf" }, 403);

  try {
    if (body.actie === "nieuw") {
      const spel = body.spel, tegen = body.tegen;
      const groep = isGroep(body.groep) ? body.groep : isGroep(ik.age_band) ? ik.age_band : "6-7";
      if (!isOnlineSpel(spel) || !uuid(tegen)) return json(req, { error: "bad_request" }, 400);
      const mag = await rpc("samen_mag", { p_a: ik.id, p_b: tegen });
      if (mag.data !== true) return json(req, { error: "Je kunt (nog) niet met dit kind spelen.", code: "mag_niet" }, 403);
      // Twee kinderen met een gratis account: max 3 potjes per dag samen (met een abonnement onbeperkt).
      const vandaag = await rpc("samen_gratis_vandaag", { p_a: ik.id, p_b: tegen });
      if (typeof vandaag.data === "number" && vandaag.data >= GRATIS_PER_DAG) {
        return json(req, { error: `Jullie hebben vandaag al ${GRATIS_PER_DAG} potjes samen gespeeld. Morgen kan het weer! Tegen de Uil spelen kan altijd.`, code: "gratis_op", n: GRATIS_PER_DAG }, 429);
      }
      const open = await api(`/rest/v1/samen_partijen?select=id&speler_a=eq.${ik.id}&status=in.(uitnodiging,bezig)`);
      if (((open.data as unknown[]) ?? []).length >= 12) return json(req, { error: "Je hebt al veel spellen open. Speel die eerst uit.", code: "te_veel_open" }, 429);
      const staat = REGELS[spel].nieuw(groep);
      const r = await api("/rest/v1/samen_partijen", "POST",
        { spel, groep, speler_a: ik.id, speler_b: tegen, beurt: REGELS[spel].beurt(staat) }, { Prefer: "return=representation" });
      const partij = (r.data as Partij[] | null)?.[0];
      if (!partij) return json(req, { error: "server" }, 500);
      await api("/rest/v1/samen_staat", "POST", { partij_id: partij.id, staat });
      return antwoord(req, partij, staat, 0);
    }

    if (!uuid(body.partij)) return json(req, { error: "bad_request" }, 400);
    const geladen = await laad(body.partij);
    if (!geladen) return json(req, { error: "Dit spel bestaat niet meer.", code: "bestaat_niet" }, 404);
    const { partij: p } = geladen;
    // deno-lint-ignore no-explicit-any
    let staat: any = geladen.staat;
    const wie: Speler | null = p.speler_a === ik.id ? 0 : p.speler_b === ik.id ? 1 : null;
    if (wie === null) return json(req, { error: "Dit is niet jouw spel.", code: "niet_jouw_spel" }, 403);
    // deno-lint-ignore no-explicit-any
    const regels = REGELS[p.spel as keyof typeof REGELS] as any;

    switch (body.actie) {
      case "bekijk":
        return antwoord(req, p, staat, wie);

      case "antwoord": { // uitnodiging aannemen of niet
        if (p.status !== "uitnodiging" || wie !== 1) return antwoord(req, p, staat, wie);
        if (body.ja) {
          const mag = await rpc("samen_mag", { p_a: p.speler_a, p_b: p.speler_b });
          if (mag.data !== true) {
            const n = await bewaar(p, { status: "gestopt" });
            return antwoord(req, n ?? p, staat, wie);
          }
        }
        const n = await bewaar(p, { status: body.ja ? "bezig" : "geweigerd" });
        if (!n) return json(req, { error: "opnieuw", code: "opnieuw" }, 409);
        return antwoord(req, n, staat, wie);
      }

      case "zet": {
        // Bij Zeezoeker mag je je bootjes al schudden voordat de ander de uitnodiging heeft aangenomen.
        const schudden = p.spel === "zee" && typeof body.zet === "object" && body.zet !== null && "schud" in body.zet;
        if (!(p.status === "bezig" || (schudden && p.status === "uitnodiging"))) {
          return json(req, { error: p.status === "uitnodiging" ? "Wacht tot je vriendje meedoet." : "Dit spel is afgelopen.", code: p.status === "uitnodiging" ? "wacht_op_vriendje" : "afgelopen" }, 409);
        }
        if (typeof body.versie === "number" && body.versie !== p.versie) return json(req, { error: "opnieuw", code: "opnieuw" }, 409);
        const mag = await rpc("samen_mag", { p_a: p.speler_a, p_b: p.speler_b });
        if (mag.data !== true) {
          const n = await bewaar(p, { status: "gestopt" });
          return antwoord(req, n ?? p, staat, wie);
        }
        staat = regels.zet(staat, wie, body.zet);
        const u = regels.uitslag(staat);
        const wijziging: Partial<Partij> = { beurt: regels.beurt(staat) };
        if (u.klaar) {
          const [pa, pb] = await punten(p, u.winnaar, null);
          Object.assign(wijziging, { status: "klaar", winnaar: u.winnaar, punten_a: pa, punten_b: pb, klaar_op: new Date().toISOString() });
        }
        const n = await bewaar(p, wijziging, staat);
        if (!n) return json(req, { error: "opnieuw", code: "opnieuw" }, 409);
        return antwoord(req, n, staat, wie);
      }

      // Na afloop één vaste emoticon naar de tegenstander. Geen tekst, geen chat.
      case "reactie": {
        const EMO = ["duim", "feest", "klap", "lach", "hand", "wauw"];
        if (!["klaar", "opgegeven"].includes(p.status)) return json(req, { error: "Dat kan pas als het spel klaar is.", code: "nog_niet_klaar" }, 409);
        if (typeof body.emoticon !== "string" || !EMO.includes(body.emoticon)) return json(req, { error: "bad_request" }, 400);
        const n = await bewaar(p, wie === 0 ? { reactie_a: body.emoticon } : { reactie_b: body.emoticon });
        if (!n) return json(req, { error: "opnieuw", code: "opnieuw" }, 409);
        return antwoord(req, n, staat, wie);
      }

      case "opgeven": {
        if (p.status === "uitnodiging") {
          const n = await bewaar(p, { status: wie === 0 ? "ingetrokken" : "geweigerd" });
          return antwoord(req, n ?? p, staat, wie);
        }
        if (p.status !== "bezig") return antwoord(req, p, staat, wie);
        const winnaar = (wie === 0 ? 1 : 0) as Speler;
        const [pa, pb] = await punten(p, winnaar, wie);
        const n = await bewaar(p, { status: "opgegeven", winnaar, punten_a: pa, punten_b: pb, klaar_op: new Date().toISOString() } as Partial<Partij>);
        if (!n) return json(req, { error: "opnieuw", code: "opnieuw" }, 409);
        return antwoord(req, n, staat, wie);
      }
    }
    return json(req, { error: "bad_request" }, 400);
  } catch (e) {
    if (e instanceof SpelFout) return json(req, { error: e.message }, 422);
    console.error(e);
    return json(req, { error: "server" }, 500);
  }
});
