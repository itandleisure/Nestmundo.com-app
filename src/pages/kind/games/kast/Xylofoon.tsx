import { geluid } from "../../../../lib/geluid";
import { vertaald } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Xylofoon: vrij muziek maken, of een liedje naspelen. Bij een liedje licht de staaf op die je moet tikken.
// Kleuters: rustig, de staaf licht op en wacht op je. 8-9 jaar: ook de namen van de noten.
// 10-12 jaar: vanaf niveau 3 alleen de notennamen, zonder oplichtende staaf. Alleen oude volksliedjes (vrij van rechten).

const FREQ = [262, 294, 330, 349, 392, 440, 494, 523];
const KLEUR = ["#c8643b", "#eba07a", "#efc56b", "#3aa66a", "#5cbd86", "#3d8fd1", "#1f4e79", "#a54f2c"];
const LIEDJES: { id: string; noten: number[] }[] = [
  { id: "toonladder", noten: [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0] },
  { id: "jacob", noten: [0, 1, 2, 0, 0, 1, 2, 0, 2, 3, 4, 2, 3, 4] },
  { id: "sterretje", noten: [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0] },
  { id: "vreugde", noten: [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, 2, 1, 1] },
];
let ctx: AudioContext | null = null;
function speel(i: number) {
  try {
    ctx = geluid();
    const t = ctx.currentTime;
    for (const [m, v, d] of [[1, 0.3, 1.2], [4, 0.05, 0.3], [10, 0.02, 0.2]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = FREQ[i] * m; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + 0.05);
    }
  } catch { /* geen geluid */ }
}

export default function Xylofoon({ lang = "nl", band = "3-5", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => ({ l, namen: g >= 2, gloei: !(g === 3 && l >= 3) }), onRound);
  const c = ronde.p;
  const [lied, setLied] = useState<number | null>(null);
  const [stap, setStap] = useState(0);
  const [fouten, setFouten] = useState(0);
  const [tik, setTik] = useState<number | null>(null);
  const [af, setAf] = useState(false);
  const voorspelen = useRef<number[]>([]);
  const namen = tx(lang, vertaald("spel.xylofoon.noten")).split("|");
  useEffect(() => { setLied(null); setStap(0); setFouten(0); setAf(false); }, [ronde.id]);
  useEffect(() => () => voorspelen.current.forEach(clearTimeout), []);

  function slaan(i: number) {
    speel(i); setTik(i); setTimeout(() => setTik((x) => (x === i ? null : x)), 150);
    if (lied === null || af) return;
    ronde.begin();
    const noten = LIEDJES[lied].noten;
    if (noten[stap] !== i) { setFouten((f) => f + 1); return; }
    if (stap + 1 >= noten.length) { setAf(true); ronde.klaar(fouten === 0 ? "up" : fouten > 5 ? "down" : "same"); }
    else setStap(stap + 1);
  }
  function luister(n: number) {
    voorspelen.current.forEach(clearTimeout);
    voorspelen.current = LIEDJES[n].noten.map((x, k) => window.setTimeout(() => { speel(x); setTik(x); setTimeout(() => setTik(null), 200); }, 300 + k * 420));
  }
  const noten = lied !== null ? LIEDJES[lied].noten : [];
  return (
    <Kader lang={lang} id="xylofoon" titel={tx(lang, vertaald("spel.xylofoon.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(lied === null ? "spel.xylofoon.uitleg" : c.gloei ? "spel.xylofoon.uitleg-lied" : "spel.xylofoon.uitleg-namen"))} voorlezen={leest(band)}
      klaar={af} result={ronde.result} onNieuw={ronde.nieuw} klaarTitel={tx(lang, vertaald("spel.xylofoon.klaar"))}>
      <div className="xy-liedjes">
        {LIEDJES.map((l, n) => <button key={l.id} className={`chip ${lied === n ? "on" : ""}`} onClick={() => { setLied(n); setStap(0); setFouten(0); luister(n); }}>
          ♪ {tx(lang, vertaald(`spel.xylofoon.lied.${l.id}`))}</button>)}
        {lied !== null && <button className="chip" onClick={() => luister(lied)}>🔊 {tx(lang, vertaald("spel.xylofoon.luister"))}</button>}
      </div>
      {lied !== null && c.namen && <div className="xy-blad">{noten.map((x, k) => <span key={k} className={k < stap ? "gedaan" : k === stap ? "nu" : ""} style={{ color: KLEUR[x] }}>{namen[x]}</span>)}</div>}
      <div className="xy-instrument">
        {FREQ.map((_, i) => (
          <button key={i} className={`xy-staaf ${tik === i ? "tik" : ""} ${lied !== null && c.gloei && noten[stap] === i && !af ? "gloei" : ""}`}
            style={{ background: KLEUR[i], height: `${92 - i * 7}%` }} onPointerDown={(e) => { e.preventDefault(); slaan(i); }} aria-label={namen[i]}>
            {c.namen && <b>{namen[i]}</b>}
          </button>
        ))}
      </div>
    </Kader>
  );
}
