import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { ui } from "../lib/taalpakket";

// Stoppen met Nestmundo (alleen de hoofdouder): het hele gezin met alle gegevens, bestanden en inlogs wordt verwijderd.
// Wat het gezin met andere gezinnen deelde (foto's en reacties bij uitjes, vragen en antwoorden, aanbevelingen) blijft
// altijd staan zonder naam: het hoort bij het uitje en de community. Er is geen keuze om dat bij het opheffen te wissen.
export default function GezinOpheffen({ gezinsnaam }: { gezinsnaam: string }) {
  const [open, setOpen] = useState(false);
  const [bevestiging, setBevestiging] = useState("");
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const [klaar, setKlaar] = useState(false);

  async function opheffen() {
    setBezig(true); setFout("");
    const { data, error } = await supabase.functions.invoke("gezin-opheffen", { body: { bevestiging } });
    if (error) {
      let tekst = ui("ui.comp.gezinopheffen.het_lukte_niet_probeer_het");
      try { tekst = (await (error as { context?: Response }).context?.json())?.error ?? tekst; } catch { /* standaardtekst */ }
      setFout(tekst); setBezig(false); return;
    }
    if ((data as { ok?: boolean })?.ok) {
      setKlaar(true);
      try { localStorage.clear(); } catch { /* niets */ }
      await supabase.auth.signOut().catch(() => {});
    }
    setBezig(false);
  }

  if (klaar) return (
    <div className="card"><h2 style={{ marginTop: 0 }}>{ui("ui.comp.gezinopheffen.jullie_gezin_is_verwijderd")}</h2>
      <p>{ui("ui.comp.gezinopheffen.klaar_gedeeld_bewaard")}</p>
      <a className="btn" href="/inloggen">{ui("ui.comp.gezinopheffen.sluiten")}</a></div>
  );

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>{ui("ui.comp.gezinopheffen.stoppen_met_nestmundo")}</h2>
      {!open ? <>
        <p className="muted" style={{ marginTop: 0 }}>{ui("ui.comp.gezinopheffen.als_hoofdouder_gedeeld_blijft")}</p>
        <button className="secondary" style={{ color: "var(--rood)" }} onClick={() => setOpen(true)}>{ui("ui.comp.gezinopheffen.gezin_opheffen")}</button>
      </> : <>
        <p style={{ marginTop: 0 }}><strong>{ui("ui.comp.gezinopheffen.dit_wordt_allemaal_verwijderd_voor")}</strong></p>
        <ul style={{ paddingLeft: "1.2rem", lineHeight: 1.6 }}>
          <li>{ui("ui.comp.gezinopheffen.alle_gezinsleden_en_hun_inlogs")}</li>
          <li>{ui("ui.comp.gezinopheffen.lijst_prive")}</li>
          <li>{ui("ui.comp.gezinopheffen.lijst_voortgang")}</li>
          <li>{ui("ui.comp.gezinopheffen.supportvragen_en_taallessen_ongebruikte")}</li>
        </ul>
        <p>{ui("ui.comp.gezinopheffen.gedeeld_blijft_altijd")}{" "}<span className="muted">{ui("ui.comp.gezinopheffen.gedeeld_intern")}</span></p>
        <p className="muted">{ui("ui.comp.gezinopheffen.openbare_plekken_die_jullie_op")}</p>
        <p><strong>{ui("ui.comp.gezinopheffen.wil_je_iets_bewaren")}</strong>{" "}{ui("ui.comp.gezinopheffen.doe_dat_eerst_tekeningen_kun")}{" "}<Link to="/tekenboek">{ui("ui.comp.gezinopheffen.tekenboek")}</Link>{ui("ui.comp.gezinopheffen.voorleesstemmen_bewaar_je_bij")}{" "}<Link to="/voorlezen">{ui("ui.comp.gezinopheffen.voorlezen_stemmen_bewaren")}</Link>.</p>
        <label>{ui("ui.comp.gezinopheffen.typ_ter_bevestiging_de_naam")}{" "}<strong>{gezinsnaam}</strong>
          <input type="text" value={bevestiging} onChange={(e) => setBevestiging(e.target.value)} autoComplete="off" /></label>
        <div className="row" style={{ gap: ".5rem", marginTop: ".6rem" }}>
          <button style={{ background: "var(--rood)" }} disabled={bezig || bevestiging.trim().toLowerCase() !== gezinsnaam.trim().toLowerCase()} onClick={opheffen}>
            {bezig ? ui("ui.comp.gezinopheffen.bezig_met_verwijderen") : ui("ui.comp.gezinopheffen.alles_definitief_verwijderen")}</button>
          <button className="secondary" disabled={bezig} onClick={() => { setOpen(false); setBevestiging(""); setFout(""); }}>{ui("ui.comp.gezinopheffen.annuleren")}</button>
        </div>
        {fout && <div className="error">{fout}</div>}
      </>}
    </div>
  );
}
