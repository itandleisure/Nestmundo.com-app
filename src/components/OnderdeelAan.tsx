import { useEffect, useState } from "react";
import { errText, supabase, type Member } from "../lib/supabase";
import { ui, uiv } from "../lib/taalpakket";

// Aan/uit per onderdeel van een kind, op de plek waar het hoort:
// Spelletjes (met de ranglijsten), Filmpjes (met de YouTube Kids-stand) en Leren.
// Hoe lang een kind mag spelen of kijken staat alleen bij Speeltijd, zodat niets dubbel staat.
type Onderdeel = "games" | "videos" | "learn";
type Extra = "ranglijst_openbaar" | "youtube_kids_mode";
const BIJ: Record<Onderdeel, { titel: string; aan: string; extra?: Extra; extraLabel?: string; uitleg: string }> = {
  games: { titel: "ui.ouder.onderdeel.spelletjes_titel", aan: "ui.ouder.onderdeel.spelletjes_aan", extra: "ranglijst_openbaar",
    extraLabel: "ui.ouder.onderdeel.ranglijst", uitleg: "ui.ouder.onderdeel.tijd_bij_speeltijd" },
  videos: { titel: "ui.ouder.onderdeel.filmpjes_titel", aan: "ui.ouder.onderdeel.filmpjes_aan", extra: "youtube_kids_mode",
    extraLabel: "ui.ouder.childsettings.youtube_kids_stand_alleen_filmpjes", uitleg: "ui.ouder.onderdeel.tijd_bij_speeltijd" },
  learn: { titel: "ui.ouder.onderdeel.leren_titel", aan: "ui.ouder.onderdeel.leren_aan", uitleg: "ui.ouder.onderdeel.leren_uitleg" },
};
const rij = { display: "flex", gap: ".6rem", alignItems: "center", margin: ".5rem 0" } as const;

export default function OnderdeelAan({ kid, onderdeel }: { kid: Member; onderdeel: Onderdeel }) {
  const b = BIJ[onderdeel];
  const [aan, setAan] = useState<boolean | null>(null);
  const [extra, setExtra] = useState<boolean | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    supabase.from("section_settings").select("enabled").eq("member_id", kid.id).eq("section", onderdeel).maybeSingle()
      .then(({ data }) => setAan(data?.enabled !== false));
    if (b.extra) supabase.from("child_settings").select(b.extra).eq("member_id", kid.id).maybeSingle()
      .then(({ data }) => setExtra((data as Record<string, boolean> | null)?.[b.extra!] ?? b.extra === "ranglijst_openbaar"));
  }, [kid.id, onderdeel, b.extra]);

  async function zetAan(v: boolean) {
    setMsg(""); setErr("");
    const { error } = await supabase.from("section_settings").update({ enabled: v }).eq("member_id", kid.id).eq("section", onderdeel);
    if (error) return setErr(errText(error));
    setAan(v); setMsg(ui("ui.comp.opgeslagen"));
  }
  async function zetExtra(v: boolean) {
    if (!b.extra) return;
    setMsg(""); setErr("");
    const { error } = await supabase.from("child_settings").update({ [b.extra]: v }).eq("member_id", kid.id);
    if (error) return setErr(errText(error));
    setExtra(v); setMsg(ui("ui.comp.opgeslagen"));
  }

  if (aan === null) return null;
  return (
    <div className="card">
      <h2>{uiv(b.titel, { naam: kid.display_name })}</h2>
      <label style={rij}><input type="checkbox" checked={aan} onChange={(e) => zetAan(e.target.checked)} />{ui(b.aan)}</label>
      {b.extra && extra !== null && aan &&
        <label style={rij}><input type="checkbox" checked={extra} onChange={(e) => zetExtra(e.target.checked)} />{ui(b.extraLabel!)}</label>}
      <p className="muted">{uiv(b.uitleg, { naam: kid.display_name })}</p>
      {err && <div className="error">{err}</div>}
      {msg && <div className="ok">{msg}</div>}
    </div>
  );
}
