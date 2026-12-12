// Gezin opheffen (alleen de hoofdouder): alle gegevens, bestanden en inlogs van het gezin worden verwijderd.
// Zichtbare bijdragen aan de community (foto's bij uitjes, reacties, vragen en antwoorden, aanbevelingen) blijven
// altijd staan zonder naam of gezin: ze horen bij het uitje en de community. Een keuze om ze bij het opheffen te
// wissen is er niet meer (een oude app die nog alles_wissen stuurt, wordt genegeerd).
// Volgorde: controleren -> bewaarde foto's kopiëren naar oud-lid/ -> bestanden weg -> gezin weg in de database
// (alles hangt eraan) -> inlogs weg.
// Gebruikt alleen fetch (geen extra pakketten), zodat de functie snel opstart.
import { corsHeaders, json } from "../_shared/cors.ts";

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

// Alle bestanden onder een map (ook in submappen).
async function bestandenOnder(bucket: string, map: string): Promise<string[]> {
  const uit: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const r = await api(`/storage/v1/object/list/${bucket}`, "POST", { prefix: map, limit: 1000, offset });
    const lijst = (r.data as { name: string; id: string | null }[] | null) ?? [];
    for (const x of lijst) {
      const pad = `${map}/${x.name}`;
      if (x.id) uit.push(pad); else uit.push(...await bestandenOnder(bucket, pad));
    }
    if (lijst.length < 1000) break;
  }
  return uit;
}

async function wisMap(bucket: string, map: string) {
  const paden = await bestandenOnder(bucket, map);
  for (let i = 0; i < paden.length; i += 500) {
    const r = await api(`/storage/v1/object/${bucket}`, "DELETE", { prefixes: paden.slice(i, i + 500) });
    if (!r.ok) throw new Error(`opslag ${bucket}`);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  // Wie vraagt dit?
  const auth = req.headers.get("authorization") ?? "";
  const ik = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: KEY, Authorization: auth } }).then((r) => r.ok ? r.json() : null).catch(() => null);
  if (!ik?.id) return json(req, { error: "Log opnieuw in en probeer het nog eens." }, 401);

  const body = await req.json().catch(() => null) as { bevestiging?: string } | null;
  const bewaren = true;
  const voor = await api("/rest/v1/rpc/gezin_opheffen_voorbereiden", "POST", { p_user_id: ik.id, p_bevestiging: body?.bevestiging ?? "" });
  if (!voor.ok) return json(req, { error: "Er ging iets mis. Probeer het later nog eens." }, 500);
  const v = voor.data as { fout?: string; family_id?: string; users?: string[]; tickets?: string[] };
  if (v.fout || !v.family_id) return json(req, { error: v.fout ?? "Niet toegestaan." }, 400);

  try {
    // Bewaarde foto's eerst kopiëren naar oud-lid/ (zonder gezins-id in het pad). Lukt dat niet, dan stoppen we:
    // er is dan nog niets weggehaald.
    if (bewaren) {
      const r = await api(`/rest/v1/plek_fotos?select=bestand&status=eq.zichtbaar&family_id=eq.${v.family_id}`);
      if (!r.ok) throw new Error("fotolijst");
      for (const f of (r.data as { bestand: string }[] | null) ?? []) {
        const naam = f.bestand.split("/")[1];
        const c = await api("/storage/v1/object/copy", "POST", { bucketId: "plek-fotos", sourceKey: f.bestand, destinationKey: `oud-lid/${naam}` });
        if (!c.ok && c.status !== 409) throw new Error("kopie");
      }
    }
    for (const b of ["tekeningen", "voorlezen", "plek-fotos"]) await wisMap(b, v.family_id);
    for (const t of v.tickets ?? []) await wisMap("support-fotos", t);
  } catch {
    return json(req, { error: "Niet alle bestanden konden worden verwijderd. Er is nog niets anders weggehaald; probeer het opnieuw." }, 500);
  }

  const weg = await api("/rest/v1/rpc/gezin_opheffen_uitvoeren", "POST", { p_family_id: v.family_id, p_bewaren: bewaren });
  if (!weg.ok) return json(req, { error: "De bestanden zijn weg, maar het gezin verwijderen lukte niet. Probeer het opnieuw." }, 500);

  for (const u of v.users ?? []) {
    const mag = await api("/rest/v1/rpc/inlog_mag_weg", "POST", { p_user_id: u });
    if (mag.data === true) await api(`/auth/v1/admin/users/${u}`, "DELETE");
  }
  return json(req, { ok: true });
});
