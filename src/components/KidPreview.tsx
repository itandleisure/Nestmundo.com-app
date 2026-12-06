import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { SessionCtx, getPreviewId, stopPreview, useSession } from "../lib/session";
import { supabase, type Member } from "../lib/supabase";

// Laat een ouder het kinderscherm zien alsof hij het kind is. De database slaat dan niets op
// (geen stickers, speeltijd of niveaus), omdat niet het kind zelf de functies aanroept.
export default function KidPreview({ children }: { children: ReactNode }) {
  const ctx = useSession();
  const nav = useNavigate();
  const [kid, setKid] = useState<Member | null | undefined>(undefined);
  const id = getPreviewId();

  useEffect(() => {
    if (!id) { setKid(null); return; }
    supabase.from("family_members")
      .select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at")
      .eq("id", id).eq("role", "child").maybeSingle()
      .then(({ data }) => setKid((data as Member) ?? null));
  }, [id]);

  if (kid === undefined) return <div className="wrap"><p className="muted">Even laden…</p></div>;
  if (!kid) { stopPreview(); nav("/", { replace: true }); return null; }

  return (
    <SessionCtx.Provider value={{ ...ctx, member: kid, preview: true }}>
      <div style={{ background: "var(--navy)", color: "#fff", padding: ".5rem 1rem", display: "flex",
        justifyContent: "space-between", alignItems: "center", gap: ".5rem", flexWrap: "wrap" }}>
        <span>👀 Je kijkt mee als {kid.avatar} {kid.display_name}. Er wordt niets opgeslagen.</span>
        <button className="secondary" onClick={() => { stopPreview(); nav("/"); }}>Terug naar ouderscherm</button>
      </div>
      {children}
    </SessionCtx.Provider>
  );
}
