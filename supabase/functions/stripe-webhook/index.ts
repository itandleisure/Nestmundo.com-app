// Berichten van Stripe: betaling gelukt (les of pakket) en status van coach-accounts (uitbetalen klaar).
// Stel in Stripe één webhook in naar deze functie met de gebeurtenissen checkout.session.completed,
// checkout.session.async_payment_succeeded en account.updated ("Listen to events on Connected accounts" aan),
// en zet het geheim als STRIPE_WEBHOOK_SECRET in Supabase.
// Maak je voor de coach-accounts een aparte webhook
// ("Connected accounts"), zet dat geheim dan als STRIPE_CONNECT_WEBHOOK_SECRET.
// Voor het aanbrengen (doorverwijzen) komen daar bij: invoice.paid en charge.refunded.
import { webhookGeldig } from "../_shared/stripe.ts";
import { rpcService } from "../_shared/db.ts";
import { soms, stripeFactuurBetaald, stripeTerugbetaald } from "../_shared/aanbreng.ts";

const GEHEIMEN = [Deno.env.get("STRIPE_WEBHOOK_SECRET"), Deno.env.get("STRIPE_CONNECT_WEBHOOK_SECRET")].filter(Boolean) as string[];

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  if (!GEHEIMEN.length) return new Response("niet ingesteld", { status: 503 });
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");
  let geldig = false;
  for (const g of GEHEIMEN) if (await webhookGeldig(body, sig, g)) geldig = true;
  if (!geldig) return new Response("ongeldig", { status: 400 });

  const ev = JSON.parse(body) as { type: string; data: { object: Record<string, unknown> } };
  const o = ev.data.object;
  try {
    if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") {
      const meta = (o.metadata ?? {}) as { soort?: string; id?: string };
      if (o.payment_status === "paid" && (meta.soort === "les" || meta.soort === "pakket") && meta.id) {
        await rpcService("coach_betaling_ontvangen", {
          p_soort: meta.soort, p_id: meta.id, p_checkout: o.id, p_payment_intent: o.payment_intent,
        });
      }
    } else if (ev.type === "invoice.paid") {
      await stripeFactuurBetaald(o); // aanbrengen: betaling van een aangebracht gezin vastleggen
      await soms();
    } else if (ev.type === "charge.refunded") {
      await stripeTerugbetaald(o);
    } else if (ev.type === "account.updated") {
      await rpcService("coach_stripe_status", { p_account: o.id, p_klaar: !!o.payouts_enabled });
    }
  } catch (e) {
    return new Response((e as Error).message, { status: 500 }); // Stripe probeert het later opnieuw
  }
  return new Response("ok");
});
