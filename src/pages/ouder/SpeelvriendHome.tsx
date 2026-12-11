// Startscherm voor een gratis speelvriend-gezin: alleen Samen spelen, met de stappen om de tablet klaar te zetten.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { supabase, type Member } from "../../lib/supabase";
import { getDevice } from "../../lib/device";
import { SamenVerzoekMelding } from "./SamenSpelenOuder";

export default function SpeelvriendHome() {
  const { family, member } = useSession();
  const [kids, setKids] = useState<Member[] | null>(null);
  useEffect(() => {
    if (!family) return;
    supabase.from("family_members").select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at")
      .eq("family_id", family.id).eq("role", "child").order("created_at").then(({ data }) => setKids((data as Member[]) ?? []));
  }, [family]);
  const tablet = !!getDevice();

  return <>
    <TopBar />
    <div className="wrap" style={{ maxWidth: 560 }}>
      <h1>Hoi {member?.display_name}!</h1>
      <SamenVerzoekMelding />
      <Link to="/samenspelen" className="card" style={{ display: "block", textDecoration: "none", color: "inherit" }}>
        <strong>🌍 Samen spelen</strong>
        <p style={{ margin: ".25rem 0 0" }}>Vriendjes, speelnamen en met wie je kind speelde →</p>
      </Link>
      <div className="card">
        <strong>Zo gaat je kind spelen</strong>
        <ol style={{ margin: ".5rem 0 0", paddingLeft: "1.2rem" }}>
          <li>{kids && kids.length > 0 ? <>Kind toegevoegd: {kids.map((k) => `${k.avatar} ${k.display_name}`).join(", ")} ✅</> : <Link to="/kind-toevoegen">Voeg je kind toe</Link>}</li>
          <li>{tablet ? "Deze tablet of telefoon is klaargezet ✅" : <><Link to="/tablet">Zet de tablet of telefoon klaar</Link> waarop je kind speelt.</>}</li>
          <li>Je kind logt in met de plaatjescode en kiest <b>Samen spelen</b>.</li>
        </ol>
      </div>
      <div className="card">
        <strong>💛 Gratis speelvriendje</strong>
        <p style={{ margin: ".25rem 0 0" }}>Een gezin met een abonnement heeft jullie uitgenodigd. Jullie kind kan gratis online spelen met de kinderen
          van gezinnen met een abonnement: geen chat, geen reclame, alleen vriendjes die jullie zelf goedkeuren.
          Wil je alles van Nestmundo? Kijk op <a href="https://www.nestmundo.com" target="_blank" rel="noopener">nestmundo.com</a>.</p>
      </div>
      <div className="row">
        <Link className="btn secondary" to="/kind-toevoegen">Kind toevoegen</Link>
        <Link className="btn secondary" to="/beheer">Beheer</Link>
      </div>
    </div>
  </>;
}
