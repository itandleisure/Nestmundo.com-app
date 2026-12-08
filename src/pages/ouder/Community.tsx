import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import CommunityVragen, { useCommunityAantallen } from "../../components/CommunityVragen";
import { ONDERWERPEN, onderwerpVan } from "../../lib/community";

// Community: ouders stellen elkaar vragen over emigreren en het leven in een ander land, per onderwerp.
export default function Community() {
  const [params, setParams] = useSearchParams();
  const gekozen = onderwerpVan(params.get("onderwerp"))?.id ?? "alle";
  const aantallen = useCommunityAantallen();
  const totaal = Object.values(aantallen).reduce((a, b) => a + b, 0);
  const kies = (id: string) => setParams(id === "alle" ? {} : { onderwerp: id }, { replace: true });

  return (
    <>
      <TopBar />
      <div className="wrap">
        <p><Link to="/">← Terug</Link></p>
        <h1>💬 Community</h1>
        <p className="muted">Vraag het aan gezinnen die het al hebben meegemaakt. Niemand ziet je naam, en iedereen leest de vragen in de eigen taal.</p>
        <div className="cm-onderwerpen" role="tablist">
          <button role="tab" aria-selected={gekozen === "alle"} className={`chip ${gekozen === "alle" ? "on" : ""}`} onClick={() => kies("alle")}>
            ✨ Alles{totaal ? ` (${totaal})` : ""}
          </button>
          {ONDERWERPEN.map((o) => (
            <button key={o.id} role="tab" aria-selected={gekozen === o.id} className={`chip ${gekozen === o.id ? "on" : ""}`} onClick={() => kies(o.id)}>
              {o.icoon} {o.label}{aantallen[o.id] ? ` (${aantallen[o.id]})` : ""}
            </button>
          ))}
        </div>
        <div className="card">
          <CommunityVragen key={gekozen} onderwerp={gekozen} />
        </div>
        <p className="muted">Dit zijn ervaringen van andere ouders, geen advies van Nestmundo. Zie je iets wat niet klopt of niet hoort? Tik op 🚩 Melden: het bericht verdwijnt meteen.</p>
      </div>
    </>
  );
}
