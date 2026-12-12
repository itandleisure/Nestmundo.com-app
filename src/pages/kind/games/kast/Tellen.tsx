import { vertaald } from "../../../../lib/taalpakket";
import { useEffect, useMemo, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { speak } from "../../../../lib/words";
import { GROEP, kies, leest, type SpelProps } from "./gemeen";
import { rnd, schudden, Stippen, useReeks } from "./reeks";

// Tellen: hoeveel zie je? Kleuters tikken de dingen één voor één aan (de app telt hardop mee) en kiezen het getal.
// 6-7 jaar telt tot 20. Vanaf 8 jaar staan de dingen in rijtjes en groepjes: tel slim (keer en plus) tot 100.

const DINGEN = ["🍎", "⭐", "🐥", "⚽", "🐟", "🐞", "🌸", "🍓", "🥚", "🦋", "🍄", "🐚"];

function vraag(g: number, l: number) {
  const ding = kies(DINGEN);
  if (g <= 1) {
    const max = g === 0 ? Math.min(10, 3 + l + (l > 3 ? 1 : 0)) : Math.min(20, 8 + l * 3);
    const n = rnd(g === 0 ? 1 : 5, max);
    const plekken: [number, number][] = [];
    let pogingen = 0;
    while (plekken.length < n && pogingen++ < 4000) {
      const p: [number, number] = [6 + Math.random() * 84, 6 + Math.random() * 80];
      if (plekken.every((o) => Math.hypot(o[0] - p[0], (o[1] - p[1]) * 0.8) > (n > 12 ? 11 : 15))) plekken.push(p);
    }
    while (plekken.length < n) plekken.push([6 + Math.random() * 84, 6 + Math.random() * 80]);
    return { ding, n, plekken, groepen: null as null | { rij: number; kol: number; aantal: number; los: number } };
  }
  // Groepjes: `aantal` doosjes van rij x kol, plus een paar losse.
  const rij = rnd(2, g === 2 ? 3 + Math.floor(l / 2) : 4 + Math.floor(l / 2)), kol = rnd(2, g === 2 ? 3 + Math.floor(l / 3) : 5);
  const aantal = g === 2 ? rnd(1, 1 + Math.ceil(l / 2)) : rnd(2, 2 + l);
  const los = l >= 3 ? rnd(0, kol) : 0;
  return { ding, n: rij * kol * aantal + los, plekken: [], groepen: { rij, kol, aantal, los } };
}
function opties(n: number, g: number) {
  const s = new Set([n]);
  const stap = g >= 2 ? [1, 2, 3, 5, 10] : [1, 2, 3];
  while (s.size < (g === 0 ? 3 : 4)) { const d = n + (Math.random() < 0.5 ? -1 : 1) * kies(stap); if (d > 0) s.add(d); }
  return [...s].sort((a, b) => a - b);
}

export default function Tellen({ lang = "nl", band = "3-5", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => ({ l }), onRound);
  const reeks = useReeks(ronde, g === 0 ? 5 : 6);
  const v = useMemo(() => vraag(g, ronde.p.l), [ronde.id, reeks.nr, g]); // eslint-disable-line react-hooks/exhaustive-deps
  const keuzes = useMemo(() => opties(v.n, g), [v, g]);
  const [geteld, setGeteld] = useState<number[]>([]);
  const [mis, setMis] = useState<number[]>([]);
  useEffect(() => { setGeteld([]); setMis([]); }, [v]);

  function tel(i: number) {
    if (geteld.includes(i)) return;
    const n = [...geteld, i]; setGeteld(n); speak(String(n.length), lang);
  }
  function kiesGetal(k: number) {
    if (k === v.n) { speak(String(k), lang); reeks.goed(); }
    else { setMis([...mis, k]); reeks.fout(); }
  }
  const gr = v.groepen;
  return (
    <Kader lang={lang} id="tellen" titel={tx(lang, vertaald("spel.tellen.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(g <= 1 ? "spel.tellen.uitleg-klein" : "spel.tellen.uitleg-groot"))} voorlezen={leest(band)}
      klaar={reeks.klaar} result={ronde.result} onNieuw={ronde.nieuw} klaarTitel={tx(lang, vertaald("spel.tellen.klaar"))}>
      <Stippen n={reeks.aantal} nu={reeks.nr} />
      {!gr ? (
        <div className="k2-veld tl-veld">
          {v.plekken.map(([x, y], i) => {
            const nr = geteld.indexOf(i);
            return <button key={`${reeks.nr}-${i}`} className={`tl-ding ${nr >= 0 ? "geteld" : ""}`} style={{ left: `${x}%`, top: `${y}%`, fontSize: v.n > 12 ? "2rem" : "2.8rem" }}
              onClick={() => tel(i)} aria-label={String(i + 1)}>{v.ding}{nr >= 0 && <b>{nr + 1}</b>}</button>;
          })}
        </div>
      ) : (
        <div className="k2-veld tl-groepen">
          {Array.from({ length: gr.aantal }, (_, d) => (
            <div key={d} className="tl-doos" style={{ gridTemplateColumns: `repeat(${gr.kol}, 1fr)` }}>
              {Array.from({ length: gr.rij * gr.kol }, (_, i) => <span key={i}>{v.ding}</span>)}
            </div>
          ))}
          {gr.los > 0 && <div className="tl-los">{Array.from({ length: gr.los }, (_, i) => <span key={i}>{v.ding}</span>)}</div>}
        </div>
      )}
      <div className="k2-keuzes">
        {keuzes.map((k) => <button key={k} className={`k2-knop ${mis.includes(k) ? "mis" : ""}`} disabled={mis.includes(k)} onClick={() => kiesGetal(k)}>
          <b>{k}</b>{g === 0 && <span className="tl-stipjes">{Array.from({ length: k }, (_, i) => <i key={i} />)}</span>}
        </button>)}
      </div>
    </Kader>
  );
}
