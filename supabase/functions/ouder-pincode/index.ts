// Ouder logt in op de klaargezette tablet met de ouderpincode van het gezin (in plaats van e-mail en wachtwoord).
// Geeft een eenmalige code terug waarmee de app een sessie voor die ouder start. Er wordt geen e-mail verstuurd.
import { corsHeaders, json } from "../_shared/cors.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const headers: Record<string, string> = { apikey: KEY, "Content-Type": "application/json" };
if (KEY.startsWith("eyJ")) headers.Authorization = `Bearer ${KEY}`;

async function call(path: string, body?: unknown) {
  const res = await fetch(`${URL_}${path}`, { method: body === undefined ? "GET" : "POST", headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  const body = await req.json().catch(() => null) as { device_token?: string; member_id?: string; pin?: string } | null;
  const { device_token, member_id, pin } = body ?? {};
  if (!device_token || !member_id || !pin || !/^[0-9a-f-]{36}$/i.test(member_id) || !/^[0-9]{4,6}$/.test(pin)) {
    return json(req, { error: "bad_request" }, 400);
  }

  const check = await call("/rest/v1/rpc/device_parent_login", { p_device_token: device_token, p_member_id: member_id, p_pin: pin });
  if (!check.ok) return json(req, { error: "server" }, 500);
  const c = check.data;
  if (!c?.ok) {
    return json(req, { error: c?.reason ?? "denied", attempts_left: c?.attempts_left }, c?.reason === "locked" ? 429 : 401);
  }

  const user = await call(`/auth/v1/admin/users/${c.user_id}`);
  const email = user.data?.email;
  if (!user.ok || !email) return json(req, { error: "server" }, 500);

  const gen = await call("/auth/v1/admin/generate_link", { type: "magiclink", email });
  const token = gen.data?.hashed_token ?? gen.data?.properties?.hashed_token;
  if (!gen.ok || !token) return json(req, { error: "server" }, 500);

  return json(req, { token_hash: token });
});
