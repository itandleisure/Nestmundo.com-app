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
const BEELD = ["", "☀️", "🌙"];

export default function ZonMaan({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => maakZonMaan(zonMaanConfig(band, l)), onRound);
  const p = ronde.p;
  return (
    <Kader lang={lang} emoji="🌗" titel={tx(lang, { nl: "Zon en Maan", en: "Sun and Moon", es: "Sol y Luna" })} lvl={ronde.lvl}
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
      <div className="pz-board" style={{ gridTemplateColumns: `repeat(${p.n}, 1fr)`, gap: 3, padding: 3, background: "#dfe7f0" }}>
        {g.map((v, i) => (
          <button key={i} className={`pz-cell zm-cell ${["", "zon", "maan"][v]} ${p.gegeven[i] ? "given" : ""} ${rood.has(i) ? "bad" : ""} ${flits === i ? "flash" : ""}`}
            style={{ fontSize: grootte, borderRadius: 10 }} onClick={() => zet(i, (v + 1) % 3)}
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
