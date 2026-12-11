import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import CommunityVragen, { telPerOnderwerp, useCommunityTellingen } from "../../components/CommunityVragen";
import { LANDEN, ONDERWERPEN, bewaarLand, bewaardLand, landVan, onderwerpVan } from "../../lib/community";

// Community: ouders stellen elkaar vragen over het leven in een land. Eerst kies je het land (Spanje, Nederland,
// Duitsland, Engeland), daarna het onderwerp. Zo geeft een Spanjaard tips over Spanje en een Nederlander over Nederland.
export default function Community() {
  const [params, setParams] = useSearchParams();
  const tellingen = useCommunityTellingen();
  const land = landVan(params.get("land") ?? bewaardLand());
  const kiesLand = params.get("kies") === "land";
  const gekozen = params.get("onderwerp") === "alle" ? "alle" : onderwerpVan(params.get("onderwerp"))?.id ?? null;

  useEffect(() => { if (land) bewaarLand(land.id); }, [land]);

  const zet = (nieuw: Record<string, string | null>) => {
    const p: Record<string, string> = {};
    const alles = { land: land?.id ?? null, onderwerp: gekozen, ...nieuw };
    for (const [k, v] of Object.entries(alles)) if (v) p[k] = v;
    setParams(p, { replace: false });
    window.scrollTo(0, 0);
  };
  const perLand = (id: string) => tellingen.filter((r) => r.land === id).reduce((a, r) => a + r.aantal, 0);
  const vragen = (n: number) => (n ? `${n} ${n === 1 ? "vraag" : "vragen"}` : "Nog geen vragen");

  // Stap 1: welk land?
  if (!land || kiesLand) return (
    <>
      <TopBar />
      <div className="wrap cm">
        <p><Link to="/">← Terug</Link></p>
        <h1>💬 Community</h1>
        <p className="muted">Vraag het aan gezinnen die het land al kennen. Niemand ziet je naam, en iedereen leest de vragen in de eigen taal.</p>
        <h2 className="cm-stap">Over welk land gaat je vraag?</h2>
        <div className="cm-landen">
          {LANDEN.map((l) => (
            <button key={l.id} className={`cm-land ${land?.id === l.id ? "on" : ""}`} onClick={() => zet({ land: l.id, kies: null })}>
              <span className="cm-vlag" aria-hidden="true">{l.vlag}</span>
              <strong>{l.naam}</strong>
              <span className="muted">{vragen(perLand(l.id))}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );

  const aantallen = telPerOnderwerp(tellingen, land.id);
  const ow = gekozen && gekozen !== "alle" ? onderwerpVan(gekozen) : null;

  return (
    <>
      <TopBar />
      <div className="wrap cm">
        <p>{gekozen ? <button className="link" onClick={() => zet({ onderwerp: null })}>← Alle onderwerpen</button> : <Link to="/">← Terug</Link>}</p>
        <div className="cm-kop">
          <h1>{gekozen ? (ow ? `${ow.icoon} ${ow.label}` : "✨ Alle vragen") : "💬 Community"}</h1>
          <button className="cm-landknop" onClick={() => zet({ kies: "land" })} aria-label={`Land: ${land.naam}. Ander land kiezen`}>
            <span aria-hidden="true">{land.vlag}</span> {land.naam} <span aria-hidden="true">▾</span>
          </button>
        </div>

        {!gekozen && <>
          <p className="muted">Waar gaat je vraag over? Kies een onderwerp om de vragen van andere gezinnen te lezen, of stel zelf een vraag.</p>
          <div className="cm-tegels">
            {ONDERWERPEN.map((o) => (
              <button key={o.id} className="cm-tegel" onClick={() => zet({ onderwerp: o.id })}>
                <span className="cm-tegel-icoon" aria-hidden="true">{o.icoon}</span>
                <strong>{o.label}</strong>
                <span className="muted">{aantallen[o.id] ? vragen(aantallen[o.id]) : "Stel de eerste vraag"}</span>
              </button>
            ))}
          </div>
          <button className="secondary cm-alles" onClick={() => zet({ onderwerp: "alle" })}>✨ Alle vragen over {land.naam} bekijken</button>
        </>}

        {gekozen && <CommunityVragen key={`${land.id}:${gekozen}`} land={land.id} onderwerp={gekozen} />}

        <p className="muted cm-voet">Dit zijn ervaringen van andere ouders, geen advies van Nestmundo. Zie je iets wat niet klopt of niet hoort? Tik op 🚩 Melden: het bericht verdwijnt meteen.</p>
      </div>
    </>
  );
}
