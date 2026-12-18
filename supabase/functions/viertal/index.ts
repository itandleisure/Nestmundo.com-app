// Viertal: online spellen voor 2 tot 4 spelers, elk op een eigen tablet of telefoon, met één gezamenlijke wachtruimte.
// Op tv: de tv (pagina /tv) toont alleen het gezamenlijke speelveld; meedoen gaat met een QR-code met een geheime link.
// Wie begint nodigt broertjes, zusjes en goedgekeurde vriendjes uit; wie er niet is wordt aangevuld door Nesto, Lina
// en Kiko. De server is de scheidsrechter: elke zet wordt gecontroleerd met dezelfde spelregels als in de app
// (../_shared/viertal), de computerspelers zetten hier, en de kaarten van de anderen gaan nooit naar je tablet.
// Gebruikt alleen fetch (geen extra pakketten), zodat de functie snel opstart.
import { corsHeaders, json } from "../_shared/cors.ts";
import { gebruikerId } from "../_shared/db.ts";
import { BOTS, botsSpelen, type Deelnemer, isGroep, isViertalSpel, SpelFout, VIERTAL_REGELS } from "../_shared/viertal/index.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const basis: Record<string, string> = { apikey: KEY };
if (KEY.startsWith("eyJ")) basis.Authorization = `Bearer ${KEY}`;
const WACHT_MS = 40_000; // na zoveel tijd mag een ander "verder" drukken: de computer zet dan voor wie wegbleef

async function api(path: string, method = "GET", body?: unknown, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { ...basis, ...extra };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${URL_}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}
const rpc = (fn: string, args: Record<string, unknown>) => api(`/rest/v1/rpc/${fn}`, "POST", args);
const uuid = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x);

interface Kamer {
  id: string; spel: string; groep: string; gastheer: string; status: string; aanvullen: boolean;
  versie: number; updated_at: string; klaar_op?: string | null; deel_token?: string; gezin?: string | null;
}
interface Plek { kamer_id: string; member_id: string; plek: number; stoel: number | null; status: string }
interface Staat { deelnemers: (Deelnemer & { member: string | null })[]; staat: unknown }

async function laad(id: string) {
  const [k, s, st] = await Promise.all([
    api(`/rest/v1/viertal_kamers?id=eq.${id}&select=*`),
    api(`/rest/v1/viertal_spelers?kamer_id=eq.${id}&select=*&order=plek`),
    api(`/rest/v1/viertal_staat?kamer_id=eq.${id}&select=deelnemers,staat`),
  ]);
  const kamer = (k.data as Kamer[] | null)?.[0];
  if (!kamer) return null;
  return { kamer, plekken: (s.data as Plek[] | null) ?? [], staat: (st.data as Staat[] | null)?.[0] ?? null };
}

// Bewaar alleen als niemand anders tussendoor iets veranderde (versie).
async function bewaar(k: Kamer, wijziging: Partial<Kamer>, staat?: Staat): Promise<Kamer | null> {
  if (staat) {
    // Eerst de stand, dan de kamer (de versie op de kamer laat de tablets opnieuw kijken).
    const huidig = await api(`/rest/v1/viertal_kamers?id=eq.${k.id}&versie=eq.${k.versie}&select=id`);
    if (!((huidig.data as unknown[]) ?? []).length) return null;
    await api("/rest/v1/viertal_staat?on_conflict=kamer_id", "POST", { kamer_id: k.id, ...staat },
      { Prefer: "resolution=merge-duplicates" });
  }
  const r = await api(`/rest/v1/viertal_kamers?id=eq.${k.id}&versie=eq.${k.versie}`, "PATCH",
    { ...wijziging, versie: k.versie + 1, updated_at: new Date().toISOString() }, { Prefer: "return=representation" });
  return (r.data as Kamer[] | null)?.[0] ?? null;
}

async function mogenAllemaal(ids: string[]): Promise<boolean> {
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const m = await rpc("viertal_mag", { p_a: ids[i], p_b: ids[j] });
    if (m.data !== true) return false;
  }
  return true;
}

async function antwoord(req: Request, kamerId: string, ik: string) {
  const g = await laad(kamerId);
  if (!g) return json(req, { error: "Dit spel bestaat niet meer.", code: "bestaat_niet" }, 404);
  const info = await rpc("viertal_info", { p_kamer: kamerId, p_ik: ik });
  // deno-lint-ignore no-explicit-any
  const regels = VIERTAL_REGELS[g.kamer.spel as keyof typeof VIERTAL_REGELS] as any;
  let zicht: unknown = null, stoel: number | null = null, uitslag: number[][] | null = null, wacht: number[] = [];
  if (g.staat) {
    stoel = g.staat.deelnemers.findIndex((d) => d.member === ik);
    if (stoel < 0) stoel = null;
    zicht = regels.zicht(g.staat.staat, stoel ?? -1);
    uitslag = regels.klaar(g.staat.staat);
    wacht = regels.wachtOp(g.staat.staat);
  }
  return json(req, {
    kamer: g.kamer, spelers: info.data ?? [], stoel, zicht, uitslag, wacht,
    deelnemers: g.staat?.deelnemers.map((d) => ({ member: d.member, bot: d.bot })) ?? null,
  });
}

// Wat de tv laat zien: alleen wat iedereen mag zien (nooit iemands kaarten), met de namen zoals het gezin ze kent.
async function tvBeeld(req: Request, kamerId: string) {
  const g = await laad(kamerId);
  if (!g) return json(req, { kamer: null });
  const info = await rpc("viertal_info", { p_kamer: kamerId, p_ik: g.kamer.gastheer });
  // deno-lint-ignore no-explicit-any
  const regels = VIERTAL_REGELS[g.kamer.spel as keyof typeof VIERTAL_REGELS] as any;
  const { deel_token, ...kamer } = g.kamer;
  return json(req, {
    kamer, deel_token: g.kamer.status === "wachten" ? deel_token : null, spelers: info.data ?? [], stoel: null,
    zicht: g.staat ? regels.zicht(g.staat.staat, -1) : null, uitslag: g.staat ? regels.klaar(g.staat.staat) : null,
    wacht: g.staat ? regels.wachtOp(g.staat.staat) : [],
    deelnemers: g.staat?.deelnemers.map((d) => ({ member: d.member, bot: d.bot })) ?? null,
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const tvBody = (await req.clone().json().catch(() => null)) as Record<string, unknown> | null;

  // De tv is niet ingelogd: die krijgt een code (om te koppelen) en een geheime sleutel (om te kijken).
  if (tvBody?.actie === "tv_nieuw") {
    await rpc("viertal_tv_opruimen", {});
    for (let x = 0; x < 5; x++) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const token = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
      const r = await api("/rest/v1/viertal_tv", "POST", { code, token });
      if (r.ok) return json(req, { code, token });
    }
    return json(req, { error: "server" }, 500);
  }
  if (tvBody?.actie === "tv_kijk") {
    if (typeof tvBody.token !== "string" || tvBody.token.length < 32) return json(req, { error: "bad_request" }, 400);
    const r = await api(`/rest/v1/viertal_tv?token=eq.${encodeURIComponent(tvBody.token)}&select=code,kamer_id`);
    const tv = (r.data as { code: string; kamer_id: string | null }[] | null)?.[0];
    if (!tv) return json(req, { error: "Deze tv-code is verlopen.", code: "tv_verlopen" }, 404);
    if (!tv.kamer_id) return json(req, { code: tv.code, kamer: null });
    return tvBeeld(req, tv.kamer_id);
  }

  const uid = await gebruikerId(req);
  if (!uid) return json(req, { error: "Log opnieuw in.", code: "inloggen" }, 401);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || !uuid(body.ik)) return json(req, { error: "bad_request" }, 400);

  // Wie speelt: het ingelogde gezinslid zelf (kind, ouder of opa/oma met een account).
  const ikR = await api(`/rest/v1/family_members?id=eq.${body.ik}&user_id=eq.${uid}&select=id,family_id,age_band,role`);
  const ik = (ikR.data as { id: string; family_id: string; age_band: string | null; role: string }[] | null)?.[0];
  if (!ik) return json(req, { error: "Samen spelen kan alleen als het kind zelf is ingelogd.", code: "kind_zelf" }, 403);

  try {
    if (body.actie === "nieuw") {
      const spel = body.spel;
      const gasten = Array.isArray(body.gasten) ? [...new Set(body.gasten.filter(uuid))].filter((x) => x !== ik.id) : [];
      // Gasten mogen ook later meedoen met de QR-code, dus nul uitnodigingen mag ook.
      if (!isViertalSpel(spel) || gasten.length > 3) return json(req, { error: "bad_request" }, 400);
      const groep = isGroep(body.groep) ? body.groep : isGroep(ik.age_band) ? ik.age_band : "6-7";
      // Elk paar kinderen in de kamer moet samen mogen spelen (dus nooit een onbekend kind van een ander gezin).
      if (!(await mogenAllemaal([ik.id, ...gasten]))) {
        return json(req, { error: "Je kunt (nog) niet met dit kind spelen.", code: "mag_niet" }, 403);
      }
      const open = await api(`/rest/v1/viertal_kamers?select=id&gastheer=eq.${ik.id}&status=in.(wachten,bezig)`);
      if (((open.data as unknown[]) ?? []).length >= 6) return json(req, { error: "Je hebt al veel spellen open. Speel die eerst uit.", code: "te_veel_open" }, 429);
      const r = await api("/rest/v1/viertal_kamers", "POST",
        { spel, groep, gastheer: ik.id, gezin: ik.family_id, aanvullen: body.aanvullen !== false }, { Prefer: "return=representation" });
      const kamer = (r.data as Kamer[] | null)?.[0];
      if (!kamer) return json(req, { error: "server" }, 500);
      await api("/rest/v1/viertal_spelers", "POST", [
        { kamer_id: kamer.id, member_id: ik.id, plek: 0, status: "binnen" },
        ...gasten.map((g, i) => ({ kamer_id: kamer.id, member_id: g, plek: i + 1, status: "uitgenodigd" })),
      ]);
      // "Nog een keer" met de tv aan: de tv gaat mee naar het nieuwe spel (alleen als je in het vorige spel zat).
      if (uuid(body.vorige)) {
        const zat = await api(`/rest/v1/viertal_spelers?kamer_id=eq.${body.vorige}&member_id=eq.${ik.id}&select=member_id`);
        if (((zat.data as unknown[]) ?? []).length) {
          await api(`/rest/v1/viertal_tv?kamer_id=eq.${body.vorige}`, "PATCH", { kamer_id: kamer.id, updated_at: new Date().toISOString() });
        }
      }
      return antwoord(req, kamer.id, ik.id);
    }

    if (!uuid(body.kamer)) return json(req, { error: "bad_request" }, 400);
    const g = await laad(body.kamer);
    if (!g) return json(req, { error: "Dit spel bestaat niet meer.", code: "bestaat_niet" }, 404);
    const { kamer } = g;

    // Meedoen met de QR-code (geheime link uit de wachtruimte of van de tv).
    if (body.actie === "meedoen") {
      if (typeof body.token !== "string" || body.token !== kamer.deel_token) return json(req, { error: "Dit spel bestaat niet meer.", code: "bestaat_niet" }, 404);
      const al = g.plekken.find((p) => p.member_id === ik.id);
      if (al?.status === "binnen") return antwoord(req, kamer.id, ik.id);
      if (kamer.status !== "wachten") return json(req, { error: "Dit spel is al begonnen.", code: "al_begonnen" }, 409);
      const binnen = g.plekken.filter((p) => p.status === "binnen");
      if (binnen.length >= 4) return json(req, { error: "Er doen al vier spelers mee.", code: "vol" }, 409);
      if (!(await mogenAllemaal([...binnen.map((p) => p.member_id), ik.id]))) {
        return json(req, { error: "Je kunt (nog) niet met dit kind spelen.", code: "mag_niet" }, 403);
      }
      if (al) await api(`/rest/v1/viertal_spelers?kamer_id=eq.${kamer.id}&member_id=eq.${ik.id}`, "PATCH", { status: "binnen", updated_at: new Date().toISOString() });
      else await api("/rest/v1/viertal_spelers", "POST", { kamer_id: kamer.id, member_id: ik.id, plek: Math.max(0, ...g.plekken.map((p) => p.plek)) + 1, status: "binnen" });
      await bewaar(kamer, {});
      return antwoord(req, kamer.id, ik.id);
    }

    const mij = g.plekken.find((p) => p.member_id === ik.id);
    if (!mij) return json(req, { error: "Dit is niet jouw spel.", code: "niet_jouw_spel" }, 403);
    // deno-lint-ignore no-explicit-any
    const regels = VIERTAL_REGELS[kamer.spel as keyof typeof VIERTAL_REGELS] as any;
    const zetPlek = (status: string) =>
      api(`/rest/v1/viertal_spelers?kamer_id=eq.${kamer.id}&member_id=eq.${ik.id}`, "PATCH", { status, updated_at: new Date().toISOString() });
    const tik = () => bewaar(kamer, {}); // versie omhoog: de andere tablets kijken opnieuw

    switch (body.actie) {
      case "bekijk":
        return antwoord(req, kamer.id, ik.id);

      case "tv_koppel": { // "Op tv zetten": de code van de tv invullen
        if (mij.status !== "binnen") return json(req, { error: "bad_request" }, 400);
        const code = typeof body.code === "string" ? body.code.replace(/\D/g, "") : "";
        const r = await api(`/rest/v1/viertal_tv?code=eq.${code}`, "PATCH", { kamer_id: kamer.id, updated_at: new Date().toISOString() }, { Prefer: "return=representation" });
        if (!((r.data as unknown[]) ?? []).length) return json(req, { error: "Deze tv-code klopt niet.", code: "tv_code" }, 404);
        return antwoord(req, kamer.id, ik.id);
      }

      case "antwoord": { // uitnodiging aannemen of niet
        if (kamer.status !== "wachten" || mij.status !== "uitgenodigd") return antwoord(req, kamer.id, ik.id);
        if (body.ja) {
          const binnen = g.plekken.filter((p) => p.status === "binnen").map((p) => p.member_id);
          if (!(await mogenAllemaal([...binnen, ik.id]))) {
            await zetPlek("geweigerd"); await tik();
            return json(req, { error: "Je kunt (nog) niet met dit kind spelen.", code: "mag_niet" }, 403);
          }
        }
        await zetPlek(body.ja ? "binnen" : "geweigerd");
        await tik();
        return antwoord(req, kamer.id, ik.id);
      }

      case "start": {
        if (kamer.status !== "wachten") return antwoord(req, kamer.id, ik.id);
        if (kamer.gastheer !== ik.id) return json(req, { error: "Alleen wie het spel begon kan starten.", code: "niet_gastheer" }, 403);
        const binnen = g.plekken.filter((p) => p.status === "binnen");
        if (!(await mogenAllemaal(binnen.map((p) => p.member_id)))) return json(req, { error: "Je kunt (nog) niet met dit kind spelen.", code: "mag_niet" }, 403);
        const deelnemers: Staat["deelnemers"] = binnen.map((p) => ({ member: p.member_id, bot: null }));
        const doel = kamer.aanvullen ? 4 : Math.max(regels.min, deelnemers.length);
        for (let b = 0; deelnemers.length < doel; b++) deelnemers.push({ member: null, bot: BOTS[b % BOTS.length] });
        let staat = regels.nieuw(deelnemers, kamer.groep);
        staat = botsSpelen(regels, staat, deelnemers);
        const n = await bewaar(kamer, { status: "bezig" }, { deelnemers, staat });
        if (!n) return json(req, { error: "opnieuw", code: "opnieuw" }, 409);
        await Promise.all([
          ...binnen.map((p, i) => api(`/rest/v1/viertal_spelers?kamer_id=eq.${kamer.id}&member_id=eq.${p.member_id}`, "PATCH", { stoel: i })),
          api(`/rest/v1/viertal_spelers?kamer_id=eq.${kamer.id}&status=eq.uitgenodigd`, "PATCH", { status: "weg" }),
        ]);
        return antwoord(req, kamer.id, ik.id);
      }

      case "zet":
      case "verder": {
        if (kamer.status !== "bezig" || !g.staat) return json(req, { error: "Dit spel is afgelopen.", code: "afgelopen" }, 409);
        if (typeof body.versie === "number" && body.versie !== kamer.versie) return json(req, { error: "opnieuw", code: "opnieuw" }, 409);
        const { deelnemers } = g.staat;
        let staat = g.staat.staat;
        if (body.actie === "zet") {
          const stoel = deelnemers.findIndex((d) => d.member === ik.id && !d.bot);
          if (stoel < 0) return json(req, { error: "Dit is niet jouw spel.", code: "niet_jouw_spel" }, 403);
          staat = regels.zet(staat, stoel, body.zet);
        } else {
          // Iemand blijft weg: na een tijdje zet de computer één keer voor die speler.
          if (Date.now() - new Date(kamer.updated_at).getTime() < WACHT_MS) return antwoord(req, kamer.id, ik.id);
          const wie = regels.wachtOp(staat)[0];
          if (wie === undefined) return antwoord(req, kamer.id, ik.id);
          staat = regels.zet(staat, wie, regels.bot(staat, wie));
        }
        staat = botsSpelen(regels, staat, deelnemers);
        const klaar = regels.klaar(staat);
        const n = await bewaar(kamer, klaar ? { status: "klaar", klaar_op: new Date().toISOString() } : {}, { deelnemers, staat });
        if (!n) return json(req, { error: "opnieuw", code: "opnieuw" }, 409);
        return antwoord(req, kamer.id, ik.id);
      }

      case "weg": { // uitnodiging intrekken, weggaan uit de wachtruimte, of stoppen tijdens het spel
        if (kamer.status === "wachten") {
          if (kamer.gastheer === ik.id) await bewaar(kamer, { status: "gestopt" });
          else { await zetPlek("weg"); await tik(); }
          return antwoord(req, kamer.id, ik.id);
        }
        if (kamer.status === "bezig" && g.staat) {
          // Nesto neemt je plek over, zodat de anderen gewoon verder kunnen spelen.
          const deelnemers = g.staat.deelnemers.map((d) => (d.member === ik.id ? { ...d, bot: "nesto" as const } : d));
          await zetPlek("weg");
          const mensen = deelnemers.filter((d) => !d.bot).length;
          const staat = botsSpelen(regels, g.staat.staat, deelnemers);
          await bewaar(kamer, mensen === 0 ? { status: "gestopt" } : regels.klaar(staat) ? { status: "klaar", klaar_op: new Date().toISOString() } : {},
            { deelnemers, staat });
        }
        return antwoord(req, kamer.id, ik.id);
      }
    }
    return json(req, { error: "bad_request" }, 400);
  } catch (e) {
    if (e instanceof SpelFout) return json(req, { error: e.message }, 422);
    console.error(e);
    return json(req, { error: "server" }, 500);
  }
});
