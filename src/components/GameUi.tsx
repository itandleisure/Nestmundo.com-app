import type { ReactNode } from "react";
import { huidigeLeesTaal, ui, uiv } from "../lib/taalpakket";
import Figuurtje from "../huisstijl/Figuurtje";
import type { Karakter } from "../huisstijl/karakters";

// Gedeelde onderdelen voor leer- en spelschermen: een kopregel met stopknop en voortgang,
// en een kaartje dat zegt of het antwoord goed was. Werkt ook voor kinderen die nog niet lezen.

export function GameHeader({ onStop, step, total, right }: { onStop: () => void; step: number; total: number; right?: ReactNode }) {
  return (
    <div className="game-kop">
      <button className="game-stop" onClick={onStop} aria-label={ui("ui.comp.gameui.stoppen")} title={ui("ui.comp.gameui.stoppen")}>✕</button>
      <div className="game-voortgang" aria-label={uiv("ui.algemeen.a_van_b", { a: Math.min(step + 1, total), b: total })}>
        {Array.from({ length: total }, (_, j) => <span key={j} className={j < step ? "on" : j === step ? "nu" : ""} />)}
      </div>
      {right && <span className="game-kop-rechts">{right}</span>}
    </div>
  );
}

// maatje: iemand uit de Nestmundo-familie reageert in plaats van het plaatje (springt bij goed, denkt mee bij bijna).
export function Feedback({ good, title, children, maatje }: { good: boolean; title?: string; children?: ReactNode; maatje?: Karakter }) {
  return (
    <div className={`game-feedback ${good ? "goed" : "bijna"}`} role="status">
      {maatje
        ? <span className="game-feedback-icoon met-maatje" aria-hidden><Figuurtje naam={maatje} size={64} taal={huidigeLeesTaal()} /></span>
        : <span className="game-feedback-icoon" aria-hidden>{good ? "🎉" : "🤔"}</span>}
      <div className="game-feedback-tekst">
        {title && <strong className="game-feedback-titel">{title}</strong>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}
