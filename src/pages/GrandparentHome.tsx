import { Link } from "react-router-dom";
import TopBar from "../components/TopBar";
import { useSession } from "../lib/session";
import { GemeldeFotosMelding } from "./ouder/MijnPlekFotos";
import HomeIcoon from "../huisstijl/HomeIcoon";
import "../huisstijl/huisstijl.css";

export default function GrandparentHome() {
  const { member, family } = useSession();
  return (
    <>
      <TopBar />
      <div className="wrap">
        <GemeldeFotosMelding />
        <div className="card">
          <h1>Welkom, {member?.display_name}</h1>
          <p>Je bent lid van {family?.name}. Binnenkort kun je hier foto's en filmpjes van de kleinkinderen zien,
            samen spelletjes spelen en berichtjes sturen.</p>
        </div>
        <div className="hometiles">
          <Link className="hometile" data-app="kaart" to="/uitjes"><HomeIcoon id="kaart" emoji="🎡" /><span className="home-label">Uitjes</span></Link>
          <Link className="hometile" data-app="teken" to="/tekenboek"><HomeIcoon id="teken" emoji="📒" /><span className="home-label">Tekenboek</span></Link>
          <Link className="hometile" data-app="voorlezen" to="/voorlezen"><HomeIcoon id="voorlezen" emoji="🎙️" /><span className="home-label">Voorlezen</span></Link>
        </div>
      </div>
    </>
  );
}
