import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SessionCtx, ZELF_BAND_EVENT, getPreviewId, selfPlayBand, stopPreview, useSession } from "../lib/session";
import { bandInfo } from "../lib/ageBands";
import { supabase, type Member } from "../lib/supabase";
import { ui, uiv } from "../lib/taalpakket";

// Laat een ouder het kinderscherm zien alsof hij het kind is.
// - "Bekijk als kind": de database slaat niets op (geen stickers, speeltijd of niveaus), met een korte melding bovenaan.
// - "Zelf spelen": geen balk. De ouder kiest het niveau bij het openen van een spel of bij Leren (NiveauKiezer),
//   en gaat met de gewone terugknop van het overzicht terug naar het ouderscherm.
export default function KidPreview({ children }: { children: ReactNode }) {
  const ctx = useSession();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [kid, setKid] = useState<Member | null | undefined>(undefined);
  const [, rerender] = useState(0);
  const id = getPreviewId();
  const selfBand = selfPlayBand();

  // Een nieuw niveau gekozen: meteen het kinderscherm in dat niveau laten zien.
  useEffect(() => {
    const opnieuw = () => rerender((n) => n + 1);
    window.addEventListener(ZELF_BAND_EVENT, opnieuw);
    return () => window.removeEventListener(ZELF_BAND_EVENT, opnieuw);
  }, []);

  // Zelf spelen heeft geen eigen kinder-startscherm: terug naar /kind is terug naar het ouderscherm.
  const zelfNaarHuis = selfBand !== null && (pathname === "/kind" || pathname === "/kind/");
  useEffect(() => {
    if (zelfNaarHuis) { stopPreview(); nav("/", { replace: true }); }
  }, [zelfNaarHuis, nav]);

  useEffect(() => {
    if (!id) { setKid(null); return; }
    if (selfBand !== null) { // ouder speelt zelf, in de gekozen leeftijdsgroep
      setKid(ctx.member ? { ...ctx.member, role: "child", games: null, age_band: bandInfo(selfBand).key } as Member : null);
      return;
    }
    supabase.from("family_members")
      .select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at, home_sections, learn_subjects, games, language, learn_language")
      .eq("id", id).eq("role", "child").maybeSingle()
      .then(({ data }) => setKid((data as Member) ?? null));
  }, [id, selfBand, ctx.member]);

  if (zelfNaarHuis) return null;
  if (kid === undefined) return <div className="wrap"><p className="muted">{ui("ui.comp.kidpreview.even_laden")}</p></div>;
  if (!kid) { stopPreview(); nav("/", { replace: true }); return null; }

  return (
    <SessionCtx.Provider value={{ ...ctx, member: kid, preview: true }}>
      {selfBand === null && <div className="preview-bar" style={{ background: "var(--navy)", color: "#fff", display: "flex",
        justifyContent: "space-between", alignItems: "center", gap: ".5rem", flexWrap: "wrap" }}>
        <span>{uiv("ui.comp.kidpreview.je_kijkt_mee_als_avatar", { avatar: kid.avatar, display_name: kid.display_name })}</span>
        <button className="secondary" onClick={() => { stopPreview(); nav("/"); }}>{ui("ui.comp.kidpreview.terug_naar_ouderscherm")}</button>
      </div>}
      {children}
    </SessionCtx.Provider>
  );
}
