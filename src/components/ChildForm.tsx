import { useState } from "react";
import { AVATARS } from "../lib/pictures";
import { errText, supabase } from "../lib/supabase";
import PictureCodeInput from "./PictureCodeInput";

// Formulier om een kind toe te voegen (gebruikt in de keuzehulp en later).
export default function ChildForm({ familyId, onDone }: { familyId: string; onDone: () => void }) {
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [year, setYear] = useState("");
  const [code, setCode] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!name.trim()) return setErr("Vul een naam in.");
    if (code.length < 3) return setErr("Kies minstens 3 plaatjes als code.");
    setBusy(true);
    const { error } = await supabase.rpc("add_child", {
      p_family_id: familyId, p_name: name.trim(), p_avatar: avatar,
      p_picture_code: code.join("-"), p_birth_year: year ? Number(year) : null,
    });
    setBusy(false);
    if (error) return setErr(errText(error));
    setName(""); setYear(""); setCode([]);
    onDone();
  }

  return (
    <form onSubmit={save}>
      <label htmlFor="cname">Naam of bijnaam</label>
      <input id="cname" type="text" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      <label>Plaatje</label>
      <div className="row">
        {AVATARS.map((a) => (
          <button type="button" key={a} className={`chip ${a === avatar ? "on" : ""}`} onClick={() => setAvatar(a)}
            style={{ fontSize: "1.5rem" }}>{a}</button>
        ))}
      </div>
      <label htmlFor="year">Geboortejaar (mag leeg, voor het niveau van de oefeningen)</label>
      <input id="year" type="number" min={2005} max={2030} value={year} onChange={(e) => setYear(e.target.value)} />
      <label>Plaatjescode om in te loggen (3 tot 6 plaatjes)</label>
      <p className="muted">Spreek de code samen met je kind af. Je kind hoeft niet te kunnen lezen.</p>
      <PictureCodeInput value={code} onChange={setCode} />
      {err && <div className="error">{err}</div>}
      <button style={{ marginTop: "1rem" }} disabled={busy}>Kind toevoegen</button>
    </form>
  );
}
