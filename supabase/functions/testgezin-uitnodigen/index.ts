// Testgezin goedkeuren (alleen beheerders, vanuit admin.nestmundo.com, tabblad Testgezinnen).
// Heeft het gezin nog geen account, dan maakt Supabase er een en stuurt het de uitnodigingsmail
// (sjabloon "Invite user" in Supabase, Authentication > Emails). Via de link komt de ouder op
// app.nestmundo.com/wachtwoord en kiest daar zelf een wachtwoord. Daarna kan hij inloggen in de app en op de website.
// Heeft het gezin al een account, dan sturen we een wachtwoord-link (sjabloon "Reset password"), zodat het toch kan inloggen.
// Privacy: de beheerder ziet en kiest geen wachtwoord; er gaat alleen het e-mailadres naar Supabase Auth.
import { json, corsHeaders } from "../_shared/cors.ts";
import { rpcAlsGebruiker } from "../_shared/db.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TERUG = `${Deno.env.get("APP_URL") ?? "https://app.nestmundo.com"}/wachtwoord`;

function dienst(): Record<string, string> {
  const h: Record<string, string> = { apikey: SERVICE, "Content-Type": "application/json" };
  if (SERVICE.startsWith("eyJ")) h.Authorization = `Bearer ${SERVICE}`;
  return h;
}

async function auth(pad: string, body: unknown) {
  const r = await fetch(`${URL_}/auth/v1/${pad}${pad.includes("?") ? "&" : "?"}redirect_to=${encodeURIComponent(TERUG)}`, {
    method: "POST", headers: dienst(), body: JSON.stringify(body),
  });
  const d = await r.json().catch(() => null) as { msg?: string; message?: string; error_description?: string } | null;
  if (!r.ok) throw new Error(d?.msg ?? d?.message ?? d?.error_description ?? `auth_${r.status}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  const b = await req.json().catch(() => null) as { id?: number } | null;
  const id = Number(b?.id);
  if (!Number.isInteger(id) || id <= 0) return json(req, { error: "Geen aanmelding gekozen." }, 400);

  try {
    if (!(await rpcAlsGebruiker<boolean>(req, "is_platform_admin", {}))) return json(req, { error: "Alleen voor beheerders" }, 403);
    const email = await rpcAlsGebruiker<string | null>(req, "admin_testgezin_email", { p_id: id });
    if (!email) return json(req, { error: "Deze aanmelding bestaat niet meer." }, 404);

    const bestaand = await rpcAlsGebruiker<string | null>(req, "admin_gebruiker_bij_email", { p_email: email });
    if (bestaand) {
      // Al een account (zelf aangemaakt of eerder uitgenodigd): stuur een link om een (nieuw) wachtwoord te kiezen.
      await auth("recover", { email });
    } else {
      await auth("invite", { email, data: { testgezin: true } });
    }
    await rpcAlsGebruiker(req, "admin_testgezin_uitgenodigd", { p_id: id });
    return json(req, { ok: true, soort: bestaand ? "wachtwoordlink" : "uitnodiging" });
  } catch (e) {
    return json(req, { error: (e as Error).message }, 400);
  }
});
