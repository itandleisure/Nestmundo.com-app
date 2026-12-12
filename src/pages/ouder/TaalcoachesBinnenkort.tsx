import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { TALEN } from "../../lib/coaches";
import { ui } from "../../lib/taalpakket";

type Aanmelding = { talen: string[]; voor: string[]; created_at: string };

// Zolang er nog geen coaches te boeken zijn: uitleg (pijnpunt, hoe het werkt, meekijken) en een wachtlijst.
export default function TaalcoachesBinnenkort() {
  const { family } = useSession();
  const formRef = useRef<HTMLDivElement>(null);
  const [aanmelding, setAanmelding] = useState<Aanmelding | null | undefined>(undefined);
  const [talen, setTalen] = useState<string[]>(["es"]);
  const [voor, setVoor] = useState<string[]>(["kinderen"]);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const [heeftLessen, setHeeftLessen] = useState(false);

  useEffect(() => {
    if (!family) return;
    supabase.rpc("mijn_coach_wachtlijst", { p_family_id: family.id }).then(({ data }) => {
      const a = (data as Aanmelding[] | null)?.[0] ?? null;
      setAanmelding(a);
      if (a) { setTalen(a.talen); setVoor(a.voor); }
    });
    // Een testles (door de beheerder ingepland) kan er al zijn, ook al zijn er nog geen coaches te boeken.
    supabase.rpc("mijn_coachlessen", { p_family_id: family.id }).then(({ data }) => setHeeftLessen(((data as unknown[]) ?? []).length > 0));
  }, [family]);

  const wissel = (lijst: string[], zet: (l: string[]) => void, w: string) =>
    zet(lijst.includes(w) ? lijst.filter((x) => x !== w) : [...lijst, w]);

  async function bewaar(aan: boolean) {
    if (!family) return;
    setBezig(true); setFout("");
    const { error } = await supabase.rpc("zet_op_coach_wachtlijst", { p_family_id: family.id, p_talen: talen, p_voor: voor, p_aan: aan });
    setBezig(false);
    if (error) { setFout(errText(error)); return; }
    setAanmelding(aan ? { talen, voor, created_at: new Date().toISOString() } : null);
  }

  const naarFormulier = () => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="tc-landing">
      {heeftLessen && <p><Link className="btn terra" to="/taalcoaches/lessen">{ui("ui.ouder.taalcoachesbinnenkort.onze_lessen")}</Link></p>}
      <div className="tc-hero">
        <span className="tc-label">{ui("ui.ouder.taalcoachesbinnenkort.binnenkort")}</span>
        <h1>{ui("ui.ouder.taalcoachesbinnenkort.je_kind_leert_de_nieuwe")}</h1>
        <p>{ui("ui.ouder.taalcoachesbinnenkort.live_videolessen_in_de_app")}</p>
        {aanmelding
          ? <p className="tc-staat">{ui("ui.ouder.taalcoachesbinnenkort.jullie_staan_op_de_wachtlijst")}</p>
          : <button className="terra" onClick={naarFormulier}>{ui("ui.ouder.taalcoachesbinnenkort.zet_ons_op_de_wachtlijst")}</button>}
      </div>

      <div className="card">
        <h2>{ui("ui.ouder.taalcoachesbinnenkort.herken_je_dit")}</h2>
        <p>{ui("ui.ouder.taalcoachesbinnenkort.je_kind_moet_straks_meekomen")}</p>
        <p><b>{ui("ui.ouder.taalcoachesbinnenkort.bij_nestmundo_hoef_je_je")}</b></p>
      </div>

      <div className="card tc-meekijken">
        <div className="tc-icoon">👀</div>
        <h2>{ui("ui.ouder.taalcoachesbinnenkort.jij_kijkt_mee_wanneer_je")}</h2>
        <p>{ui("ui.ouder.taalcoachesbinnenkort.open_de_les_op_je")}</p>
        <p>{ui("ui.ouder.taalcoachesbinnenkort.jouw_microfoon_en_camera_staan")}</p>
      </div>

      <div className="card">
        <h2>{ui("ui.ouder.taalcoachesbinnenkort.zo_werkt_het")}</h2>
        <ol className="tc-stappen">
          <li><b>{ui("ui.ouder.taalcoachesbinnenkort.kies_een_coach")}</b><span>{ui("ui.ouder.taalcoachesbinnenkort.op_taal_leeftijdsgroep_en_prijs")}</span></li>
          <li><b>{ui("ui.ouder.taalcoachesbinnenkort.gratis_kennismaken")}</b><span>{ui("ui.ouder.taalcoachesbinnenkort.een_kwartiertje_om_te_kijken")}</span></li>
          <li><b>{ui("ui.ouder.taalcoachesbinnenkort.lessen_van_een_uur")}</b><span>{ui("ui.ouder.taalcoachesbinnenkort.gewoon_in_de_app_op")}</span></li>
          <li><b>{ui("ui.ouder.taalcoachesbinnenkort.verslag_en_huiswerk")}</b><span>{ui("ui.ouder.taalcoachesbinnenkort.na_elke_les_lees_je")}</span></li>
        </ol>
      </div>

      <div className="card">
        <h2>{ui("ui.ouder.taalcoachesbinnenkort.veilig_zonder_gedoe")}</h2>
        <ul className="tc-veilig">
          <li>{ui("ui.ouder.taalcoachesbinnenkort.coaches_voor_kinderen_hebben_een")}</li>
          <li>{ui("ui.ouder.taalcoachesbinnenkort.de_coach_ziet_alleen_de")}</li>
          <li>{ui("ui.ouder.taalcoachesbinnenkort.lessen_worden_niet_opgenomen")}</li>
          <li>{ui("ui.ouder.taalcoachesbinnenkort.je_kind_kan_met_een")}</li>
          <li>{ui("ui.ouder.taalcoachesbinnenkort.annuleren_kan_kosteloos_tot_24")}</li>
        </ul>
      </div>

      <div className="card tc-form" ref={formRef}>
        <h2>{aanmelding ? ui("ui.ouder.taalcoachesbinnenkort.jullie_staan_op_de_wachtlijst_2") : ui("ui.ouder.taalcoachesbinnenkort.zet_ons_op_de_wachtlijst")}</h2>
        <p className="muted">{aanmelding
          ? ui("ui.ouder.taalcoachesbinnenkort.zodra_de_eerste_coaches_er")
          : ui("ui.ouder.taalcoachesbinnenkort.we_laten_het_je_een")}</p>
        <label>{ui("ui.ouder.taalcoachesbinnenkort.welke_taal")}</label>
        <div className="row">
          {Object.entries(TALEN).map(([code, naam]) => (
            <button key={code} className={`chip ${talen.includes(code) ? "on" : ""}`} onClick={() => wissel(talen, setTalen, code)}>{naam}</button>
          ))}
        </div>
        <label>{ui("ui.ouder.taalcoachesbinnenkort.voor_wie")}</label>
        <div className="row">
          <button className={`chip ${voor.includes("kinderen") ? "on" : ""}`} onClick={() => wissel(voor, setVoor, "kinderen")}>{ui("ui.ouder.taalcoachesbinnenkort.mijn_kinderen")}</button>
          <button className={`chip ${voor.includes("ouders") ? "on" : ""}`} onClick={() => wissel(voor, setVoor, "ouders")}>{ui("ui.ouder.taalcoachesbinnenkort.mijzelf")}</button>
        </div>
        {fout && <div className="error">{fout}</div>}
        <div className="row" style={{ marginTop: "1rem" }}>
          <button className="terra" disabled={bezig || talen.length === 0 || voor.length === 0} onClick={() => bewaar(true)}>
            {bezig ? ui("ui.ouder.taalcoachesbinnenkort.even_geduld") : aanmelding ? ui("ui.ouder.taalcoachesbinnenkort.keuze_bewaren") : ui("ui.ouder.taalcoachesbinnenkort.zet_ons_op_de_wachtlijst")}
          </button>
          {aanmelding && <button className="link" disabled={bezig} onClick={() => bewaar(false)}>{ui("ui.ouder.taalcoachesbinnenkort.afmelden")}</button>}
        </div>
      </div>

      <p className="muted" style={{ textAlign: "center" }}>{ui("ui.ouder.taalcoachesbinnenkort.geef_je_zelf_taalles")}{" "}<Link to="/coach">{ui("ui.ouder.taalcoachesbinnenkort.meld_je_aan_als_taalcoach")}</Link></p>
    </div>
  );
}

// Klein label op de tegel van het startscherm zolang er nog geen coaches zijn.
export function TaalcoachesTegelTekst() {
  const [live, setLive] = useState<boolean | null>(null);
  useEffect(() => { supabase.rpc("taalcoaches_live").then(({ data }) => setLive(data === true)); }, []);
  return live === false ? <span className="tile-sub">{ui("ui.ouder.taalcoachesbinnenkort.binnenkort")}</span> : null;
}
