// Berichten van RevenueCat: een abonnement is gekocht, verlengd, opgezegd, verlopen of overgezet.
// In de app is het RevenueCat-gebruikers-id het gezins-id. We vertrouwen niet op de inhoud van het bericht, maar
// vragen bij elk bericht de actuele stand van dat gezin op bij RevenueCat en zetten die in `gezin_abonnement`.
//
// In te stellen (Supabase → Edge Functions → Secrets):
//   REVENUECAT_WEBHOOK_AUTH  hetzelfde wachtwoord als bij "Authorization header value" van de webhook in RevenueCat
//   REVENUECAT_SECRET_KEY    geheime API-sleutel uit RevenueCat (API keys → Secret API key, versie V1)
// Webhook-adres in RevenueCat: https://<project>.supabase.co/functions/v1/revenuecat-webhook
import { rpcService } from "../_shared/db.ts";

const AUTH = Deno.env.get("REVENUECAT_WEBHOOK_AUTH") ?? "";
const SLEUTEL = Deno.env.get("REVENUECAT_SECRET_KEY") ?? "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function gelijk(a: string, b: string) {
  if (a.length !== b.length) return false;
  let v = 0;
  for (let i = 0; i < a.length; i++) v |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return v === 0;
}

type Recht = { expires_date: string | null; product_identifier: string };
type Abo = { expires_date: string | null; store: string; unsubscribe_detected_at: string | null; billing_issues_detected_at: string | null };

async function bijwerken(gezin: string) {
  const r = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(gezin)}`, {
    headers: { Authorization: `Bearer ${SLEUTEL}`, "Content-Type": "application/json" },
  });
  if (!r.ok) throw new Error(`revenuecat_${r.status}`);
  const s = ((await r.json()) as { subscriber: { entitlements: Record<string, Recht>; subscriptions: Record<string, Abo> } }).subscriber;
  const nu = Date.now();
  const loopt = (d: string | null) => d === null || new Date(d).getTime() > nu;
  // Het recht dat het langst doorloopt (er is er nu één: NestMundo Pro).
  const rechten = Object.values(s.entitlements ?? {}).filter((e) => loopt(e.expires_date))
    .sort((a, b) => (b.expires_date ? Date.parse(b.expires_date) : Infinity) - (a.expires_date ? Date.parse(a.expires_date) : Infinity));
  const recht = rechten[0];
  // Ook bij een verlopen abonnement bewaren we welk product het was.
  const product = recht?.product_identifier ?? Object.keys(s.subscriptions ?? {})[0] ?? null;
  const abo = product ? s.subscriptions?.[product] : undefined;
  await rpcService("abonnement_bijwerken", {
    p_family: gezin,
    p_actief: !!recht,
    p_product: product,
    p_winkel: abo?.store ?? null,
    p_verloopt_op: recht ? recht.expires_date : abo?.expires_date ?? null,
    p_verlengt: abo ? !abo.unsubscribe_detected_at : null,
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  if (!AUTH || !SLEUTEL) return new Response("niet ingesteld", { status: 503 });
  const kop = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!gelijk(kop, AUTH)) return new Response("ongeldig", { status: 401 });

  const ev = ((await req.json().catch(() => ({}))) as { event?: Record<string, unknown> }).event ?? {};
  const ids = new Set<string>();
  for (const v of [ev.app_user_id, ev.original_app_user_id, ...((ev.aliases as string[]) ?? []),
    ...((ev.transferred_from as string[]) ?? []), ...((ev.transferred_to as string[]) ?? [])]) {
    if (typeof v === "string" && UUID.test(v)) ids.add(v.toLowerCase());
  }
  try {
    for (const id of ids) await bijwerken(id);
  } catch (e) {
    return new Response((e as Error).message, { status: 500 }); // RevenueCat probeert het later opnieuw
  }
  return new Response("ok");
});
