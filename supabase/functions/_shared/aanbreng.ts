// Aanbrengen (doorverwijzen): betalingen van aangebrachte gezinnen vastleggen, terugbetalingen verwerken en de beloning
// (een maand gratis) geven aan gezinnen die iemand hebben aangebracht. Gebruikt door stripe-webhook, revenuecat-webhook
// en de serverfunctie aanbreng. Regels en bedragen staan in de database (migratie 20261213070000_aanbrengen.sql).
//
// Privacy: naar Stripe en RevenueCat gaat alleen het gezins-id, zoals bij het abonnement zelf.
import { stripe } from "./stripe.ts";
import { rpcService } from "./db.ts";
import { revenuecatBijwerken } from "./revenuecat.ts";

const SUPA = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RC_SLEUTEL = Deno.env.get("REVENUECAT_SECRET_KEY") ?? "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === "object" ? (x as Obj) : {});
const str = (x: unknown) => (typeof x === "string" ? x : "");
const idVan = (x: unknown) => (typeof x === "string" ? x : str(obj(x).id));

export type Koppeling = {
  code: string; soort: "gezin" | "partner"; aanbrenger_family: string | null; geblokkeerd: boolean;
  korting: boolean; korting_centen: number;
} | null;

export const koppeling = (gezin: string) => rpcService<Koppeling>("aanbreng_koppeling_service", { p_family: gezin });

/** De Stripe-klant van een gezin (alleen gezins-id in de metadata). */
export async function stripeKlant(gezin: string): Promise<string | null> {
  const qs = new URLSearchParams({ query: `metadata['app_user_id']:'${gezin}'`, limit: "1" });
  const r = await stripe<{ data: { id: string }[] }>(`customers/search?${qs}`, {}, { methode: "GET" });
  return r.data[0]?.id ?? null;
}

/** Kortingsbon in Stripe voor het eerste jaar van het jaarabonnement (wordt aangemaakt als hij er nog niet is). */
export async function stripeKortingsbon(centen: number): Promise<string> {
  const id = `nestmundo_aanbreng_${centen}`;
  try {
    await stripe(`coupons/${id}`, {}, { methode: "GET" });
  } catch {
    // 'repeating' 12 maanden in plaats van 'once': zo valt de korting zeker op de eerste echte betaling na de proefperiode.
    await stripe("coupons", {
      id, amount_off: centen, currency: "eur", duration: "repeating", duration_in_months: 12,
      name: "Uitgenodigd: korting eerste jaar", metadata: { nestmundo: "aanbreng" },
    }, { idempotency: `coupon-${id}` });
  }
  return id;
}

// ---------------------------------------------------------------------------------------------------------------
// Stripe

/** Het gezins-id op een factuur (nieuwe en oude Stripe-API). */
function gezinVanFactuur(inv: Obj): string | null {
  const p = obj(obj(inv.parent).subscription_details);
  const oud = obj(inv.subscription_details);
  for (const m of [obj(p.metadata), obj(oud.metadata), obj(inv.metadata)]) {
    const g = str(m.app_user_id);
    if (UUID.test(g)) return g.toLowerCase();
  }
  return null;
}
const abonnementVanFactuur = (inv: Obj) => idVan(obj(obj(inv.parent).subscription_details).subscription) || idVan(inv.subscription);

async function vingerafdruk(abonnement: string, klant: string): Promise<string> {
  if (abonnement) {
    const s = await stripe<Obj>(`subscriptions/${abonnement}?expand[]=default_payment_method`, {}, { methode: "GET" }).catch(() => ({} as Obj));
    const f = str(obj(obj(s.default_payment_method).card).fingerprint);
    if (f) return f;
  }
  if (klant) {
    const k = await stripe<Obj>(`customers/${klant}?expand[]=invoice_settings.default_payment_method`, {}, { methode: "GET" }).catch(() => ({} as Obj));
    return str(obj(obj(obj(k.invoice_settings).default_payment_method).card).fingerprint);
  }
  return "";
}

async function kaartenVan(klant: string): Promise<Set<string>> {
  const r = await stripe<{ data: Obj[] }>(`payment_methods?customer=${klant}&type=card&limit=20`, {}, { methode: "GET" }).catch(() => ({ data: [] }));
  return new Set(r.data.map((p) => str(obj(p.card).fingerprint)).filter(Boolean));
}

/** invoice.paid: legt de betaling vast als het gezin is aangebracht. Blokkeert bij dezelfde kaart als de aanbrenger. */
export async function stripeFactuurBetaald(inv: Obj): Promise<void> {
  const gezin = gezinVanFactuur(inv);
  const bedrag = Number(inv.total_excluding_tax ?? inv.subtotal ?? 0);
  if (!gezin || !(bedrag > 0)) return;
  const k = await koppeling(gezin);
  if (!k || k.geblokkeerd) return;
  if (k.soort === "gezin" && k.aanbrenger_family) {
    const zijn = await stripeKlant(k.aanbrenger_family);
    if (zijn) {
      const f = await vingerafdruk(abonnementVanFactuur(inv), idVan(inv.customer));
      if (f && (await kaartenVan(zijn)).has(f)) {
        await rpcService("aanbreng_blokkeren_service", { p_family: gezin, p_reden: "zelfde betaalkaart als het aanbrengende gezin" });
        return;
      }
    }
  }
  const t = Number(obj(inv.status_transitions).paid_at ?? inv.created ?? Date.now() / 1000);
  await rpcService("aanbreng_betaling_service", {
    p_family: gezin, p_bron: "stripe", p_extern_id: str(inv.id), p_bedrag_centen: Math.round(bedrag),
    p_munt: str(inv.currency) || "eur", p_betaald_op: new Date(t * 1000).toISOString(),
  });
}

/** charge.refunded: zoekt de factuur erbij en laat commissie en beloning vervallen. */
export async function stripeTerugbetaald(charge: Obj): Promise<void> {
  let factuur = idVan(charge.invoice);
  const pi = idVan(charge.payment_intent);
  if (!factuur && pi) {
    const qs = new URLSearchParams({ "payment[type]": "payment_intent", "payment[payment_intent]": pi, limit: "1" });
    const r = await stripe<{ data: Obj[] }>(`invoice_payments?${qs}`, {}, { methode: "GET" }).catch(() => ({ data: [] as Obj[] }));
    factuur = idVan(r.data[0]?.invoice);
  }
  if (factuur) await rpcService("aanbreng_terugbetaald_service", { p_extern_id: factuur });
}

// ---------------------------------------------------------------------------------------------------------------
// Google Play (via RevenueCat). Betalingen via Stripe komen via stripe-webhook binnen, niet hier (anders dubbel).

export async function winkelBetaling(ev: Obj): Promise<void> {
  const type = str(ev.type);
  const winkel = str(ev.store);
  const transactie = str(ev.transaction_id);
  if (!transactie || winkel === "STRIPE" || winkel === "RC_BILLING") return;
  const bron = winkel === "APP_STORE" ? "appstore" : winkel === "PLAY_STORE" ? "play" : "";
  if (!bron) return;
  if (type === "REFUND" || (type === "CANCELLATION" && str(ev.cancel_reason) === "CUSTOMER_SUPPORT")) {
    await rpcService("aanbreng_terugbetaald_service", { p_extern_id: `${bron}:${transactie}` });
    return;
  }
  if (!["INITIAL_PURCHASE", "RENEWAL", "NON_RENEWING_PURCHASE"].includes(type)) return;
  if (str(ev.period_type) === "TRIAL") return;
  const prijs = Number(ev.price_in_purchased_currency ?? 0);
  if (!(prijs > 0)) return;
  // Wat er na btw en de winkelkosten overblijft (RevenueCat geeft schattingen als fractie, bijv. 0.21 en 0.15).
  const btw = Math.min(Math.max(Number(ev.tax_percentage ?? 0), 0), 0.5);
  const winkelkosten = Math.min(Math.max(Number(ev.commission_percentage ?? 0.15), 0), 0.5);
  const netto = Math.round(prijs * (1 - btw) * (1 - winkelkosten) * 100);
  const ids = [ev.app_user_id, ev.original_app_user_id, ...((ev.aliases as unknown[]) ?? [])]
    .filter((v): v is string => typeof v === "string" && UUID.test(v)).map((v) => v.toLowerCase());
  const gezin = ids[0];
  if (!gezin) return;
  await rpcService("aanbreng_betaling_service", {
    p_family: gezin, p_bron: bron, p_extern_id: `${bron}:${transactie}`, p_bedrag_centen: netto,
    p_munt: str(ev.currency) || "EUR", p_betaald_op: new Date(Number(ev.purchased_at_ms ?? Date.now())).toISOString(),
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Beloningen geven: een maand gratis voor het gezin dat iemand aanbracht.

async function abonnementVan(gezin: string): Promise<{ actief: boolean; winkel: string | null; product: string | null } | null> {
  const r = await fetch(`${SUPA}/rest/v1/gezin_abonnement?family_id=eq.${gezin}&select=actief,winkel,product,verloopt_op`, {
    headers: { apikey: SERVICE, ...(SERVICE.startsWith("eyJ") ? { Authorization: `Bearer ${SERVICE}` } : {}) },
  });
  const rij = ((await r.json().catch(() => [])) as { actief: boolean; winkel: string | null; product: string | null; verloopt_op: string | null }[])[0];
  if (!rij) return null;
  return { actief: rij.actief && (!rij.verloopt_op || new Date(rij.verloopt_op) > new Date()), winkel: rij.winkel, product: rij.product };
}

async function maandprijs(): Promise<number> {
  const r = await stripe<{ data: { unit_amount: number }[] }>("prices?lookup_keys[]=nestmundo_maand&active=true&limit=1", {}, { methode: "GET" })
    .catch(() => ({ data: [] as { unit_amount: number }[] }));
  return r.data[0]?.unit_amount ?? 800;
}

async function geefEen(id: number, gezin: string): Promise<string> {
  const abo = await abonnementVan(gezin);
  // Geen lopend abonnement: bewaren tot het gezin weer een abonnement heeft (wordt elke keer opnieuw geprobeerd).
  if (!abo?.actief) return "later";
  if (abo.winkel === "STRIPE") {
    const klant = await stripeKlant(gezin);
    if (!klant) return "handmatig";
    await stripe(`customers/${klant}/balance_transactions`, {
      amount: -(await maandprijs()), currency: "eur",
      description: "NestMundo: een maand gratis omdat jullie een ander gezin uitnodigden",
      metadata: { nestmundo: "aanbreng", beloning: String(id) },
    }, { idempotency: `aanbreng-beloning-${id}` });
    await rpcService("aanbreng_beloning_klaar_service", { p_id: id, p_status: "gegeven", p_hoe: "stripe_tegoed" });
    return "gegeven";
  }
  if (abo.winkel === "PLAY_STORE" && RC_SLEUTEL && abo.product) {
    // RevenueCat wil alleen het abonnements-id van Google Play (het deel voor de dubbele punt).
    const product = abo.product.split(":")[0];
    const r = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(gezin)}/subscriptions/${encodeURIComponent(product)}/defer`, {
      method: "POST",
      headers: { Authorization: `Bearer ${RC_SLEUTEL}`, "Content-Type": "application/json" },
      body: JSON.stringify({ extend_by_days: 30 }),
    });
    if (!r.ok) return "handmatig";
    await rpcService("aanbreng_beloning_klaar_service", { p_id: id, p_status: "gegeven", p_hoe: "play_maand" });
    await revenuecatBijwerken(gezin).catch(() => {}); // RevenueCat stuurt hierna geen bericht; zelf bijwerken
    return "gegeven";
  }
  return "handmatig";
}

/** Zet commissies en beloningen vrij na de wachttijd en geeft de beloningen die klaar zijn. */
export async function beloningenGeven(): Promise<Record<string, number>> {
  const lijst = await rpcService<{ id: number; voor_family: string }[]>("aanbreng_vrijgeven_service", {});
  const telling: Record<string, number> = {};
  for (const b of lijst ?? []) {
    let uit = "handmatig";
    try { uit = await geefEen(b.id, b.voor_family); } catch { uit = "handmatig"; }
    if (uit !== "gegeven") await rpcService("aanbreng_beloning_klaar_service", { p_id: b.id, p_status: uit, p_hoe: uit });
    telling[uit] = (telling[uit] ?? 0) + 1;
  }
  return telling;
}

/** Af en toe meedraaien in een webhook, zodat beloningen ook zonder knop in beheer vanzelf worden gegeven. */
export async function soms(): Promise<void> {
  if (Math.random() < 0.2) await beloningenGeven().catch(() => {});
}
