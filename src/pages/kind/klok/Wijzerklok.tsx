// Een eigen wijzerklok (SVG). Kan alleen tonen, of de wijzers laten verslepen (zet-de-klok).
import { useRef } from "react";

const mod = (a: number, n: number) => ((a % n) + n) % n;

interface Props {
  tijd: number;                 // minuten; de klok toont tijd % 720
  grootte?: number;             // px
  minuten?: boolean;            // 5, 10, 15 … rond de klok
  onChange?: (t: number) => void;
  stap?: number;                // grote wijzer springt per zoveel minuten
  alleenUur?: boolean;          // alleen de kleine wijzer verslepen
  label?: string;
}

export default function Wijzerklok({ tijd, grootte = 260, minuten = false, onChange, stap = 5, alleenUur = false, label }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const welke = useRef<"uur" | "min" | null>(null);
  const t = mod(tijd, 720);
  const h = Math.floor(t / 60), m = t % 60;
  const minHoek = m * 6;
  const uurHoek = (h + m / 60) * 30;

  function hoek(e: React.PointerEvent): number {
    const r = ref.current!.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    return mod((Math.atan2(x, -y) * 180) / Math.PI, 360);
  }

  function zetMet(e: React.PointerEvent) {
    if (!onChange || !welke.current) return;
    const a = hoek(e);
    if (welke.current === "uur") {
      const nh = mod(Math.round(a / 30 - m / 60), 12);
      if (nh !== h) onChange(nh * 60 + m);
      return;
    }
    const nm = mod(Math.round(a / 6 / stap) * stap, 60);
    if (nm === m) return;
    const diff = nm - m;
    const dh = diff < -30 ? 1 : diff > 30 ? -1 : 0; // over de 12 heen: uur verder of terug
    onChange(mod((h + dh) * 60 + nm, 720));
  }

  function down(e: React.PointerEvent) {
    if (!onChange) return;
    const a = hoek(e);
    const afstand = (x: number) => Math.min(mod(a - x, 360), mod(x - a, 360));
    welke.current = alleenUur ? "uur" : afstand(uurHoek) + 8 < afstand(minHoek) ? "uur" : "min";
    (e.target as Element).setPointerCapture?.(e.pointerId);
    zetMet(e);
  }

  const cijfers = Array.from({ length: 12 }, (_, i) => i + 1);
  const pos = (deg: number, r: number) => ({ x: Math.sin((deg * Math.PI) / 180) * r, y: -Math.cos((deg * Math.PI) / 180) * r });

  return (
    <svg ref={ref} className={`wijzerklok ${onChange ? "zetbaar" : ""}`} viewBox="-110 -110 220 220" width={grootte} height={grootte}
      role="img" aria-label={label}
      onPointerDown={down} onPointerMove={(e) => welke.current && zetMet(e)}
      onPointerUp={() => { welke.current = null; }} onPointerCancel={() => { welke.current = null; }}>
      <circle r="104" className="wk-rand" />
      <circle r="96" className="wk-plaat" />
      {Array.from({ length: 60 }, (_, i) => {
        const a = pos(i * 6, 92), b = pos(i * 6, i % 5 === 0 ? 83 : 88);
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={i % 5 === 0 ? "wk-streep dik" : "wk-streep"} />;
      })}
      {cijfers.map((c) => { const p = pos(c * 30, 70); return <text key={c} x={p.x} y={p.y} className="wk-cijfer">{c}</text>; })}
      {minuten && cijfers.map((c) => {
        const p = pos(c * 30, 101);
        return <text key={`m${c}`} x={p.x} y={p.y} className="wk-minuut">{c === 12 ? "00" : c * 5}</text>;
      })}
      <g style={{ transform: `rotate(${uurHoek}deg)` }} className="wk-hand">
        <line y1="10" y2="-48" className="wk-uur" />
      </g>
      <g style={{ transform: `rotate(${minHoek}deg)` }} className="wk-hand">
        <line y1="14" y2="-80" className={`wk-min ${alleenUur ? "vast" : ""}`} />
      </g>
      <circle r="6" className="wk-as" />
    </svg>
  );
}

export function Digitaal({ tekst, klein = false }: { tekst: string; klein?: boolean }) {
  return <div className={`digitaal ${klein ? "klein" : ""}`} aria-label={tekst}>{tekst}</div>;
}
