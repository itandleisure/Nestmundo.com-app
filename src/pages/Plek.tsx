import { Link, useParams, useSearchParams } from "react-router-dom";
import TopBar from "../components/TopBar";
import PlekFotos from "../components/plekfoto/PlekFotos";

// Eén plek van de inspiratiekaart. De kaart zelf linkt hiernaartoe met
// /plek/<plek-ref>?naam=<naam van de plek>, bijvoorbeeld /plek/osm:node%2F123?naam=Speeltuin%20Parque%20Sur.
export default function Plek() {
  const { ref = "" } = useParams();
  const [q] = useSearchParams();
  const naam = q.get("naam") || "Plek op de kaart";
  return (
    <>
      <TopBar />
      <div className="wrap">
        <p><Link to="/">← Terug</Link></p>
        <h1>{naam}</h1>
        <PlekFotos plekRef={ref} />
      </div>
    </>
  );
}
