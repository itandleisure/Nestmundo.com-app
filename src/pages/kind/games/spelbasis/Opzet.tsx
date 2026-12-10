import { useState } from "react";
import type { Leeftijd } from "./shared";
import { SpelKop } from "../../../../huisstijl/Spel";

export interface Instellingen {
  leeftijd: Leeftijd;
  tegenstanders: number;
}

// Startscherm voor een spel: kies hoeveel computerspelers meedoen.
// De moeilijkheid volgt uit de leeftijdsgroep van het kind (door de ouder ingesteld), niet uit een keuze in het spel.
export default function Opzet(props: {
  titel: string;
  icoon: string;
  vak: string; // id voor icoon en kleur in de huisstijl
  regels: (l: Leeftijd) => string[];
  standaardLeeftijd: Leeftijd;
  onStart: (i: Instellingen) => void;
}) {
  const leeftijd = props.standaardLeeftijd;
  const [tegenstanders, setTegenstanders] = useState(1);
  return (
    <div className="nm-opzet">
      <SpelKop id={props.vak} titel={props.titel} />
      <h2>Tegen hoeveel vogels speel je?</h2>
      <div className="row">
        {[1, 2, 3].map((n) => (
          <button key={n} className={`chip nm-groot ${n === tegenstanders ? "on" : ""}`} onClick={() => setTegenstanders(n)}>
            {["🦉", "🦉🐦", "🦉🐦🐥"][n - 1]} {n}
          </button>
        ))}
      </div>
      <div className="card" style={{ marginTop: "1.2rem" }}>
        <strong>Zo speel je</strong>
        <ul className="nm-regels">{props.regels(leeftijd).map((r) => <li key={r}>{r}</li>)}</ul>
      </div>
      <button className="terra nm-groot" onClick={() => props.onStart({ leeftijd, tegenstanders })}>▶ Start</button>
    </div>
  );
}
