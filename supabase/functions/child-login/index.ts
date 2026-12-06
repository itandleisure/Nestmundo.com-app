// Kind logt in met een plaatjescode op een door de ouder toegestaan apparaat.
// Geeft een eenmalige code terug waarmee de app een sessie voor het kind start.
// Gebruikt alleen fetch (geen extra pakketten), zodat de functie snel opstart.
import { corsHeaders, json } from "../_shared/cors.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const headers: Record<string, string> = { apikey: KEY, "Content-Type": "application/json" };
if (KEY.startsWith("eyJ")) headers.Authorization = `Bearer ${KEY}`;

async function call(path: string, body: unknown) {
  const res = await fetch(`${URL_}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

// Kinderen hebben geen eigen e-mailadres. Dit adres is intern en ontvangt nooit mail.
const childEmail = (memberId: string) => `kind-${memberId}@kids.nestmundo.invalid`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  const body = await req.json().catch(() => null) as { device_token?: string; member_id?: string; code?: string } | null;
  const { device_token, member_id, code } = body ?? {};
  if (!device_token || !member_id || !code || !/^[0-9a-f-]{36}$/i.test(member_id)) {
    return json(req, { error: "bad_request" }, 400);
  }

  const check = await call("/rest/v1/rpc/check_child_login", {
    p_device_token: device_token, p_member_id: member_id, p_code: code,
  });
  if (!check.ok) return json(req, { error: "server" }, 500);
  const c = check.data;
  if (!c?.ok) {
    return json(req, { error: c?.reason ?? "denied", attempts_left: c?.attempts_left }, c?.reason === "locked" ? 429 : 401);
  }

  const email = childEmail(c.member_id);

  // Eerste keer: maak een inlog aan voor het kind.
  if (!c.user_id) {
    const created = await call("/auth/v1/admin/users", {
      email, email_confirm: true, user_metadata: { display_name: c.display_name, kind: true },
    });
    if (!created.ok || !created.data?.id) return json(req, { error: "server" }, 500);
    const link = await call("/rest/v1/rpc/link_child_user", { p_member_id: c.member_id, p_user_id: created.data.id });
    if (!link.ok) return json(req, { error: "server" }, 500);
  }

  // Eenmalige inlogcode (er wordt geen e-mail verstuurd).
  const gen = await call("/auth/v1/admin/generate_link", { type: "magiclink", email });
  const token = gen.data?.hashed_token ?? gen.data?.properties?.hashed_token;
  if (!gen.ok || !token) return json(req, { error: "server" }, 500);

  return json(req, { token_hash: token, member_id: c.member_id });
});
