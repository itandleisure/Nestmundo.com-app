import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { bewaarOffline, isNetwerkFout, leesOffline, metLimiet } from "./offline";
import type { Land, Vertrekland } from "./verhuisgids";
import { STANDAARD_ROUTE } from "./verhuisgids";
import type { Antwoord } from "./verhuisverhaal";
import { ui } from "./taalpakket";

// Laden en bewaren van het verhuisverhaal. Het kind ziet het ook zonder internet (laatste stand op het toestel),
// en een hoofdstuk dat zonder internet af is, wordt later alsnog bewaard.

export interface Gids { vertrek: string | null; start: string | null; route: { van: Vertrekland; naar: Land }; open: string[] }

type Rij = { vertrekdatum: string | null; verhaal_start: string | null; van_land: string | null; naar_land: string | null; verhaal_open: string[] | null };
const naarGids = (r: Rij | undefined): Gids => ({
  vertrek: r?.vertrekdatum ?? null,
  start: r?.verhaal_start ?? null,
  route: r?.naar_land ? { van: (r.van_land ?? "anders") as Vertrekland, naar: r.naar_land as Land } : STANDAARD_ROUTE,
  open: r?.verhaal_open ?? [],
});

const CACHE = (id: string) => `nestmundo.verhaal.${id}`;
const WACHT = (id: string) => `nestmundo.verhaal.wacht.${id}`;
const lees = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
const schrijf = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* vol */ } };

async function stuurWachtende(memberId: string) {
  const wacht = lees<Record<string, Antwoord>>(WACHT(memberId)) ?? {};
  for (const [h, a] of Object.entries(wacht)) {
    const { error } = await metLimiet(supabase.rpc("bewaar_verhuishoofdstuk", { p_member_id: memberId, p_hoofdstuk: h, p_antwoord: a }));
    if (error) return;
    delete wacht[h];
    schrijf(WACHT(memberId), wacht);
  }
}

/** De laatst bekende route van het gezin op dit toestel (zonder internet), of null. */
export const routeOpToestel = (memberId: string | undefined) => (memberId ? lees<{ gids: Gids }>(CACHE(memberId))?.gids.route ?? null : null);

// Voor het kind (of een ouder die meekijkt: dan wordt niets bewaard).
export function useVerhaalKind(memberId: string | undefined, preview?: boolean) {
  const [gids, setGids] = useState<Gids | null>(null);
  const [antwoorden, setAntwoorden] = useState<Record<string, Antwoord>>({});
  const [geladen, setGeladen] = useState(false);

  useEffect(() => {
    if (!memberId) return;
    const oud = lees<{ gids: Gids; antwoorden: Record<string, Antwoord> }>(CACHE(memberId));
    if (oud) {
      setGids(oud.gids);
      setAntwoorden({ ...oud.antwoorden, ...(lees<Record<string, Antwoord>>(WACHT(memberId)) ?? {}) });
      setGeladen(true);
    }
    (async () => {
      if (!preview) await stuurWachtende(memberId);
      const { data, error } = await metLimiet(supabase.rpc("verhuisverhaal_kind", { p_member_id: memberId }));
      if (error) { setGeladen(true); return; }
      const r = (data as (Rij & { antwoorden: Record<string, Antwoord> })[] | null)?.[0];
      const g = naarGids(r);
      const a = { ...(r?.antwoorden ?? {}), ...(lees<Record<string, Antwoord>>(WACHT(memberId)) ?? {}) };
      setGids(g); setAntwoorden(a); setGeladen(true);
      if (!preview) schrijf(CACHE(memberId), { gids: g, antwoorden: a });
    })();
  }, [memberId, preview]);

  const bewaar = useCallback(async (hoofdstuk: string, antwoord: Antwoord) => {
    if (!memberId) return;
    const metDatum = { ...antwoord, _klaar: new Date().toISOString() };
    setAntwoorden((a) => {
      const nieuw = { ...a, [hoofdstuk]: metDatum };
      if (!preview && gids) schrijf(CACHE(memberId), { gids, antwoorden: nieuw });
      return nieuw;
    });
    if (preview) return;
    const { _klaar: _, ...zonder } = metDatum;
    const { error } = await metLimiet(supabase.rpc("bewaar_verhuishoofdstuk", { p_member_id: memberId, p_hoofdstuk: hoofdstuk, p_antwoord: zonder }));
    if (error) {
      const wacht = lees<Record<string, Antwoord>>(WACHT(memberId)) ?? {};
      wacht[hoofdstuk] = zonder;
      schrijf(WACHT(memberId), wacht);
    }
  }, [memberId, preview, gids]);

  return { gids, antwoorden, geladen, bewaar };
}

// Voor ouders: het hele gezin. Zonder internet de laatste stand op dit toestel (alleen bekijken).
type GezinBewaard = { gids: Gids; kinderen: Record<string, Record<string, Antwoord>> };
const GEZIN = "verhaal.gezin";
export function useVerhaalGezin(familyId: string | undefined) {
  const oud = familyId ? leesOffline<GezinBewaard>(familyId, GEZIN)?.data ?? null : null;
  const [gids, setGids] = useState<Gids | null>(oud?.gids ?? null);
  const [kinderen, setKinderen] = useState<Record<string, Record<string, Antwoord>>>(oud?.kinderen ?? {});
  const [fout, setFout] = useState<string | null>(null);

  const laad = useCallback(async () => {
    if (!familyId) return;
    const { data, error } = await metLimiet(supabase.rpc("verhuisverhaal_gezin", { p_family_id: familyId }));
    if (error) {
      const b = leesOffline<GezinBewaard>(familyId, GEZIN)?.data;
      if (b && isNetwerkFout(error)) { setGids(b.gids); setKinderen(b.kinderen); setFout(null); return; }
      setFout(ui("ui.lib.verhuisverhaaldata.het_verhuisverhaal_kon_niet_worden")); return;
    }
    const r = (data as (Rij & { kinderen: Record<string, Record<string, Antwoord>> })[] | null)?.[0];
    setFout(null);
    const g = naarGids(r), k = r?.kinderen ?? {};
    setGids(g);
    setKinderen(k);
    bewaarOffline<GezinBewaard>(familyId, GEZIN, { gids: g, kinderen: k });
  }, [familyId]);
  useEffect(() => { laad(); }, [laad]);

  const zetOpen = useCallback(async (hoofdstuk: string, open: boolean) => {
    if (!familyId) return;
    setGids((g) => g && { ...g, open: open ? [...g.open, hoofdstuk] : g.open.filter((x) => x !== hoofdstuk) });
    const { error } = await metLimiet(supabase.rpc("zet_verhaal_open", { p_family_id: familyId, p_hoofdstuk: hoofdstuk, p_open: open }));
    if (error) { setFout(isNetwerkFout(error) ? ui("ui.lib.verhuisverhaaldata.dit_kan_alleen_met_internet") : ui("ui.lib.verhuisverhaaldata.dat_lukte_niet_probeer_het")); laad(); }
  }, [familyId, laad]);

  return { gids, kinderen, fout, zetOpen, laad };
}
