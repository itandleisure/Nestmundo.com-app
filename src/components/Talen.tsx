import { useState } from "react";
import { errText, supabase, type Family, type Member } from "../lib/supabase";
import { talen } from "../lib/lang";
import { taalCodes } from "../lib/taalpakket";

const name = (k?: string | null) => talen().find((l) => l.key === k);
const label = (k?: string | null) => { const l = name(k); return l ? `${l.flag} ${l.label}` : "—"; };

// Bij "leert": Spaans en Engels vooraan, zoals altijd.
const leerOpties = () => [...taalCodes()].sort((a, b) => Number(b !== "nl") - Number(a !== "nl"));

function Keuze({ value, onChange, opties, leeg }: {
  value: string | null; onChange: (v: string | null) => void; opties: readonly string[]; leeg?: string;
}) {
  return (
    <div className="row" style={{ flexWrap: "wrap" }}>
      {leeg && <button type="button" className={`chip ${value === null ? "on" : ""}`} onClick={() => onChange(null)}>{leeg}</button>}
      {opties.map((k) => (
        <button type="button" key={k} className={`chip ${value === k ? "on" : ""}`} onClick={() => onChange(k)}>{label(k)}</button>
      ))}
    </div>
  );
}

// Talen van het hele gezin: de taal van de app en de taal die het gezin leert.
export function GezinTalen({ family, onSaved }: { family: Family; onSaved: () => void }) {
  const [lang, setLang] = useState<string>(family.language);
  const [learn, setLearn] = useState<string | null>(family.learn_language);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  async function save(l: string, le: string | null) {
    setMsg(""); setErr("");
    setLang(l); setLearn(le);
    const { error } = await supabase.from("families").update({ language: l, learn_language: le }).eq("id", family.id);
    if (error) return setErr(errText(error));
    setMsg("Opgeslagen."); onSaved();
  }
  return (
    <div className="card">
      <h2>🌍 Talen van het gezin</h2>
      <p className="muted">Geldt voor iedereen, behalve voor wie hieronder of bij Leerstof een eigen taal heeft gekozen.</p>
      <label>Taal van de app (voorlezen, spelletjes)</label>
      <Keuze value={lang} onChange={(v) => save(v ?? "nl", learn)} opties={taalCodes()} />
      <label style={{ marginTop: ".75rem" }}>Taal die jullie leren (woordjes, winkeltje)</label>
      <Keuze value={learn} onChange={(v) => save(lang, v)} opties={leerOpties()} />
      {err && <div className="error">{err}</div>}
      {msg && <div className="ok">{msg}</div>}
    </div>
  );
}

// Eigen talen van één persoon (jijzelf of een kind). Leeg = de taal van het gezin.
export function PersoonTalen({ member, family, title, onSaved }: { member: Member; family: Family | null; title: string; onSaved: () => void }) {
  const [lang, setLang] = useState<string | null>(member.language ?? null);
  const [learn, setLearn] = useState<string | null>(member.learn_language ?? null);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  async function save(l: string | null, le: string | null) {
    setMsg(""); setErr("");
    setLang(l); setLearn(le);
    const { error } = await supabase.from("family_members").update({ language: l, learn_language: le }).eq("id", member.id);
    if (error) return setErr(errText(error));
    setMsg("Opgeslagen."); onSaved();
  }
  return (
    <div className="card">
      <h2>{title}</h2>
      <label>Taal van de app (voorlezen, spelletjes)</label>
      <Keuze value={lang} onChange={(v) => save(v, learn)} opties={taalCodes()} leeg={`Zoals het gezin (${label(family?.language)})`} />
      <label style={{ marginTop: ".75rem" }}>Leert</label>
      <Keuze value={learn} onChange={(v) => save(lang, v)} opties={leerOpties()} leeg={`Zoals het gezin (${label(family?.learn_language)})`} />
      {err && <div className="error">{err}</div>}
      {msg && <div className="ok">{msg}</div>}
    </div>
  );
}
