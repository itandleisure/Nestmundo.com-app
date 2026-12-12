import type { ReactNode } from "react";
import { ui, uiv } from "../lib/taalpakket";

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

export function Feedback({ good, title, children }: { good: boolean; title?: string; children?: ReactNode }) {
  return (
    <div className={`game-feedback ${good ? "goed" : "bijna"}`} role="status">
      <span className="game-feedback-icoon" aria-hidden>{good ? "🎉" : "🤔"}</span>
      <div className="game-feedback-tekst">
        {title && <strong className="game-feedback-titel">{title}</strong>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}
