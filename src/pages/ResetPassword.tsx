import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { errText, supabase, wachtwoordFout } from "../lib/supabase";
import { ui } from "../lib/taalpakket";

export default function ResetPassword() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const nav = useNavigate();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    { const f = wachtwoordFout(pw); if (f) return setErr(f); }
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) return setErr(errText(error));
    nav("/");
  }
  return (
    <div className="wrap" style={{ maxWidth: 440 }}>
      <form className="card" onSubmit={save}>
        <h2>{ui("ui.resetpassword.nieuw_wachtwoord")}</h2>
        <label htmlFor="pw">{ui("ui.resetpassword.wachtwoord")}</label>
        <input id="pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {err && <div className="error">{err}</div>}
        <button style={{ marginTop: "1rem" }}>{ui("ui.resetpassword.opslaan")}</button>
      </form>
    </div>
  );
}
