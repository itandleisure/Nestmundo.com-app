import { webOrigin } from "../lib/webadres";
import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { errText, supabase, wachtwoordFout } from "../lib/supabase";
import { useSession } from "../lib/session";
import { ROBOT_WACHT, useRobotcheck } from "../components/Robotcheck";
import { ui } from "../lib/taalpakket";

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
        if (!data.session) setMsg(ui("ui.login.gelukt_kijk_in_je_mail"));
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${webOrigin}/wachtwoord`, captchaToken });
        if (error) throw error;
        setMsg(ui("ui.login.als_dit_e_mailadres_bij"));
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
        <p className="muted">{ui("ui.login.de_gezinsapp_voor_leren_spelen")}</p>
      </div>
      <form className="card" onSubmit={submit}>
        <h2>{mode === "in" ? ui("ui.login.inloggen_als_ouder") : mode === "nieuw" ? ui("ui.login.account_maken") : ui("ui.login.wachtwoord_vergeten")}</h2>
        <label htmlFor="email">{ui("ui.login.e_mailadres")}</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        {mode !== "vergeten" && <>
          <label htmlFor="pw">{ui("ui.login.wachtwoord")}</label>
          <input id="pw" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} required
            value={password} onChange={(e) => setPassword(e.target.value)} />
          {mode === "nieuw" && <p className="muted" style={{ fontSize: ".85rem", margin: ".25rem 0 0" }}>{ui("ui.login.minstens_10_tekens_met_een")}</p>}
        </>}
        {rc.element}
        {err && <div className="error">{err}</div>}
        {msg && <div className="ok">{msg}</div>}
        <div className="row" style={{ marginTop: "1rem" }}>
          <button disabled={busy}>{mode === "in" ? ui("ui.login.inloggen") : mode === "nieuw" ? ui("ui.login.account_maken") : ui("ui.login.stuur_link")}</button>
        </div>
        <div className="row" style={{ marginTop: "1rem" }}>
          {mode !== "in" && <button type="button" className="link" onClick={() => setMode("in")}>{ui("ui.login.ik_heb_al_een_account")}</button>}
          {mode !== "nieuw" && <button type="button" className="link" onClick={() => setMode("nieuw")}>{ui("ui.login.nieuw_gezin_aanmelden")}</button>}
          {mode !== "vergeten" && <button type="button" className="link" onClick={() => setMode("vergeten")}>{ui("ui.login.wachtwoord_vergeten")}</button>}
        </div>
      </form>
      <div className="card" style={{ textAlign: "center" }}>
        <p>{ui("ui.login.ben_je_een_kind")}</p>
        <Link className="btn terra" to="/kinderen">{ui("ui.login.inloggen_met_je_plaatjescode")}</Link>
      </div>
      <p className="muted" style={{ textAlign: "center" }}>{ui("ui.login.ben_je_taalcoach")}{" "}<Link to="/coach">{ui("ui.login.naar_de_coachpagina")}</Link></p>
      <p className="muted" style={{ textAlign: "center" }}>{ui("ui.login.alleen_ouders_hebben_een_e")}</p>
    </div>
  );
}
