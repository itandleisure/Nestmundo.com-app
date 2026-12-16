import { useState } from "react";
import { COMPUTER_SPELERS, type Leeftijd } from "./shared";
import Figuurtje from "../../../../huisstijl/Figuurtje";
import { SpelKop } from "../../../../huisstijl/Spel";
import { ui } from "../../../../lib/taalpakket";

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
      <h2>{ui("ui.kind.games.spelbasis.opzet.tegen_hoeveel_vogels_speel_je")}</h2>
      <div className="row">
        {[1, 2, 3].map((n) => (
          <button key={n} className={`chip nm-groot ${n === tegenstanders ? "on" : ""}`} onClick={() => setTegenstanders(n)}>
            <span className="nm-opzet-figuren">{COMPUTER_SPELERS.slice(0, n).map((c) => <Figuurtje key={c.karakter} naam={c.karakter} size={40} />)}</span>
            {n}
          </button>
        ))}
      </div>
      <div className="card" style={{ marginTop: "1.2rem" }}>
        <strong>{ui("ui.kind.games.spelbasis.opzet.zo_speel_je")}</strong>
        <ul className="nm-regels">{props.regels(leeftijd).map((r) => <li key={r}>{r}</li>)}</ul>
      </div>
      <button className="terra nm-groot" onClick={() => props.onStart({ leeftijd, tegenstanders })}>{ui("ui.kind.games.spelbasis.opzet.start")}</button>
    </div>
  );
}
