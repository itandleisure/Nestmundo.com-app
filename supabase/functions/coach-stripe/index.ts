// Betalen en uitbetalen voor de taalcoaches (Stripe Connect).
// Acties (POST { actie, ... }):
//   koppel        coach: Stripe-account voor uitbetalingen aanmaken/afmaken, geeft een link naar Stripe terug
//   status        coach: controleert of uitbetalen klaarstaat (na terugkomst van Stripe)
//   betaal_les    ouder: betaalpagina voor een geboekte losse les ({ les_id, akkoord })
//   koop_pakket   ouder: betaalpagina voor 10 lessen ({ family_id, coach_id, leerling_id, akkoord })
//                 akkoord = true: de ouder wil dat de lessen binnen de bedenktijd van 14 dagen beginnen.
//                 Stripe kiest de betaalmethoden (o.a. iDEAL, Bizum, kaart) volgens het Stripe-dashboard en maakt een factuur.
//   verwerk       coach, ouder of beheerder: uitbetalen van gegeven lessen, terugbetalen van geannuleerde lessen
//                 en van herroepen pakketten
// Het geld komt eerst bij NestMundo binnen; pas na het lesverslag gaat het deel van de coach naar de coach.
// De database bepaalt steeds wat de gebruiker mag; deze functie praat alleen met Stripe.
import { corsHeaders, json } from "../_shared/cors.ts";
import { STRIPE_KEY, stripe } from "../_shared/stripe.ts";
import { gebruikerId, rpcAlsGebruiker, rpcService } from "../_shared/db.ts";

const ALLOWED = (Deno.env.get("ALLOWED_ORIGINS") ?? "https://app.nestmundo.com,https://admin.nestmundo.com,http://localhost:5173").split(",");
const app = (req: Request) => {
  const o = req.headers.get("origin") ?? "";
  return ALLOWED.includes(o) && !o.includes("admin.") ? o : ALLOWED[0];
};
const euro = (c: number) => `€ ${(c / 100).toFixed(2).replace(".", ",")}`;

const BEDRIJF = Deno.env.get("FACTUUR_BEDRIJF") ?? "Fransieee B.V.";

async function checkout(req: Request, opt: { soort: "les" | "pakket"; id: string; bedrag: number; naam: string; terug: string }) {
  await rpcService("bewaar_bedenktijd_akkoord", { p_soort: opt.soort, p_id: opt.id });
  const s = await stripe<{ id: string; url: string }>("checkout/sessions", {
    mode: "payment",
    locale: "nl",
    line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: opt.bedrag, product_data: { name: opt.naam } } }],
    success_url: `${app(req)}${opt.terug}?betaald=1`,
    cancel_url: `${app(req)}${opt.terug}`,
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    metadata: { soort: opt.soort, id: opt.id },
    payment_intent_data: { transfer_group: opt.id, metadata: { soort: opt.soort, id: opt.id } },
    // Nette factuur (pdf) per betaling, ook per e-mail van Stripe.
    invoice_creation: {
      enabled: true,
      invoice_data: {
        description: opt.naam,
        footer: `${BEDRIJF} (NestMundo) bemiddelt; de les wordt gegeven door een zelfstandige taalcoach. ` +
          "Je gaf akkoord dat de lessen binnen de bedenktijd van 14 dagen mogen beginnen.",
        metadata: { soort: opt.soort, id: opt.id },
      },
    },
  });
  await rpcService("bewaar_checkout", { p_soort: opt.soort, p_id: opt.id, p_checkout: s.id });
  return s.url;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  if (!STRIPE_KEY) return json(req, { error: "Betalen is nog niet ingesteld." }, 503);
  const body = await req.json().catch(() => ({})) as Record<string, string>;
  if (["betaal_les", "koop_pakket"].includes(body.actie) && (body as Record<string, unknown>).akkoord !== true) {
    return json(req, { error: "Vink eerst aan dat de lessen binnen 14 dagen mogen beginnen." }, 400);
  }

  try {
    switch (body.actie) {
      case "koppel":
      case "status": {
        const uid = await gebruikerId(req);
        if (!uid) return json(req, { error: "Log eerst in" }, 401);
        const info = (await rpcService<{ coach_id: string; voornaam: string; land: string; stripe_account_id: string | null }[]>(
          "coach_stripe_info", { p_user_id: uid }))[0];
        if (!info) return json(req, { error: "Alleen voor coaches" }, 403);
        let account = info.stripe_account_id;
        if (body.actie === "status") {
          if (!account) return json(req, { klaar: false });
          const a = await stripe<{ payouts_enabled: boolean }>(`accounts/${account}`, {}, { methode: "GET" });
          await rpcService("coach_stripe_status", { p_account: account, p_klaar: !!a.payouts_enabled });
          return json(req, { klaar: !!a.payouts_enabled });
        }
        if (!account) {
          const a = await stripe<{ id: string }>("accounts", {
            type: "express",
            country: info.land === "NL" ? "NL" : "ES",
            capabilities: { transfers: { requested: true } },
            business_profile: { product_description: "Taallessen via NestMundo" },
            metadata: { coach_id: info.coach_id },
          }, { idempotency: `account-${info.coach_id}` });
          await rpcService("bewaar_coach_stripe", { p_coach_id: info.coach_id, p_account: a.id });
          account = a.id;
        }
        const link = await stripe<{ url: string }>("account_links", {
          account, type: "account_onboarding",
          refresh_url: `${app(req)}/coach?stripe=opnieuw`, return_url: `${app(req)}/coach?stripe=klaar`,
        });
        return json(req, { url: link.url });
      }

      case "betaal_les": {
        const les = (await rpcAlsGebruiker<{ les_id: string; prijs_cent: number; coach_voornaam: string; start_at: string; duur_min: number }[]>(
          req, "coachles_te_betalen", { p_les_id: body.les_id }))[0];
        if (!les) return json(req, { error: "Les niet gevonden" }, 404);
        const dag = new Date(les.start_at).toLocaleString("nl-NL", { timeZone: "Europe/Madrid", dateStyle: "medium", timeStyle: "short" });
        const url = await checkout(req, {
          soort: "les", id: les.les_id, bedrag: les.prijs_cent,
          naam: `Les van ${les.duur_min} minuten met ${les.coach_voornaam} (${dag})`, terug: "/taalcoaches/lessen",
        });
        return json(req, { url });
      }

      case "koop_pakket": {
        const p = (await rpcAlsGebruiker<{ pakket_id: string; lessen: number; prijs_per_les_cent: number; totaal_cent: number; coach_voornaam: string }[]>(
          req, "maak_coachpakket", { p_family_id: body.family_id, p_coach_id: body.coach_id, p_leerling_id: body.leerling_id }))[0];
        const url = await checkout(req, {
          soort: "pakket", id: p.pakket_id, bedrag: p.totaal_cent,
          naam: `${p.lessen} lessen met ${p.coach_voornaam} (${euro(p.prijs_per_les_cent)} per les)`, terug: "/taalcoaches",
        });
        return json(req, { url });
      }

      case "verwerk": {
        const lijst = await rpcAlsGebruiker<{ les_id: string; actie: string; bedrag_cent: number; stripe_account_id: string | null; payment_intent: string | null }[]>(
          req, "coach_geld_te_verwerken", {});
        let gelukt = 0; const fouten: string[] = [];
        for (const x of lijst) {
          try {
            if (x.actie === "uitbetalen" && x.stripe_account_id && x.bedrag_cent > 0) {
              const t = await stripe<{ id: string }>("transfers", {
                amount: x.bedrag_cent, currency: "eur", destination: x.stripe_account_id, transfer_group: x.les_id,
                metadata: { les_id: x.les_id },
              }, { idempotency: `uit-${x.les_id}` });
              await rpcService("bewaar_coach_geld", { p_les_id: x.les_id, p_actie: "uitbetalen", p_stripe_id: t.id });
              gelukt++;
            } else if (x.actie === "pakket_terug" && x.payment_intent && x.bedrag_cent > 0) {
              const r = await stripe<{ id: string }>("refunds", {
                payment_intent: x.payment_intent, amount: x.bedrag_cent, metadata: { pakket_id: x.les_id },
              }, { idempotency: `pakket-terug-${x.les_id}` });
              await rpcService("bewaar_coach_geld", { p_les_id: x.les_id, p_actie: "pakket_terug", p_stripe_id: r.id });
              gelukt++;
            } else if (x.actie === "terugbetalen" && x.payment_intent) {
              const r = await stripe<{ id: string }>("refunds", { payment_intent: x.payment_intent, metadata: { les_id: x.les_id } },
                { idempotency: `terug-${x.les_id}` });
              await rpcService("bewaar_coach_geld", { p_les_id: x.les_id, p_actie: "terugbetalen", p_stripe_id: r.id });
              gelukt++;
            }
          } catch (e) {
            fouten.push(`${x.actie} ${x.les_id.slice(0, 8)}: ${(e as Error).message}`);
          }
        }
        return json(req, { gelukt, open: fouten.length, fouten });
      }
    }
    return json(req, { error: "Onbekende actie" }, 400);
  } catch (e) {
    return json(req, { error: (e as Error).message }, 400);
  }
});
