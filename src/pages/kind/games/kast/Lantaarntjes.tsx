import { useEffect, useState } from "react";
import Kader, { TIP, tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Lantaarntjes: tik op een lantaarn en hij gaat aan of uit, samen met de lantaarns ernaast (boven, onder,
// links, rechts). Laat ze allemaal branden. Gemaakt door vanaf "alles aan" echte tikken te doen, dus altijd op te lossen.

function cfg(band: string, l: number) {
  const g = GROEP[band as keyof typeof GROEP] ?? 1;
  const n = g === 0 ? 3 : g === 1 ? (l <= 3 ? 3 : 4) : g === 2 ? 4 : 5;
  const tikken = Math.min(n * n - 1, [1, 2, 4, 6][g] + l);
  return { n, tikken };
}
function maak(n: number, tikken: number) {
  const nodig = new Set<number>();
  while (nodig.size < tikken) nodig.add(Math.floor(Math.random() * n * n));
  let b = Array(n * n).fill(true) as boolean[];
  nodig.forEach((i) => { b = druk(b, n, i); });
  return { b, nodig };
}
function druk(b: boolean[], n: number, i: number) {
  const r = Math.floor(i / n), k = i % n, x = [...b];
  [[r, k], [r - 1, k], [r + 1, k], [r, k - 1], [r, k + 1]].forEach(([a, c]) => { if (a >= 0 && a < n && c >= 0 && c < n) x[a * n + c] = !x[a * n + c]; });
  return x;
}

function Lantaarn({ aan }: { aan: boolean }) {
  return <svg viewBox="0 0 100 100" className={`lt-lamp ${aan ? "aan" : ""}`} aria-hidden="true">
    {aan && <circle cx="50" cy="56" r="44" fill="#efc56b" opacity=".35" />}
    <path d="M38 14h24M50 6v8" stroke="#163a5b" strokeWidth="6" strokeLinecap="round" />
    <path d="M32 24h36l-4 8H36z" fill="#163a5b" />
    <rect x="30" y="32" width="40" height="46" rx="12" fill={aan ? "#efc56b" : "#8a9bb0"} />
    {aan ? <path d="M50 46c6 8 6 14 0 18-6-4-6-10 0-18z" fill="#c8643b" /> : null}
    <path d="M38 40v28" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity={aan ? .8 : .4} />
    <path d="M34 78h32l-4 8H38z" fill="#163a5b" />
  </svg>;
}

export default function Lantaarntjes({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const ronde = useRonde(startLevel, (l) => cfg(band, l), onRound);
  const c = ronde.p;
  const [st, setSt] = useState(() => maak(c.n, c.tikken));
  const [tikken, setTikken] = useState(0);
  const [tips, setTips] = useState(0);
  const [flits, setFlits] = useState<number | null>(null);
  const [af, setAf] = useState(false);
  useEffect(() => { setSt(maak(c.n, c.tikken)); setTikken(0); setTips(0); setAf(false); }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function tik(i: number, tip = 0) {
    if (af) return;
    ronde.begin();
    const b = druk(st.b, c.n, i);
    const nodig = new Set(st.nodig); if (nodig.has(i)) nodig.delete(i); else nodig.add(i);
    setSt({ b, nodig }); setTikken((t) => t + 1);
    if (b.every(Boolean)) {
      setAf(true);
      const extra = tikken + 1 - c.tikken;
      ronde.klaar(tips + tip === 0 && extra <= 2 ? "up" : tips + tip >= 3 || extra > c.tikken * 3 ? "down" : "same");
    }
  }
  function tip() {
    const i = [...st.nodig][0]; if (i == null) return;
    setTips((t) => t + 1); setFlits(i); setTimeout(() => setFlits(null), 1200); tik(i, 1);
  }
  return (
    <Kader lang={lang} id="lantaarntjes" titel={tx(lang, { nl: "Lantaarntjes", en: "Lanterns", es: "Farolillos" })} lvl={ronde.lvl}
      uitleg={tx(lang, { nl: "Tik op een lantaarn: hij gaat aan of uit, en de lantaarns ernaast ook. Laat ze allemaal branden!", en: "Tap a lantern: it switches, and so do the ones next to it. Light them all!", es: "Toca un farolillo: cambia él y los de al lado. ¡Enciéndelos todos!" })}
      voorlezen={leest(band)} klaar={af} result={ronde.result} onNieuw={ronde.nieuw}
      klaarTitel={tx(lang, { nl: "Alle lantaarns branden!", en: "All lanterns are lit!", es: "¡Todos los farolillos brillan!" })}
      extra={<div className="row pz-tools"><button className="secondary" onClick={tip}>{tx(lang, TIP)}</button></div>}>
      <div className={`ks-bord lt-bord ${af ? "af" : ""}`} style={{ gridTemplateColumns: `repeat(${c.n}, 1fr)` }}>
        {st.b.map((aan, i) => (
          <button key={i} className={`lt-vak ${flits === i ? "flash" : ""}`} onClick={() => tik(i)} aria-label={aan ? "aan" : "uit"}><Lantaarn aan={aan} /></button>
        ))}
      </div>
    </Kader>
  );
}
