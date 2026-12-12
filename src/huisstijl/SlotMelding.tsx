// Melding als een kind (gratis speelvriend-account) op een tegel met een slotje tikt.
// Bewust geen knop om te kopen: kinderen vragen het aan papa of mama.
import { speak } from "../lib/words";
import { ui } from "../lib/taalpakket";

export default function SlotMelding({ wat, onSluit }: { wat: string; onSluit: () => void }) {
  const tekst = `${wat} zit in heel Nestmundo. Vraag papa of mama of dat kan!`;
  return <div className="slot-scherm" role="dialog" aria-modal="true" onClick={onSluit}>
    <div className="card slot-kaart" onClick={(e) => e.stopPropagation()}>
      <div style={{ fontSize: "3rem" }}>🔒</div>
      <h2>{wat}</h2>
      <p>{tekst}</p>
      <p className="muted">{ui("ui.huisstijl.slotmelding.samen_spelen_met_je_vriendjes")}</p>
      <div className="row" style={{ justifyContent: "center" }}>
        <button className="secondary" onClick={() => speak(tekst, "nl")}>{ui("ui.huisstijl.slotmelding.voorlezen")}</button>
        <button onClick={onSluit}>{ui("ui.huisstijl.slotmelding.oke")}</button>
      </div>
    </div>
  </div>;
}
