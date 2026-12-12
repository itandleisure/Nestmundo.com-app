import { useState } from "react";
import { errText, supabase, type Member } from "../lib/supabase";
import { isOn } from "../lib/sections";
import { ui } from "../lib/taalpakket";

// Aan/uit-vinkjes die in één kolom van family_members staan (home_sections of learn_subjects).
// Alles aan wordt opgeslagen als leeg (null), zodat nieuwe onderdelen later vanzelf aan staan.
export default function Vinkjes({ member, column, items, title, uitleg, onSaved }: {
  member: Member; column: "home_sections" | "learn_subjects";
  items: readonly { id: string; label: string }[]; title: string; uitleg: string; onSaved: () => void;
}) {
  const [list, setList] = useState<string[] | null>(member[column] ?? null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function toggle(id: string, on: boolean) {
    setMsg(""); setErr("");
    const cur = list ?? items.map((x) => x.id);
    const next = on ? [...new Set([...cur, id])] : cur.filter((x) => x !== id);
    if (next.length === 0) return setErr(ui("ui.comp.vinkjes.laat_minstens_een_ding_aan"));
    const value = next.length === items.length ? null : items.map((x) => x.id).filter((x) => next.includes(x));
    const { error } = await supabase.from("family_members").update({ [column]: value }).eq("id", member.id);
    if (error) return setErr(errText(error));
    setList(value); setMsg(ui("ui.comp.opgeslagen")); onSaved();
  }

  return (
    <div className="card">
      <h2>{title}</h2>
      <p className="muted">{uitleg}</p>
      {items.map((x) => (
        <label key={x.id} style={{ display: "flex", gap: ".6rem", alignItems: "center", margin: ".35rem 0" }}>
          <input type="checkbox" checked={isOn(list, x.id)} onChange={(e) => toggle(x.id, e.target.checked)} /> {x.label}
        </label>
      ))}
      {err && <div className="error">{err}</div>}
      {msg && <div className="ok">{msg}</div>}
    </div>
  );
}
