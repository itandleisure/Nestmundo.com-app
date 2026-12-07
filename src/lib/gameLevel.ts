import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { isSelfPlay } from "./session";
import { MAX_LEVEL } from "./ageBands";

export type RoundResult = "up" | "same" | "down";

// Niveau (1-5) van een spelletje binnen de leeftijdsgroep, uit learn_levels (subject "spel-...").
// save() meldt de uitslag via record_game_level: geen sticker of speeltijd, alleen omhoog/gelijk/omlaag.
// Zonder internet blijft het niveau gewoon staan; het spel zelf werkt dan ook.
export function useGameLevel(memberId: string | undefined, subject: string): [number, (r: RoundResult) => void] {
  const [level, setLevel] = useState(1);
  useEffect(() => {
    if (!memberId || isSelfPlay()) return;
    supabase.from("learn_levels").select("level").eq("member_id", memberId).eq("subject", subject).maybeSingle()
      .then(({ data }) => { if (data?.level) setLevel(data.level); });
  }, [memberId, subject]);
  const save = useCallback((result: RoundResult) => {
    if (!memberId) return;
    if (isSelfPlay()) { // zelf spelen: niveau alleen op het scherm bijhouden
      setLevel((l) => Math.min(MAX_LEVEL, Math.max(1, l + (result === "up" ? 1 : result === "down" ? -1 : 0))));
      return;
    }
    supabase.rpc("record_game_level", { p_member_id: memberId, p_subject: subject, p_result: result })
      .then(({ data }) => { if (typeof data === "number") setLevel(data); });
  }, [memberId, subject]);
  return [level, save];
}

// Anonieme telling voor de beheerstatistieken: "een kind in leeftijdsgroep X opende spel Y".
// Er wordt niet opgeslagen welk kind of gezin. Zonder internet of bij zelf spelen: niets.
export function telSpelStart(memberId: string | undefined, spel: string) {
  if (!memberId || isSelfPlay() || !navigator.onLine) return;
  supabase.rpc("tel_spel_start", { p_member_id: memberId, p_spel: spel }).then(() => {}, () => {});
}
