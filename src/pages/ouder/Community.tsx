import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import CommunityVragen, { hulpGezien, telPerOnderwerp, useCommunityTellingen, useHulpGevraagd, useLandkennis } from "../../components/CommunityVragen";
import { HOE, LANDEN, ONDERWERPEN, bewaarLand, bewaardLand, landVan, onderwerpVan, type Hoe, type Kennis } from "../../lib/community";
import { errText, supabase } from "../../lib/supabase";

// Community: ouders stellen elkaar vragen over het leven in een land. Eerst kies je het land (Spanje, Nederland,
// Duitsland, Engeland), daarna het onderwerp. Zo geeft een Spanjaard tips over Spanje en een Nederlander over Nederland.
export default function Community() {
  const [params, setParams] = useSearchParams();
  const tellingen = useCommunityTellingen();
  const land = landVan(params.get("land") ?? bewaardLand());
  const kiesLand = params.get("kies") === "land";
  const gekozen = params.get("onderwerp") === "alle" ? "alle" : onderwerpVan(params.get("onderwerp"))?.id ?? null;
  const alleenOpen = params.get("open") === "1" && gekozen === "alle";
  const hulp = useHulpGevraagd();
  const kennis = useLandkennis();

  useEffect(() => { if (land) bewaarLand(land.id); }, [land]);
  useEffect(() => { if (alleenOpen) hulpGezien(); }, [alleenOpen]);

  const zet = (nieuw: Record<string, string | null>) => {
    const p: Record<string, string> = {};
    const alles = { land: land?.id ?? null, onderwerp: gekozen, open: alleenOpen ? "1" : null, ...nieuw };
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
        <KunJijHelpen hulp={hulp} open={(id) => zet({ land: id, onderwerp: "alle", open: "1", kies: null })} />
        <LandenDieIkKen kennis={kennis} />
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
          <h1>{gekozen ? (ow ? `${ow.icoon} ${ow.label}` : alleenOpen ? "🙋 Kun jij helpen?" : "✨ Alle vragen") : "💬 Community"}</h1>
          <button className="cm-landknop" onClick={() => zet({ kies: "land" })} aria-label={`Land: ${land.naam}. Ander land kiezen`}>
            <span aria-hidden="true">{land.vlag}</span> {land.naam} <span aria-hidden="true">▾</span>
          </button>
        </div>

        {alleenOpen && <p className="muted">Deze vragen over {land.naam} hebben nog geen antwoord. Jij kent {land.naam}: weet jij het?</p>}
        {!gekozen && <>
          <KunJijHelpen hulp={hulp} open={(id) => zet({ land: id, onderwerp: "alle", open: "1" })} />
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
          <LandenDieIkKen kennis={kennis} />
        </>}

        {gekozen && <CommunityVragen key={`${land.id}:${gekozen}:${alleenOpen}`} land={land.id} onderwerp={gekozen} alleenOpen={alleenOpen} />}

        <p className="muted cm-voet">Dit zijn ervaringen van andere ouders, geen advies van Nestmundo. Zie je iets wat niet klopt of niet hoort? Tik op 🚩 Melden: het bericht verdwijnt meteen.</p>
      </div>
    </>
  );
}

// Vragen zonder antwoord over landen die jij kent.
function KunJijHelpen({ hulp, open }: { hulp: { land: string; aantal: number; nieuw: number }[]; open: (land: string) => void }) {
  if (!hulp.length) return null;
  return (
    <div className="cm-hulp">
      <strong>🙋 Kun jij helpen?</strong>
      {hulp.map((h) => {
        const l = landVan(h.land);
        if (!l) return null;
        return (
          <button key={h.land} className="cm-hulp-rij" onClick={() => { hulpGezien(); open(h.land); }}>
            <span aria-hidden="true">{l.vlag}</span>
            <span>{h.aantal === 1 ? "1 vraag" : `${h.aantal} vragen`} over {l.naam} {h.aantal === 1 ? "wacht" : "wachten"} op een antwoord{h.nieuw ? <b className="gv-nieuw cm-hulp-nieuw">{h.nieuw} nieuw</b> : null}</span>
            <span aria-hidden="true">›</span>
          </button>
        );
      })}
    </div>
  );
}

// "Landen die ik ken": eerst een voorstel uit de verhuisroute, daarna wat je zelf kiest.
function LandenDieIkKen({ kennis }: { kennis: Kennis[] | null }) {
  const [bewerk, setBewerk] = useState(false);
  const [keuze, setKeuze] = useState<Record<string, Hoe | "">>({});
  const [err, setErr] = useState("");
  if (!kennis) return null;
  const voorstel = kennis.length > 0 && kennis.every((k) => k.voorstel);
  const tekst = (k: Kennis) => `${landVan(k.land)?.vlag ?? ""} ${HOE.find((h) => h.id === k.hoe)?.tekst.toLowerCase() ?? ""}`;

  async function bewaar(lijst: Kennis[]) {
    setErr("");
    const { error } = await supabase.rpc("zet_landkennis", { p_landen: lijst.map((k) => ({ land: k.land, hoe: k.hoe })) });
    if (error) return setErr(errText(error));
    setBewerk(false);
    window.dispatchEvent(new Event("community-kennis"));
  }
  const open = () => { setKeuze(Object.fromEntries(kennis.map((k) => [k.land, k.hoe]))); setBewerk(true); };

  return (
    <div className="cm-kennis">
      <strong>🌍 Landen die jij kent</strong>
      <p className="muted" style={{ margin: ".2rem 0 .5rem" }}>Dan zie je vragen over die landen die nog geen antwoord hebben. Zo help je ook gezinnen die naar jouw oude land verhuizen.</p>
      {kennis.length > 0
        ? <p style={{ margin: "0 0 .5rem" }}>{kennis.map((k) => <span key={k.land} className="cm-kennis-land">{landVan(k.land)?.naam}: {tekst(k).replace(/^\S+ /, "")}</span>)}</p>
        : <p className="muted" style={{ margin: "0 0 .5rem" }}>Nog geen landen gekozen.</p>}
      <div className="row">
        {voorstel && <button onClick={() => bewaar(kennis)}>Klopt, bewaren</button>}
        <button className={voorstel ? "link" : "secondary"} onClick={open}>{kennis.length ? "Aanpassen" : "Landen kiezen"}</button>
      </div>
      {voorstel && <p className="muted" style={{ margin: ".4rem 0 0", fontSize: ".85rem" }}>Voorstel op basis van jullie verhuisroute. Na bewaren staat bij je antwoorden bijvoorbeeld "woonde in Nederland", zonder je naam.</p>}
      {err && <div className="error">{err}</div>}
      {bewerk && <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="cm-kennis-titel">
        <div className="card pb-blad">
          <h2 id="cm-kennis-titel">Welke landen ken jij goed?</h2>
          <p className="muted" style={{ marginTop: 0 }}>Bij je antwoorden staat dan bijvoorbeeld "woonde in Nederland". Je naam staat er nooit bij.</p>
          {LANDEN.map((l) => (
            <div key={l.id} className="cm-kennis-keuze">
              <label htmlFor={`kk-${l.id}`}><span aria-hidden="true">{l.vlag}</span> {l.naam}</label>
              <select id={`kk-${l.id}`} value={keuze[l.id] ?? ""} onChange={(e) => setKeuze((k) => ({ ...k, [l.id]: e.target.value as Hoe | "" }))}>
                <option value="">Ken ik niet goed</option>
                {HOE.map((h) => <option key={h.id} value={h.id}>{h.tekst}</option>)}
              </select>
            </div>
          ))}
          {err && <div className="error">{err}</div>}
          <div className="row" style={{ marginTop: ".75rem" }}>
            <button onClick={() => bewaar(Object.entries(keuze).filter(([, h]) => h).map(([land, hoe]) => ({ land, hoe: hoe as Hoe })))}>Bewaren</button>
            <button className="secondary" onClick={() => setBewerk(false)}>Annuleren</button>
          </div>
        </div>
      </div>}
    </div>
  );
}
