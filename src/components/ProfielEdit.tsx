import { useState } from "react";
import { errText, supabase, type Member } from "../lib/supabase";
import { ADULT_AVATARS, AVATARS } from "../lib/pictures";
import { ui, uiv } from "../lib/taalpakket";

// Naam en plaatje aanpassen (eigen profiel, of dat van een kind door een ouder).
export default function ProfielEdit({ member, title, onSaved }: { member: Member; title: string; onSaved: () => void }) {
  const [name, setName] = useState(member.display_name);
  const [avatar, setAvatar] = useState(member.avatar);
  const [kiezen, setKiezen] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const choices = member.role === "child" ? AVATARS : [...ADULT_AVATARS, ...AVATARS];

  async function save() {
    setMsg(""); setErr("");
    const n = name.trim();
    if (!n || n.length > 40) return setErr(ui("ui.comp.profieledit.kies_een_naam_van_1"));
    const { error } = await supabase.from("family_members").update({ display_name: n, avatar }).eq("id", member.id);
    if (error) return setErr(errText(error));
    setMsg(ui("ui.comp.opgeslagen")); onSaved();
  }

  return (
    <div className="card">
      <h2>{title}</h2>
      <label htmlFor={`naam-${member.id}`}>{ui("ui.comp.profieledit.naam")}</label>
      <input id={`naam-${member.id}`} type="text" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      <label>{ui("ui.comp.profieledit.plaatje")}</label>
      <div className="avatar-now">
        <span className="big">{avatar}</span>
        <button type="button" className="secondary" onClick={() => setKiezen(!kiezen)}>{kiezen ? ui("ui.comp.profieledit.klaar") : ui("ui.comp.profieledit.plaatje_wijzigen")}</button>
      </div>
      {kiezen && <div className="avatar-grid">
        {choices.map((a) => (
          <button key={a} type="button" className={a === avatar ? "on" : ""}
            aria-label={uiv("ui.comp.profieledit.plaatje_a", { a })} onClick={() => { setAvatar(a); setKiezen(false); }}>{a}</button>
        ))}
      </div>}
      {err && <div className="error">{err}</div>}
      {msg && <div className="ok">{msg}</div>}
      <button style={{ marginTop: ".75rem" }} onClick={save}>{ui("ui.comp.profieledit.opslaan")}</button>
    </div>
  );
}
