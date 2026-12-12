// RevenueCat: de actuele stand van een gezin opvragen en in `gezin_abonnement` zetten.
// Gebruikt door revenuecat-webhook en door het aanbrengen (na het opschuiven van een betaling).
import { rpcService } from "./db.ts";

const SLEUTEL = Deno.env.get("REVENUECAT_SECRET_KEY") ?? "";

type Recht = { expires_date: string | null; product_identifier: string };
type Abo = { expires_date: string | null; store: string; unsubscribe_detected_at: string | null; billing_issues_detected_at: string | null };

export async function revenuecatBijwerken(gezin: string) {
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
