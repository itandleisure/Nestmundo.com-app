import { Fragment, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";
import Kader, { TIP, tx, uitslag } from "./Kader";
import { klopt, maakTentjes, tentConfig, type Tentjes as TentPuzzel } from "./tentjes";
import { useRonde } from "./ronde";

// Tentjes: zet naast elke boom een tent. Tik: tent, grasje (hier zeker geen tent), leeg.

const UITLEG = {
  nl: "Zet naast elke boom één tent: erboven, eronder, links of rechts. Tenten raken elkaar niet, ook niet schuin.",
  en: "Put one tent next to each tree: above, below, left or right. Tents never touch, not even diagonally.",
  es: "Pon una tienda al lado de cada árbol: arriba, abajo, a la izquierda o a la derecha. Las tiendas no se tocan, ni en diagonal.",
};
const GETALLEN = {
  nl: " De getallen zeggen hoeveel tenten er in die rij of kolom staan. Tik twee keer voor een grasje: daar komt zeker geen tent.",
  en: " The numbers tell you how many tents are in that row or column. Tap twice for grass: no tent there.",
  es: " Los números dicen cuántas tiendas hay en esa fila o columna. Toca dos veces para poner hierba: ahí no hay tienda.",
};

export default function Tentjes({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => maakTentjes(tentConfig(band, l)), onRound);
  const p = ronde.p;
  return (
    <Kader lang={lang} id="tentjes" titel={tx(lang, { nl: "Tentjes", en: "Tents", es: "Tiendas" })} lvl={ronde.lvl}
      uitleg={tx(lang, UITLEG) + (p.getallen ? tx(lang, GETALLEN) : "")} voorlezen={band === "3-5" || band === "6-7"}
      klaar={ronde.result !== null} result={ronde.result} onNieuw={ronde.nieuw}>
      <Bord key={ronde.id} lang={lang} p={p} onBegin={ronde.begin} onKlaar={ronde.klaar} />
    </Kader>
  );
}

const raakt = (n: number, a: number, b: number) =>
  a !== b && Math.abs(Math.floor(a / n) - Math.floor(b / n)) <= 1 && Math.abs((a % n) - (b % n)) <= 1;

function Bord({ lang, p, onBegin, onKlaar }: { lang: string; p: TentPuzzel; onBegin: () => void; onKlaar: (r: RoundResult) => void }) {
  const n = p.n;
  // 0 = leeg, 1 = tent, 2 = gras
  const [g, setG] = useState<number[]>(() => new Array(n * n).fill(0));
  const [fouten, setFouten] = useState(0);
  const [tips, setTips] = useState(0);
  const [klaar, setKlaar] = useState(false);
  const tenten = g.flatMap((v, i) => (v === 1 ? [i] : []));
  const rood = new Set(tenten.filter((t) => tenten.some((u) => raakt(n, t, u))));

  function zet(i: number, v: number, extraTip = 0) {
    if (klaar || p.bomen.includes(i)) return;
    onBegin();
    const nieuw = g.map((x, j) => (j === i ? v : x));
    const nt = nieuw.flatMap((x, j) => (x === 1 ? [j] : []));
    let f = fouten;
    if (v === 1 && nt.some((u) => raakt(n, i, u))) { f++; setFouten(f); }
    setG(nieuw);
    if (klopt(p, nt)) { setKlaar(true); onKlaar(uitslag(f, tips + extraTip)); }
  }
  function tip() {
    // Eerst een verkeerde tent weghalen, anders een goede tent neerzetten.
    const fout = tenten.find((t) => !p.tenten.includes(t));
    const goed = p.tenten.find((t) => g[t] !== 1);
    setTips((x) => x + 1);
    if (fout !== undefined) zet(fout, 0, 1);
    else if (goed !== undefined) zet(goed, 1, 1);
  }
  const telRij = (r: number) => tenten.filter((t) => Math.floor(t / n) === r).length;
  const telKol = (c: number) => tenten.filter((t) => t % n === c).length;
  const kolom = p.getallen ? n + 1 : n;
  const grootte = n >= 9 ? "1.5rem" : n >= 7 ? "1.8rem" : "2.4rem";
  const getal = (nu: number, doel: number) => (
    <div className={`tj-getal ${nu === doel ? "goed" : nu > doel ? "te" : ""}`}>{doel}</div>
  );

  return (
    <>
      <div className="pz-board tj-board" style={{ gridTemplateColumns: `repeat(${kolom}, 1fr)` }}>
        {Array.from({ length: n }, (_, r) => (
          <Fragment key={r}>
            {Array.from({ length: n }, (_, c) => {
              const i = r * n + c, boom = p.bomen.includes(i), v = g[i];
              return (
                <button key={i} className={`pz-cell tj-cell ${rood.has(i) ? "bad" : ""}`} style={{ fontSize: grootte }}
                  onClick={() => zet(i, p.getallen ? (v + 1) % 3 : v === 1 ? 0 : 1)} disabled={boom}
                  aria-label={boom ? "boom" : ["leeg", "tent", "gras"][v]}>
                  {boom ? "🌳" : v === 1 ? "⛺" : v === 2 ? <span className="tj-gras" /> : ""}
                </button>
              );
            })}
            {p.getallen && <div key={`r${r}`}>{getal(telRij(r), p.rij[r])}</div>}
          </Fragment>
        ))}
        {p.getallen && Array.from({ length: n }, (_, c) => <div key={`k${c}`}>{getal(telKol(c), p.kol[c])}</div>)}
        {p.getallen && <div />}
      </div>
      {!klaar && (
        <div className="row pz-tools">
          <button className="secondary" onClick={tip}>{tx(lang, TIP)}</button>
          <span className="muted">⛺ {tenten.length} / 🌳 {p.bomen.length}</span>
        </div>
      )}
    </>
  );
}
