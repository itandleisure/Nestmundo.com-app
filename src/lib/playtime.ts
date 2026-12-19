import { useCallback, useEffect, useRef, useState } from "react";
import { supabase, type PlaytimeStatus } from "./supabase";
import { getPreviewId, isSelfPlay } from "./session";
import { isNetwerkFout, metLimiet } from "./offline";
import { getDevice } from "./device";

// Bij "Zelf spelen" (ouder speelt zelf) is er geen speeltijdgrens en wordt niets opgeslagen.
const DAY = 24 * 3600;
const free = { enabled: true, daily_limit_minutes: null, used_seconds: 0, remaining_seconds: DAY };
export const freeStatus = (): PlaytimeStatus => ({
  day: "", base_minutes: 0, earned_minutes: 0, max_earn_minutes: 0, bonus_minutes: 0, total_minutes: 0,
  used_seconds: 0, remaining_seconds: null as unknown as number, youtube_kids_mode: true,
  sections: { games: free, videos: free, learn: free },
});

// ---------------------------------------------------------------
// Speeltijd zonder internet
// De laatst bekende speeltijd van het kind staat op dit toestel. Zonder internet tellen we daarvan af,
// en bewaren we de gespeelde seconden. Zodra er weer internet is, gaan die naar de server.
// Alleen getallen (seconden per onderdeel), niets anders.
// ---------------------------------------------------------------
type Onderdeel = "games" | "videos";
type Bewaard = { dag: string; status: PlaytimeStatus };
// Welk spel of kanaal (en bij filmpjes de titel), zodat ouders in het overzicht zien waar de tijd heen ging.
export type Waarmee = { wat?: string | null; titel?: string | null };
type Stuk = { s: Onderdeel; wat: string | null; titel: string | null; sec: number };
type Open = { dag: string; games: number; videos: number; stukken?: Stuk[] };
const statusKey = (memberId: string) => `nm.speeltijd.status.${memberId}`;
const openKey = (memberId: string) => `nm.speeltijd.open.${memberId}`;
const vandaag = () => new Date().toLocaleDateString("sv-SE");   // jjjj-mm-dd, tijd van dit toestel

function lees<T>(k: string): T | null {
  try { return JSON.parse(localStorage.getItem(k) || "null") as T | null; } catch { return null; }
}
function bewaarStatus(memberId: string, st: PlaytimeStatus) {
  try { localStorage.setItem(statusKey(memberId), JSON.stringify({ dag: vandaag(), status: st })); } catch { /* vol */ }
}
function openVoor(memberId: string): Open {
  const o = lees<Open>(openKey(memberId));
  return o && o.dag === vandaag() ? o : { dag: vandaag(), games: 0, videos: 0 };
}
function zetOpen(memberId: string, o: Open) {
  try {
    if (o.games > 0 || o.videos > 0) localStorage.setItem(openKey(memberId), JSON.stringify(o));
    else localStorage.removeItem(openKey(memberId));
  } catch { /* vol */ }
}
function telOffline(memberId: string, section: Onderdeel, secs: number, w: Waarmee = {}) {
  if (secs <= 0 || getPreviewId()) return;   // meekijken als ouder verbruikt geen speeltijd
  const o = openVoor(memberId);
  o[section] += secs;
  const wat = w.wat ?? null, titel = w.titel ?? null;
  if (wat) {
    const stukken = o.stukken ?? [];
    const x = stukken.find((k) => k.s === section && k.wat === wat && k.titel === titel);
    if (x) x.sec += secs; else stukken.push({ s: section, wat, titel, sec: secs });
    o.stukken = stukken.slice(-40);   // niet eindeloos groeien
  }
  zetOpen(memberId, o);
}

// Extra minuten die een ouder zonder internet gaf (met de ouderpincode op deze tablet). Ze tellen meteen mee
// en gaan naar de server zodra er internet is. Alleen van vandaag; een voorbije dag vervalt.
type Extra = { id: string; dag: string; minuten: number };
const extraKey = (memberId: string) => `nm.speeltijd.extra.${memberId}`;
function extraVoor(memberId: string): Extra[] {
  return (lees<Extra[]>(extraKey(memberId)) ?? []).filter((x) => x.dag === vandaag());
}
function zetExtra(memberId: string, lijst: Extra[]) {
  try {
    if (lijst.length) localStorage.setItem(extraKey(memberId), JSON.stringify(lijst));
    else localStorage.removeItem(extraKey(memberId));
  } catch { /* vol */ }
}
/** Extra minuten bewaren die zonder internet zijn gegeven. */
export function bewaarExtraOffline(memberId: string, id: string, minuten: number) {
  zetExtra(memberId, [...extraVoor(memberId), { id, dag: vandaag(), minuten }]);
}
/** Laat elke open speeltijdklok de stand opnieuw ophalen (bijv. na extra minuten). */
export const SPEELTIJD_GEWIJZIGD = "nm-speeltijd-gewijzigd";
export const meldSpeeltijdGewijzigd = () => window.dispatchEvent(new Event(SPEELTIJD_GEWIJZIGD));

async function stuurExtra(memberId: string) {
  const device = getDevice();
  const lijst = extraVoor(memberId);
  if (!device || !lijst.length) { zetExtra(memberId, lijst); return; }
  const over: Extra[] = [];
  for (const x of lijst) {
    const { data, error } = await metLimiet(supabase.rpc("device_offline_bonus", {
      p_device_token: device.token, p_member_id: memberId, p_client_id: x.id, p_day: x.dag, p_minutes: x.minuten,
    }));
    // Netwerkfout: later nog eens. Geweigerd door de server (andere dag, grens bereikt): laten vallen.
    if (error) over.push(x);
    else if (!(data as { ok?: boolean } | null)?.ok) console.warn("extra minuten", data);
  }
  zetExtra(memberId, over);
}

// Wat we zonder internet aannemen: de laatst bekende stand, min wat er sindsdien offline is gespeeld.
// Een nieuwe dag zonder internet: alleen de vaste speeltijd per dag (verdiende minuten komen later).
// Nooit eerder online gezien: geen speeltijd, want dan weten we niet wat mag.
function offlineStatus(memberId: string): PlaytimeStatus | null {
  const b = lees<Bewaard>(statusKey(memberId));
  if (!b?.status) return null;
  const o = openVoor(memberId);
  const st: PlaytimeStatus = JSON.parse(JSON.stringify(b.status));
  if (b.dag !== vandaag()) {
    const basis = st.base_minutes * 60;
    st.earned_minutes = 0; st.bonus_minutes = 0; st.total_minutes = st.base_minutes;
    st.used_seconds = 0; st.remaining_seconds = basis;
    for (const s of ["games", "videos"] as const) {
      const x = st.sections[s];
      if (!x) continue;
      x.used_seconds = 0;
      x.remaining_seconds = x.daily_limit_minutes == null ? basis : Math.min(basis, x.daily_limit_minutes * 60);
    }
  }
  const extra = extraVoor(memberId).reduce((a, x) => a + x.minuten, 0);
  if (extra > 0) {
    st.bonus_minutes += extra; st.total_minutes += extra;
    if (st.remaining_seconds != null) st.remaining_seconds += extra * 60;
    for (const s of ["games", "videos"] as const) {
      const x = st.sections[s];
      if (x && x.enabled !== false && x.remaining_seconds != null) {
        // Extra minuten tellen voor spelletjes en filmpjes samen, ook boven het eigen maximum van een onderdeel (zoals op de server).
        x.remaining_seconds = Math.min(x.remaining_seconds + extra * 60, st.remaining_seconds ?? Infinity);
      }
    }
  }
  const samen = o.games + o.videos;
  st.used_seconds += samen;
  if (st.remaining_seconds != null) st.remaining_seconds = Math.max(st.remaining_seconds - samen, 0);
  for (const s of ["games", "videos"] as const) {
    const x = st.sections[s];
    if (!x) continue;
    x.used_seconds += o[s];
    x.remaining_seconds = Math.max(Math.min((x.remaining_seconds ?? DAY) - o[s], st.remaining_seconds ?? DAY), 0);
  }
  return st;
}
const geenTijd = (): PlaytimeStatus => {
  const op = { enabled: true, daily_limit_minutes: 0, used_seconds: 0, remaining_seconds: 0 };
  return { ...freeStatus(), remaining_seconds: 0, sections: { games: op, videos: op, learn: { ...op, remaining_seconds: DAY } } };
};

// Offline gespeelde tijd van vandaag naar de server sturen (de server neemt maximaal 5 minuten per keer aan).
// Tijd van een eerdere dag laten we vallen: die dag is voorbij.
const bezig = new Set<string>();
export async function stuurOfflineSpeeltijd(memberId: string): Promise<void> {
  if (!navigator.onLine || bezig.has(memberId) || isSelfPlay() || getPreviewId()) return;
  await stuurExtra(memberId);
  const o = openVoor(memberId);
  if (!o.games && !o.videos) { zetOpen(memberId, o); return; }
  bezig.add(memberId);
  zetOpen(memberId, { dag: o.dag, games: 0, videos: 0 });
  // Eerst de stukken waarvan we weten welk spel of kanaal het was, daarna de rest.
  const rij: Stuk[] = [];
  for (const s of ["games", "videos"] as const) {
    let rest = o[s];
    for (const k of o.stukken ?? []) {
      if (k.s !== s || rest <= 0) continue;
      const sec = Math.min(k.sec, rest);
      rij.push({ ...k, sec }); rest -= sec;
    }
    if (rest > 0) rij.push({ s, wat: null, titel: null, sec: rest });
  }
  try {
    for (let i = 0; i < rij.length; i++) {
      const k = rij[i];
      let fout = false;
      while (k.sec > 0) {
        const stuk = Math.min(k.sec, 300);
        const { data, error } = await gebruikSpeeltijd(memberId, k.s, stuk, k.wat, k.titel);
        if (error) {
          // Bewaren voor later (bijv. nog geen internet, of de inlog wordt net vernieuwd).
          // Alleen als de server het echt weigert, laten we het vallen.
          if (!/niet toegestaan|ongeldig/i.test(String((error as { message?: string }).message))) {
            for (const r of rij.slice(i)) if (r.sec > 0) telOfflineRuw(memberId, r);
          }
          fout = true;
          break;
        }
        if (data) bewaarStatus(memberId, data as PlaytimeStatus);
        k.sec -= stuk;
      }
      if (fout) break;
    }
  } finally { bezig.delete(memberId); }
}

// Speeltijd verbruiken. Met welk spel of kanaal erbij; kent de server die velden nog niet (database nog niet
// bijgewerkt), dan zonder, zodat de speeltijd altijd blijft tellen.
let zonderWaarmee = false;
async function gebruikSpeeltijd(memberId: string, section: Onderdeel, seconden: number, wat: string | null, titel: string | null) {
  const basis = { p_member_id: memberId, p_section: section, p_seconds: seconden };
  if (!zonderWaarmee && (wat || titel)) {
    const r = await metLimiet(supabase.rpc("use_playtime", { ...basis, p_wat: wat, p_titel: titel }));
    const code = (r.error as { code?: string } | null)?.code;
    if (code !== "PGRST202" && code !== "42883") return r;
    zonderWaarmee = true;
  }
  return metLimiet(supabase.rpc("use_playtime", basis));
}

// Een stuk dat (nog) niet naar de server kon weer op dit toestel bewaren, zonder het meekijken-filter.
function telOfflineRuw(memberId: string, k: Stuk) {
  const nu = openVoor(memberId);
  nu[k.s] += k.sec;
  if (k.wat) nu.stukken = [...(nu.stukken ?? []), { ...k }].slice(-40);
  zetOpen(memberId, nu);
}

// Speeltijd ophalen; zonder internet de stand op dit toestel.
async function haalStatus(memberId: string): Promise<PlaytimeStatus> {
  await stuurOfflineSpeeltijd(memberId);
  const { data, error } = await metLimiet(supabase.rpc("playtime_status", { p_member_id: memberId }));
  if (data) { bewaarStatus(memberId, data as PlaytimeStatus); return data as PlaytimeStatus; }
  if (error && !isNetwerkFout(error)) console.warn("speeltijd", error);
  return offlineStatus(memberId) ?? geenTijd();
}

export function usePlaytimeStatus(memberId?: string) {
  const [status, setStatus] = useState<PlaytimeStatus | null>(null);
  const refresh = useCallback(async () => {
    if (!memberId) return;
    if (isSelfPlay()) { setStatus(freeStatus()); return; }
    setStatus(await haalStatus(memberId));
  }, [memberId]);
  useEffect(() => {
    refresh();
    window.addEventListener("online", refresh);
    window.addEventListener(SPEELTIJD_GEWIJZIGD, refresh);
    return () => { window.removeEventListener("online", refresh); window.removeEventListener(SPEELTIJD_GEWIJZIGD, refresh); };
  }, [refresh]);
  return { status, setStatus, refresh };
}

// "Bekijk als kind": de server slaat niets op, dus houden we het verbruik hier (in dit tabblad) bij,
// zodat de klok doorloopt als je van kanaal of spel wisselt.
const previewKey = (memberId: string, section: string) => `nm.meekijk.${memberId}.${section}`;
const previewUsed = (memberId: string, section: string) =>
  getPreviewId() && !isSelfPlay() ? Number(sessionStorage.getItem(previewKey(memberId, section)) ?? 0) : 0;
function addPreviewUsed(memberId: string, section: string, secs: number) {
  if (!getPreviewId() || isSelfPlay() || secs <= 0) return;
  sessionStorage.setItem(previewKey(memberId, section), String(previewUsed(memberId, section) + secs));
}

// Resterende tijd voor dit onderdeel, min wat er tijdens het meekijken al is gebruikt
// (per onderdeel én van de totale speeltijd, die spelletjes en filmpjes delen).
function leftFor(st: PlaytimeStatus, memberId: string, section: "games" | "videos") {
  const own = previewUsed(memberId, section);
  const all = previewUsed(memberId, "games") + previewUsed(memberId, "videos");
  const sec = (st.sections[section]?.remaining_seconds ?? 0) - own;
  const total = st.remaining_seconds == null ? sec : st.remaining_seconds - all;
  return Math.max(Math.min(sec, total), 0);
}

// Houdt de speeltijd bij zolang een spel of filmpje open staat.
// Meldt elke minuut het verbruik aan de server (en meteen als de app naar de achtergrond gaat); zonder internet wordt het op dit toestel bewaard.
// Geef bij `waarmee` door welk spel of kanaal open staat (en bij filmpjes de titel); dat komt in het overzicht voor ouders.
export function usePlaytimeMeter(memberId: string | undefined, section: "games" | "videos", active = true, waarmee: Waarmee = {}) {
  const [remaining, setRemaining] = useState<number | null>(null);
  const last = useRef(Date.now());
  const wat = waarmee.wat ?? null;
  const titel = waarmee.titel ? waarmee.titel.slice(0, 120) : null;

  const report = useCallback(async () => {
    if (!memberId || isSelfPlay()) return;
    const now = Date.now();
    const secs = Math.round((now - last.current) / 1000);
    last.current = now;
    addPreviewUsed(memberId, section, secs);
    let st: PlaytimeStatus | null = null;
    if (secs > 0) {
      const { data, error } = await gebruikSpeeltijd(memberId, section, Math.min(secs, 300), wat, titel);
      if (data) { st = data as PlaytimeStatus; bewaarStatus(memberId, st); stuurOfflineSpeeltijd(memberId); }
      else if (error && isNetwerkFout(error)) { telOffline(memberId, section, secs, { wat, titel }); st = offlineStatus(memberId) ?? geenTijd(); }
    } else {
      st = await haalStatus(memberId);
    }
    if (st) setRemaining(leftFor(st, memberId, section));
  }, [memberId, section, wat, titel]);

  // Niet actief (bijvoorbeeld het overzicht van de spelletjes): wel laten zien hoeveel tijd er nog is, maar niet aftellen.
  useEffect(() => {
    if (!memberId || active || isSelfPlay()) return;
    const opnieuw = () => haalStatus(memberId).then((st) => setRemaining(leftFor(st, memberId, section)));
    opnieuw();
    window.addEventListener(SPEELTIJD_GEWIJZIGD, opnieuw);
    return () => window.removeEventListener(SPEELTIJD_GEWIJZIGD, opnieuw);
  }, [memberId, section, active]);

  useEffect(() => {
    if (!memberId || !active || isSelfPlay()) return;
    last.current = Date.now();
    haalStatus(memberId).then((st) => setRemaining(leftFor(st, memberId, section)));
    const t = setInterval(report, 60_000);
    const tick = setInterval(() => setRemaining((r) => (r == null ? r : Math.max(r - 1, 0))), 1000);
    const onHide = () => { if (document.visibilityState === "hidden") report(); else last.current = Date.now(); };
    document.addEventListener("visibilitychange", onHide);
    const opnieuw = () => haalStatus(memberId).then((st) => setRemaining(leftFor(st, memberId, section)));
    window.addEventListener(SPEELTIJD_GEWIJZIGD, opnieuw);
    return () => {
      window.removeEventListener(SPEELTIJD_GEWIJZIGD, opnieuw);
      clearInterval(t);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onHide);
      report();
    };
  }, [memberId, section, active, report]);

  return remaining;
}

export const fmtMin = (sec: number | null | undefined) => {
  if (sec == null) return "–";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
};
