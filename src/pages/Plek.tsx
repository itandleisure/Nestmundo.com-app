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

const REDENEN = [
  { id: "prive", tekst: "Het is een woonhuis of privéadres" },
  { id: "klopt_niet", tekst: "De plek bestaat niet (meer) of staat op de verkeerde plek" },
  { id: "ongepast", tekst: "Niet geschikt voor kinderen of ongepaste tekst" },
  { id: "anders", tekst: "Iets anders" },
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
      else setErr("Geen internet. Open Uitjes een keer met internet, dan staat dit uitje daarna ook op je telefoon.");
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

  const naam = plek?.naam || q.get("naam") || "Plek op de kaart";

  async function duim() {
    if (!plek) return;
    const { error } = await supabase.rpc("plek_duim", { p_id: plek.id });
    if (error) return setErr(errText(error));
    laad();
  }

  async function verwijder() {
    if (!plek || !confirm("Deze plek van de kaart halen? De foto's erbij verdwijnen ook.")) return;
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
        <p><Link to={volwassen ? "/uitjes" : "/"}>← Uitjes</Link></p>
        {!offline && <UitgelichteFoto key={fotoVersie} plekRef={ref} />}
        {plek ? <PlekKop p={plek} /> : <h1>{naam}</h1>}
        {!eigenId && <p className="muted">Uit OpenStreetMap.</p>}
        {!eigenId && info && <p><a className="btn secondary" href={info} target="_blank" rel="noreferrer">🌐 Website</a></p>}
        {err && <div className="error">{err}</div>}
        {melding && <div className="ok">{melding}</div>}
        {plek && volwassen && (
          <div className="row" style={{ gap: ".5rem", flexWrap: "wrap", margin: ".75rem 0" }}>
            {plek.status === "zichtbaar" && !offline && <button className={plek.mijn_duim ? "terra" : "secondary"} onClick={duim}>👍 {plek.mijn_duim ? "Leuk gevonden" : "Leuk!"}{plek.duimpjes ? ` (${plek.duimpjes})` : ""}</button>}
            {plek.lat != null && <a className="btn secondary" href={routeLink(plek.lat, plek.lng!)} target="_blank" rel="noreferrer">🧭 Route</a>}
            {info
              ? <a className="btn secondary" href={info} target="_blank" rel="noreferrer">🌐 Website</a>
              : <a className="btn secondary" href={zoekLink(plek.naam, plek.plaats)} target="_blank" rel="noreferrer">🔎 Info zoeken</a>}
            {plek.van_ons && !offline && <Link className="btn secondary" to={`/uitjes?bewerk=${plek.id}`}>✏️ Aanpassen</Link>}
            {plek.van_ons && !offline && <button className="secondary" onClick={verwijder}>Verwijderen</button>}
            {!plek.van_ons && !offline && <button className="link" onClick={() => { setMelding(""); setMelden(true); }}>🚩 Plek melden</button>}
          </div>
        )}
        {eigenId && !plek && !err && <p className="muted">Even laden…</p>}
        {volwassen && <PlekNotitie plekRef={ref} />}
        {volwassen && <PlekReacties plekRef={ref} />}
        <h2>Foto's</h2>
        {offline ? <p className="muted">📴 Foto's zie je weer als je internet hebt.</p> : <PlekFotos plekRef={ref} onUitgelicht={() => setFotoVersie((v) => v + 1)} />}
        {melden && plek && (
          <MeldPlek plek={plek} sluit={() => setMelden(false)} gemeld={() => {
            setMelden(false);
            setMelding(plek.van_nestmundo
              ? "Bedankt voor je melding. Iemand van Nestmundo bekijkt deze plek."
              : "Bedankt voor je melding. De plek is meteen van de kaart gehaald en wordt bekeken.");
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
    if (!reden) return setErr("Kies waarom je deze plek meldt.");
    setBezig(true);
    const { error } = await supabase.rpc("meld_plek", { p_id: plek.id, p_reden: reden, p_toelichting: toelichting || null });
    setBezig(false);
    if (error) return setErr(errText(error));
    gemeld();
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="meldplek-titel">
      <div className="card">
        <h2 id="meldplek-titel">Plek melden</h2>
        <p className="muted">{plek.van_nestmundo
          ? "Iemand van Nestmundo bekijkt je melding."
          : "De plek verdwijnt meteen van de kaart. Het gezin dat hem plaatste of iemand van Nestmundo bekijkt hem daarna."} Niemand ziet wie meldde.</p>
        {REDENEN.map((r) => (
          <label key={r.id} className="plekfoto-vinkje">
            <input type="radio" name="reden" value={r.id} checked={reden === r.id} onChange={() => setReden(r.id)} />
            <span>{r.tekst}</span>
          </label>
        ))}
        <label htmlFor="mp-toel">Toelichting (niet verplicht)</label>
        <textarea id="mp-toel" maxLength={300} value={toelichting} onChange={(e) => setToelichting(e.target.value)} style={{ minHeight: 70 }} />
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ marginTop: ".75rem" }}>
          <button className="terra" disabled={bezig} onClick={verstuur}>Plek melden</button>
          <button className="secondary" onClick={sluit}>Annuleren</button>
        </div>
      </div>
    </div>
  );
}
