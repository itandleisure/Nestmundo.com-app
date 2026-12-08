// Kleine Stripe-hulp zonder extra pakketten: formulier-codering en controle van webhook-handtekeningen.
// Geheime sleutels in Supabase: STRIPE_SECRET_KEY en STRIPE_WEBHOOK_SECRET.

export const STRIPE_KEY = Deno.env.get("STRIPE_SECRET_KEY");

type Waarde = string | number | boolean | null | undefined | Waarde[] | { [k: string]: Waarde };

function plat(obj: Waarde, prefix: string, uit: URLSearchParams) {
  if (obj === null || obj === undefined) return;
  if (Array.isArray(obj)) obj.forEach((v, i) => plat(v, `${prefix}[${i}]`, uit));
  else if (typeof obj === "object") for (const [k, v] of Object.entries(obj)) plat(v, prefix ? `${prefix}[${k}]` : k, uit);
  else uit.append(prefix, String(obj));
}

export async function stripe<T = Record<string, unknown>>(
  pad: string, params: Record<string, Waarde> = {}, opties: { idempotency?: string; methode?: string } = {},
): Promise<T> {
  if (!STRIPE_KEY) throw new Error("stripe_niet_ingesteld");
  const body = new URLSearchParams();
  plat(params, "", body);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${STRIPE_KEY}`,
    "Content-Type": "application/x-www-form-urlencoded",
  };
  if (opties.idempotency) headers["Idempotency-Key"] = opties.idempotency;
  const methode = opties.methode ?? "POST";
  const r = await fetch(`https://api.stripe.com/v1/${pad}`, methode === "GET" ? { headers } : { method: methode, headers, body });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.error?.message ?? `stripe_${r.status}`);
  return data as T;
}

// Controleert de Stripe-Signature-header (HMAC-SHA256 over "tijd.body"), maximaal 5 minuten oud.
export async function webhookGeldig(body: string, header: string | null, geheim: string): Promise<boolean> {
  if (!header) return false;
  const delen = Object.fromEntries(header.split(",").map((d) => d.split("=", 2)) as [string, string][]);
  const t = delen.t;
  const handtekeningen = header.split(",").filter((d) => d.startsWith("v1=")).map((d) => d.slice(3));
  if (!t || !handtekeningen.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const sleutel = await crypto.subtle.importKey("raw", new TextEncoder().encode(geheim), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", sleutel, new TextEncoder().encode(`${t}.${body}`));
  const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return handtekeningen.some((h) => h.length === hex.length && [...h].every((c, i) => c === hex[i]));
}
