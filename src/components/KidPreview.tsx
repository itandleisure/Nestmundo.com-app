import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { SessionCtx, getPreviewId, selfPlayBand, startSelfPlay, stopPreview, useSession } from "../lib/session";
import { AGE_BANDS, bandInfo } from "../lib/ageBands";
import { supabase, type Member } from "../lib/supabase";
import { ui, uiv } from "../lib/taalpakket";

// Laat een ouder het kinderscherm zien alsof hij het kind is. De database slaat dan niets op
// (geen stickers, speeltijd of niveaus), omdat niet het kind zelf de functies aanroept.
export default function KidPreview({ children }: { children: ReactNode }) {
  const ctx = useSession();
  const nav = useNavigate();
  const [kid, setKid] = useState<Member | null | undefined>(undefined);
  const [, rerender] = useState(0);
  const id = getPreviewId();
  const selfBand = selfPlayBand();

  useEffect(() => {
    if (!id) { setKid(null); return; }
    if (selfBand !== null) { // ouder speelt zelf, in de gekozen leeftijdsgroep
      setKid(ctx.member ? { ...ctx.member, role: "child", age_band: bandInfo(selfBand).key } as Member : null);
      return;
    }
    supabase.from("family_members")
      .select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at, home_sections, learn_subjects, games, language, learn_language")
      .eq("id", id).eq("role", "child").maybeSingle()
      .then(({ data }) => setKid((data as Member) ?? null));
  }, [id, selfBand, ctx.member]);

  if (kid === undefined) return <div className="wrap"><p className="muted">{ui("ui.comp.kidpreview.even_laden")}</p></div>;
  if (!kid) { stopPreview(); nav("/", { replace: true }); return null; }

  return (
    <SessionCtx.Provider value={{ ...ctx, member: kid, preview: true }}>
      <div className="preview-bar" style={{ background: "var(--navy)", color: "#fff", display: "flex",
        justifyContent: "space-between", alignItems: "center", gap: ".5rem", flexWrap: "wrap" }}>
        <span>{selfBand !== null
          ? <>{ui("ui.comp.kidpreview.je_speelt_zelf_niveau")}{" "}<select value={bandInfo(selfBand).key} aria-label={ui("ui.comp.kidpreview.leeftijdsgroep")} style={{ width: "auto", display: "inline-block", padding: ".2rem .4rem" }}
              onChange={(e) => { startSelfPlay(e.target.value); rerender((n) => n + 1); }}>
              {AGE_BANDS.map((b) => <option key={b.key} value={b.key}>{b.emoji} {b.label}</option>)}
            </select>{ui("ui.comp.kidpreview.je_sterren_en_stickers_worden")}</>
          : <>{uiv("ui.comp.kidpreview.je_kijkt_mee_als_avatar", { avatar: kid.avatar, display_name: kid.display_name })}</>}</span>
        <button className="secondary" onClick={() => { stopPreview(); nav("/"); }}>{ui("ui.comp.kidpreview.terug_naar_ouderscherm")}</button>
      </div>
      {children}
    </SessionCtx.Provider>
  );
}
