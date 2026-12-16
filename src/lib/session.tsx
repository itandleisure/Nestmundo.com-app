import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, type Family, type Member } from "./supabase";
import { zetGezinsLand } from "./gezinsland";
import { bewaardeSessie, isNetwerkFout, metLimiet, wisOffline } from "./offline";
import { andereLeesTaal, ui } from "./taalpakket";
import { homeLang } from "./lang";

// Wie er op dit toestel ingelogd is (lid en gezin), zodat de app ook zonder internet opent.
const IK_KEY = "nestmundo.ik";
type Ik = { uid: string; member: Member; family: Family | null };
function bewaardIk(uid: string): Ik | null {
  try {
    const x = JSON.parse(localStorage.getItem(IK_KEY) || "null") as Ik | null;
    return x?.uid === uid ? x : null;
  } catch { return null; }
}

interface Ctx {
  loading: boolean;
  session: Session | null;
  member: Member | null;
  family: Family | null;
  // Ingelogd als taalcoach (account zonder gezin).
  coach?: boolean;
  reload: () => Promise<void>;
  // Andere taal gekozen (hier of op een ander toestel): de taal waarin de app na opnieuw starten verschijnt.
  nieuweTaal?: string | null;
  // true als een ouder meekijkt als kind ("Bekijk als kind"); er wordt dan niets opgeslagen.
  preview?: boolean;
}

export const SessionCtx = createContext<Ctx>({ loading: true, session: null, member: null, family: null, reload: async () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [family, setFamily] = useState<Family | null>(null);
  // Ook buiten React beschikbaar (bijv. de standaardroute van de verhuisgids).
  zetGezinsLand(family?.land);
  const [loading, setLoading] = useState(true);
  const [coach, setCoach] = useState(false);

  const load = useCallback(async (s: Session | null) => {
    if (!s) {
      localStorage.removeItem(IK_KEY);
      setMember(null);
      setFamily(null);
      setCoach(false);
      setLoading(false);
      return;
    }
    const { data: m, error: mErr } = await metLimiet(supabase
      .from("family_members")
      .select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at, home_sections, learn_subjects, games, language, learn_language")
      .eq("user_id", s.user.id)
      .maybeSingle());
    // Geen internet: verder met wat we de vorige keer wisten.
    const oud = mErr && isNetwerkFout(mErr) ? bewaardIk(s.user.id) : null;
    if (oud) {
      setMember(oud.member);
      setFamily(oud.family);
      setLoading(false);
      return;
    }
    setMember((m as Member) ?? null);
    if (m) {
      setCoach(false);
      const { data: f, error: fErr } = await metLimiet(supabase.from("families").select("*").eq("id", m.family_id).single());
      const fam = (f as Family) ?? (fErr && isNetwerkFout(fErr) ? bewaardIk(s.user.id)?.family ?? null : null);
      setFamily(fam);
      try { localStorage.setItem(IK_KEY, JSON.stringify({ uid: s.user.id, member: m, family: fam })); } catch { /* vol */ }
    } else {
      setFamily(null);
      if (!mErr) localStorage.removeItem(IK_KEY);
      const { data: c } = await supabase.rpc("ben_ik_coach");
      setCoach(c === true);
    }
    setLoading(false);
    supabase.rpc("touch_last_seen").then(() => {});
  }, []);

  useEffect(() => {
    // Zonder internet kan een verlopen sessie niet vernieuwd worden (Supabase blijft het dan even proberen).
    // Dan gebruiken we de bewaarde sessie tot er weer internet is.
    let klaar = false;
    const start = (s: Session | null) => { if (klaar) return; klaar = true; setSession(s); load(s); };
    const reserve = setTimeout(() => { const b = bewaardeSessie(); if (b) start(b); }, navigator.onLine ? 6000 : 1500);
    supabase.auth.getSession().then(({ data, error }) => {
      clearTimeout(reserve);
      if (klaar) { if (data.session) setSession(data.session); return; }
      start(data.session ?? (error && isNetwerkFout(error) ? bewaardeSessie() : null));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "INITIAL_SESSION") return;   // de eerste sessie regelt getSession hierboven
      setSession(s);
      if (event === "SIGNED_OUT") { localStorage.removeItem(IK_KEY); wisOffline(); }
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setLoading(true);
        load(s);
      }
    });
    return () => { clearTimeout(reserve); sub.subscription.unsubscribe(); };
  }, [load]);

  // De schermen in de taal van deze persoon (of van het gezin). Is er een andere taal gekozen, dan toont TaalHerstart
  // een melding met een knop om de app opnieuw te starten. Opnieuw starten is nodig omdat veel schermen hun teksten
  // al bij het opstarten klaarzetten (zie zetLeesTaal in src/lib/taalpakket.ts).
  const nieuweTaal = loading || (!member && !family) ? null : andereLeesTaal(homeLang(member, family));

  const reload = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await load(data.session);
  }, [load]);

  // Terug naar de app (bijv. na het wisselen van de taal op een ander toestel): kijken of de taal veranderd is.
  // Alleen de taal ophalen; is die anders, dan lid en gezin opnieuw laden.
  const huidigeTaal = useRef("");
  huidigeTaal.current = `${member?.id ?? ""}|${member?.language ?? ""}|${family?.language ?? ""}`;
  useEffect(() => {
    let laatst = Date.now();
    const terug = async () => {
      if (document.visibilityState !== "visible" || Date.now() - laatst < 30_000) return;
      laatst = Date.now();
      const [id] = huidigeTaal.current.split("|");
      if (!id) return;
      const { data: m } = await supabase.from("family_members").select("id, family_id, language").eq("id", id).maybeSingle();
      if (!m) return;
      const { data: f } = await supabase.from("families").select("language").eq("id", m.family_id).maybeSingle();
      if (`${m.id}|${m.language ?? ""}|${f?.language ?? ""}` === huidigeTaal.current) return;
      const { data } = await supabase.auth.getSession();
      if (data.session) load(data.session);
    };
    document.addEventListener("visibilitychange", terug);
    return () => document.removeEventListener("visibilitychange", terug);
  }, [load]);

  return <SessionCtx.Provider value={{ loading, session, member, family, coach, reload, nieuweTaal }}>{children}</SessionCtx.Provider>;
}

export const useSession = () => useContext(SessionCtx);

// "Bekijk als kind": het gekozen kind staat alleen in dit tabblad.
const PREVIEW_KEY = "nestmundo.preview";
export const getPreviewId = () => sessionStorage.getItem(PREVIEW_KEY);
export const startPreview = (memberId: string) => sessionStorage.setItem(PREVIEW_KEY, memberId);
export const stopPreview = () => { sessionStorage.removeItem(PREVIEW_KEY); sessionStorage.removeItem(ZELF_GEKOZEN_KEY); };
// Of de ouder in dit tabblad al een niveau gekozen heeft (dan vraagt Leren het niet opnieuw).
const ZELF_GEKOZEN_KEY = "nestmundo.zelf.gekozen";
export const zelfNiveauGekozen = () => sessionStorage.getItem(ZELF_GEKOZEN_KEY) === "1";

// "Zelf spelen": een ouder speelt zelf, in een gekozen leeftijdsgroep. Sterren en stickers van leren worden wel bewaard.
const SELF = ui("ui.lib.session.zelf");
const SELF_BAND_KEY = "nestmundo.zelf.band";
export const lastSelfBand = () => localStorage.getItem(SELF_BAND_KEY) ?? "10-12";
export const startSelfPlay = (band: string = lastSelfBand()) => {
  localStorage.setItem(SELF_BAND_KEY, band);
  sessionStorage.setItem(PREVIEW_KEY, SELF + band);
};
export const selfPlayBand = () => { const v = getPreviewId(); return v?.startsWith(SELF) ? v.slice(SELF.length) : null; };
export const isSelfPlay = () => selfPlayBand() !== null;
// Een ouder kiest met één tik het niveau ("zoals Mila" of een leeftijdsgroep). Het kinderscherm volgt meteen.
export const ZELF_BAND_EVENT = "nestmundo-zelfband";
export const kiesZelfBand = (band: string) => {
  startSelfPlay(band);
  sessionStorage.setItem(ZELF_GEKOZEN_KEY, "1");
  window.dispatchEvent(new Event(ZELF_BAND_EVENT));
};
