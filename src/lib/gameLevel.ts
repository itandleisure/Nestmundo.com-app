import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";

export type RoundResult = "up" | "same" | "down";

// Niveau (1-5) van een spelletje binnen de leeftijdsgroep, uit learn_levels (subject "spel-...").
// save() meldt de uitslag via record_game_level: geen sticker of speeltijd, alleen omhoog/gelijk/omlaag.
// Zonder internet blijft het niveau gewoon staan; het spel zelf werkt dan ook.
export function useGameLevel(memberId: string | undefined, subject: string): [number, (r: RoundResult) => void] {
  const [level, setLevel] = useState(1);
  useEffect(() => {
    if (!memberId) return;
    supabase.from("learn_levels").select("level").eq("member_id", memberId).eq("subject", subject).maybeSingle()
      .then(({ data }) => { if (data?.level) setLevel(data.level); });
  }, [memberId, subject]);
  const save = useCallback((result: RoundResult) => {
    if (!memberId) return;
    supabase.rpc("record_game_level", { p_member_id: memberId, p_subject: subject, p_result: result })
      .then(({ data }) => { if (typeof data === "number") setLevel(data); });
  }, [memberId, subject]);
  return [level, save];
}
