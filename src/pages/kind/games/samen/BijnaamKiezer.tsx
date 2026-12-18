// Speelnaam kiezen uit vaste woorden (dier + bijvoeglijk naamwoord). Voor het kind (één keer) en voor de ouder.
import { useState } from "react";
import { BIJVOEGLIJK, bijnaamTekst, DIEREN, type Bijnaam } from "../../../../lib/samen";
import { ui } from "../../../../lib/taalpakket";
import "./samen.css";

export default function BijnaamKiezer({ huidig, taal, onKies, uitleg, knop }: { huidig: Bijnaam; taal: string; onKies: (a: string, b: string) => void; uitleg?: string; knop?: string }) {
  const [a, setA] = useState(huidig.bijnaam_a ?? "snel");
  const [b, setB] = useState(huidig.bijnaam_b ?? "uil");
  const t = (["nl", "es", "en", "de"].includes(taal) ? taal : "nl") as "nl";
  return <div className="card sm-bijnaam">
    {uitleg && <p className="muted">{uitleg}</p>}
    <div className="sm-bijnaam-voorbeeld">{DIEREN[b]?.icoon} <b>{bijnaamTekst({ bijnaam_a: a, bijnaam_b: b, nummer: huidig.nummer }, taal)}</b></div>
    <div className="sm-chips">{Object.entries(DIEREN).map(([k, d]) => (
      <button key={k} className={`chip ${k === b ? "on" : ""}`} onClick={() => setB(k)}>{d.icoon} {d[t]}</button>
    ))}</div>
    <div className="sm-chips">{Object.entries(BIJVOEGLIJK).map(([k, w]) => (
      <button key={k} className={`chip ${k === a ? "on" : ""}`} onClick={() => setA(k)}>{w[t]}</button>
    ))}</div>
    <button className="terra" onClick={() => onKies(a, b)}>{knop ?? ui("ui.kind.games.samen.samen.deze_wil_ik")}</button>
  </div>;
}
