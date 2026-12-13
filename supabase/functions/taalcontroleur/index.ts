// Taalcontroleur toevoegen of bijwerken (alleen beheerders, vanuit admin.nestmundo.com, tabblad Taalcontrole).
// Bestaat er al een account met dit e-mailadres, dan krijgt dat account de rol erbij.
// Zo niet, dan maken we een account met het tijdelijke wachtwoord dat de beheerder koos; bij de eerste keer
// inloggen kiest de controleur een eigen wachtwoord. Er gaat geen e-mail uit: de beheerder geeft de gegevens zelf door.
// Privacy: een controleur krijgt geen gezin en ziet alleen de teksten van zijn eigen talen (zie migratie taalcontrole).
import { json, corsHeaders } from "../_shared/cors.ts";
import { rpcAlsGebruiker } from "../_shared/db.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function dienst(): Record<string, string> {
  const h: Record<string, string> = { apikey: SERVICE, "Content-Type": "application/json" };
  if (SERVICE.startsWith("eyJ")) h.Authorization = `Bearer ${SERVICE}`;
  return h;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  const b = await req.json().catch(() => null) as {
    email?: string; naam?: string; talen?: string[]; uurprijs_cent?: number; actief?: boolean; wachtwoord?: string;
  } | null;
  const email = String(b?.email ?? "").trim().toLowerCase();
  const naam = String(b?.naam ?? "").trim().slice(0, 80);
  const talen = Array.isArray(b?.talen) ? b!.talen!.map((t) => String(t).slice(0, 5)) : [];
  const uurprijs = Math.max(0, Math.min(100000, Math.round(Number(b?.uurprijs_cent ?? 0))));
  const wachtwoord = String(b?.wachtwoord ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !naam) return json(req, { error: "Vul een naam en een geldig e-mailadres in." }, 400);

  try {
    if (!(await rpcAlsGebruiker<boolean>(req, "is_platform_admin", {}))) return json(req, { error: "Alleen voor beheerders" }, 403);

    let id = await rpcAlsGebruiker<string | null>(req, "admin_gebruiker_bij_email", { p_email: email });
    let nieuw = false;
    if (!id) {
      if (wachtwoord.length < 10) return json(req, { error: "Nieuw account: kies een tijdelijk wachtwoord van minstens 10 tekens." }, 400);
      const r = await fetch(`${URL_}/auth/v1/admin/users`, {
        method: "POST",
        headers: dienst(),
        body: JSON.stringify({ email, password: wachtwoord, email_confirm: true, user_metadata: { display_name: naam, wachtwoord_wijzigen: true } }),
      });
      const u = await r.json().catch(() => null) as { id?: string; msg?: string; message?: string } | null;
      if (!r.ok || !u?.id) return json(req, { error: u?.msg ?? u?.message ?? "Account maken lukte niet." }, 400);
      id = u.id;
      nieuw = true;
    }
    await rpcAlsGebruiker(req, "admin_taalcontroleur_opslaan", {
      p_user: id, p_naam: naam, p_talen: talen, p_uurprijs_cent: uurprijs, p_actief: b?.actief !== false,
    });
    return json(req, { ok: true, nieuw });
  } catch (e) {
    return json(req, { error: (e as Error).message }, 400);
  }
});
