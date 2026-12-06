import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useSession } from "../lib/session";

export default function TopBar() {
  const { member, family } = useSession();
  const nav = useNavigate();
  return (
    <header className="top">
      <Link to="/" className="brand"><img src="/logo-donker.svg" alt="Nestmundo" className="brand-logo" />{family ? ` · ${family.name}` : ""}</Link>
      <div className="row">
        {member && <span>{member.avatar} {member.display_name}</span>}
        <button className="link" onClick={async () => { await supabase.auth.signOut(); nav("/inloggen"); }}>Uitloggen</button>
      </div>
    </header>
  );
}
