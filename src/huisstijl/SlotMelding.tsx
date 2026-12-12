// Melding als een kind (gratis speelvriend-account) op een tegel met een slotje tikt.
// Bewust geen knop om te kopen: kinderen vragen het aan papa of mama.
import { speak } from "../lib/words";
import { huidigeLeesTaal, ui, uiv } from "../lib/taalpakket";

export default function SlotMelding({ wat, onSluit }: { wat: string; onSluit: () => void }) {
  const tekst = uiv("ui.huisstijl.slotmelding.wat_zit_in_heel_nestmundo", { wat });
  return <div className="slot-scherm" role="dialog" aria-modal="true" onClick={onSluit}>
    <div className="card slot-kaart" onClick={(e) => e.stopPropagation()}>
      <div style={{ fontSize: "3rem" }}>🔒</div>
      <h2>{wat}</h2>
      <p>{tekst}</p>
      <p className="muted">{ui("ui.huisstijl.slotmelding.samen_spelen_met_je_vriendjes")}</p>
      <div className="row" style={{ justifyContent: "center" }}>
        <button className="secondary" onClick={() => speak(tekst, huidigeLeesTaal())}>{ui("ui.huisstijl.slotmelding.voorlezen")}</button>
        <button onClick={onSluit}>{ui("ui.huisstijl.slotmelding.oke")}</button>
      </div>
    </div>
  </div>;
}
