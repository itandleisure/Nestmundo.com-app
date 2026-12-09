import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

// Stoppen met Nestmundo (alleen de hoofdouder): het hele gezin met alle gegevens, bestanden en inlogs wordt verwijderd.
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
      let tekst = "Het lukte niet. Probeer het later nog eens.";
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
    <div className="card"><h2 style={{ marginTop: 0 }}>Jullie gezin is verwijderd</h2>
      <p>Alle gegevens, foto's, tekeningen en opnames zijn weg. Bedankt dat jullie Nestmundo gebruikten.</p>
      <a className="btn" href="/inloggen">Sluiten</a></div>
  );

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Stoppen met Nestmundo</h2>
      {!open ? <>
        <p className="muted" style={{ marginTop: 0 }}>Als hoofdouder kun je jullie gezin opheffen. Dan wordt alles verwijderd.</p>
        <button className="secondary" style={{ color: "var(--rood)" }} onClick={() => setOpen(true)}>Gezin opheffen…</button>
      </> : <>
        <p style={{ marginTop: 0 }}><strong>Dit wordt allemaal verwijderd, voor altijd:</strong></p>
        <ul style={{ paddingLeft: "1.2rem", lineHeight: 1.6 }}>
          <li>alle gezinsleden en hun inlogs, ook die van de kinderen en van opa en oma</li>
          <li>tekeningen, voorleesopnames, foto's bij uitjes, notities en tips</li>
          <li>sterren, speeltijd, instellingen, de verhuisgids en jullie vragen in de community</li>
          <li>supportvragen en taallessen (ongebruikte lessen uit een pakket vervallen)</li>
        </ul>
        <p className="muted">Openbare plekken die jullie op de Uitjes-kaart zetten, blijven staan zonder jullie naam. Facturen van
          betalingen bewaart de betaaldienst, omdat dat wettelijk moet.</p>
        <p><strong>Wil je iets bewaren?</strong> Doe dat eerst: tekeningen kun je delen vanuit het <Link to="/tekenboek">Tekenboek</Link>,
          voorleesstemmen bewaar je bij <Link to="/voorlezen">Voorlezen → 💾 Stemmen bewaren</Link>.</p>
        <label>Typ ter bevestiging de naam van jullie gezin: <strong>{gezinsnaam}</strong>
          <input type="text" value={bevestiging} onChange={(e) => setBevestiging(e.target.value)} autoComplete="off" /></label>
        <div className="row" style={{ gap: ".5rem", marginTop: ".6rem" }}>
          <button style={{ background: "var(--rood)" }} disabled={bezig || bevestiging.trim().toLowerCase() !== gezinsnaam.trim().toLowerCase()} onClick={opheffen}>
            {bezig ? "Bezig met verwijderen…" : "Alles definitief verwijderen"}</button>
          <button className="secondary" disabled={bezig} onClick={() => { setOpen(false); setBevestiging(""); setFout(""); }}>Annuleren</button>
        </div>
        {fout && <div className="error">{fout}</div>}
      </>}
    </div>
  );
}
