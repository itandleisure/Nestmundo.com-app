import { useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";
import { speak } from "../../../../lib/words";
import Kader, { TIP, tx, uitslag } from "./Kader";
import { maakVerbind, verbindConfig, type Verbind as VerbindPuzzel } from "./verbind";
import { useRonde } from "./ronde";

// Verbind de stippen: tik de stippen in de goede volgorde aan. Aan het eind verandert de tekening
// in een echt, gekleurd plaatje van wat je getekend hebt (een ijsje, een zeilboot...).

const UITLEG = {
  nl: "Tik de stippen aan in de goede volgorde. Wat wordt het?",
  en: "Tap the dots in the right order. What will it be?",
  es: "Toca los puntos en el orden correcto. ¿Qué será?",
};
const SPRONG = {
  nl: (s: number, terug: boolean) => terug ? ` Tel terug in sprongen van ${s}.` : ` Tel in sprongen van ${s}.`,
  en: (s: number, terug: boolean) => terug ? ` Count backwards in steps of ${s}.` : ` Count in steps of ${s}.`,
  es: (s: number, terug: boolean) => terug ? ` Cuenta hacia atrás de ${s} en ${s}.` : ` Cuenta de ${s} en ${s}.`,
};
const HET_IS = { nl: "Het is", en: "It is", es: "Es" };

export default function Verbind({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => maakVerbind(verbindConfig(band, l)), onRound);
  const p = ronde.p;
  const sprong = Math.abs(p.labels[1] - p.labels[0]);
  const terug = p.labels[1] < p.labels[0];
  const extra = sprong > 1 || terug ? (SPRONG as Record<string, (s: number, t: boolean) => string>)[lang]?.(sprong, terug) ?? SPRONG.nl(sprong, terug) : "";
  return (
    <Kader lang={lang} id="verbind" titel={tx(lang, { nl: "Verbind de stippen", en: "Connect the dots", es: "Une los puntos" })} lvl={ronde.lvl}
      uitleg={tx(lang, UITLEG) + extra} voorlezen={band === "3-5" || band === "6-7"}
      klaar={ronde.result !== null} result={ronde.result} onNieuw={ronde.nieuw}>
      <Bord key={ronde.id} lang={lang} p={p} tellen={band === "3-5" || band === "6-7"} onBegin={ronde.begin} onKlaar={ronde.klaar} />
    </Kader>
  );
}

function Bord({ lang, p, tellen, onBegin, onKlaar }: {
  lang: string; p: VerbindPuzzel; tellen: boolean; onBegin: () => void; onKlaar: (r: RoundResult) => void;
}) {
  const [volgende, setVolgende] = useState(0);
  const [fout, setFout] = useState<number | null>(null);
  const [fouten, setFouten] = useState(0);
  const [tips, setTips] = useState(0);
  const [flits, setFlits] = useState(false);
  const n = p.punten.length;
  const klaar = volgende >= n;
  // Kleine kinderen: grotere stippen. Bij veel stippen kleinere letters.
  const r = n <= 12 ? 3.2 : n <= 24 ? 2.4 : 1.9;
  const fs = n <= 12 ? 6 : n <= 24 ? 4.4 : 3.6;

  function tik(i: number, extraTip = 0) {
    if (klaar) return;
    onBegin();
    if (i !== volgende) {
      setFout(i); setTimeout(() => setFout(null), 500);
      setFouten((f) => f + 1);
      return;
    }
    if (tellen) speak(String(p.labels[i]), lang);
    setVolgende(i + 1);
    if (i + 1 === n) {
      onKlaar(uitslag(fouten, tips + extraTip));
      setTimeout(() => speak(`${tx(lang, HET_IS)} ${tx(lang, p.figuur.naam)}!`, lang), 700);
    }
  }
  function tip() {
    setTips((t) => t + 1);
    setFlits(true);
    setTimeout(() => setFlits(false), 1500);
  }
  // Labels naast de stip, weg van het midden van de tekening.
  const mx = p.punten.reduce((s, q) => s + q[0], 0) / n, my = p.punten.reduce((s, q) => s + q[1], 0) / n;
  // Waar het plaatje komt: over de getekende vorm heen.
  const xs = p.punten.map((q) => q[0]), ys = p.punten.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const maat = Math.min(Math.max(x1 - x0, y1 - y0) * 1.05, 96);

  return (
    <>
      <svg className="pz-svg vb-svg" viewBox="-8 -8 116 116" onClick={(e) => {
        // De volgende stip telt als hij dichtbij genoeg is, ook als er andere stippen vlakbij liggen.
        const b = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - b.left) / b.width) * 116 - 8, y = ((e.clientY - b.top) / b.height) * 116 - 8;
        const afstand = (i: number) => Math.hypot(p.punten[i][0] - x, p.punten[i][1] - y);
        if (volgende < n && afstand(volgende) <= Math.max(r * 2.6, 5)) { tik(volgende); return; }
        const dichtst = p.punten.map((_, i) => i).sort((a, c) => afstand(a) - afstand(c))[0];
        if (afstand(dichtst) <= r * 2.6) tik(dichtst);
      }}>
        <rect x="-8" y="-8" width="116" height="116" rx="8" fill="#fff" />
        {klaar && <polygon points={p.punten.map((q) => q.join(",")).join(" ")} fill={p.figuur.kleur} className="vb-kleur vb-weg" />}
        <polyline className={klaar ? "vb-lijn-weg" : ""} points={p.punten.slice(0, volgende).map((q) => q.join(",")).join(" ") + (klaar ? ` ${p.punten[0].join(",")}` : "")}
          fill="none" stroke="#1d2430" strokeWidth="1.1" strokeLinejoin="round" strokeLinecap="round" />
        {p.punten.map(([x, y], i) => {
          const dx = x - mx, dy = y - my, l = Math.hypot(dx, dy) || 1;
          const lx = x + (dx / l) * (r + fs * 0.7), ly = y + (dy / l) * (r + fs * 0.7) + fs * 0.35;
          const gedaan = i < volgende;
          return (
            <g key={i} data-x={x} data-y={y} className={klaar ? "vb-lijn-weg" : ""}>
              <circle cx={x} cy={y} r={r} fill={fout === i ? "#b3261e" : gedaan ? "#0a7a55" : i === volgende && flits ? "#ffd54a" : "#1f4e79"}
                className={i === volgende && flits ? "vb-flits" : ""} />
              {!klaar && <text x={lx} y={ly} fontSize={fs} textAnchor="middle" fontWeight="700" fill={gedaan ? "#9aa3ad" : "#1d2430"}>{p.labels[i]}</text>}
            </g>
          );
        })}
        {klaar && <text x={(x0 + x1) / 2} y={(y0 + y1) / 2} fontSize={maat} textAnchor="middle" dominantBaseline="central"
          className="vb-plaatje" aria-hidden="true">{p.figuur.emoji}</text>}
        {klaar && <text x="50" y="104" fontSize="9" textAnchor="middle" fontWeight="800" fill="#1d2430">{p.figuur.emoji} {tx(lang, p.figuur.naam)}</text>}
      </svg>
      {!klaar && (
        <div className="row pz-tools">
          <button className="secondary" onClick={tip}>{tx(lang, TIP)}</button>
          <span className="muted">{volgende} / {n}</span>
        </div>
      )}
    </>
  );
}
