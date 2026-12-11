// Opa en oma: bellen met de kleinkinderen (met een spelletje erbij), zien wat ze deze week leren en ze iets geven.
// Wat er kan, bepalen de ouders per kleinkind. Werkt met een account (startscherm van opa/oma) en met alleen
// een opa/oma-link (/opa/<link>, zonder account). Mobile first.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import BelScherm from "../components/BelScherm";
import {
  GROETEN, groetTeken, opaOma, useBelgeluid, useOverzicht, vakNaam, type Gesprek, type Kleinkind, type Wie,
} from "../lib/opaOma";
import "../components/belscherm.css";

export function OpaOmaPaneel({ wie, mijnNaam }: { wie: Wie; mijnNaam: string }) {
  const { data } = useOverzicht(wie, 6000);
  const [kinderen, setKinderen] = useState<Kleinkind[] | null>(null);
  const [fout, setFout] = useState("");
  const [gesprek, setGesprek] = useState<string | null>(null);
  const [bezig, setBezig] = useState("");
  const [bedankt, setBedankt] = useState("");

  const laad = useCallback(async () => {
    try {
      const r = await opaOma<{ kinderen: Kleinkind[] }>(wie, { actie: "kleinkinderen" });
      setKinderen(r.kinderen); setFout("");
    } catch (e) { setFout((e as Error).message); }
  }, [wie]);
  useEffect(() => { laad(); }, [laad]);

  // Belt er een kleinkind?
  const g = data?.gesprek;
  const inkomend = g && g.status === "belt" && !g.ik_belde ? g : null;
  const [weg, setWeg] = useState<string | null>(null);
  const toon = inkomend && weg !== inkomend.id && !gesprek ? inkomend : null;
  useBelgeluid(!!toon);
  // Een gesprek dat al loopt (bijvoorbeeld na het verversen van de pagina) weer openen.
  const hervat = useRef(false);
  useEffect(() => {
    if (!hervat.current && g && g.status === "bezig") { hervat.current = true; setGesprek(g.id); }
  }, [g]);

  async function bel(k: Kleinkind) {
    setBezig(`bel-${k.id}`); setFout("");
    try { setGesprek((await opaOma<Gesprek>(wie, { actie: "bel", ander: k.id })).id); }
    catch (e) { setFout((e as Error).message === "bezet" ? `${k.naam} is al aan het bellen. Probeer het straks nog eens.` : (e as Error).message); }
    finally { setBezig(""); }
  }

  async function geef(k: Kleinkind, soort: string, minuten?: number) {
    setBezig(`${k.id}-${soort}-${minuten ?? ""}`); setFout(""); setBedankt("");
    try {
      await opaOma(wie, { actie: "geef", kind: k.id, soort, minuten });
      setBedankt(k.id);
      await laad();
    } catch (e) { setFout((e as Error).message); }
    finally { setBezig(""); }
  }

  if (gesprek) return <BelScherm wie={wie} gesprekId={gesprek} mijnNaam={mijnNaam} onKlaar={() => { setGesprek(null); laad(); }} />;

  return <>
    {toon && <div className="bel-inkomend" role="dialog" aria-label={`${toon.ander.naam} belt`}>
      <div>
        <div className="bel-groot-avatar bel-trilt">{toon.ander.avatar}</div>
        <h2>{toon.ander.naam} belt!</h2>
        <div className="row">
          <button className="bel-opnemen" onClick={async () => {
            setWeg(toon.id);
            try { await opaOma(wie, { actie: "antwoord", gesprek: toon.id, ja: true }); setGesprek(toon.id); } catch { /* al voorbij */ }
          }}>📞 Opnemen</button>
          <button className="bel-ophang" onClick={() => { setWeg(toon.id); opaOma(wie, { actie: "antwoord", gesprek: toon.id, ja: false }).catch(() => {}); }}>Nu niet</button>
        </div>
      </div>
    </div>}

    {fout && <div className="error">{fout}</div>}
    {!kinderen && !fout && <p className="muted">Even laden…</p>}
    {kinderen && !kinderen.length && <div className="card">
      <p style={{ margin: 0 }}>Hier kun je straks bellen met de kleinkinderen, samen een spelletje doen en zien wat ze leren.
        Papa of mama zet in de app aan wat er kan.</p>
    </div>}

    {kinderen?.map((k) => {
      const over = Math.max(0, (k.speeltijd_max ?? 0) - (k.speeltijd_gegeven ?? 0));
      const vakken = (k.vakken ?? []).filter((v) => !v.vak.startsWith("spel"));
      return <div key={k.id} className="card oo-kind">
        <div className="oo-kind-kop">
          <span className="big-emoji">{k.avatar}</span>
          <div><h2 style={{ margin: 0 }}>{k.naam}</h2>
            {k.leren && <span className="muted">{k.vandaag ? `Vandaag ${k.vandaag} keer geoefend` : "Vandaag nog niet geoefend"}</span>}</div>
        </div>
        {k.bellen && <button className="oo-bel" disabled={!!bezig} onClick={() => bel(k)}>📞 Bel {k.naam} (met een spelletje erbij)</button>}

        {k.leren && <>
          <h3 style={{ marginTop: ".6rem" }}>Deze week geleerd</h3>
          {vakken.length ? <ul className="oo-vakken">
            {vakken.map((v) => <li key={v.vak}><span>{vakNaam(v.vak)}</span>
              <span>{v.rondjes}× {v.goed > 0 && <span title="rondjes met een ster">· ⭐ {v.goed}</span>}</span></li>)}
          </ul> : <p className="muted">Deze week nog niets geoefend.</p>}
          {!!k.stickers && <p className="muted">🏅 {k.stickers} {k.stickers === 1 ? "sticker" : "stickers"} verdiend deze week</p>}

          <h3 style={{ marginTop: ".8rem" }}>Stuur {k.naam} iets</h3>
          <div className="oo-geef">
            {GROETEN.map((x) => <button key={x.id} disabled={!!bezig} onClick={() => geef(k, x.id)} aria-label={`Stuur een ${x.naam}`}>
              {x.teken}<small>{x.naam}</small></button>)}
          </div>
          <button className="secondary" style={{ marginTop: ".5rem" }} disabled={!!bezig || !!k.mijn_groeten?.some((x) => x.soort === "sticker")}
            onClick={() => geef(k, "sticker")}>🏅 Sticker voor het stickerboek</button>
          <p className="muted" style={{ marginTop: ".3rem" }}>Eén sticker per dag. Is het stickerboek daarmee vol, dan krijgt {k.naam} extra speeltijd.</p>
          {(k.speeltijd_max ?? 0) > 0 && <>
            <div className="oo-speeltijd">
              {[5, 10, 15].map((m) => <button key={m} className="secondary" disabled={!!bezig || m > over} onClick={() => geef(k, "speeltijd", m)}>⏰ +{m} min</button>)}
            </div>
            <p className="muted" style={{ marginTop: ".3rem" }}>{over > 0
              ? `Extra speeltijd geven: vandaag kan er nog ${over} minuten bij (papa en mama bepalen hoeveel).`
              : "De extra speeltijd voor vandaag is al gegeven. Morgen kan het weer."}</p>
          </>}
          {bedankt === k.id && <div className="ok">Verstuurd! {k.naam} ziet het op de tablet.</div>}
          {!!k.mijn_groeten?.length && <p className="muted">Vandaag gestuurd: {k.mijn_groeten.map((x, i) =>
            <span key={i} title={x.gezien ? "gezien" : "nog niet gezien"}>{groetTeken(x.soort)}{x.soort === "speeltijd" ? ` ${x.minuten} min` : ""}{x.gezien ? "✓" : ""} </span>)}</p>}
        </>}
      </div>;
    })}
  </>;
}

// Opa en oma zonder account: alles via hun eigen opa/oma-link.
export default function GastOpaOma() {
  const { token = "" } = useParams();
  const wie = useMemo<Wie>(() => ({ token }), [token]);
  const { data, fout } = useOverzicht(wie, 60000);
  const kapot = fout === "link";

  return <>
    <header className="top"><span className="brand"><img src="/logo-donker.svg" alt="Nestmundo" className="brand-logo" /></span></header>
    <div className="wrap">
      {kapot ? <div className="card"><p style={{ margin: 0 }}>Deze link werkt niet (meer). Vraag papa of mama om een nieuwe link.</p></div>
        : !data ? <p className="muted">{fout ? "Het laden lukte niet. Is er internet?" : "Even laden…"}</p>
        : <>
          <h1>{data.ik.avatar} Hoi {data.ik.naam}!</h1>
          <OpaOmaPaneel wie={wie} mijnNaam={data.ik.naam} />
          <Link className="card" to={`/opname/${token}`} style={{ display: "block", textDecoration: "none", color: "inherit" }}>
            <strong>🎙️ Een verhaaltje voorlezen</strong>
            <p className="muted" style={{ margin: ".2rem 0 0" }}>Spreek een boekje in. De kleinkinderen horen jouw stem op hun tablet.</p>
          </Link>
          <p className="muted">Deze link is alleen voor jou. Bewaar hem (bijvoorbeeld op je beginscherm) en stuur hem niet door.
            De eerste keer bellen vraagt je telefoon of de camera en microfoon aan mogen: kies <strong>Toestaan</strong>.</p>
        </>}
    </div>
  </>;
}
