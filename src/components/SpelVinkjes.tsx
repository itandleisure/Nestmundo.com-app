import { useState } from "react";
import { errText, supabase, type Member } from "../lib/supabase";
import { memberAgeLevel } from "../lib/ageLevel";
import { bandInfo } from "../lib/ageBands";
import { groepenTekst, SPELLEN, standaardSpellen, zonderKast, type SpelId } from "../lib/games";
import { ui, uiv } from "../lib/taalpakket";

// Welke spelletjes ziet een kind? Standaard die van zijn leeftijdsgroep; een ouder kan dat per spel aanpassen.
// Gelijk aan de standaard wordt opgeslagen als leeg (null), zodat het meegaat als het kind ouder wordt.
export default function SpelVinkjes({ kid, onSaved }: { kid: Member; onSaved: () => void }) {
  const band = memberAgeLevel(kid);
  const standaard = standaardSpellen(band);
  const [list, setList] = useState<SpelId[] | null>(zonderKast(kid.games as string[] | null | undefined));
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const huidig = list ?? standaard;

  async function bewaar(next: SpelId[] | null) {
    setMsg(""); setErr("");
    const gelijk = next && next.length === standaard.length && next.every((x) => standaard.includes(x));
    const value = !next || gelijk ? null : SPELLEN.map((s) => s.id).filter((x) => next.includes(x));
    const { error } = await supabase.from("family_members").update({ games: value }).eq("id", kid.id);
    if (error) return setErr(errText(error));
    setList(value); setMsg(ui("ui.comp.opgeslagen")); onSaved();
  }
  function toggle(id: SpelId, on: boolean) {
    const next = on ? [...new Set([...huidig, id])] : huidig.filter((x) => x !== id);
    if (next.length === 0) return setErr(ui("ui.comp.spelvinkjes.laat_minstens_een_spelletje_aan"));
    bewaar(next);
  }

  return (
    <div className="card">
      <h2>{ui("ui.comp.spelvinkjes.spelletjes")}</h2>
      <p className="muted">{uiv("ui.comp.spelvinkjes.display_name_ziet_standaard_de", { display_name: kid.display_name, label: bandInfo(band).label })}</p>
      {SPELLEN.map((s) => (
        <label key={s.id} style={{ display: "flex", gap: ".6rem", alignItems: "center", margin: ".35rem 0" }}>
          <input type="checkbox" checked={huidig.includes(s.id)} onChange={(e) => toggle(s.id, e.target.checked)} />
          <span>{s.emoji} {s.naam} <span className="muted">({groepenTekst(s.groepen)})</span></span>
        </label>
      ))}
      {list && <button className="link" onClick={() => bewaar(null)}>{ui("ui.comp.spelvinkjes.terug_naar_de_standaard_voor")}</button>}
      {err && <div className="error">{err}</div>}
      {msg && <div className="ok">{msg}</div>}
    </div>
  );
}
