// Pushbericht naar beheerders bij een nieuw testgezin (nestmundo.com/testgezin/) of een nieuwe
// offerteaanvraag van een werkgever (nestmundo.com/werkgevers/). De website roept deze functie aan na een aanmelding. Wie hem ook aanroept: hij meldt alleen aanmeldingen
// die nog niet gemeld zijn (public.testgezinnen_te_melden), dus misbruik levert hooguit niets op.
// Ook: { actie: "sleutel" } geeft de publieke pushsleutel voor admin, { actie: "test" } stuurt een
// testbericht naar de ingelogde beheerder. Pushsleutels (VAPID) worden één keer aangemaakt en bewaard in
// public.admin_push_sleutel; er hoeft dus geen geheim ingesteld te worden.
import webpush from "npm:web-push@3.6.7";
import { gebruikerId, rpcAlsGebruiker } from "../_shared/db.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CONTACT = Deno.env.get("PUSH_CONTACT") ?? "https://www.nestmundo.com/";
const ORIGINS = ["https://www.nestmundo.com", "https://nestmundo.com", "https://admin.nestmundo.com", "http://localhost:5173", "http://localhost:8765"];

const FASE: Record<string, string> = {
  "nog-in-nl": "nog in Nederland", "korter-dan-1-jaar": "< 1 jaar in Spanje", "langer-dan-1-jaar": "> 1 jaar in Spanje", anders: "",
};

const STAFFEL: Record<string, string> = { "tot-25": "tot 25 gezinnen", "tot-100": "tot 100 gezinnen", "meer-100": "meer dan 100 gezinnen" };

function cors(req: Request): Record<string, string> {
  const o = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const antw = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });

function svcHeaders(extra: Record<string, string> = {}) {
  const h: Record<string, string> = { apikey: SERVICE, "Content-Type": "application/json", ...extra };
  if (SERVICE.startsWith("eyJ")) h.Authorization = `Bearer ${SERVICE}`;
  return h;
}
async function rest<T>(pad: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/${pad}`, { ...init, headers: svcHeaders((init.headers as Record<string, string>) ?? {}) });
  const t = await r.text();
  if (!r.ok) throw new Error(t || `rest_${r.status}`);
  return (t ? JSON.parse(t) : null) as T;
}

let sleutels: { publiek: string; prive: string } | null = null;
async function vapid() {
  if (sleutels) return sleutels;
  const rij = await rest<{ publiek: string; prive: string }[]>("admin_push_sleutel?select=publiek,prive&id=eq.1");
  if (rij.length) return (sleutels = rij[0]);
  const k = webpush.generateVAPIDKeys();
  // Bij twee gelijktijdige aanroepen wint de eerste; daarna lezen we wat er staat.
  await rest("admin_push_sleutel?on_conflict=id", {
    method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({ id: 1, publiek: k.publicKey, prive: k.privateKey }),
  });
  const opnieuw = await rest<{ publiek: string; prive: string }[]>("admin_push_sleutel?select=publiek,prive&id=eq.1");
  return (sleutels = opnieuw[0]);
}

interface Abo { endpoint: string; p256dh: string; auth: string; user_id: string }
async function stuur(abos: Abo[], bericht: { title: string; body: string; url: string; tag?: string }) {
  const k = await vapid();
  webpush.setVapidDetails(CONTACT, k.publiek, k.prive);
  let gelukt = 0;
  for (const a of abos) {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(bericht), { TTL: 24 * 3600 });
      gelukt++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) { // abonnement bestaat niet meer
        await rest(`admin_push_abonnementen?endpoint=eq.${encodeURIComponent(a.endpoint)}`, { method: "DELETE" }).catch(() => {});
      } else console.warn("push mislukt", code, (e as Error).message);
    }
  }
  return gelukt;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return antw(req, { fout: "method" }, 405);
  const body = (await req.json().catch(() => ({}))) as { actie?: string };
  try {
    if (body.actie === "sleutel") return antw(req, { publiek: (await vapid()).publiek });

    if (body.actie === "test") {
      const uid = await gebruikerId(req);
      const admin = uid ? await rpcAlsGebruiker<boolean>(req, "is_platform_admin", {}).catch(() => false) : false;
      if (!uid || !admin) return antw(req, { fout: "geen_toegang" }, 403);
      const abos = await rest<Abo[]>(`admin_push_abonnementen?select=endpoint,p256dh,auth,user_id&user_id=eq.${uid}`);
      const n = await stuur(abos, { title: "Nestmundo beheer", body: "Pushberichten werken op dit apparaat 🎉", url: "/?tab=testgezinnen", tag: "test" });
      return antw(req, { verstuurd: n });
    }

    // Standaard: nieuwe testgezinnen en nieuwe offerteaanvragen van werkgevers melden.
    const nieuw = await rest<{ id: number; voornaam: string | null; fase: string | null; regio: string | null; leeftijden: string[] }[]>(
      "rpc/testgezinnen_te_melden", { method: "POST", body: "{}" });
    // Bestaat de tabel voor werkgevers nog niet, dan gewoon doorgaan met alleen de testgezinnen.
    const offertes = await rest<{ id: number; bedrijf: string; staffel: string; aantal_gezinnen: number | null }[]>(
      "rpc/werkgever_offertes_te_melden", { method: "POST", body: "{}" }).catch(() => []);
    // Nieuwe aanmeldingen voor het partnerprogramma (aanbrengen), ook optioneel.
    const partners = await rest<{ id: number; naam: string; kanaal: string }[]>(
      "rpc/aanbreng_aanmeldingen_te_melden", { method: "POST", body: "{}" }).catch(() => []);
    if (!nieuw.length && !offertes.length && !partners.length) return antw(req, { gemeld: 0 });
    const abos = await rest<Abo[]>("admin_push_abonnementen?select=endpoint,p256dh,auth,user_id");
    if (!abos.length) return antw(req, { gemeld: nieuw.length + offertes.length + partners.length, verstuurd: 0 });
    let n = 0;
    if (nieuw.length) {
      const g = nieuw[0];
      const titel = nieuw.length === 1 ? `Nieuw testgezin${g.voornaam ? `: ${g.voornaam}` : ""}` : `${nieuw.length} nieuwe testgezinnen`;
      const details = nieuw.length === 1
        ? [g.fase ? FASE[g.fase] : "", g.regio ?? "", g.leeftijden?.length ? `kinderen ${g.leeftijden.join(", ")} jaar` : ""].filter(Boolean).join(" · ")
        : "Bekijk ze in beheer";
      n += await stuur(abos, { title: titel, body: details || "Bekijk de aanmelding in beheer", url: "/?tab=testgezinnen", tag: "testgezin" });
    }
    if (offertes.length) {
      const o = offertes[0];
      const titel = offertes.length === 1 ? `Offerteaanvraag: ${o.bedrijf}` : `${offertes.length} nieuwe offerteaanvragen`;
      const details = offertes.length === 1
        ? (o.aantal_gezinnen ? `${o.aantal_gezinnen} gezinnen` : STAFFEL[o.staffel] ?? o.staffel)
        : "Bekijk ze in beheer";
      n += await stuur(abos, { title: titel, body: details, url: "/?tab=werkgevers", tag: "werkgever" });
    }
    if (partners.length) {
      const titel = partners.length === 1 ? `Nieuwe partner: ${partners[0].naam}` : `${partners.length} nieuwe partners`;
      n += await stuur(abos, { title: titel, body: partners.length === 1 ? `Kanaal: ${partners[0].kanaal}` : "Bekijk ze in beheer", url: "/?tab=aanbrengers", tag: "partner" });
    }
    return antw(req, { gemeld: nieuw.length + offertes.length + partners.length, verstuurd: n });
  } catch (e) {
    console.error(e);
    return antw(req, { fout: "mislukt" }, 500);
  }
});
