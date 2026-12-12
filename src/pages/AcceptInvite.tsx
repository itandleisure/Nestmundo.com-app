import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { errText, supabase } from "../lib/supabase";
import { useSession } from "../lib/session";
import { ui } from "../lib/taalpakket";

export default function AcceptInvite() {
  const { token = "" } = useParams();
  const { session, member, loading, reload } = useSession();
  const nav = useNavigate();
  const [err, setErr] = useState("");
  if (loading) return null;
  if (!session) return <Navigate to="/inloggen" replace state={{ from: `/uitnodiging/${token}` }} />;
  if (member) return (
    <div className="wrap"><div className="card"><p>{ui("ui.acceptinvite.je_hoort_al_bij_een")}</p><a href="/">{ui("ui.acceptinvite.naar_de_app")}</a></div></div>
  );
  async function accept() {
    const { error } = await supabase.rpc("accept_invite", { p_token: token });
    if (error) return setErr(errText(error));
    await reload();
    nav("/");
  }
  return (
    <div className="wrap" style={{ maxWidth: 480 }}>
      <div className="card">
        <h2>{ui("ui.acceptinvite.je_bent_uitgenodigd")}</h2>
        <p>{ui("ui.acceptinvite.je_bent_uitgenodigd_om_mee")}</p>
        {err && <div className="error">{err}</div>}
        <button onClick={accept}>{ui("ui.acceptinvite.uitnodiging_aannemen")}</button>
      </div>
    </div>
  );
}
