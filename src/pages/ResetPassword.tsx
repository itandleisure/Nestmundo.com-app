import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { errText, supabase } from "../lib/supabase";

export default function ResetPassword() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const nav = useNavigate();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return setErr("Kies een wachtwoord van minstens 8 tekens.");
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) return setErr(errText(error));
    nav("/");
  }
  return (
    <div className="wrap" style={{ maxWidth: 440 }}>
      <form className="card" onSubmit={save}>
        <h2>Nieuw wachtwoord</h2>
        <label htmlFor="pw">Wachtwoord</label>
        <input id="pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {err && <div className="error">{err}</div>}
        <button style={{ marginTop: "1rem" }}>Opslaan</button>
      </form>
    </div>
  );
}
