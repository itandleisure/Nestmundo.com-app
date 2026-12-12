import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import TopBar from "../components/TopBar";
import PlekFotos from "../components/plekfoto/PlekFotos";
import UitgelichteFoto from "../components/plekfoto/UitgelichteFoto";
import { PlekNotitie, PlekReacties } from "../components/PlekReacties";
import { useSession } from "../lib/session";
import { errText, supabase } from "../lib/supabase";
import { routeLink, veiligeLink, zoekLink, type KaartPlek } from "../lib/kaart";
import { isNetwerkFout, leesOffline, metLimiet } from "../lib/offline";
import { PlekKop } from "./ouder/Uitjes";
import { ui, uiv } from "../lib/taalpakket";

const REDENEN = [
  { id: "prive", tekst: ui("ui.plek.het_is_een_woonhuis_of") },
  { id: "klopt_niet", tekst: ui("ui.plek.de_plek_bestaat_niet_meer") },
  { id: "ongepast", tekst: ui("ui.plek.niet_geschikt_voor_kinderen_of") },
  { id: "anders", tekst: ui("ui.plek.iets_anders") },
];

// Eén plek bij Uitjes: gegevens, duimpje, route en foto's.
// Adres: /plek/<plek-ref>?naam=<naam>. plek-ref is "plek:<id>" (eigen plek) of "osm:node/123" (OpenStreetMap).
export default function Plek() {
  const { ref = "" } = useParams();
  const [q] = useSearchParams();
  const nav = useNavigate();
  const { member, session } = useSession();
  const uid = session?.user.id ?? "";
  const [offline, setOffline] = useState(false);
  const eigenId = ref.startsWith("plek:") ? ref.slice(5) : null;
  const [plek, setPlek] = useState<KaartPlek | null>(null);
  const [err, setErr] = useState("");
  const [melding, setMelding] = useState("");
  const [melden, setMelden] = useState(false);
  const [fotoVersie, setFotoVersie] = useState(0);
  const volwassen = !!member && member.role !== "child";

  const laad = useCallback(async () => {
    if (!eigenId) return;
    const { data, error } = await metLimiet(supabase.rpc("kaart_plek", { p_id: eigenId }));
    if (error && isNetwerkFout(error)) {
      // Geen internet: het uitje uit de lijst die op dit toestel staat.
      setOffline(true);
      const oud = uid ? leesOffline<KaartPlek[]>(uid, "uitjes")?.data.find((p) => p.id === eigenId) : undefined;
      if (oud) setPlek(oud);
      else setErr(ui("ui.plek.geen_internet_open_uitjes_een"));
      return;
    }
    setOffline(false);
    setErr(error ? errText(error) : "");
    setPlek(((data as KaartPlek[]) ?? [])[0] ?? null);
  }, [eigenId, uid]);
  useEffect(() => { laad(); }, [laad]);
  useEffect(() => {
    const opnieuw = () => laad();
    window.addEventListener("online", opnieuw);
    return () => window.removeEventListener("online", opnieuw);
  }, [laad]);

  const naam = plek?.naam || q.get("naam") || ui("ui.plek.plek_op_de_kaart");

  async function duim() {
    if (!plek) return;
    const { error } = await supabase.rpc("plek_duim", { p_id: plek.id });
    if (error) return setErr(errText(error));
    laad();
  }

  async function verwijder() {
    if (!plek || !confirm(ui("ui.plek.deze_plek_van_de_kaart"))) return;
    const { data, error } = await supabase.rpc("plek_verwijderen", { p_id: plek.id });
    if (error) return setErr(errText(error));
    const bestanden = (data as string[]) ?? [];
    if (bestanden.length) await supabase.storage.from("plek-fotos").remove(bestanden);
    nav("/uitjes", { replace: true });
  }

  const info = plek ? veiligeLink(plek.info_link) : veiligeLink(q.get("site") ?? "");

  return (
    <>
      <TopBar />
      <div className="wrap">
        <p><Link to={volwassen ? "/uitjes" : "/"}>{ui("ui.plek.uitjes")}</Link></p>
        {!offline && <UitgelichteFoto key={fotoVersie} plekRef={ref} />}
        {plek ? <PlekKop p={plek} /> : <h1>{naam}</h1>}
        {!eigenId && <p className="muted">{ui("ui.plek.uit_openstreetmap")}</p>}
        {!eigenId && info && <p><a className="btn secondary" href={info} target="_blank" rel="noreferrer">{ui("ui.plek.website")}</a></p>}
        {err && <div className="error">{err}</div>}
        {melding && <div className="ok">{melding}</div>}
        {plek && volwassen && (
          <div className="row" style={{ gap: ".5rem", flexWrap: "wrap", margin: ".75rem 0" }}>
            {plek.status === "zichtbaar" && !offline && <button className={plek.mijn_duim ? "terra" : "secondary"} onClick={duim}>👍 {plek.mijn_duim ? ui("ui.plek.leuk_gevonden") : ui("ui.plek.leuk")}{plek.duimpjes ? ` (${plek.duimpjes})` : ""}</button>}
            {plek.lat != null && <a className="btn secondary" href={routeLink(plek.lat, plek.lng!)} target="_blank" rel="noreferrer">{ui("ui.plek.route")}</a>}
            {info
              ? <a className="btn secondary" href={info} target="_blank" rel="noreferrer">{ui("ui.plek.website")}</a>
              : <a className="btn secondary" href={zoekLink(plek.naam, plek.plaats)} target="_blank" rel="noreferrer">{ui("ui.plek.info_zoeken")}</a>}
            {plek.van_ons && !offline && <Link className="btn secondary" to={`/uitjes?bewerk=${plek.id}`}>{ui("ui.plek.aanpassen")}</Link>}
            {plek.van_ons && !offline && <button className="secondary" onClick={verwijder}>{ui("ui.plek.verwijderen")}</button>}
            {!plek.van_ons && !offline && <button className="link" onClick={() => { setMelding(""); setMelden(true); }}>{ui("ui.plek.plek_melden")}</button>}
          </div>
        )}
        {eigenId && !plek && !err && <p className="muted">{ui("ui.plek.even_laden")}</p>}
        {volwassen && <PlekNotitie plekRef={ref} />}
        {volwassen && <PlekReacties plekRef={ref} />}
        <h2>{ui("ui.plek.foto_s")}</h2>
        {offline ? <p className="muted">{ui("ui.plek.foto_s_zie_je_weer")}</p> : <PlekFotos plekRef={ref} onUitgelicht={() => setFotoVersie((v) => v + 1)} />}
        {melden && plek && (
          <MeldPlek plek={plek} sluit={() => setMelden(false)} gemeld={() => {
            setMelden(false);
            setMelding(plek.van_nestmundo
              ? ui("ui.plek.bedankt_voor_je_melding_iemand")
              : ui("ui.plek.bedankt_voor_je_melding_de"));
            laad();
          }} />
        )}
      </div>
    </>
  );
}

function MeldPlek({ plek, sluit, gemeld }: { plek: KaartPlek; sluit: () => void; gemeld: () => void }) {
  const [reden, setReden] = useState("");
  const [toelichting, setToelichting] = useState("");
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);

  async function verstuur() {
    if (!reden) return setErr(ui("ui.plek.kies_waarom_je_deze_plek"));
    setBezig(true);
    const { error } = await supabase.rpc("meld_plek", { p_id: plek.id, p_reden: reden, p_toelichting: toelichting || null });
    setBezig(false);
    if (error) return setErr(errText(error));
    gemeld();
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="meldplek-titel">
      <div className="card">
        <h2 id="meldplek-titel">{ui("ui.plek.plek_melden_2")}</h2>
        <p className="muted">{uiv("ui.plek.a_niemand_ziet_wie_meldde", { a: plek.van_nestmundo
          ? ui("ui.plek.iemand_van_nestmundo_bekijkt_je")
          : ui("ui.plek.de_plek_verdwijnt_meteen_van") })}</p>
        {REDENEN.map((r) => (
          <label key={r.id} className="plekfoto-vinkje">
            <input type="radio" name="reden" value={r.id} checked={reden === r.id} onChange={() => setReden(r.id)} />
            <span>{r.tekst}</span>
          </label>
        ))}
        <label htmlFor="mp-toel">{ui("ui.plek.toelichting_niet_verplicht")}</label>
        <textarea id="mp-toel" maxLength={300} value={toelichting} onChange={(e) => setToelichting(e.target.value)} style={{ minHeight: 70 }} />
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ marginTop: ".75rem" }}>
          <button className="terra" disabled={bezig} onClick={verstuur}>{ui("ui.plek.plek_melden_2")}</button>
          <button className="secondary" onClick={sluit}>{ui("ui.plek.annuleren")}</button>
        </div>
      </div>
    </div>
  );
}
