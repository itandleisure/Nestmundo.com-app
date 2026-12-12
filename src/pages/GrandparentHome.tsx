import { Link } from "react-router-dom";
import TopBar from "../components/TopBar";
import { useSession } from "../lib/session";
import { GemeldeFotosMelding } from "./ouder/MijnPlekFotos";
import HomeIcoon from "../huisstijl/HomeIcoon";
import "../huisstijl/huisstijl.css";
import { OpaOmaPaneel } from "./OpaOma";
import { useMemo } from "react";
import type { Wie } from "../lib/opaOma";
import { ui } from "../lib/taalpakket";

export default function GrandparentHome() {
  const { member, family } = useSession();
  const wie = useMemo<Wie | null>(() => (member ? { ik: member.id } : null), [member]);
  return (
    <>
      <TopBar />
      <div className="wrap">
        <GemeldeFotosMelding />
        <div className="card">
          <h1>{ui("ui.grandparenthome.welkom")}{" "}{member?.display_name}</h1>
          <p style={{ marginBottom: 0 }}>{ui("ui.grandparenthome.je_bent_lid_van")}{" "}{family?.name}.</p>
        </div>
        {wie && member && <OpaOmaPaneel wie={wie} mijnNaam={member.display_name} />}
        <div className="hometiles">
          <Link className="hometile" data-app="kaart" to="/uitjes"><HomeIcoon id="kaart" emoji="🎡" /><span className="home-label">{ui("ui.grandparenthome.uitjes")}</span></Link>
          <Link className="hometile" data-app="teken" to="/tekenboek"><HomeIcoon id="teken" emoji="📒" /><span className="home-label">{ui("ui.grandparenthome.tekenboek")}</span></Link>
          <Link className="hometile" data-app="voorlezen" to="/voorlezen"><HomeIcoon id="voorlezen" emoji="🎙️" /><span className="home-label">{ui("ui.grandparenthome.voorlezen")}</span></Link>
        </div>
      </div>
    </>
  );
}
