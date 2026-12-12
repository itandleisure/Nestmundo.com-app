import { useState } from "react";
import { AVATARS } from "../lib/pictures";
import { errText, supabase } from "../lib/supabase";
import PictureCodeInput from "./PictureCodeInput";
import AgeBandPicker from "./AgeBandPicker";
import { DEFAULT_BAND, type AgeBand } from "../lib/ageBands";
import { ui } from "../lib/taalpakket";

// Formulier om een kind toe te voegen (gebruikt in de keuzehulp en later).
export default function ChildForm({ familyId, onDone }: { familyId: string; onDone: () => void }) {
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [band, setBand] = useState<AgeBand>(DEFAULT_BAND);
  const [code, setCode] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!name.trim()) return setErr(ui("ui.comp.childform.vul_een_naam_in"));
    if (code.length < 3) return setErr(ui("ui.comp.childform.kies_minstens_3_plaatjes_als"));
    setBusy(true);
    const { error } = await supabase.rpc("add_child", {
      p_family_id: familyId, p_name: name.trim(), p_avatar: avatar,
      p_picture_code: code.join("-"), p_age_band: band, p_birth_year: null,
    });
    setBusy(false);
    if (error) return setErr(errText(error));
    setName(""); setBand(DEFAULT_BAND); setCode([]);
    onDone();
  }

  return (
    <form onSubmit={save}>
      <label htmlFor="cname">{ui("ui.comp.childform.naam_of_bijnaam")}</label>
      <input id="cname" type="text" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      <label>{ui("ui.comp.childform.plaatje")}</label>
      <div className="row">
        {AVATARS.map((a) => (
          <button type="button" key={a} className={`chip ${a === avatar ? "on" : ""}`} onClick={() => setAvatar(a)}
            style={{ fontSize: "1.5rem" }}>{a}</button>
        ))}
      </div>
      <label>{ui("ui.comp.childform.leeftijdsgroep")}</label>
      <p className="muted">{ui("ui.comp.childform.hiermee_kiezen_we_de_oefeningen")}</p>
      <AgeBandPicker value={band} onChange={setBand} />
      <label>{ui("ui.comp.childform.plaatjescode_om_in_te_loggen")}</label>
      <p className="muted">{ui("ui.comp.childform.spreek_de_code_samen_met")}</p>
      <PictureCodeInput value={code} onChange={setCode} />
      {err && <div className="error">{err}</div>}
      <button style={{ marginTop: "1rem" }} disabled={busy}>{ui("ui.comp.childform.kind_toevoegen")}</button>
    </form>
  );
}
