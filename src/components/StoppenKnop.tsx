// Stoppen (uitloggen) op het kinderscherm: klein bovenin, en alleen als je hem even vasthoudt.
// Zo logt een kind niet per ongeluk uit met een tik. Een korte tik zegt (en laat zien): "Houd vast om te stoppen."
import { useEffect, useRef, useState } from "react";
import { speak } from "../lib/words";
import { huidigeLeesTaal, ui } from "../lib/taalpakket";

const DUUR = 1500;

export default function StoppenKnop({ onStop, meteen = false }: { onStop: () => void; meteen?: boolean }) {
  const [voortgang, setVoortgang] = useState(0);
  const [hint, setHint] = useState(false);
  const start = useRef<number | null>(null);
  const raf = useRef(0);
  const klaar = useRef(false);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  function tik() {
    if (start.current === null) return;
    const p = Math.min(1, (performance.now() - start.current) / DUUR);
    setVoortgang(p);
    if (p >= 1) { klaar.current = true; start.current = null; onStop(); return; }
    raf.current = requestAnimationFrame(tik);
  }
  function neer(e: React.PointerEvent) {
    if (meteen) { onStop(); return; }
    e.preventDefault();
    klaar.current = false; setHint(false);
    start.current = performance.now();
    raf.current = requestAnimationFrame(tik);
  }
  function los() {
    if (meteen || start.current === null) return;
    const kort = performance.now() - start.current < DUUR;
    start.current = null; cancelAnimationFrame(raf.current); setVoortgang(0);
    if (kort && !klaar.current) { setHint(true); speak(ui("ui.comp.stoppenknop.houd_vast"), huidigeLeesTaal()); }
  }

  return (
    <span style={{ position: "relative", display: "inline-flex", flexDirection: "column", alignItems: "center" }}>
      <button type="button" className="secondary" aria-label={ui("ui.kind.kidhome.stoppen")} title={ui("ui.comp.stoppenknop.houd_vast")}
        onPointerDown={neer} onPointerUp={los} onPointerLeave={los} onPointerCancel={los} onContextMenu={(e) => e.preventDefault()}
        style={{
          padding: ".25rem .6rem", fontSize: ".85rem", minHeight: 0, borderRadius: 999, touchAction: "none", userSelect: "none",
          background: voortgang > 0 ? `conic-gradient(rgba(0,0,0,.18) ${voortgang * 360}deg, transparent 0)` : undefined,
        }}>
        {ui("ui.kind.kidhome.stoppen")}
      </button>
      {hint && <span className="muted" style={{ position: "absolute", top: "100%", right: 0, whiteSpace: "nowrap", fontSize: ".8rem", marginTop: ".2rem" }}>
        {ui("ui.comp.stoppenknop.houd_vast")}</span>}
    </span>
  );
}
