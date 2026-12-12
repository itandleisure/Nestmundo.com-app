import { ALFABET, isTaal, type Taal } from "./lexicon";
import { pakket, taalCodes, ui } from "../../../../lib/taalpakket";

// Gedeelde onderdelen voor de woordpuzzels: een letterbord op het scherm (geen echt toetsenbord nodig op een tablet)
// en de keuze in welke taal je puzzelt.

export function Toetsen({ taal, onLetter, onWis, uit }: { taal: Taal; onLetter: (l: string) => void; onWis: () => void; uit?: boolean }) {
  return (
    <div className="pz-toetsen">
      {[...ALFABET[taal]].map((l) => <button key={l} disabled={uit} onClick={() => onLetter(l)}>{l}</button>)}
      <button className="wis" disabled={uit} onClick={onWis} aria-label={ui("ui.kind.games.puzzels.toetsen.wissen")}>⌫</button>
    </div>
  );
}

// Elke taal met een alfabet in het taalpakket.
const talen = () => taalCodes().filter(isTaal).map((id) => ({ id, vlag: pakket(id)?.vlag ?? id }));

export function TaalKeuze({ taal, onTaal }: { taal: Taal; onTaal: (t: Taal) => void }) {
  return (
    <div className="row pz-talen">
      {talen().map((t) => (
        <button key={t.id} className={`chip ${taal === t.id ? "on" : ""}`} onClick={() => onTaal(t.id)} aria-label={t.id}>{t.vlag}</button>
      ))}
    </div>
  );
}
