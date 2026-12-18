// Pushberichten naar de telefoon van ouders zodra er iets ter beoordeling staat: een nieuwe tekening of een klusje
// dat klaar is. De kindertablet roept deze functie aan na het versturen; de ouder-app ook bij het openen (vangnet).
// Wie hem ook aanroept: hij meldt alleen wat nog niet gemeld is (public.ouder_meldingen_te_melden), dus misbruik
// levert hooguit niets op. Het bericht noemt alleen de voornaam van het kind en wat er klaarstaat, geen foto.
// Ook: { actie: "sleutel" } geeft de publieke pushsleutel, { actie: "test" } stuurt een testbericht naar de ingelogde ouder.
// De teksten komen uit de taalpakketten (tabel taalpakketten), in de taal van de ouder.
import webpush from "npm:web-push@3.6.7";
import { gebruikerId } from "../_shared/db.ts";
import { corsHeaders, json } from "../_shared/cors.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CONTACT = Deno.env.get("PUSH_CONTACT") ?? "https://www.nestmundo.com/";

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

// Dezelfde afzendersleutels als voor beheer (testgezin-melding maakt ze aan als ze er nog niet zijn).
let sleutels: { publiek: string; prive: string } | null = null;
async function vapid() {
  if (sleutels) return sleutels;
  const rij = await rest<{ publiek: string; prive: string }[]>("admin_push_sleutel?select=publiek,prive&id=eq.1");
  if (rij.length) return (sleutels = rij[0]);
  const k = webpush.generateVAPIDKeys();
  await rest("admin_push_sleutel?on_conflict=id", {
    method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({ id: 1, publiek: k.publicKey, prive: k.privateKey }),
  });
  const opnieuw = await rest<{ publiek: string; prive: string }[]>("admin_push_sleutel?select=publiek,prive&id=eq.1");
  return (sleutels = opnieuw[0]);
}

// Teksten uit de taalpakketten. Ontbreekt een tekst: Engels, dan Nederlands (zoals in de app).
let pakketten: Record<string, Record<string, string>> | null = null;
async function teksten() {
  if (pakketten) return pakketten;
  const rijen = await rest<{ taal: string; teksten: Record<string, string> }[]>("taalpakketten?select=taal,teksten");
  return (pakketten = Object.fromEntries(rijen.map((r) => [r.taal, r.teksten ?? {}])));
}
function tekst(p: Record<string, Record<string, string>>, taal: string, sleutel: string, waarden: Record<string, unknown> = {}) {
  const t = p[taal]?.[sleutel] ?? p.en?.[sleutel] ?? p.nl?.[sleutel] ?? sleutel;
  return t.replace(/\{(\w+)\}/g, (m, k: string) => (k in waarden ? String(waarden[k]) : m));
}

interface Abo { endpoint: string; p256dh: string; auth: string; user_id: string; family_id: string }
interface Bericht { title: string; body: string; url: string; tag: string; aantal?: number }

async function stuur(a: Abo, b: Bericht) {
  const k = await vapid();
  webpush.setVapidDetails(CONTACT, k.publiek, k.prive);
  try {
    await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(b), { TTL: 12 * 3600 });
    return 1;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) { // abonnement bestaat niet meer
      await rest(`ouder_push_abonnementen?endpoint=eq.${encodeURIComponent(a.endpoint)}`, { method: "DELETE" }).catch(() => {});
    } else console.warn("push mislukt", code, (e as Error).message);
    return 0;
  }
}

// De taal van elke ouder: eigen taal in het profiel, anders de taal van het gezin.
async function talen(familyIds: string[]) {
  const lijst = familyIds.map(encodeURIComponent).join(",");
  const leden = await rest<{ user_id: string; family_id: string; language: string | null }[]>(
    `family_members?select=user_id,family_id,language&family_id=in.(${lijst})&role=in.(owner,parent)`);
  const gezinnen = await rest<{ id: string; language: string | null }[]>(`families?select=id,language&id=in.(${lijst})`);
  const gezin = Object.fromEntries(gezinnen.map((g) => [g.id, g.language ?? "nl"]));
  const uit: Record<string, string> = {};
  for (const l of leden) uit[`${l.family_id}:${l.user_id}`] = l.language || gezin[l.family_id] || "nl";
  return (familyId: string, userId: string) => uit[`${familyId}:${userId}`] ?? gezin[familyId] ?? "nl";
}

interface Te { soort: "tekening" | "klusje"; family_id: string; member_id: string; naam: string | null; vers: boolean }

function bericht(p: Record<string, Record<string, string>>, taal: string, soort: Te["soort"], items: Te[]): Bericht {
  const namen = [...new Set(items.map((i) => i.naam).filter(Boolean))] as string[];
  const naam = namen.join(tekst(p, taal, "ui.push.en"));
  if (soort === "tekening") return {
    title: items.length === 1 ? tekst(p, taal, "ui.push.tekening_titel", { naam }) : tekst(p, taal, "ui.push.tekeningen_titel", { n: items.length, naam }),
    body: tekst(p, taal, "ui.push.tekening_tekst"), url: "/tekeningen", tag: "tekening",
  };
  return {
    title: items.length === 1 ? tekst(p, taal, "ui.push.klusje_titel", { naam }) : tekst(p, taal, "ui.push.klusjes_titel", { n: items.length, naam }),
    body: tekst(p, taal, "ui.push.klusje_tekst"), url: "/klusjes?tab=bekijken", tag: "klusje",
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { fout: "method" }, 405);
  const body = (await req.json().catch(() => ({}))) as { actie?: string };
  try {
    if (body.actie === "sleutel") return json(req, { publiek: (await vapid()).publiek });

    if (body.actie === "test") {
      const uid = await gebruikerId(req);
      if (!uid) return json(req, { fout: "geen_toegang" }, 403);
      const abos = await rest<Abo[]>(`ouder_push_abonnementen?select=endpoint,p256dh,auth,user_id,family_id&user_id=eq.${uid}`);
      if (!abos.length) return json(req, { verstuurd: 0 });
      const p = await teksten();
      const taalVan = await talen([...new Set(abos.map((a) => a.family_id))]);
      let n = 0;
      for (const a of abos) {
        const taal = taalVan(a.family_id, a.user_id);
        n += await stuur(a, { title: tekst(p, taal, "ui.push.test_titel"), body: tekst(p, taal, "ui.push.test_tekst"), url: "/", tag: "test" });
      }
      return json(req, { verstuurd: n });
    }

    // Standaard: alles wat nog niet gemeld is, per gezin en per soort één bericht.
    const nieuw = (await rest<Te[]>("rpc/ouder_meldingen_te_melden", { method: "POST", body: "{}" })).filter((x) => x.vers);
    if (!nieuw.length) return json(req, { gemeld: 0 });
    const gezinnen = [...new Set(nieuw.map((x) => x.family_id))];
    const abos = await rest<Abo[]>(`ouder_push_abonnementen?select=endpoint,p256dh,auth,user_id,family_id&family_id=in.(${gezinnen.join(",")})`);
    if (!abos.length) return json(req, { gemeld: nieuw.length, verstuurd: 0 });
    const p = await teksten();
    const taalVan = await talen(gezinnen);
    let n = 0;
    for (const a of abos) {
      const taal = taalVan(a.family_id, a.user_id);
      for (const soort of ["tekening", "klusje"] as const) {
        const items = nieuw.filter((x) => x.family_id === a.family_id && x.soort === soort);
        if (items.length) n += await stuur(a, bericht(p, taal, soort, items));
      }
    }
    return json(req, { gemeld: nieuw.length, verstuurd: n });
  } catch (e) {
    console.error(e);
    return json(req, { fout: "mislukt" }, 500);
  }
});
