import { webOrigin } from "../lib/webadres";
import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { errText, supabase, wachtwoordFout } from "../lib/supabase";
import { useSession } from "../lib/session";
import { ROBOT_WACHT, useRobotcheck } from "../components/Robotcheck";

export default function Login() {
  const { session, loading } = useSession();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from ?? "/";
  const [mode, setMode] = useState<"in" | "nieuw" | "vergeten">((loc.state as { mode?: "nieuw" } | null)?.mode ?? "in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const rc = useRobotcheck();

  if (!loading && session) return <Navigate to={from} replace />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setMsg(""); setBusy(true);
    try {
      if (!rc.token) throw new Error(ROBOT_WACHT);
      const captchaToken = rc.token;
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } });
        if (error) throw error;
      } else if (mode === "nieuw") {
        { const f = wachtwoordFout(password); if (f) throw new Error(f); }
        const { data, error } = await supabase.auth.signUp({
          email, password, options: { emailRedirectTo: `${webOrigin}${from}`, captchaToken },
        });
        if (error) throw error;
        if (!data.session) setMsg("Gelukt! Kijk in je mail en klik op de bevestigingslink.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${webOrigin}/wachtwoord`, captchaToken });
        if (error) throw error;
        setMsg("Als dit e-mailadres bij ons bekend is, krijg je een mail met een link.");
      }
    } catch (e) {
      setErr(errText(e));
    } finally {
      rc.reset();
      setBusy(false);
    }
  }

  return (
    <div className="wrap" style={{ maxWidth: 440 }}>
      <div style={{ textAlign: "center", margin: "2rem 0 1rem" }}>
        <h1><img src="/logo.svg" alt="Nestmundo" className="login-logo" /></h1>
        <p className="muted">De gezinsapp voor leren, spelen en samen zijn.</p>
      </div>
      <form className="card" onSubmit={submit}>
        <h2>{mode === "in" ? "Inloggen als ouder" : mode === "nieuw" ? "Account maken" : "Wachtwoord vergeten"}</h2>
        <label htmlFor="email">E-mailadres</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        {mode !== "vergeten" && <>
          <label htmlFor="pw">Wachtwoord</label>
          <input id="pw" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} required
            value={password} onChange={(e) => setPassword(e.target.value)} />
          {mode === "nieuw" && <p className="muted" style={{ fontSize: ".85rem", margin: ".25rem 0 0" }}>Minstens 10 tekens, met een hoofdletter, een kleine letter en een cijfer.</p>}
        </>}
        {rc.element}
        {err && <div className="error">{err}</div>}
        {msg && <div className="ok">{msg}</div>}
        <div className="row" style={{ marginTop: "1rem" }}>
          <button disabled={busy}>{mode === "in" ? "Inloggen" : mode === "nieuw" ? "Account maken" : "Stuur link"}</button>
        </div>
        <div className="row" style={{ marginTop: "1rem" }}>
          {mode !== "in" && <button type="button" className="link" onClick={() => setMode("in")}>Ik heb al een account</button>}
          {mode !== "nieuw" && <button type="button" className="link" onClick={() => setMode("nieuw")}>Nieuw gezin aanmelden</button>}
          {mode !== "vergeten" && <button type="button" className="link" onClick={() => setMode("vergeten")}>Wachtwoord vergeten</button>}
        </div>
      </form>
      <div className="card" style={{ textAlign: "center" }}>
        <p>Ben je een kind?</p>
        <Link className="btn terra" to="/kinderen">Inloggen met je plaatjescode</Link>
      </div>
      <p className="muted" style={{ textAlign: "center" }}>Ben je taalcoach? <Link to="/coach">Naar de coachpagina</Link></p>
      <p className="muted" style={{ textAlign: "center" }}>Alleen ouders hebben een e-mailadres nodig.</p>
    </div>
  );
}
