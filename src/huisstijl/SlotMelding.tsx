// Melding als een kind (gratis speelvriend-account) op een tegel met een slotje tikt.
// Bewust geen knop om te kopen: kinderen vragen het aan papa of mama.
import { speak } from "../lib/words";

export default function SlotMelding({ wat, onSluit }: { wat: string; onSluit: () => void }) {
  const tekst = `${wat} zit in heel Nestmundo. Vraag papa of mama of dat kan!`;
  return <div className="slot-scherm" role="dialog" aria-modal="true" onClick={onSluit}>
    <div className="card slot-kaart" onClick={(e) => e.stopPropagation()}>
      <div style={{ fontSize: "3rem" }}>🔒</div>
      <h2>{wat}</h2>
      <p>{tekst}</p>
      <p className="muted">Samen spelen met je vriendjes kan wel. 🎲</p>
      <div className="row" style={{ justifyContent: "center" }}>
        <button className="secondary" onClick={() => speak(tekst, "nl")}>🔊 Voorlezen</button>
        <button onClick={onSluit}>Oké</button>
      </div>
    </div>
  </div>;
}
