import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Verfplas: de verfplas begint linksboven. Kies een kleur: de plas wordt die kleur en neemt alle vakjes
// van die kleur die ertegenaan liggen mee. Maak het hele doek één kleur binnen het aantal kwasten.
// Het aantal kwasten komt van een slimme oplossing plus wat speling, dus het is altijd te halen.

const VERF = ["#c8643b", "#efc56b", "#3aa66a", "#3d8fd1", "#eba07a", "#1f4e79"];
const MAAT = [[[5, 3], [6, 3], [6, 4], [7, 4], [7, 4]], [[7, 4], [8, 4], [8, 5], [9, 5], [10, 5]],
  [[9, 5], [10, 5], [10, 6], [12, 6], [12, 6]], [[11, 6], [12, 6], [13, 6], [14, 6], [14, 6]]];
const SPELING = [[6, 5, 4, 4, 3], [4, 4, 3, 3, 2], [3, 3, 2, 2, 1], [3, 2, 2, 1, 1]];

function plas(b: number[], n: number): Set<number> {
  const kl = b[0], zien = new Set([0]), rij = [0];
  while (rij.length) {
    const i = rij.pop()!, r = Math.floor(i / n), k = i % n;
    for (const j of [r > 0 ? i - n : -1, r < n - 1 ? i + n : -1, k > 0 ? i - 1 : -1, k < n - 1 ? i + 1 : -1])
      if (j >= 0 && !zien.has(j) && b[j] === kl) { zien.add(j); rij.push(j); }
  }
  return zien;
}
export function verf(b: number[], n: number, kl: number) { const p = plas(b, n); return b.map((v, i) => (p.has(i) ? kl : v)); }
function slim(b: number[], n: number, c: number): number {
  let x = b, z = 0;
  while (plas(x, n).size < n * n && z < 200) {
    let best = -1, keuze = 0;
    for (let k = 0; k < c; k++) { if (k === x[0]) continue; const s = plas(verf(x, n, k), n).size; if (s > best) { best = s; keuze = k; } }
    x = verf(x, n, keuze); z++;
  }
  return z;
}

export default function Verfplas({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => {
    const [n, c] = MAAT[g][l - 1] ?? MAAT[g][0];
    const b = Array.from({ length: n * n }, () => Math.floor(Math.random() * c));
    return { n, c, b, max: slim(b, n, c) + SPELING[g][l - 1] };
  }, onRound);
  const { n, c, max } = ronde.p;
  const [b, setB] = useState<number[]>(ronde.p.b);
  const [kwasten, setKwasten] = useState(0);
  const [klaar, setKlaar] = useState<"vol" | "op" | null>(null);
  useEffect(() => { setB(ronde.p.b); setKwasten(0); setKlaar(null); }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const groot = plas(b, n);
  function kies(kl: number) {
    if (klaar || kl === b[0]) return;
    ronde.begin();
    const x = verf(b, n, kl); const z = kwasten + 1; setB(x); setKwasten(z);
    if (plas(x, n).size === n * n) { setKlaar("vol"); ronde.klaar(z <= max - 2 ? "up" : "same"); }
    else if (z >= max) { setKlaar("op"); ronde.klaar("down"); }
  }
  return (
    <Kader lang={lang} id="verfplas" titel={tx(lang, vertaald("spel.verfplas.verfplas"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.verfplas.uitleg"))} voorlezen={leest(band)} klaar={klaar !== null} result={ronde.result} onNieuw={ronde.nieuw}
      klaarTitel={tx(lang, klaar === "vol" ? vertaald("spel.verfplas.het-doek-is-een-kleur") : vertaald("spel.verfplas.de-kwasten-zijn-op"))} rustig={klaar === "op"}>
      <p className="ks-beurt">{tx(lang, vertaaldMet("spel.verfplas.kwasten", { n: max - kwasten }))}</p>
      <div className="ks-bord vp-doek" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {b.map((v, i) => <span key={i} className={`vp-vak ${groot.has(i) ? "plas" : ""}`} style={{ background: VERF[v] }} />)}
      </div>
      <div className="vp-potjes">
        {VERF.slice(0, c).map((kl, k) => (
          <button key={k} className={`vp-pot ${k === b[0] ? "nu" : ""}`} style={{ "--kl": kl } as React.CSSProperties} onClick={() => kies(k)} aria-label={`${k + 1}`} />
        ))}
      </div>
    </Kader>
  );
}
