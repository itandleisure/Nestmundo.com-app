// Abonnement (NestMundo Pro) afsluiten via de website/webapp met Stripe, naast Google Play in de Android-app.
// RevenueCat leest het gezins-id uit de Stripe-metadata (sleutel `app_user_id`) en stuurt daarna, net als bij Google Play,
// een bericht naar de serverfunctie `revenuecat-webhook`. Zo geldt één abonnement overal: website, webapp en Android-app.
// Privacy: Stripe kent het gezin alleen als gezins-id; naam, adres en e-mail vult de ouder zelf in bij Stripe.
//
// Acties (POST { actie, ... }):
//   prijzen      ingelogd: de prijzen uit Stripe (per jaar, per maand, founder) en of er nog founder-plekken zijn
//   afrekenen    ouder: betaalpagina van Stripe voor { family_id, plan: "jaar" | "maand" | "founder" }
//   beheren      ouder: Stripe-klantportaal voor { family_id } (betaalwijze wijzigen, facturen, opzeggen)
//                Is het gezin aangebracht met een code (aanbrengen), dan krijgt het jaarabonnement de korting op het eerste jaar.
//   klaarzetten  beheerder: maakt de producten en prijzen in Stripe aan als ze er nog niet zijn
// Ontbreken de prijzen in Stripe, dan maakt `prijzen` ze zelf aan (de eerste keer dat iemand het abonnementsscherm opent).
// Prijzen staan niet in de app: de app en de website vragen ze hier op. Stripe herkent ze aan hun lookup key.
//
// In te stellen (Supabase → Edge Functions → Secrets): STRIPE_SECRET_KEY (dezelfde als voor de coaches).
// Optioneel: ABONNEMENT_PROEFDAGEN (standaard 14), FOUNDER_PLEKKEN (standaard 250).
import { corsHeaders, json } from "../_shared/cors.ts";
import { stripe } from "../_shared/stripe.ts";
import { gebruikerId, rpcAlsGebruiker } from "../_shared/db.ts";
import { koppeling, stripeKortingsbon } from "../_shared/aanbreng.ts";

const ALLOWED = (Deno.env.get("ALLOWED_ORIGINS") ?? "https://app.nestmundo.com,https://admin.nestmundo.com,http://localhost:5173").split(",");
const app = (req: Request) => {
  const o = req.headers.get("origin") ?? "";
  return ALLOWED.includes(o) && !o.includes("admin.") ? o : ALLOWED[0];
};
const PROEFDAGEN = Number(Deno.env.get("ABONNEMENT_PROEFDAGEN") ?? "14");
const FOUNDER_PLEKKEN = Number(Deno.env.get("FOUNDER_PLEKKEN") ?? "250");
const SUPA = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// De producten in Stripe: één prijs per product (zo wil RevenueCat het). Bedragen in centen, inclusief btw.
// De namen ziet de ouder op de betaalpagina en de factuur van Stripe.
type Plan = "jaar" | "maand" | "founder";
const PRODUCTEN: { sleutel: string; naam: string; bedrag: number; interval: "year" | "month"; pro: boolean }[] = [
  { sleutel: "nestmundo_jaar", naam: "NestMundo Pro, per jaar", bedrag: 7900, interval: "year", pro: true },
  { sleutel: "nestmundo_maand", naam: "NestMundo Pro, per maand", bedrag: 800, interval: "month", pro: true },
  { sleutel: "nestmundo_founder", naam: "NestMundo Pro, founder-gezin (3 jaar vast)", bedrag: 4900, interval: "year", pro: true },
  // Extra kind (vanaf het 4e kind): nog geen knop in de app, de prijzen staan wel alvast klaar.
  { sleutel: "nestmundo_extra_kind_jaar", naam: "NestMundo extra kind, per jaar", bedrag: 1000, interval: "year", pro: false },
  { sleutel: "nestmundo_extra_kind_maand", naam: "NestMundo extra kind, per maand", bedrag: 200, interval: "month", pro: false },
];
const SLEUTEL: Record<Plan, string> = { jaar: "nestmundo_jaar", maand: "nestmundo_maand", founder: "nestmundo_founder" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOPEND = ["active", "trialing", "past_due", "unpaid", "incomplete"];

type Prijs = { id: string; lookup_key: string; unit_amount: number; currency: string; recurring: { interval: string } | null };
type Lijst<T> = { data: T[]; has_more: boolean };

/** Maakt de producten en prijzen aan die nog niet in Stripe staan. Veilig om vaker te doen. */
async function klaarzetten(al: Record<string, Prijs>): Promise<string[]> {
  const gemaakt: string[] = [];
  for (const x of PRODUCTEN) {
    if (al[x.sleutel]) continue;
    const prod = await stripe<{ id: string }>("products", {
      name: x.naam, tax_code: "txcd_10103000", metadata: { nestmundo: x.sleutel, pro: String(x.pro) },
    }, { idempotency: `product-${x.sleutel}` });
    await stripe("prices", {
      product: prod.id, currency: "eur", unit_amount: x.bedrag, recurring: { interval: x.interval },
      tax_behavior: "inclusive", lookup_key: x.sleutel, nickname: x.naam,
    }, { idempotency: `prijs-${x.sleutel}` });
    gemaakt.push(x.sleutel);
  }
  return gemaakt;
}

/** De prijzen uit Stripe. De eerste keer (lege Stripe) worden ze eerst aangemaakt. */
async function prijzen(): Promise<Record<string, Prijs>> {
  const al = await prijzenLezen();
  return (await klaarzetten(al)).length ? await prijzenLezen() : al;
}

async function prijzenLezen(): Promise<Record<string, Prijs>> {
  const qs = new URLSearchParams();
  for (const p of PRODUCTEN) qs.append("lookup_keys[]", p.sleutel);
  qs.append("active", "true");
  qs.append("limit", "100");
  const r = await stripe<Lijst<Prijs>>(`prices?${qs}`, {}, { methode: "GET" });
  return Object.fromEntries(r.data.map((p) => [p.lookup_key, p]));
}

/** Hoeveel founder-abonnementen lopen er (of liepen er)? Opgezegde tellen ook mee: een plek is een plek. */
async function foundersBezet(prijsId: string): Promise<number> {
  let n = 0, na = "";
  for (let i = 0; i < 10; i++) {
    const qs = new URLSearchParams({ price: prijsId, status: "all", limit: "100" });
    if (na) qs.set("starting_after", na);
    const r = await stripe<Lijst<{ id: string; status: string }>>(`subscriptions?${qs}`, {}, { methode: "GET" });
    n += r.data.filter((s) => s.status !== "incomplete_expired").length;
    if (!r.has_more || !r.data.length) break;
    na = r.data[r.data.length - 1].id;
  }
  return n;
}

/** De Stripe-klant van dit gezin (alleen het gezins-id in de metadata), of een nieuwe. */
async function klant(gezin: string, maken: boolean): Promise<string | null> {
  const qs = new URLSearchParams({ query: `metadata['app_user_id']:'${gezin}'`, limit: "1" });
  const r = await stripe<Lijst<{ id: string }>>(`customers/search?${qs}`, {}, { methode: "GET" });
  if (r.data[0]) return r.data[0].id;
  if (!maken) return null;
  const k = await stripe<{ id: string }>("customers", { metadata: { app_user_id: gezin } }, { idempotency: `klant-${gezin}` });
  return k.id;
}

/** Heeft het gezin al eens een abonnement gehad (dan geen nieuwe proefperiode) en loopt er nu een? */
async function eerder(gezin: string): Promise<{ ooit: boolean; nu: boolean }> {
  const r = await fetch(`${SUPA}/rest/v1/gezin_abonnement?family_id=eq.${gezin}&select=actief,verloopt_op`, {
    headers: { apikey: SERVICE, ...(SERVICE.startsWith("eyJ") ? { Authorization: `Bearer ${SERVICE}` } : {}) },
  });
  const rij = ((await r.json().catch(() => [])) as { actief: boolean; verloopt_op: string | null }[])[0];
  if (!rij) return { ooit: false, nu: false };
  return { ooit: true, nu: rij.actief && (!rij.verloopt_op || new Date(rij.verloopt_op) > new Date()) };
}

async function ouderVan(req: Request, gezin: unknown): Promise<string> {
  if (typeof gezin !== "string" || !UUID.test(gezin)) throw new Error("geen_gezin");
  const ouder = await rpcAlsGebruiker<boolean>(req, "is_family_parent", { fid: gezin }).catch(() => false);
  if (!ouder) throw new Error("geen_toegang");
  return gezin.toLowerCase();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const body = (await req.json().catch(() => ({}))) as { actie?: string; family_id?: unknown; plan?: string; taal?: string };
  try {
    if (!(await gebruikerId(req))) return json(req, { error: "niet_ingelogd" }, 401);
    switch (body.actie) {
      case "prijzen": {
        const p = await prijzen();
        const f = p.nestmundo_founder;
        const vrij = f ? Math.max(0, FOUNDER_PLEKKEN - (await foundersBezet(f.id))) : 0;
        const uit = (x?: Prijs) => (x ? { bedrag: x.unit_amount, munt: x.currency } : null);
        return json(req, { jaar: uit(p.nestmundo_jaar), maand: uit(p.nestmundo_maand), founder: uit(f), founder_vrij: vrij, proefdagen: PROEFDAGEN });
      }
      case "afrekenen": {
        const gezin = await ouderVan(req, body.family_id);
        const plan = body.plan as Plan;
        if (!SLEUTEL[plan]) return json(req, { error: "onbekend_plan" }, 400);
        const st = await eerder(gezin);
        if (st.nu) return json(req, { error: "al_abonnement" }, 409);
        const p = await prijzen();
        const prijs = p[SLEUTEL[plan]];
        if (!prijs) return json(req, { error: "prijzen_niet_klaar" }, 503);
        if (plan === "founder" && (await foundersBezet(prijs.id)) >= FOUNDER_PLEKKEN) return json(req, { error: "founders_vol" }, 409);
        const k = await klant(gezin, true);
        const meta: Record<string, string> = { app_user_id: gezin, plan };
        if (plan === "founder") {
          const tot = new Date(); tot.setFullYear(tot.getFullYear() + 3);
          meta.founder_tot = tot.toISOString().slice(0, 10);
        }
        // Aangebracht met een code: korting op het eerste jaar van het jaarabonnement (niet op maand of founder).
        const kp = plan === "jaar" && !st.ooit ? await koppeling(gezin).catch(() => null) : null;
        const korting = kp?.korting && kp.korting_centen > 0 ? await stripeKortingsbon(kp.korting_centen) : null;
        if (kp) meta.aanbreng_code = kp.code;
        const terug = `${app(req)}/abonnement`;
        const s = await stripe<{ url: string }>("checkout/sessions", {
          mode: "subscription",
          customer: k,
          client_reference_id: gezin,
          customer_update: { address: "auto", name: "auto" },
          line_items: [{ price: prijs.id, quantity: 1 }],
          automatic_tax: { enabled: true },
          tax_id_collection: { enabled: true },
          ...(korting ? { discounts: [{ coupon: korting }] } : { allow_promotion_codes: true }),
          locale: ["nl", "en", "es", "de"].includes(body.taal ?? "") ? body.taal : "auto",
          metadata: meta,
          subscription_data: { metadata: meta, ...(PROEFDAGEN > 0 && !st.ooit ? { trial_period_days: PROEFDAGEN } : {}) },
          success_url: `${terug}?betaald=1`,
          cancel_url: terug,
        });
        return json(req, { url: s.url });
      }
      case "beheren": {
        const gezin = await ouderVan(req, body.family_id);
        const k = await klant(gezin, false);
        if (!k) return json(req, { error: "geen_klant" }, 404);
        const s = await stripe<{ url: string }>("billing_portal/sessions", { customer: k, return_url: `${app(req)}/abonnement` });
        return json(req, { url: s.url });
      }
      case "klaarzetten": {
        const admin = await rpcAlsGebruiker<boolean>(req, "is_platform_admin", {}).catch(() => false);
        if (!admin) return json(req, { error: "geen_toegang" }, 403);
        const al = await prijzenLezen();
        const gemaakt = await klaarzetten(al);
        return json(req, { gemaakt, al: Object.keys(al) });
      }
    }
    return json(req, { error: "onbekende_actie" }, 400);
  } catch (e) {
    const m = (e as Error).message;
    console.error(`abonnement-stripe ${body.actie ?? "?"}: ${m}`);
    return json(req, { error: m }, m === "geen_toegang" || m === "geen_gezin" ? 403 : 500);
  }
});
