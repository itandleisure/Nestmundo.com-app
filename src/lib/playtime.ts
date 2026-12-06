import { useCallback, useEffect, useRef, useState } from "react";
import { supabase, type PlaytimeStatus } from "./supabase";

export function usePlaytimeStatus(memberId?: string) {
  const [status, setStatus] = useState<PlaytimeStatus | null>(null);
  const refresh = useCallback(async () => {
    if (!memberId) return;
    const { data } = await supabase.rpc("playtime_status", { p_member_id: memberId });
    if (data) setStatus(data as PlaytimeStatus);
  }, [memberId]);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return { status, setStatus, refresh };
}

// Houdt de speeltijd bij zolang een spel of filmpje open staat.
// Meldt elke 30 seconden het verbruik aan de server.
export function usePlaytimeMeter(memberId: string | undefined, section: "games" | "videos", active = true) {
  const [remaining, setRemaining] = useState<number | null>(null);
  const last = useRef(Date.now());

  const report = useCallback(async () => {
    if (!memberId) return;
    const now = Date.now();
    const secs = Math.round((now - last.current) / 1000);
    last.current = now;
    const { data } = secs > 0
      ? await supabase.rpc("use_playtime", { p_member_id: memberId, p_section: section, p_seconds: Math.min(secs, 300) })
      : await supabase.rpc("playtime_status", { p_member_id: memberId });
    const st = data as PlaytimeStatus | null;
    if (st) setRemaining(st.sections[section]?.remaining_seconds ?? 0);
  }, [memberId, section]);

  useEffect(() => {
    if (!memberId || !active) return;
    last.current = Date.now();
    supabase.rpc("playtime_status", { p_member_id: memberId }).then(({ data }) => {
      const st = data as PlaytimeStatus | null;
      if (st) setRemaining(st.sections[section]?.remaining_seconds ?? 0);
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
