import { Link } from "react-router-dom";
import TopBar from "../components/TopBar";
import { useSession } from "../lib/session";
import { GemeldeFotosMelding } from "./ouder/MijnPlekFotos";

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
          <Link className="hometile" data-app="kaart" to="/uitjes"><span className="icon">🎡</span>Uitjes</Link>
          <Link className="hometile" data-app="teken" to="/tekenboek"><span className="icon">📒</span>Tekenboek</Link>
          <Link className="hometile" data-app="voorlezen" to="/voorlezen"><span className="icon">🎙️</span>Voorlezen</Link>
        </div>
      </div>
    </>
  );
}
