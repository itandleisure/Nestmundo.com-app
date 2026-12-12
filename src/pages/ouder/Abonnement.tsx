import { useEffect, useState } from "react";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { BEHEER_URL, androidApp, herstel, koop, kopenMogelijk, pakketten, standServer, standWinkel, type Pakket, type Stand } from "../../lib/abonnement";
import { huidigeLeesTaal, ui, uiv } from "../../lib/taalpakket";

// Abonnement van het gezin (Beheer → Abonnement). Mobile first: één kolom, grote knoppen.
// Kopen kan alleen in de Android-app (Google Play). Op de website staat hoe het zit; betalen via de website volgt later.
export default function Abonnement({ embedded = false }: { embedded?: boolean }) {
  const { family } = useSession();
  const app = kopenMogelijk();
  const [stand, setStand] = useState<Stand | null>(null);
  const [lijst, setLijst] = useState<Pakket[]>([]);
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState("");
  const [fout, setFout] = useState("");

  useEffect(() => {
    if (!family) return;
    (async () => {
      const server = await standServer(family.id);
      setStand(server);
      if (!app) return;
      try {
        const winkel = await standWinkel(family.id);
        if (winkel.actief || !server.actief) setStand(winkel);
        if (!winkel.actief && !server.actief) setLijst(await pakketten(family.id));
      } catch { setFout(ui("ui.ouder.abonnement.niet_klaar")); }
    })();
  }, [family?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const datum = (d: string | null) => (d ? new Date(d).toLocaleDateString(huidigeLeesTaal(), { day: "numeric", month: "long", year: "numeric" }) : "");
  const naam = (p: Pakket) =>
    p.packageType === "ANNUAL" ? ui("ui.ouder.abonnement.per_jaar")
      : p.packageType === "MONTHLY" ? ui("ui.ouder.abonnement.per_maand")
        : p.product.title;

  async function kies(p: Pakket) {
    setFout(""); setMelding(""); setBezig(true);
    try {
      const s = await koop(family!.id, p);
      if (s) { setStand(s); if (s.actief) { setLijst([]); setMelding(ui("ui.ouder.abonnement.gelukt")); } }
    } catch (e) { setFout(uiv("ui.ouder.abonnement.fout", { fout: (e as Error).message ?? "" })); }
    setBezig(false);
  }

  async function herstellen() {
    setFout(""); setMelding(""); setBezig(true);
    try {
      const s = await herstel(family!.id);
      setStand(s);
      if (s.actief) { setLijst([]); setMelding(ui("ui.ouder.abonnement.gelukt")); } else setMelding(ui("ui.ouder.abonnement.niets_gevonden"));
    } catch (e) { setFout(uiv("ui.ouder.abonnement.fout", { fout: (e as Error).message ?? "" })); }
    setBezig(false);
  }

  const winkelNaam = (w: string | null) =>
    w === "PLAY_STORE" ? ui("ui.ouder.abonnement.via_play")
      : w === "STRIPE" || w === "RC_BILLING" ? ui("ui.ouder.abonnement.via_website")
        : w === "APP_STORE" ? ui("ui.ouder.abonnement.via_app_store") : "";

  return (
    <>
      {!embedded && <TopBar />}
      <div className={embedded ? "" : "wrap"} style={{ maxWidth: 620 }}>
        <div className="card">
          <h1>{ui("ui.ouder.abonnement.titel")}</h1>
          <p>{ui("ui.ouder.abonnement.uitleg")}</p>
          {!stand ? <p className="muted">{ui("ui.ouder.abonnement.bezig")}</p> : stand.actief ? <>
            <p className="ok">{ui("ui.ouder.abonnement.actief")}</p>
            {stand.verlooptOp && <p>{uiv(stand.verlengt === false ? "ui.ouder.abonnement.opgezegd" : "ui.ouder.abonnement.verlengt", { datum: datum(stand.verlooptOp) })}</p>}
            {winkelNaam(stand.winkel) && <p className="muted">{winkelNaam(stand.winkel)}</p>}
            {stand.winkel === "PLAY_STORE" && <a className="btn secondary" href={BEHEER_URL} target="_blank" rel="noreferrer">{ui("ui.ouder.abonnement.beheren")}</a>}
          </> : <p>{ui("ui.ouder.abonnement.geen")}</p>}

          {stand && !stand.actief && app && <>
            {lijst.length > 0 && <h2>{ui("ui.ouder.abonnement.kies")}</h2>}
            {lijst.map((p) => (
              <button key={p.identifier} disabled={bezig} onClick={() => kies(p)}
                style={{ display: "flex", justifyContent: "space-between", width: "100%", marginTop: ".6rem" }}>
                <span>{naam(p)}</span><b>{p.product.priceString}</b>
              </button>
            ))}
            <p className="muted" style={{ marginTop: "1rem" }}>{ui("ui.ouder.abonnement.betalen_via_play")}</p>
            <p><button className="link" disabled={bezig} onClick={herstellen}>{ui("ui.ouder.abonnement.herstellen")}</button></p>
          </>}
          {stand && !stand.actief && !app && <p className="muted">{ui(androidApp() ? "ui.ouder.abonnement.niet_klaar" : "ui.ouder.abonnement.alleen_in_app")}</p>}
          {bezig && <p className="muted">{ui("ui.ouder.abonnement.bezig")}</p>}
          {melding && <p className="ok">{melding}</p>}
          {fout && <div className="error">{fout}</div>}
        </div>
      </div>
    </>
  );
}
