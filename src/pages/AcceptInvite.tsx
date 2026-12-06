import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { errText, supabase } from "../lib/supabase";
import { useSession } from "../lib/session";

export default function AcceptInvite() {
  const { token = "" } = useParams();
  const { session, member, loading, reload } = useSession();
  const nav = useNavigate();
  const [err, setErr] = useState("");
  if (loading) return null;
  if (!session) return <Navigate to="/inloggen" replace state={{ from: `/uitnodiging/${token}` }} />;
  if (member) return (
    <div className="wrap"><div className="card"><p>Je hoort al bij een gezin.</p><a href="/">Naar de app</a></div></div>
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
        <h2>Je bent uitgenodigd</h2>
        <p>Je bent uitgenodigd om mee te doen in een gezin op Nestmundo.</p>
        {err && <div className="error">{err}</div>}
        <button onClick={accept}>Uitnodiging aannemen</button>
      </div>
    </div>
  );
}
