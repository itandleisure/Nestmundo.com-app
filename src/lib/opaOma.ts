import { geluid } from "./geluid";
// Opa en oma: bellen met de kleinkinderen (met een spelletje erbij), zien wat ze leren en iets geven.
// Alles gaat via de serverfunctie `opa-oma`. Opa/oma met een link (zonder account) sturen hun link mee,
// een ingelogd kind of opa/oma met een account het eigen gezinslid-id.
import { useCallback, useEffect, useRef, useState } from "react";
import { functionsUrl, publishableKey, supabase } from "./supabase";
import { LEARN_SUBJECTS } from "./sections";
import type { BelSpelId as SamenSpelId, Speler } from "../../supabase/functions/_shared/samen/index.ts";
import { ui } from "./taalpakket";

export interface Contact { id: string; naam: string; avatar: string; bellen: boolean; leren: boolean }
export interface Tegoed { gebruikt: number; max: number; over: number }
export interface SpelInfo { spel: SamenSpelId; groep: string; status: "bezig" | "klaar" | "gestopt"; beurt: Speler; winnaar: Speler | null; versie: number; staat: unknown }
export interface Gesprek {
  id: string; status: "belt" | "bezig" | "klaar" | "gemist" | "geweigerd"; ik_belde: boolean; ik: Speler;
  ander: { id: string; naam: string; avatar: string }; alleen_geluid: boolean; tegoed: Tegoed;
  spel: SamenSpelId | null; versie: number; groep: string; spel_info?: SpelInfo | null;
}
export interface Overzicht { ik: { id: string; naam: string; avatar: string; rol: "child" | "grandparent" }; contacten: Contact[]; gesprek: Gesprek | null }
export interface Kleinkind {
  id: string; naam: string; avatar: string; groep: string | null; bellen: boolean; leren: boolean;
  vakken: { vak: string; rondjes: number; goed: number }[] | null; stickers: number | null; vandaag: number | null;
  speeltijd_max: number | null; speeltijd_gegeven: number | null;
  mijn_groeten: { soort: Groet; minuten: number | null; gezien: boolean }[] | null;
}
export type Groet = "duim" | "hart" | "ster" | "knuffel" | "speeltijd" | "sticker";
export const GROETEN: { id: Exclude<Groet, "speeltijd" | "sticker">; teken: string; naam: string }[] = [
  { id: "duim", teken: "👍", naam: ui("ui.lib.opaoma.duimpje") }, { id: "hart", teken: "❤️", naam: ui("ui.lib.opaoma.hartje") },
  { id: "ster", teken: "⭐", naam: ui("ui.lib.opaoma.ster") }, { id: "knuffel", teken: "🤗", naam: ui("ui.lib.opaoma.knuffel") },
];
export const groetTeken = (s: Groet) => (s === "speeltijd" ? "⏰" : s === "sticker" ? "🏅" : GROETEN.find((g) => g.id === s)?.teken ?? "💛");

// Wie ben ik: opa/oma met een link, of een ingelogd gezinslid.
export type Wie = { token: string } | { ik: string };

export async function opaOma<T>(wie: Wie, body: Record<string, unknown>): Promise<T> {
  let auth = publishableKey;
  if ("ik" in wie) {
    const { data } = await supabase.auth.getSession();
    auth = data.session?.access_token ?? publishableKey;
  }
  const r = await fetch(`${functionsUrl}/opa-oma`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: publishableKey, Authorization: `Bearer ${auth}` },
    body: JSON.stringify({ ...wie, ...body }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? ui("ui.lib.opaoma.dat_lukte_niet_is_er")), { status: r.status });
  return j as T;
}

// Overzicht ophalen en om de paar seconden opnieuw (zodat je hoort dat iemand belt).
// Een ingelogd gezinslid haalt het rechtstreeks uit de database (goedkoper), opa/oma met een link via de serverfunctie.
export function useOverzicht(wie: Wie | null, elke = 8000) {
  const [data, setData] = useState<Overzicht | null>(null);
  const [fout, setFout] = useState("");
  const sleutel = wie ? ("token" in wie ? wie.token : wie.ik) : "";
  const laad = useCallback(async () => {
    if (!wie) return;
    try {
      if ("ik" in wie) {
        const { data: d, error } = await supabase.rpc("oo_mijn_overzicht", { p_member_id: wie.ik });
        if (error) throw error;
        setData(d as Overzicht);
      } else setData(await opaOma<Overzicht>(wie, { actie: "overzicht" }));
      setFout("");
    } catch (e) { setFout((e as Error).message); }
  }, [sleutel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!wie) return;
    laad();
    const t = window.setInterval(() => { if (document.visibilityState === "visible") laad(); }, elke);
    const zicht = () => { if (document.visibilityState === "visible") laad(); };
    document.addEventListener("visibilitychange", zicht);
    return () => { window.clearInterval(t); document.removeEventListener("visibilitychange", zicht); };
  }, [laad, elke]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, fout, laad, setData };
}

// Een vrolijk belletje (met code gemaakt, geen geluidsbestand) zolang er iemand belt.
export function useBelgeluid(aan: boolean) {
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => {
    if (!aan) return;
    const speel = () => {
      try {
        ctx.current = geluid();
        const c = ctx.current;
        [0, 0.18, 0.36].forEach((t, i) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = "sine"; o.frequency.value = [660, 880, 990][i];
          g.gain.setValueAtTime(0.0001, c.currentTime + t);
          g.gain.exponentialRampToValueAtTime(0.25, c.currentTime + t + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + 0.16);
          o.connect(g).connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.2);
        });
      } catch { /* geen geluid mogelijk */ }
    };
    speel();
    const t = window.setInterval(speel, 2200);
    return () => window.clearInterval(t);
  }, [aan]);
}

// Vaknaam voor opa en oma ("topografie-8-9" -> "🗺️ Topografie").
export function vakNaam(vak: string): string {
  const basis = vak.split("-")[0];
  return LEARN_SUBJECTS.find((s) => s.id === basis)?.label ?? basis.charAt(0).toUpperCase() + basis.slice(1);
}

export const uren = (sec: number) => {
  const m = Math.round(sec / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} uur${m % 60 ? ` ${m % 60} min` : ""}`;
};
