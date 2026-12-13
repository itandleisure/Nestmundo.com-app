import { Link } from "react-router-dom";
import { ui } from "../lib/taalpakket";
import ExtraMinuten from "./ExtraMinuten";

export default function TimeUp({ memberId }: { memberId?: string }) {
  return (
    <div className="overlay">
      <div className="card" style={{ textAlign: "center" }}>
        <div className="big-emoji">⏰</div>
        <h2>{ui("ui.comp.timeup.de_speeltijd_is_op")}</h2>
        <p>{ui("ui.comp.timeup.wil_je_meer_spelen_ga")}</p>
        <div className="row" style={{ justifyContent: "center" }}>
          <Link className="btn terra" to="/kind/leren">{ui("ui.comp.timeup.leren")}</Link>
          <Link className="btn secondary" to="/kind">{ui("ui.comp.timeup.terug")}</Link>
        </div>
        <ExtraMinuten memberId={memberId} />
      </div>
    </div>
  );
}
