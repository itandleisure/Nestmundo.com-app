import { useState } from "react";
import { errText, supabase, type Family, type Member } from "../lib/supabase";
import { talen } from "../lib/lang";
import { taalCodes, ui, uiv } from "../lib/taalpakket";
import { useSession } from "../lib/session";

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
  const { member: ik } = useSession();
  // Heb je zelf een eigen taal gekozen, dan verandert de taal van het gezin jouw schermen niet. Zeg dat erbij.
  const eigen = ik?.language && ik.language !== lang ? ik.language : null;
  async function save(l: string, le: string | null) {
    setMsg(""); setErr("");
    setLang(l); setLearn(le);
    const { error } = await supabase.from("families").update({ language: l, learn_language: le }).eq("id", family.id);
    if (error) return setErr(errText(error));
    setMsg(ui("ui.comp.opgeslagen")); onSaved();
  }
  return (
    <div className="card">
      <h2>{ui("ui.comp.talen.talen_van_het_gezin")}</h2>
      <p className="muted">{ui("ui.comp.talen.geldt_voor_iedereen_behalve_voor")}</p>
      <label>{ui("ui.comp.talen.taal_van_de_app_voorlezen")}</label>
      <Keuze value={lang} onChange={(v) => save(v ?? "nl", learn)} opties={taalCodes()} />
      {eigen && <p className="muted">{uiv("ui.comp.talen.eigen_taal_ingesteld", { a: label(eigen) })}</p>}
      <label style={{ marginTop: ".75rem" }}>{ui("ui.comp.talen.taal_die_jullie_leren_woordjes")}</label>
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
    setMsg(ui("ui.comp.opgeslagen")); onSaved();
  }
  return (
    <div className="card">
      <h2>{title}</h2>
      <label>{ui("ui.comp.talen.taal_van_de_app_voorlezen")}</label>
      <Keuze value={lang} onChange={(v) => save(v, learn)} opties={taalCodes()} leeg={uiv("ui.comp.talen.zoals_het_gezin_a", { a: label(family?.language) })} />
      <label style={{ marginTop: ".75rem" }}>{ui("ui.comp.talen.leert")}</label>
      <Keuze value={learn} onChange={(v) => save(lang, v)} opties={leerOpties()} leeg={uiv("ui.comp.talen.zoals_het_gezin_a", { a: label(family?.learn_language) })} />
      {err && <div className="error">{err}</div>}
      {msg && <div className="ok">{msg}</div>}
    </div>
  );
}
