// Opa en oma: bellen met de kleinkinderen (met een spelletje erbij), zien wat ze deze week leren en ze iets geven.
// Wat er kan, bepalen de ouders per kleinkind. Werkt met een account (startscherm van opa/oma) en met alleen
// een opa/oma-link (/opa/<link>, zonder account). Mobile first.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import BelScherm from "../components/BelScherm";
import {
  GROETEN, groetTeken, laatstGezien, opaOma, useBelgeluid, useOverzicht, vakNaam, type Gesprek, type Kleinkind, type OnlineStatus, type Wie,
} from "../lib/opaOma";
import "../components/belscherm.css";
import { InAppTip } from "../components/MicrofoonHulp";
import { ui, uiv } from "../lib/taalpakket";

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
    catch (e) { setFout((e as Error).message === "bezet" ? uiv("ui.opaoma.naam_is_al_aan_het_bellen", { naam: k.naam }) : (e as Error).message); }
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

  const onlineVan = (id: string) => data?.contacten.find((c) => c.id === id)?.online ?? null;

  if (gesprek) return <BelScherm wie={wie} gesprekId={gesprek} mijnNaam={mijnNaam} onKlaar={() => { setGesprek(null); laad(); }} />;

  return <>
    {toon && <div className="bel-inkomend" role="dialog" aria-label={`${toon.ander.naam} belt`}>
      <div>
        <div className="bel-groot-avatar bel-trilt">{toon.ander.avatar}</div>
        <h2>{uiv("ui.opaoma.naam_belt", { naam: toon.ander.naam })}</h2>
        <div className="row">
          <button className="bel-opnemen" onClick={async () => {
            setWeg(toon.id);
            try { await opaOma(wie, { actie: "antwoord", gesprek: toon.id, ja: true }); setGesprek(toon.id); } catch { /* al voorbij */ }
          }}>{ui("ui.opaoma.opnemen")}</button>
          <button className="bel-ophang" onClick={() => { setWeg(toon.id); opaOma(wie, { actie: "antwoord", gesprek: toon.id, ja: false }).catch(() => {}); }}>{ui("ui.opaoma.nu_niet")}</button>
        </div>
      </div>
    </div>}

    {fout && <div className="error">{fout}</div>}
    {!kinderen && !fout && <p className="muted">{ui("ui.opaoma.even_laden")}</p>}
    {kinderen && !kinderen.length && <div className="card">
      <p style={{ margin: 0 }}>{ui("ui.opaoma.hier_kun_je_straks_bellen")}</p>
    </div>}

    {kinderen?.map((k) => {
      const over = Math.max(0, (k.speeltijd_max ?? 0) - (k.speeltijd_gegeven ?? 0));
      const vakken = (k.vakken ?? []).filter((v) => !v.vak.startsWith("spel"));
      return <div key={k.id} className="card oo-kind">
        <div className="oo-kind-kop">
          <span className="big-emoji">{k.avatar}</span>
          <div><h2 style={{ margin: 0 }}>{k.naam}</h2>
            {k.leren && <span className="muted">{k.vandaag ? uiv("ui.opaoma.vandaag_vandaag_keer_geoefend", { vandaag: k.vandaag }) : ui("ui.opaoma.vandaag_nog_niet_geoefend")}</span>}</div>
        </div>
        {k.bellen && <OnlineRegel naam={k.naam} online={data?.contacten.find((c) => c.id === k.id)?.online} />}
        {k.bellen && <button className={`oo-bel ${onlineVan(k.id)?.status === "weg" ? "oo-bel-stil" : ""}`}
          disabled={!!bezig || onlineVan(k.id)?.status === "bezet"} onClick={() => bel(k)}>
          {onlineVan(k.id)?.status === "weg" ? uiv("ui.opaoma.online_toch_bellen", { naam: k.naam }) : uiv("ui.opaoma.bel_naam_met_een_spelletje", { naam: k.naam })}</button>}
        {!k.bellen && <p className="muted" style={{ margin: ".3rem 0 0" }}>{uiv("ui.opaoma.online_bellen_staat_uit", { naam: k.naam })}</p>}

        {k.leren && <>
          <h3 style={{ marginTop: ".6rem" }}>{ui("ui.opaoma.deze_week_geleerd")}</h3>
          {vakken.length ? <ul className="oo-vakken">
            {vakken.map((v) => <li key={v.vak}><span>{vakNaam(v.vak)}</span>
              <span>{v.rondjes}× {v.goed > 0 && <span title={ui("ui.opaoma.rondjes_met_een_ster")}>· ⭐ {v.goed}</span>}</span></li>)}
          </ul> : <p className="muted">{ui("ui.opaoma.deze_week_nog_niets_geoefend")}</p>}
          {!!k.stickers && <p className="muted">{uiv("ui.opaoma.stickers_b_verdiend_deze_week", { stickers: k.stickers, b: k.stickers === 1 ? "sticker" : "stickers" })}</p>}

          <h3 style={{ marginTop: ".8rem" }}>{uiv("ui.opaoma.stuur_naam_iets", { naam: k.naam })}</h3>
          <div className="oo-geef">
            {GROETEN.map((x) => <button key={x.id} disabled={!!bezig} onClick={() => geef(k, x.id)} aria-label={uiv("ui.opaoma.stuur_een_naam", { naam: x.naam })}>
              {x.teken}<small>{x.naam}</small></button>)}
          </div>
          <button className="secondary" style={{ marginTop: ".5rem" }} disabled={!!bezig || !!k.mijn_groeten?.some((x) => x.soort === "sticker")}
            onClick={() => geef(k, "sticker")}>{ui("ui.opaoma.sticker_voor_het_stickerboek")}</button>
          <p className="muted" style={{ marginTop: ".3rem" }}>{uiv("ui.opaoma.een_sticker_per_dag_is", { naam: k.naam })}</p>
          {(k.speeltijd_max ?? 0) > 0 && <>
            <div className="oo-speeltijd">
              {[5, 10, 15].map((m) => <button key={m} className="secondary" disabled={!!bezig || m > over} onClick={() => geef(k, "speeltijd", m)}>{uiv("ui.opaoma.m_min", { m })}</button>)}
            </div>
            <p className="muted" style={{ marginTop: ".3rem" }}>{over > 0
              ? uiv("ui.opaoma.extra_speeltijd_geven_vandaag_kan", { over })
              : ui("ui.opaoma.de_extra_speeltijd_voor_vandaag")}</p>
          </>}
          {bedankt === k.id && <div className="ok">{uiv("ui.opaoma.verstuurd_naam_ziet_het_op", { naam: k.naam })}</div>}
          {!!k.mijn_groeten?.length && <p className="muted">{ui("ui.opaoma.vandaag_gestuurd")}{" "}{k.mijn_groeten.map((x, i) =>
            <span key={i} title={x.gezien ? "gezien" : ui("ui.opaoma.nog_niet_gezien")}>{groetTeken(x.soort)}{x.soort === "speeltijd" ? ` ${x.minuten} min` : ""}{x.gezien ? "✓" : ""} </span>)}</p>}
        </>}
      </div>;
    })}
  </>;
}

// Is het kleinkind nu in de app? Groen bolletje = nu online (een oproep komt meteen binnen), oranje = aan het bellen,
// grijs = niet online, met wanneer het kind er voor het laatst was. Alleen als de ouders "online zien" aan hebben.
function OnlineRegel({ naam, online }: { naam: string; online: OnlineStatus | null | undefined }) {
  if (!online) return null;
  const tekst = online.status === "online" ? uiv("ui.opaoma.online_nu_online", { naam })
    : online.status === "bezet" ? uiv("ui.opaoma.online_aan_het_bellen", { naam })
    : laatstGezien(online.laatst);
  return <p className={`oo-online oo-online-${online.status}`} role="status">
    <span className="oo-bolletje" aria-hidden="true" />{tekst}
  </p>;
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
      {kapot ? <div className="card"><p style={{ margin: 0 }}>{ui("ui.opaoma.deze_link_werkt_niet_meer")}</p></div>
        : !data ? <p className="muted">{fout ? ui("ui.opaoma.het_laden_lukte_niet_is") : ui("ui.opaoma.even_laden")}</p>
        : <>
          <h1>{uiv("ui.opaoma.avatar_hoi_naam", { avatar: data.ik.avatar, naam: data.ik.naam })}</h1>
          <InAppTip />
          <OpaOmaPaneel wie={wie} mijnNaam={data.ik.naam} />
          <Link className="card" to={`/opname/${token}`} style={{ display: "block", textDecoration: "none", color: "inherit" }}>
            <strong>{ui("ui.opaoma.een_verhaaltje_voorlezen")}</strong>
            <p className="muted" style={{ margin: ".2rem 0 0" }}>{ui("ui.opaoma.spreek_een_boekje_in_de")}</p>
          </Link>
          <p className="muted">{ui("ui.opaoma.deze_link_is_alleen_voor")}{" "}<strong>{ui("ui.opaoma.toestaan")}</strong>.</p>
        </>}
    </div>
  </>;
}
