// Waar Stripe na betalen (of na het klantportaal / Connect) naartoe terugstuurt.
// Website: terug naar dezelfde website. Android-app: betalen gebeurt in de browser, dus terug via de pagina
// /terug-naar-app op app.nestmundo.com; die opent de app weer op het juiste scherm.
const WEB = (Deno.env.get("ALLOWED_ORIGINS") ?? "https://app.nestmundo.com,https://admin.nestmundo.com,http://localhost:5173").split(",");
const APP = ["https://localhost", "capacitor://localhost"];

/** pad begint met "/" en mag een ?-deel hebben, bijv. "/abonnement?betaald=1". */
export function terugNaar(req: Request, pad: string): string {
  const o = req.headers.get("origin") ?? "";
  if (APP.includes(o)) return `${WEB[0]}/terug-naar-app?naar=${encodeURIComponent(pad)}`;
  return `${WEB.includes(o) && !o.includes("admin.") ? o : WEB[0]}${pad}`;
}
