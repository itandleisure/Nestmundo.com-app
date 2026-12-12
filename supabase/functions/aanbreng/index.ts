// Aanbrengen (doorverwijzen), voor beheer: commissies vrijgeven na de wachttijd en beloningen geven
// (een maand gratis voor gezinnen die iemand aanbrachten). Dit gebeurt ook vanzelf, af en toe, als Stripe of
// RevenueCat een bericht stuurt; met deze functie kan beheer het meteen laten doen (knop in Beheer → Aanbrengers).
//
// POST { actie: "verwerken" }  alleen voor beheerders
import { corsHeaders, json } from "../_shared/cors.ts";
import { rpcAlsGebruiker } from "../_shared/db.ts";
import { beloningenGeven } from "../_shared/aanbreng.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const body = (await req.json().catch(() => ({}))) as { actie?: string };
  const admin = await rpcAlsGebruiker<boolean>(req, "is_platform_admin", {}).catch(() => false);
  if (!admin) return json(req, { error: "geen_toegang" }, 403);
  try {
    if (body.actie === "verwerken") return json(req, { uitkomst: await beloningenGeven() });
    return json(req, { error: "onbekende_actie" }, 400);
  } catch (e) {
    return json(req, { error: (e as Error).message }, 500);
  }
});
