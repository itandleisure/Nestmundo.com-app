// Database-aanroepen vanuit serverfuncties: namens de gebruiker (de database controleert de rechten)
// of met de service-sleutel (alleen voor functies die gebruikers zelf niet mogen aanroepen).
const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

export async function rpcAlsGebruiker<T = unknown>(req: Request, fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      apikey: req.headers.get("apikey") ?? "",
      Authorization: req.headers.get("authorization") ?? "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error((data as { message?: string })?.message ?? "geen_toegang");
  return data as T;
}

export async function rpcService<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const headers: Record<string, string> = { apikey: SERVICE, "Content-Type": "application/json" };
  if (SERVICE.startsWith("eyJ")) headers.Authorization = `Bearer ${SERVICE}`;
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers, body: JSON.stringify(args) });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error((data as { message?: string })?.message ?? `rpc_${fn}_mislukt`);
  return data as T;
}

// Wie is de ingelogde gebruiker (uit het token, gecontroleerd door Supabase Auth)?
export async function gebruikerId(req: Request): Promise<string | null> {
  const r = await fetch(`${URL_}/auth/v1/user`, {
    headers: { apikey: req.headers.get("apikey") ?? SERVICE, Authorization: req.headers.get("authorization") ?? "" },
  });
  if (!r.ok) return null;
  return ((await r.json()) as { id?: string }).id ?? null;
}
