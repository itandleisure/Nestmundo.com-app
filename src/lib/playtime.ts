import { useCallback, useEffect, useRef, useState } from "react";
import { supabase, type PlaytimeStatus } from "./supabase";
import { getPreviewId, isSelfPlay } from "./session";

// Bij "Zelf spelen" (ouder speelt zelf) is er geen speeltijdgrens en wordt niets opgeslagen.
const DAY = 24 * 3600;
const free = { enabled: true, daily_limit_minutes: null, used_seconds: 0, remaining_seconds: DAY };
export const freeStatus = (): PlaytimeStatus => ({
  day: "", base_minutes: 0, earned_minutes: 0, max_earn_minutes: 0, bonus_minutes: 0, total_minutes: 0,
  used_seconds: 0, remaining_seconds: null as unknown as number, youtube_kids_mode: true,
  sections: { games: free, videos: free, learn: free },
});

export function usePlaytimeStatus(memberId?: string) {
  const [status, setStatus] = useState<PlaytimeStatus | null>(null);
  const refresh = useCallback(async () => {
    if (!memberId) return;
    if (isSelfPlay()) { setStatus(freeStatus()); return; }
    const { data } = await supabase.rpc("playtime_status", { p_member_id: memberId });
    if (data) setStatus(data as PlaytimeStatus);
  }, [memberId]);
  useEffect(() => {
    refresh();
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
// Meldt elke 30 seconden het verbruik aan de server.
export function usePlaytimeMeter(memberId: string | undefined, section: "games" | "videos", active = true) {
  const [remaining, setRemaining] = useState<number | null>(null);
  const last = useRef(Date.now());

  const report = useCallback(async () => {
    if (!memberId || isSelfPlay()) return;
    const now = Date.now();
    const secs = Math.round((now - last.current) / 1000);
    last.current = now;
    addPreviewUsed(memberId, section, secs);
    const { data } = secs > 0
      ? await supabase.rpc("use_playtime", { p_member_id: memberId, p_section: section, p_seconds: Math.min(secs, 300) })
      : await supabase.rpc("playtime_status", { p_member_id: memberId });
    const st = data as PlaytimeStatus | null;
    if (st) setRemaining(leftFor(st, memberId, section));
  }, [memberId, section]);

  useEffect(() => {
    if (!memberId || !active || isSelfPlay()) return;
    last.current = Date.now();
    supabase.rpc("playtime_status", { p_member_id: memberId }).then(({ data }) => {
      const st = data as PlaytimeStatus | null;
      if (st) setRemaining(leftFor(st, memberId, section));
    });
    const t = setInterval(report, 30_000);
    const tick = setInterval(() => setRemaining((r) => (r == null ? r : Math.max(r - 1, 0))), 1000);
    const onHide = () => { if (document.visibilityState === "hidden") report(); else last.current = Date.now(); };
    document.addEventListener("visibilitychange", onHide);
    return () => {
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
