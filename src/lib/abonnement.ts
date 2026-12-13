// Abonnement van het gezin (NestMundo Pro), betalen in de Android-app via Google Play met RevenueCat ertussen.
// Privacy: RevenueCat kent het gezin alleen als een willekeurig gezins-id. Geen naam, geen e-mail, geen advertentie-id.
// De server hoort het van RevenueCat (serverfunctie revenuecat-webhook) en bewaart de stand in `gezin_abonnement`.
import { Capacitor } from "@capacitor/core";
import { Purchases, type CustomerInfo, type PurchasesPackage } from "@revenuecat/purchases-capacitor";
import { supabase } from "./supabase";

// Openbare SDK-sleutel van de Android-app in RevenueCat (begint met goog_). Deze sleutel mag in de app staan.
const ANDROID_SLEUTEL: string = import.meta.env.VITE_REVENUECAT_ANDROID_KEY ?? "goog_dHKZqzHVWdpTmTvlZHVqXevTiGH";

/** Kan dit toestel betalen in de app? Alleen in de Android-app, en alleen als de sleutel er is. */
export const androidApp = () => Capacitor.getPlatform() === "android";
export const kopenMogelijk = () => androidApp() && ANDROID_SLEUTEL.startsWith("goog_");

let klaarVoor: string | null = null;
async function klaar(gezin: string) {
  if (klaarVoor === gezin) return;
  const { isConfigured } = await Purchases.isConfigured();
  if (!isConfigured) await Purchases.configure({ apiKey: ANDROID_SLEUTEL, appUserID: gezin });
  else await Purchases.logIn({ appUserID: gezin });
  klaarVoor = gezin;
}

export interface Stand {
  actief: boolean;
  verlooptOp: string | null;
  verlengt: boolean | null;
  winkel: string | null;
}

function uitWinkel(c: CustomerInfo): Stand {
  const recht = Object.values(c.entitlements.active)[0];
  return recht
    ? { actief: true, verlooptOp: recht.expirationDate, verlengt: recht.willRenew, winkel: recht.store }
    : { actief: false, verlooptOp: null, verlengt: null, winkel: null };
}

/** De stand zoals de server hem kent (werkt overal, ook op de website). */
export async function standServer(gezin: string): Promise<Stand> {
  const { data } = await supabase.from("gezin_abonnement").select("actief, verloopt_op, verlengt_vanzelf, winkel")
    .eq("family_id", gezin).maybeSingle();
  const loopt = !!data?.actief && (!data.verloopt_op || new Date(data.verloopt_op) > new Date());
  return { actief: loopt, verlooptOp: data?.verloopt_op ?? null, verlengt: data?.verlengt_vanzelf ?? null, winkel: data?.winkel ?? null };
}

/** De stand volgens de winkel (alleen in de app; direct na een aankoop is dit sneller dan de server). */
export async function standWinkel(gezin: string): Promise<Stand> {
  await klaar(gezin);
  return uitWinkel((await Purchases.getCustomerInfo()).customerInfo);
}

export type Pakket = PurchasesPackage;

/** De pakketten die in RevenueCat in het huidige aanbod staan (maand, jaar ...), met de prijs uit Google Play. */
export async function pakketten(gezin: string): Promise<Pakket[]> {
  await klaar(gezin);
  const o = await Purchases.getOfferings();
  return o.current?.availablePackages ?? [];
}

/** Aanbrengen: de aanbieding in Google Play voor gezinnen met een code (Play Console: aanbieding met de tag "aanbreng",
 *  geschiktheid "Door ontwikkelaar bepaald", plus de tag "rc-ignore-offer" zodat RevenueCat hem niet aan iedereen geeft). */
/** Een partner met een eigen korting heeft een eigen aanbieding nodig, met de tag "aanbreng-<centen>" (bijv. aanbreng-1500).
 *  De gewone tag "aanbreng" geldt alleen voor de standaardkorting. */
export const aanbrengOptie = (p: Pakket, centen?: number, standaard?: number) => {
  const opties = p.product.subscriptionOptions ?? [];
  return opties.find((o) => centen !== undefined && o.tags?.includes(`aanbreng-${centen}`))
    ?? (centen === undefined || centen === standaard ? opties.find((o) => o.tags?.includes("aanbreng")) : undefined)
    ?? null;
};

/** Koop een pakket (met de aanbieding voor aangebrachte gezinnen als die er is). Null als de ouder zelf annuleerde. */
export async function koop(gezin: string, p: Pakket, aanbreng?: { centen: number; standaard?: number }): Promise<Stand | null> {
  await klaar(gezin);
  try {
    const optie = aanbreng ? aanbrengOptie(p, aanbreng.centen, aanbreng.standaard) : null;
    const { customerInfo } = optie
      ? await Purchases.purchaseSubscriptionOption({ subscriptionOption: optie })
      : await Purchases.purchasePackage({ aPackage: p });
    return uitWinkel(customerInfo);
  } catch (e) {
    const x = e as { userCancelled?: boolean; code?: string | number; data?: { userCancelled?: boolean } };
    if (x.userCancelled || x.data?.userCancelled || String(x.code) === "1") return null;
    throw e;
  }
}

/** Eerder gekocht met dit Google-account (bijvoorbeeld op een andere telefoon)? Dan komt het abonnement terug. */
export async function herstel(gezin: string): Promise<Stand> {
  await klaar(gezin);
  return uitWinkel((await Purchases.restorePurchases()).customerInfo);
}

/** Opzeggen of wijzigen gaat in Google Play zelf. */
export const BEHEER_URL = "https://play.google.com/store/account/subscriptions?package=com.nestmundo.app";

// ---- Betalen via de website (Stripe). Niet in de Android-app: daar gaat betalen via Google Play. ----
// De serverfunctie `abonnement-stripe` maakt de betaalpagina van Stripe; RevenueCat koppelt het aan het gezin.

export type WebPlan = "jaar" | "maand" | "founder";
export interface WebPrijzen {
  jaar: { bedrag: number; munt: string } | null;
  maand: { bedrag: number; munt: string } | null;
  founder: { bedrag: number; munt: string } | null;
  founder_vrij: number;
  proefdagen: number;
}

async function stripeActie<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("abonnement-stripe", { body });
  if (error) {
    const uitleg = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error((uitleg as { error?: string } | null)?.error ?? error.message);
  }
  return data as T;
}

export const webPrijzen = () => stripeActie<WebPrijzen>({ actie: "prijzen" });

/** Naar de betaalpagina van Stripe. Na betalen komt de ouder terug op /abonnement?betaald=1. */
export async function webAfrekenen(gezin: string, plan: WebPlan, taal: string) {
  const { url } = await stripeActie<{ url: string }>({ actie: "afrekenen", family_id: gezin, plan, taal });
  window.location.href = url;
}

/** Naar het klantportaal van Stripe: betaalwijze, facturen, opzeggen. */
export async function webBeheren(gezin: string) {
  const { url } = await stripeActie<{ url: string }>({ actie: "beheren", family_id: gezin });
  window.location.href = url;
}
