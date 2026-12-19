// Beheer: nieuwe teksten uit de app (src/taal/*.json) in de database zetten, zonder ze door een chat of het
// SQL-venster te halen. Alleen met een tijdelijke beheersleutel (kop x-stem-vooraf, zie tabel stem_vooraf).
// Teksten die al in de database staan (bijv. verbeterd door een taalcontroleur) blijven staan: de database wint.
// Gebruik: node scripts/taalpakket-import.mjs <sleutel-begin> ...
import { corsHeaders, json } from "../_shared/cors.ts";
import { rpcService } from "../_shared/db.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function dienst(): Record<string, string> {
  const h: Record<string, string> = { apikey: SERVICE };
  if (SERVICE.startsWith("eyJ")) h.Authorization = `Bearer ${SERVICE}`;
  return h;
}

async function beheerToegestaan(req: Request): Promise<boolean> {
  const k = req.headers.get("x-stem-vooraf") ?? "";
  if (k.length < 32) return false;
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k));
  const h = [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const nu = encodeURIComponent(new Date().toISOString());
  const r = await fetch(`${URL_}/rest/v1/stem_vooraf?select=sleutel_hash&sleutel_hash=eq.${h}&geldig_tot=gt.${nu}`, { headers: dienst() }).catch(() => null);
  return !!r?.ok && ((await r.json()) as unknown[]).length > 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  if (!(await beheerToegestaan(req))) return json(req, { error: "geen_toegang" }, 401);
  const body = await req.json().catch(() => null) as { taal?: string; teksten?: Record<string, unknown> } | null;
  const taal = String(body?.taal ?? "");
  const t = body?.teksten;
  if (!/^[a-z]{2}$/.test(taal) || !t || typeof t !== "object") return json(req, { error: "bad_request" }, 400);
  const teksten: Record<string, string> = {};
  for (const [k, v] of Object.entries(t)) {
    if (typeof v !== "string" || !/^[a-z0-9_.-]+$/i.test(k) || v.length > 5000) return json(req, { error: "bad_tekst", sleutel: k }, 400);
    teksten[k] = v;
  }
  const n = await rpcService<number>("taalpakket_samenvoegen", { p_taal: taal, p_teksten: teksten }).catch(() => -1);
  if (n !== 1) return json(req, { error: "niet_gelukt" }, 500);
  return json(req, { ok: true, aantal: Object.keys(teksten).length });
});
