import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useState } from "react";
import Kader, { TIP, tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Nestjestoren: verhuis de hele toren van nestjes naar de paal rechts. Je pakt steeds het bovenste nestje,
// en een groot nestje mag nooit op een kleiner nestje. De tip rekent vanaf elke stand de beste volgende zet uit.

const KLEUREN = ["#c8643b", "#efc56b", "#3aa66a", "#3d8fd1", "#eba07a", "#1f4e79", "#d9a441"];
const AANTAL = [[2, 2, 3, 3, 3], [3, 3, 4, 4, 5], [4, 4, 5, 5, 6], [5, 5, 6, 6, 7]];

// pos[k] = paal van nestje k (0 = kleinste). Volgende zet van de kortste oplossing naar paal `doel`.
export function volgendeZet(pos: number[], doel = 2): [number, number] | null {
  let d = doel;
  for (let k = pos.length - 1; k >= 0; k--) {
    if (pos[k] === d) continue;
    const opzij = 3 - pos[k] - d;
    if (pos.slice(0, k).every((p) => p === opzij)) return [pos[k], d];
    d = opzij;
  }
  return null;
}
const boven = (pos: number[], paal: number) => pos.findIndex((p) => p === paal); // kleinste op die paal = bovenste

export default function Nestjestoren({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const ronde = useRonde(startLevel, (l) => ({ n: AANTAL[GROEP[band]][l - 1] ?? 3 }), onRound);
  const n = ronde.p.n;
  const [pos, setPos] = useState<number[]>(() => Array(n).fill(0));
  const [hand, setHand] = useState<number | null>(null); // gekozen paal
  const [zetten, setZetten] = useState(0);
  const [tips, setTips] = useState(0);
  const [fout, setFout] = useState<number | null>(null);
  const [flits, setFlits] = useState<number | null>(null);
  const af = pos.every((p) => p === 2);
  useEffect(() => { setPos(Array(n).fill(0)); setHand(null); setZetten(0); setTips(0); }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function verplaats(van: number, naar: number, tip = 0) {
    const k = boven(pos, van), t = boven(pos, naar);
    if (k < 0) return;
    if (t >= 0 && t < k) { setFout(naar); setTimeout(() => setFout(null), 500); setHand(null); return; }
    const x = pos.map((p, j) => (j === k ? naar : p)); setPos(x); setHand(null);
    const z = zetten + 1; setZetten(z);
    if (x.every((p) => p === 2)) {
      const best = 2 ** n - 1, t2 = tips + tip;
      ronde.klaar(t2 === 0 && z <= best + Math.ceil(best / 4) ? "up" : t2 >= 3 || z > best * 3 ? "down" : "same");
    }
  }
  function tikPaal(p: number) {
    if (af) return;
    ronde.begin();
    if (hand === null) { if (boven(pos, p) >= 0) setHand(p); return; }
    if (hand === p) { setHand(null); return; }
    verplaats(hand, p);
  }
  function tip() {
    const z = volgendeZet(pos); if (!z) return;
    setTips((t) => t + 1); setFlits(z[1]); setTimeout(() => setFlits(null), 900);
    verplaats(z[0], z[1], 1);
  }
  const best = 2 ** n - 1;
  return (
    <Kader lang={lang} id="nestjestoren" titel={tx(lang, vertaald("spel.nestjestoren.nestjestoren"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.nestjestoren.uitleg"))} voorlezen={leest(band)} klaar={af} result={ronde.result} onNieuw={ronde.nieuw}
      klaarTitel={tx(lang, vertaald("spel.nestjestoren.de-toren-is-verhuisd"))}
      extra={<div className="row pz-tools">
        <span className="nt-teller">{tx(lang, vertaaldMet("spel.nestjestoren.zetten", { n: zetten, best }))}</span>
        <button className="secondary" onClick={tip}>{tx(lang, TIP)}</button>
      </div>}>
      <div className="ks-bord nt-bord">
        {[0, 1, 2].map((p) => (
          <button key={p} className={`nt-paal ${hand === p ? "hand" : ""} ${fout === p ? "fout" : ""} ${flits === p ? "flash" : ""} ${p === 2 ? "doel" : ""}`}
            onClick={() => tikPaal(p)} aria-label={`${p + 1}`}>
            <i className="nt-stok" />
            <span className="nt-stapel">
              {pos.map((q, k) => ({ q, k })).filter((x) => x.q === p).sort((a, b) => a.k - b.k).map(({ k }, j) => (
                <span key={k} className={`nt-nest ${hand === p && j === 0 ? "op" : ""}`}
                  style={{ width: `${30 + (70 * (k + 1)) / n}%`, background: KLEUREN[k % KLEUREN.length] }} />
              ))}
            </span>
          </button>
        ))}
      </div>
    </Kader>
  );
}
