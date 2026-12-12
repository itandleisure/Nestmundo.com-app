import { vertaald } from "../../../../lib/taalpakket";
import { useEffect, useMemo, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, kies, leest, type SpelProps } from "./gemeen";
import { schudden, Stippen, useReeks } from "./reeks";

// Schaduw zoeken: welke schaduw hoort bij het plaatje? Kleuters kiezen uit drie heel verschillende schaduwen,
// oudere kinderen uit schaduwen die op elkaar lijken. Vanaf 10 jaar: een groepje van drie, in de goede volgorde.

const SOORTEN = [
  ["🐶", "🐱", "🐰", "🐻", "🦊", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸"],
  ["🐘", "🦒", "🦓", "🦏", "🐪", "🦘", "🐄", "🐖", "🐎", "🐐", "🦌", "🐕"],
  ["🐟", "🐠", "🐬", "🐳", "🦈", "🐙", "🦀", "🐢", "🦭", "🐋"],
  ["🍎", "🍐", "🍌", "🍇", "🍓", "🍒", "🍉", "🍍", "🥕", "🌽", "🥦", "🍄"],
  ["🚗", "🚌", "🚲", "🚂", "✈️", "🚜", "🛵", "🚀", "🚁", "⛵", "🚒", "🚑"],
  ["🦋", "🐝", "🐞", "🐦", "🦅", "🦉", "🐌", "🐛", "🦆", "🐧", "🦜", "🐓"],
  ["⚽", "🎈", "🪁", "🎸", "🥁", "☂️", "👟", "🧢", "🎩", "⏰", "🔑", "✂️"],
];
type Fig = string[];
const zelfde = (a: Fig, b: Fig) => a.join() === b.join();

function vraag(g: number, l: number) {
  const n = g === 0 ? 3 : g === 1 ? 4 : 5;
  if (g === 3 && l >= 2) {
    const s = kies(SOORTEN), doel = schudden(s).slice(0, 3);
    const opties: Fig[] = [doel];
    let p = 0;
    while (opties.length < n && p++ < 100) {
      const o = [...doel];
      if (Math.random() < 0.5) { const i = Math.floor(Math.random() * 3), j = (i + 1 + Math.floor(Math.random() * 2)) % 3; [o[i], o[j]] = [o[j], o[i]]; }
      else o[Math.floor(Math.random() * 3)] = kies(s.filter((x) => !doel.includes(x)));
      if (!opties.some((x) => zelfde(x, o))) opties.push(o);
    }
    return { doel, opties: schudden(opties) };
  }
  const si = Math.floor(Math.random() * SOORTEN.length), doel = [kies(SOORTEN[si])];
  const bron = g === 0 && l <= 3 ? SOORTEN.filter((_, i) => i !== si).map((s) => kies(s)) : SOORTEN[si].filter((x) => x !== doel[0]);
  return { doel, opties: schudden([doel, ...schudden(bron).slice(0, n - 1).map((x) => [x])]) };
}

export default function SchaduwZoeken({ lang = "nl", band = "3-5", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => ({ l }), onRound);
  const reeks = useReeks(ronde, 6);
  const v = useMemo(() => vraag(g, ronde.p.l), [ronde.id, reeks.nr, g]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mis, setMis] = useState<number[]>([]);
  const [goed, setGoed] = useState<number | null>(null);
  useEffect(() => { setMis([]); setGoed(null); }, [v]);
  function tik(i: number) {
    if (goed !== null || mis.includes(i)) return;
    if (zelfde(v.opties[i], v.doel)) { setGoed(i); setTimeout(() => reeks.goed(), 900); }
    else { setMis([...mis, i]); reeks.fout(); }
  }
  return (
    <Kader lang={lang} id="schaduw" titel={tx(lang, vertaald("spel.schaduw.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(v.doel.length > 1 ? "spel.schaduw.uitleg-groep" : "spel.schaduw.uitleg"))} voorlezen={leest(band)}
      klaar={reeks.klaar} result={ronde.result} onNieuw={ronde.nieuw} klaarTitel={tx(lang, vertaald("spel.schaduw.klaar"))}>
      <Stippen n={reeks.aantal} nu={reeks.nr} />
      <div className="sz-doel"><span>{v.doel.join("")}</span></div>
      <div className="k2-veld sz-opties">
        {v.opties.map((o, i) => <button key={`${reeks.nr}-${i}`} className={`sz-schaduw ${mis.includes(i) ? "mis" : ""} ${goed === i ? "goed" : ""}`}
          onClick={() => tik(i)} aria-label={String(i + 1)}><span>{o.join("")}</span></button>)}
      </div>
    </Kader>
  );
}
