// Viertal: online spellen voor 2 tot 4 kinderen met één gezamenlijke wachtruimte (eerst het kaartspel Kleurenstapel).
// De spelregels staan in supabase/functions/_shared/viertal (dezelfde code als op de server).
// Zetten gaan via de serverfunctie `viertal`; de lijst met kamers via de database-functie viertal_mijn_kamers.
import { useCallback, useEffect, useRef, useState } from "react";
import { functionsUrl, publishableKey, supabase } from "./supabase";
import type { Bot, ViertalSpelId } from "../../supabase/functions/_shared/viertal/index.ts";
import { verversInBeeld } from "./verversen";
import { heeftTekst, ui, uiv } from "./taalpakket";
import { bijnaamTekst, type Bijnaam } from "./samen";

export type { ViertalSpelId } from "../../supabase/functions/_shared/viertal/index.ts";

export interface ViertalKamer {
  id: string; spel: ViertalSpelId; groep: string; gastheer: string; status: "wachten" | "bezig" | "klaar" | "gestopt" | "verlopen";
  aanvullen: boolean; versie: number; updated_at: string; deel_token?: string | null;
}
export interface ViertalSpeler extends Bijnaam {
  member_id: string; plek: number; stoel: number | null; status: "uitgenodigd" | "binnen" | "geweigerd" | "weg";
  naam: string | null; avatar: string | null; groep: string | null;
}
export interface ViertalAntwoord {
  kamer: ViertalKamer; spelers: ViertalSpeler[]; stoel: number | null; zicht: unknown; uitslag: number[][] | null; wacht: number[];
  deelnemers: { member: string | null; bot: Bot | null }[] | null;
}

function viertalFout(j: { error?: string; code?: string; n?: number }): string {
  if (j.code && heeftTekst("nl", `ui.lib.samen.fout.${j.code}`)) return uiv(`ui.lib.samen.fout.${j.code}`, { n: j.n ?? "" });
  if (!j.error || ["server", "bad_request", "method"].includes(j.error)) return ui("ui.lib.samen.dat_lukte_niet_probeer_het");
  return j.error;
}

export async function viertalActie(body: Record<string, unknown>): Promise<ViertalAntwoord> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const r = await fetch(`${functionsUrl}/viertal`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: publishableKey, Authorization: `Bearer ${token ?? publishableKey}` },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(viertalFout(j)), { status: r.status });
  return j as ViertalAntwoord;
}

// Naam van een medespeler zoals dit kind die kent: eigen naam of de naam die de ouders gaven, anders de speelnaam.
export const spelerNaam = (s: ViertalSpeler, taal: string) => s.naam ?? bijnaamTekst(s, taal);

export interface KamerRij extends Record<string, unknown> {
  id: string; spel: ViertalSpelId; status: ViertalKamer["status"]; mijn_status: "uitgenodigd" | "binnen"; ik_gastheer: boolean;
  gastheer_naam: string | null; gastheer_a: string | null; gastheer_b: string | null; gastheer_nummer: number | null; updated_at: string;
}
export const gastheerNaam = (k: KamerRij, taal: string) =>
  k.gastheer_naam ?? bijnaamTekst({ bijnaam_a: k.gastheer_a, bijnaam_b: k.gastheer_b, nummer: k.gastheer_nummer }, taal);

// Uitnodigingen en lopende spellen van dit kind, live bijgewerkt.
export function useViertalKamers(memberId: string | undefined, actief = true) {
  const [kamers, setKamers] = useState<KamerRij[] | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const laad = useCallback(async () => {
    if (!memberId) return;
    const { data, error } = await supabase.rpc("viertal_mijn_kamers", { p_member: memberId });
    if (!error) setKamers((data as KamerRij[]) ?? []);
  }, [memberId]);
  useEffect(() => {
    if (!memberId || !actief) return;
    laad();
    const wijziging = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(laad, 250); };
    const kanaal = supabase.channel(`viertal-${memberId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "viertal_spelers", filter: `member_id=eq.${memberId}` }, wijziging)
      .subscribe();
    const stop = verversInBeeld(laad, 60_000);
    return () => { supabase.removeChannel(kanaal); stop(); window.clearTimeout(timer.current); };
  }, [memberId, actief, laad]);
  return { kamers, laad };
}

// Live één kamer volgen (wachtruimte en spel).
export function useViertalKamer(kamerId: string | null, ik: string | undefined) {
  const [data, setData] = useState<ViertalAntwoord | null>(null);
  const [fout, setFout] = useState("");
  const versie = useRef(-1);
  const laad = useCallback(async () => {
    if (!kamerId || !ik) return;
    try {
      const a = await viertalActie({ actie: "bekijk", ik, kamer: kamerId });
      versie.current = a.kamer.versie;
      setData(a); setFout("");
    } catch (e) { setFout((e as Error).message); }
  }, [kamerId, ik]);
  useEffect(() => {
    if (!kamerId || !ik) return;
    laad();
    const kanaal = supabase.channel(`viertal-kamer-${kamerId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "viertal_kamers", filter: `id=eq.${kamerId}` }, (m) => {
        const v = (m.new as { versie?: number }).versie ?? 0;
        if (v > versie.current) laad();
      })
      .subscribe();
    const stop = verversInBeeld(laad, 10_000);
    return () => { supabase.removeChannel(kanaal); stop(); };
  }, [kamerId, ik, laad]);
  const doe = useCallback(async (body: Record<string, unknown>) => {
    if (!kamerId || !ik) return;
    try {
      const a = await viertalActie({ ...body, ik, kamer: kamerId });
      versie.current = a.kamer.versie;
      setData(a); setFout("");
    } catch (e) {
      setFout((e as { status?: number }).status === 409 ? "" : (e as Error).message);
      laad();
    }
  }, [kamerId, ik, laad]);
  return { data, fout, doe, laad };
}

// ---------------------------------------------------------------
// Op tv: de tv is niet ingelogd. Hij krijgt een code van 6 cijfers (die vul je in bij "Op tv zetten") en een geheime
// sleutel waarmee hij om de anderhalve seconde kijkt wat er op het speelveld ligt. Nooit iemands kaarten.
// ---------------------------------------------------------------
export async function tvActie(body: Record<string, unknown>): Promise<ViertalAntwoord & { code?: string; deel_token?: string | null }> {
  const r = await fetch(`${functionsUrl}/viertal`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: publishableKey },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(viertalFout(j)), { status: r.status });
  return j;
}

// Link voor de QR-code: wie hem scant (en is ingelogd) doet mee.
export const meedoenLink = (kamer: { id: string; deel_token?: string | null }, origin: string) =>
  kamer.deel_token ? `${origin}/doe-mee/${kamer.id}/${kamer.deel_token}` : null;
