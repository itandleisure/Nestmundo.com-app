import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, type Family, type Member } from "./supabase";

interface Ctx {
  loading: boolean;
  session: Session | null;
  member: Member | null;
  family: Family | null;
  reload: () => Promise<void>;
  // true als een ouder meekijkt als kind ("Bekijk als kind"); er wordt dan niets opgeslagen.
  preview?: boolean;
}

export const SessionCtx = createContext<Ctx>({ loading: true, session: null, member: null, family: null, reload: async () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [family, setFamily] = useState<Family | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (s: Session | null) => {
    if (!s) {
      setMember(null);
      setFamily(null);
      setLoading(false);
      return;
    }
    const { data: m } = await supabase
      .from("family_members")
      .select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at, home_sections, learn_subjects, games, language, learn_language")
      .eq("user_id", s.user.id)
      .maybeSingle();
    setMember((m as Member) ?? null);
    if (m) {
      const { data: f } = await supabase.from("families").select("*").eq("id", m.family_id).single();
      setFamily((f as Family) ?? null);
    } else {
      setFamily(null);
    }
    setLoading(false);
    supabase.rpc("touch_last_seen").then(() => {});
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      load(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setLoading(true);
        load(s);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const reload = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await load(data.session);
  }, [load]);

  return <SessionCtx.Provider value={{ loading, session, member, family, reload }}>{children}</SessionCtx.Provider>;
}

export const useSession = () => useContext(SessionCtx);

// "Bekijk als kind": het gekozen kind staat alleen in dit tabblad.
const PREVIEW_KEY = "nestmundo.preview";
export const getPreviewId = () => sessionStorage.getItem(PREVIEW_KEY);
export const startPreview = (memberId: string) => sessionStorage.setItem(PREVIEW_KEY, memberId);
export const stopPreview = () => sessionStorage.removeItem(PREVIEW_KEY);

// "Zelf spelen": een ouder speelt zelf, in een gekozen leeftijdsgroep. Sterren en stickers van leren worden wel bewaard.
const SELF = "zelf:";
const SELF_BAND_KEY = "nestmundo.zelf.band";
export const lastSelfBand = () => localStorage.getItem(SELF_BAND_KEY) ?? "10-12";
export const startSelfPlay = (band: string = lastSelfBand()) => {
  localStorage.setItem(SELF_BAND_KEY, band);
  sessionStorage.setItem(PREVIEW_KEY, SELF + band);
};
export const selfPlayBand = () => { const v = getPreviewId(); return v?.startsWith(SELF) ? v.slice(SELF.length) : null; };
export const isSelfPlay = () => selfPlayBand() !== null;
