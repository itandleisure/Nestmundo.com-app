import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { gastApi, type GastInfo } from "../lib/voorlezen";
import InspreekStudio from "./ouder/InspreekStudio";

// Inspreekpagina voor opa en oma met een link (zonder account). Ze zien alleen de boekjes en hun eigen opnames.
export default function GastInspreken() {
  const { token = "" } = useParams();
  const api = useMemo(() => gastApi(token), [token]);
  const [info, setInfo] = useState<GastInfo | null>(null);
  const [fout, setFout] = useState("");

  useEffect(() => {
    api.info().then(setInfo).catch((e) => setFout(e instanceof Error && e.message === "link"
      ? "Deze link werkt niet (meer). Vraag papa of mama om een nieuwe link."
      : "Het laden lukte niet. Is er internet? Probeer het straks nog eens."));
  }, [api]);

  return (
    <>
      <header className="top"><span className="brand"><img src="/logo-donker.svg" alt="Nestmundo" className="brand-logo" /></span></header>
      {fout ? <div className="wrap"><div className="card"><p style={{ margin: 0 }}>{fout}</p></div></div>
        : !info ? <div className="wrap"><p className="muted">Even laden…</p></div>
        : <InspreekStudio api={api} ik={{ member_id: info.member_id, naam: info.naam, avatar: info.avatar }}
          boven={<>
            <p style={{ margin: 0 }}><Link to={`/opa/${token}`}>← Naar de kleinkinderen</Link></p>
            <h1>{info.avatar} Hoi {info.naam}!</h1>
            <div className="card">
              <p style={{ marginTop: 0 }}><strong>Lees een verhaaltje voor de kinderen.</strong> Zo gaat het:</p>
              <ol style={{ paddingLeft: "1.2rem", lineHeight: 1.6 }}>
                <li>Kies hieronder een boekje.</li>
                <li>Druk op <strong>🎙️ Opnemen</strong> en lees de tekst voor. Druk daarna op <strong>Stop</strong>.</li>
                <li>Luister even terug als je wilt, en druk op <strong>✅ Bewaren</strong>. Dan ga je vanzelf naar de volgende bladzijde.</li>
                <li>Liever op je eigen manier? Kies <strong>✏️ Op mijn eigen manier</strong> en pas de tekst aan, of vertel het helemaal zelf.</li>
              </ol>
              <p className="muted" style={{ marginBottom: 0 }}>De eerste keer vraagt je telefoon of de microfoon aan mag: kies <strong>Toestaan</strong>.
                Je hoeft niet alles in één keer te doen: open de link later gewoon opnieuw. Alleen het gezin hoort je opnames.</p>
            </div>
          </>} />}
    </>
  );
}
