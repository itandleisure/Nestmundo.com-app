import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { LEARN_SUBJECTS } from "../../lib/sections";
import { uurTekst } from "../../lib/coaches";
import { verversInBeeld } from "../../lib/verversen";
import { ui, uiv } from "../../lib/taalpakket";

type Les = { id: string; coach_voornaam: string; coach_avatar: string; start_at: string; duur_min: number; ouder_in_buurt: boolean };
type Huiswerk = { coach_voornaam: string; coach_avatar: string; huiswerk: string[] };

// "Vandaag om {tijd} les met {naam}", met de tijd vetgedrukt.
function VandaagOm({ tijd, naam }: { tijd: string; naam: string }) {
  const [voor, na = ""] = uiv("ui.kind.coachlesbanner.vandaag_om_tijd_les_met_naam", { naam }).split("{tijd}");
  return <>{voor}<b>{tijd}</b>{na}</>;
}

// Op het kinderscherm: de les van vandaag met een coach (grote knop), en het huiswerk van de laatste les.
export default function CoachlesBanner() {
  const [les, setLes] = useState<Les | null>(null);
  const [hw, setHw] = useState<Huiswerk | null>(null);
  const [nu, setNu] = useState(Date.now());

  useEffect(() => {
    const laad = () => {
      supabase.rpc("mijn_coachles_kind").then(({ data }) => setLes(((data as Les[]) ?? [])[0] ?? null));
      setNu(Date.now());
    };
    laad();
    supabase.rpc("mijn_huiswerk").then(({ data }) => setHw(((data as Huiswerk[]) ?? [])[0] ?? null));
    return verversInBeeld(laad, 60_000);
  }, []);

  const open = les && nu > new Date(les.start_at).getTime() - 10 * 60_000;
  return (
    <>
      {les && (open
        ? <Link to={`/les/${les.id}`} className="les-banner">
          <span className="big-emoji">{les.coach_avatar}</span>
          <span><b>{uiv("ui.kind.coachlesbanner.les_met_naam", { naam: les.coach_voornaam })}</b><br />{ui("ui.kind.coachlesbanner.tik_hier_naar_de_les")}</span>
        </Link>
        : <div className="les-banner">
          <span className="big-emoji">{les.coach_avatar}</span>
          <span><VandaagOm tijd={uurTekst(les.start_at)} naam={les.coach_voornaam} /></span>
        </div>)}
      {hw && <Link to="/kind/leren" className="les-banner" style={{ background: "#fff" }}>
        <span className="big-emoji">📝</span>
        <span>{uiv("ui.kind.coachlesbanner.huiswerk_van_naam", { naam: hw.coach_voornaam, vakken: hw.huiswerk.map((h) => LEARN_SUBJECTS.find((s) => s.id === h)?.label ?? h).join(", ") })}</span>
      </Link>}
    </>
  );
}
