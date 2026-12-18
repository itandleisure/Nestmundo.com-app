// Toegestane websites die deze functies mogen aanroepen.
const ALLOWED = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://app.nestmundo.com,https://admin.nestmundo.com,http://localhost:5173").split(",")
  // De Nestmundo-app op Android (en later iOS) draait de webapp vanaf deze adressen. Altijd toestaan,
  // ook als ALLOWED_ORIGINS is ingesteld: anders blokkeert de app elke aanroep (bijv. kind inloggen).
  .concat(["https://localhost", "capacitor://localhost"]);

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED.includes(origin) ? origin : ALLOWED[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}
