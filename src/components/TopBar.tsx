import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useSession } from "../lib/session";
import { ui } from "../lib/taalpakket";
import { getDevice } from "../lib/device";
import { wisTabletOuder } from "../lib/tabletOuder";

// Compacte kopbalk: logo links, gezinsnaam alleen als er ruimte is, rechts jouw plaatje en uitloggen.
export default function TopBar() {
  const { member, family } = useSession();
  const nav = useNavigate();
  return (
    <header className="top">
      <Link to="/" className="brand">
        <img src="/logo-donker.svg" alt="Nestmundo" className="brand-logo" />
        {family && <span className="brand-family">{family.name}</span>}
      </Link>
      <div className="top-right">
        {member && <span className="top-me" title={member.display_name}>{member.avatar}<span className="top-name">{member.display_name}</span></span>}
        <button className="link top-out" onClick={async () => { wisTabletOuder(); await supabase.auth.signOut(); nav(getDevice() ? "/kinderen" : "/inloggen"); }}
          aria-label={ui("ui.comp.topbar.uitloggen")} title={ui("ui.comp.topbar.uitloggen")}>{ui("ui.comp.topbar.uitloggen")}</button>
      </div>
    </header>
  );
}
