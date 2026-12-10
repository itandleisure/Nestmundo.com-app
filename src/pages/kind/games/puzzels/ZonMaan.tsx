import { useMemo, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";
import Kader, { TIP, tx, uitslag } from "./Kader";
import { fouten as zoekFouten, geldig, maakZonMaan, zonMaanConfig, type ZonMaan as ZonMaanPuzzel } from "./zonmaan";
import { useRonde } from "./ronde";

// Zon en Maan: eigen versie van de puzzel met nullen en enen. Tik op een vakje: zon, maan, leeg.

const UITLEG = {
  nl: "Tik op een vakje voor een zon of een maan. Nooit drie dezelfde naast of onder elkaar. In elke rij en kolom evenveel zonnen als manen.",
  en: "Tap a square for a sun or a moon. Never three the same next to or below each other. Every row and column has as many suns as moons.",
  es: "Toca una casilla para poner un sol o una luna. Nunca tres iguales seguidos. En cada fila y columna, tantos soles como lunas.",
};
const UNIEK = {
  nl: " Twee rijen (of kolommen) mogen niet precies hetzelfde zijn.",
  en: " Two rows (or columns) may not be exactly the same.",
  es: " Dos filas (o columnas) no pueden ser exactamente iguales.",
};
// Zelf getekend in de logokleuren: een warme zon met draaiende stralen en een maansikkel met sterretjes.
function Zon() {
  return <svg className="zm-teken" viewBox="0 0 100 100" aria-hidden="true">
    <g className="zm-stralen">{Array.from({ length: 8 }, (_, i) =>
      <rect key={i} x="45" y="4" width="10" height="18" rx="5" fill="#efc56b" transform={`rotate(${i * 45} 50 50)`} />)}</g>
    <circle cx="50" cy="50" r="27" fill="#efc56b" /><circle cx="50" cy="50" r="21" fill="#f5d27f" />
    <path d="M36 42a16 16 0 0 1 9-9" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
    <circle cx="42" cy="52" r="3" fill="#c8643b" /><circle cx="58" cy="52" r="3" fill="#c8643b" />
    <path d="M43 61q7 5 14 0" stroke="#c8643b" strokeWidth="3.5" strokeLinecap="round" fill="none" />
  </svg>;
}
function Maan() {
  return <svg className="zm-teken" viewBox="0 0 100 100" aria-hidden="true">
    <path d="M60 14a38 38 0 1 0 26 58A32 32 0 0 1 60 14z" fill="#f3e2b0" />
    <path d="M28 40a26 26 0 0 1 10-14" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
    <circle cx="46" cy="58" r="3" fill="#1f4e79" /><path d="M36 70q8 5 16-1" stroke="#1f4e79" strokeWidth="3.5" strokeLinecap="round" fill="none" />
    <path d="M78 22l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="#efc56b" />
    <circle cx="86" cy="46" r="2.5" fill="#fff" />
  </svg>;
}
const BEELD = [null, <Zon key="z" />, <Maan key="m" />];

export default function ZonMaan({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => maakZonMaan(zonMaanConfig(band, l)), onRound);
  const p = ronde.p;
  return (
    <Kader lang={lang} id="zonmaan" titel={tx(lang, { nl: "Zon en Maan", en: "Sun and Moon", es: "Sol y Luna" })} lvl={ronde.lvl}
      uitleg={tx(lang, UITLEG) + (p.uniek ? tx(lang, UNIEK) : "")} voorlezen={band === "3-5" || band === "6-7"}
      klaar={ronde.result !== null} result={ronde.result} onNieuw={ronde.nieuw}>
      <Bord key={ronde.id} lang={lang} p={p} onBegin={ronde.begin} onKlaar={ronde.klaar} />
    </Kader>
  );
}

function Bord({ lang, p, onBegin, onKlaar }: { lang: string; p: ZonMaanPuzzel; onBegin: () => void; onKlaar: (r: RoundResult) => void }) {
  const [g, setG] = useState<number[]>(() => [...p.gegeven]);
  const [fouten, setFouten] = useState(0);
  const [tips, setTips] = useState(0);
  const [flits, setFlits] = useState<number | null>(null);
  const [klaar, setKlaar] = useState(false);
  const rood = useMemo(() => zoekFouten(g, p.n), [g, p.n]);

  function zet(i: number, v: number, extraTip = 0) {
    if (klaar || p.gegeven[i]) return;
    onBegin();
    const nieuw = g.map((x, j) => (j === i ? v : x));
    const nieuweFouten = zoekFouten(nieuw, p.n);
    let f = fouten;
    if (nieuweFouten.has(i) && !rood.has(i)) { f++; setFouten(f); }
    setG(nieuw);
    if (!nieuw.includes(0) && nieuweFouten.size === 0 && geldig(nieuw, p.n, p.uniek)) {
      setKlaar(true);
      onKlaar(uitslag(f, tips + extraTip));
    }
  }
  function tip() {
    const i = g.findIndex((x, j) => x !== p.oplossing[j]);
    if (i < 0) return;
    setTips((t) => t + 1);
    setFlits(i);
    setTimeout(() => setFlits(null), 1500);
    zet(i, p.oplossing[i], 1);
  }
  const grootte = p.n >= 10 ? "1.5rem" : p.n >= 8 ? "1.8rem" : p.n >= 6 ? "2.3rem" : "3rem";

  return (
    <>
      <div className="pz-board" style={{ gridTemplateColumns: `repeat(${p.n}, 1fr)`, gap: p.n >= 8 ? 4 : 6, padding: p.n >= 8 ? 4 : 6, background: "#e3effa" }}>
        {g.map((v, i) => (
          <button key={i} className={`pz-cell zm-cell ${["", "zon", "maan"][v]} ${p.gegeven[i] ? "given" : ""} ${rood.has(i) ? "bad" : ""} ${flits === i ? "flash" : ""}`}
            style={{ fontSize: grootte }} onClick={() => zet(i, (v + 1) % 3)}
            aria-label={["leeg", "zon", "maan"][v]}>
            {BEELD[v]}
          </button>
        ))}
      </div>
      {!klaar && (
        <div className="row pz-tools">
          <button className="secondary" onClick={tip}>{tx(lang, TIP)}</button>
        </div>
      )}
    </>
  );
}
