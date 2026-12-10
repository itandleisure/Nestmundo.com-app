import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Kiekeboe-mollen: mollen steken hun kop uit de grond. Tik ze voordat ze weer wegduiken.
// Vanaf 8 jaar komt soms een egeltje kijken: die niet aantikken! Een ronde duurt 30 seconden.

const DUUR = 30;
function cfg(band: string, l: number) {
  const g = GROEP[band as keyof typeof GROEP] ?? 1;
  return { gaten: [6, 9, 9, 12][g], kolommen: [3, 3, 3, 4][g], blijf: Math.max(550, [1700, 1300, 1050, 900][g] - l * 90),
    elke: Math.max(380, [1100, 900, 750, 620][g] - l * 50), egel: g >= 2 ? 0.18 + l * 0.02 : 0, doel: [8, 12, 16, 20][g] + l * 2 };
}
interface Kop { gat: number; egel: boolean; tot: number; geraakt?: boolean }

function Mol({ egel, geraakt }: { egel: boolean; geraakt?: boolean }) {
  if (egel) return <svg viewBox="0 0 100 100" aria-hidden="true">
    {Array.from({ length: 9 }, (_, i) => <path key={i} d="M50 60L50 14" stroke="#6b4a2f" strokeWidth="9" strokeLinecap="round" transform={`rotate(${-80 + i * 20} 50 64)`} />)}
    <ellipse cx="50" cy="66" rx="30" ry="24" fill="#eba07a" />
    <circle cx="40" cy="60" r="4" fill="#163a5b" /><circle cx="60" cy="60" r="4" fill="#163a5b" /><circle cx="50" cy="70" r="5" fill="#163a5b" />
  </svg>;
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    <ellipse cx="50" cy="62" rx="32" ry="34" fill="#7a5a43" />
    <ellipse cx="50" cy="74" rx="18" ry="14" fill="#f8d6c2" />
    {geraakt ? <><path d="M34 50l10 6M44 50l-10 6M56 50l10 6M66 50l-10 6" stroke="#163a5b" strokeWidth="4" strokeLinecap="round" /></>
      : <><circle cx="38" cy="52" r="6" fill="#fff" /><circle cx="62" cy="52" r="6" fill="#fff" /><circle cx="39" cy="53" r="3" fill="#163a5b" /><circle cx="63" cy="53" r="3" fill="#163a5b" /></>}
    <ellipse cx="50" cy="66" rx="7" ry="5" fill="#c8643b" />
    <path d="M22 86c-6 0-10 4-8 8M78 86c6 0 10 4 8 8" stroke="#f8d6c2" strokeWidth="7" strokeLinecap="round" />
  </svg>;
}

export default function KiekeboeMollen({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const ronde = useRonde(startLevel, (l) => cfg(band, l), onRound);
  const c = ronde.p;
  const [koppen, setKoppen] = useState<Kop[]>([]);
  const [raak, setRaak] = useState(0);
  const [prik, setPrik] = useState(0);
  const [tijd, setTijd] = useState(DUUR);
  const [loopt, setLoopt] = useState(false);
  const [af, setAf] = useState(false);
  const raakRef = useRef(0); const prikRef = useRef(0);
  useEffect(() => { setKoppen([]); setRaak(0); setPrik(0); raakRef.current = 0; prikRef.current = 0; setTijd(DUUR); setLoopt(false); setAf(false); }, [ronde.id]);

  useEffect(() => {
    if (!loopt || af) return;
    const nieuw = setInterval(() => {
      const nu = Date.now();
      setKoppen((k) => {
        const blijft = k.filter((x) => x.tot > nu);
        const vrij = Array.from({ length: c.gaten }, (_, i) => i).filter((i) => !blijft.some((x) => x.gat === i));
        if (!vrij.length) return blijft;
        return [...blijft, { gat: vrij[Math.floor(Math.random() * vrij.length)], egel: Math.random() < c.egel, tot: nu + c.blijf }];
      });
    }, c.elke);
    const klok = setInterval(() => setTijd((t) => t - 1), 1000);
    const opruimen = setInterval(() => setKoppen((k) => k.filter((x) => x.tot > Date.now())), 150);
    return () => { clearInterval(nieuw); clearInterval(klok); clearInterval(opruimen); };
  }, [loopt, af, c]);
  useEffect(() => {
    if (loopt && !af && tijd <= 0) {
      setAf(true); setKoppen([]);
      const score = raakRef.current - prikRef.current;
      ronde.klaar(score >= c.doel ? "up" : score >= c.doel * 0.6 ? "same" : "down");
    }
  }, [tijd, loopt, af, c.doel, ronde]);

  function tik(gat: number) {
    if (!loopt || af) return;
    const kop = koppen.find((k) => k.gat === gat && !k.geraakt); if (!kop) return;
    if (kop.egel) { prikRef.current++; setPrik(prikRef.current); } else { raakRef.current++; setRaak(raakRef.current); }
    setKoppen((k) => k.map((x) => (x === kop ? { ...x, geraakt: true, tot: Date.now() + 250 } : x)));
  }
  const score = raak - prik;
  return (
    <Kader lang={lang} id="kiekeboemollen" titel={tx(lang, { nl: "Kiekeboe-mollen", en: "Peekaboo moles", es: "Topos cucú" })} lvl={ronde.lvl}
      uitleg={c.egel ? tx(lang, { nl: `Tik de mollen voordat ze wegduiken. Niet het egeltje aantikken, dat prikt! Haal ${c.doel} mollen in 30 seconden.`, en: `Tap the moles before they hide. Don't tap the hedgehog, it's prickly! Get ${c.doel} in 30 seconds.`, es: `Toca los topos antes de que se escondan. ¡No toques al erizo! Consigue ${c.doel} en 30 segundos.` })
        : tx(lang, { nl: `Tik de mollen voordat ze wegduiken! Haal ${c.doel} mollen.`, en: `Tap the moles before they hide! Get ${c.doel}.`, es: `¡Toca los topos antes de que se escondan! Consigue ${c.doel}.` })}
      voorlezen={leest(band)} klaar={af} result={ronde.result} onNieuw={ronde.nieuw} rustig={af && score < c.doel * 0.6}
      klaarTitel={score >= c.doel ? tx(lang, { nl: `Wauw, ${score} mollen getikt!`, en: `Wow, ${score} moles!`, es: `¡Guau, ${score} topos!` }) : tx(lang, { nl: `${score} mollen getikt. Nog een keer?`, en: `${score} moles. Again?`, es: `${score} topos. ¿Otra vez?` })}>
      <div className="km-balk">
        <span className="km-tijd"><i style={{ width: `${(tijd / DUUR) * 100}%` }} /></span>
        <b>{score} / {c.doel}</b>
      </div>
      <div className="ks-bord km-veld" style={{ gridTemplateColumns: `repeat(${c.kolommen}, 1fr)` }}>
        {Array.from({ length: c.gaten }, (_, i) => {
          const kop = koppen.find((k) => k.gat === i);
          return <button key={i} className="km-gat" onPointerDown={() => tik(i)} aria-label={kop ? (kop.egel ? "egel" : "mol") : "gat"}>
            <span className={`km-kop ${kop ? "op" : ""} ${kop?.geraakt ? "geraakt" : ""}`}>{kop && <Mol egel={kop.egel} geraakt={kop.geraakt} />}</span>
            <span className="km-hoop" />
          </button>;
        })}
        {!loopt && !af && <button className="opnieuw km-start" onClick={() => { ronde.begin(); setLoopt(true); }}>▶ {tx(lang, { nl: "Start", en: "Start", es: "Empezar" })}</button>}
      </div>
    </Kader>
  );
}
