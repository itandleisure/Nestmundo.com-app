import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import CommunityVragen, { hulpGezien, telPerOnderwerp, useCommunityTellingen, useHulpGevraagd, useLandkennis } from "../../components/CommunityVragen";
import { HOE, LANDEN, ONDERWERPEN, bewaarLand, bewaardLand, landVan, onderwerpVan, type Hoe, type Kennis } from "../../lib/community";
import { errText, supabase } from "../../lib/supabase";
import { ui, uiv } from "../../lib/taalpakket";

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
  const vragen = (n: number) => (n ? `${n} ${n === 1 ? "vraag" : "vragen"}` : ui("ui.ouder.community.nog_geen_vragen"));

  // Stap 1: welk land?
  if (!land || kiesLand) return (
    <>
      <TopBar />
      <div className="wrap cm">
        <p><Link to="/">{ui("ui.ouder.community.terug")}</Link></p>
        <h1>{ui("ui.ouder.community.community")}</h1>
        <p className="muted">{ui("ui.ouder.community.vraag_het_aan_gezinnen_die")}</p>
        <h2 className="cm-stap">{ui("ui.ouder.community.over_welk_land_gaat_je")}</h2>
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
        <p>{gekozen ? <button className="link" onClick={() => zet({ onderwerp: null })}>{ui("ui.ouder.community.alle_onderwerpen")}</button> : <Link to="/">{ui("ui.ouder.community.terug")}</Link>}</p>
        <div className="cm-kop">
          <h1>{gekozen ? (ow ? `${ow.icoon} ${ow.label}` : alleenOpen ? ui("ui.ouder.community.kun_jij_helpen") : ui("ui.ouder.community.alle_vragen")) : "💬 Community"}</h1>
          <button className="cm-landknop" onClick={() => zet({ kies: "land" })} aria-label={uiv("ui.ouder.community.land_naam_ander_land_kiezen", { naam: land.naam })}>
            <span aria-hidden="true">{land.vlag}</span> {land.naam} <span aria-hidden="true">▾</span>
          </button>
        </div>

        {alleenOpen && <p className="muted">{uiv("ui.ouder.community.deze_vragen_over_naam_hebben", { naam: land.naam, naam2: land.naam })}</p>}
        {!gekozen && <>
          <KunJijHelpen hulp={hulp} open={(id) => zet({ land: id, onderwerp: "alle", open: "1" })} />
          <p className="muted">{ui("ui.ouder.community.waar_gaat_je_vraag_over")}</p>
          <div className="cm-tegels">
            {ONDERWERPEN.map((o) => (
              <button key={o.id} className="cm-tegel" onClick={() => zet({ onderwerp: o.id })}>
                <span className="cm-tegel-icoon" aria-hidden="true">{o.icoon}</span>
                <strong>{o.label}</strong>
                <span className="muted">{aantallen[o.id] ? vragen(aantallen[o.id]) : ui("ui.ouder.community.stel_de_eerste_vraag")}</span>
              </button>
            ))}
          </div>
          <button className="secondary cm-alles" onClick={() => zet({ onderwerp: "alle" })}>{uiv("ui.ouder.community.alle_vragen_over_naam_bekijken", { naam: land.naam })}</button>
          <LandenDieIkKen kennis={kennis} />
        </>}

        {gekozen && <CommunityVragen key={`${land.id}:${gekozen}:${alleenOpen}`} land={land.id} onderwerp={gekozen} alleenOpen={alleenOpen} />}

        <p className="muted cm-voet">{ui("ui.ouder.community.dit_zijn_ervaringen_van_andere")}</p>
      </div>
    </>
  );
}

// Vragen zonder antwoord over landen die jij kent.
function KunJijHelpen({ hulp, open }: { hulp: { land: string; aantal: number; nieuw: number }[]; open: (land: string) => void }) {
  if (!hulp.length) return null;
  return (
    <div className="cm-hulp">
      <strong>{ui("ui.ouder.community.kun_jij_helpen")}</strong>
      {hulp.map((h) => {
        const l = landVan(h.land);
        if (!l) return null;
        return (
          <button key={h.land} className="cm-hulp-rij" onClick={() => { hulpGezien(); open(h.land); }}>
            <span aria-hidden="true">{l.vlag}</span>
            <span>{uiv("ui.ouder.community.a_over_naam_c_op", { a: h.aantal === 1 ? "1 vraag" : `${h.aantal} vragen`, naam: l.naam, c: h.aantal === 1 ? "wacht" : "wachten" })}{h.nieuw ? <b className="gv-nieuw cm-hulp-nieuw">{uiv("ui.ouder.community.nieuw_nieuw", { nieuw: h.nieuw })}</b> : null}</span>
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
      <strong>{ui("ui.ouder.community.landen_die_jij_kent")}</strong>
      <p className="muted" style={{ margin: ".2rem 0 .5rem" }}>{ui("ui.ouder.community.dan_zie_je_vragen_over")}</p>
      {kennis.length > 0
        ? <p style={{ margin: "0 0 .5rem" }}>{kennis.map((k) => <span key={k.land} className="cm-kennis-land">{landVan(k.land)?.naam}: {tekst(k).replace(/^\S+ /, "")}</span>)}</p>
        : <p className="muted" style={{ margin: "0 0 .5rem" }}>{ui("ui.ouder.community.nog_geen_landen_gekozen")}</p>}
      <div className="row">
        {voorstel && <button onClick={() => bewaar(kennis)}>{ui("ui.ouder.community.klopt_bewaren")}</button>}
        <button className={voorstel ? "link" : "secondary"} onClick={open}>{kennis.length ? ui("ui.ouder.community.aanpassen") : ui("ui.ouder.community.landen_kiezen")}</button>
      </div>
      {voorstel && <p className="muted" style={{ margin: ".4rem 0 0", fontSize: ".85rem" }}>{ui("ui.ouder.community.voorstel_op_basis_van_jullie")}</p>}
      {err && <div className="error">{err}</div>}
      {bewerk && <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="cm-kennis-titel">
        <div className="card pb-blad">
          <h2 id="cm-kennis-titel">{ui("ui.ouder.community.welke_landen_ken_jij_goed")}</h2>
          <p className="muted" style={{ marginTop: 0 }}>{ui("ui.ouder.community.bij_je_antwoorden_staat_dan")}</p>
          {LANDEN.map((l) => (
            <div key={l.id} className="cm-kennis-keuze">
              <label htmlFor={`kk-${l.id}`}><span aria-hidden="true">{l.vlag}</span> {l.naam}</label>
              <select id={`kk-${l.id}`} value={keuze[l.id] ?? ""} onChange={(e) => setKeuze((k) => ({ ...k, [l.id]: e.target.value as Hoe | "" }))}>
                <option value="">{ui("ui.ouder.community.ken_ik_niet_goed")}</option>
                {HOE.map((h) => <option key={h.id} value={h.id}>{h.tekst}</option>)}
              </select>
            </div>
          ))}
          {err && <div className="error">{err}</div>}
          <div className="row" style={{ marginTop: ".75rem" }}>
            <button onClick={() => bewaar(Object.entries(keuze).filter(([, h]) => h).map(([land, hoe]) => ({ land, hoe: hoe as Hoe })))}>{ui("ui.ouder.community.bewaren")}</button>
            <button className="secondary" onClick={() => setBewerk(false)}>{ui("ui.ouder.community.annuleren")}</button>
          </div>
        </div>
      </div>}
    </div>
  );
}
