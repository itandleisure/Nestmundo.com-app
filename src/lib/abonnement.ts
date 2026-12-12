// Abonnement van het gezin (NestMundo Pro), betalen in de Android-app via Google Play met RevenueCat ertussen.
// Privacy: RevenueCat kent het gezin alleen als een willekeurig gezins-id. Geen naam, geen e-mail, geen advertentie-id.
// De server hoort het van RevenueCat (serverfunctie revenuecat-webhook) en bewaart de stand in `gezin_abonnement`.
import { Capacitor } from "@capacitor/core";
import { Purchases, type CustomerInfo, type PurchasesPackage } from "@revenuecat/purchases-capacitor";
import { supabase } from "./supabase";

// Openbare SDK-sleutel van de Android-app in RevenueCat (begint met goog_). Deze sleutel mag in de app staan.
const ANDROID_SLEUTEL: string = import.meta.env.VITE_REVENUECAT_ANDROID_KEY ?? "";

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

/** Koop een pakket. Geeft null terug als de ouder zelf annuleerde. */
export async function koop(gezin: string, p: Pakket): Promise<Stand | null> {
  await klaar(gezin);
  try {
    const { customerInfo } = await Purchases.purchasePackage({ aPackage: p });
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
