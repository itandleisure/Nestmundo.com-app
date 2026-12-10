import { useCallback, useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Nestjes stapelen: schuif alle eitjes tegelijk. Twee dezelfde getallen botsen en worden er één (2+2=4).
// Haal het doelgetal. Na elke schuif komt er een nieuw eitje bij.

const DOELEN = [[16, 32, 32, 64, 64], [32, 64, 64, 128, 128], [128, 256, 256, 512, 512], [256, 512, 1024, 1024, 2048]];
const KLEUR: Record<number, [string, string]> = {
  2: ["#f7f3ee", "#163a5b"], 4: ["#f8d6c2", "#163a5b"], 8: ["#eba07a", "#fff"], 16: ["#c8643b", "#fff"], 32: ["#efc56b", "#163a5b"],
  64: ["#d9a441", "#fff"], 128: ["#a9d0f0", "#163a5b"], 256: ["#3d8fd1", "#fff"], 512: ["#3aa66a", "#fff"], 1024: ["#2b8253", "#fff"], 2048: ["#1f4e79", "#fff"],
};
type Richting = "op" | "neer" | "links" | "rechts";

function voegToe(b: number[]): number[] {
  const leeg = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (!leeg.length) return b;
  const n = [...b]; n[leeg[Math.floor(Math.random() * leeg.length)]] = Math.random() < 0.9 ? 2 : 4; return n;
}
function schuif(b: number[], r: Richting): { b: number[]; punten: number; veranderd: boolean } {
  const n = Array(16).fill(0); let punten = 0;
  for (let x = 0; x < 4; x++) {
    const idx = [0, 1, 2, 3].map((y) => r === "links" ? x * 4 + y : r === "rechts" ? x * 4 + 3 - y : r === "op" ? y * 4 + x : (3 - y) * 4 + x);
    const rij = idx.map((i) => b[i]).filter(Boolean); const uit: number[] = [];
    for (let i = 0; i < rij.length; i++) {
      if (rij[i] === rij[i + 1]) { uit.push(rij[i] * 2); punten += rij[i] * 2; i++; } else uit.push(rij[i]);
    }
    idx.forEach((i, y) => { n[i] = uit[y] ?? 0; });
  }
  return { b: n, punten, veranderd: n.some((v, i) => v !== b[i]) };
}
const kanNog = (b: number[]) => (["op", "neer", "links", "rechts"] as Richting[]).some((r) => schuif(b, r).veranderd);

function Eitje({ v }: { v: number }) {
  const [bg, fg] = KLEUR[v] ?? ["#163a5b", "#fff"];
  return <span className="ns-ei" style={{ background: bg, color: fg, fontSize: v >= 1000 ? ".62em" : v >= 100 ? ".75em" : "1em" }}>{v}</span>;
}

export default function NestjesStapelen({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const ronde = useRonde(startLevel, (l) => ({ doel: DOELEN[GROEP[band]][l - 1] }), onRound);
  const [b, setB] = useState<number[]>(() => voegToe(voegToe(Array(16).fill(0))));
  const [zetten, setZetten] = useState(0);
  const [eind, setEind] = useState<"win" | "vast" | null>(null);
  useEffect(() => { setB(voegToe(voegToe(Array(16).fill(0)))); setZetten(0); setEind(null); }, [ronde.id]);

  const doe = useCallback((r: Richting) => {
    if (eind) return;
    const s = schuif(b, r); if (!s.veranderd) return;
    ronde.begin();
    const n = voegToe(s.b); setB(n); setZetten((z) => z + 1);
    if (n.some((v) => v >= ronde.p.doel)) { setEind("win"); ronde.klaar("up"); }
    else if (!kanNog(n)) { setEind("vast"); ronde.klaar(Math.max(...n) >= ronde.p.doel / 2 ? "same" : "down"); }
  }, [b, eind, ronde]);

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      const r = ({ ArrowUp: "op", ArrowDown: "neer", ArrowLeft: "links", ArrowRight: "rechts" } as Record<string, Richting>)[e.key];
      if (r) { e.preventDefault(); doe(r); }
    };
    window.addEventListener("keydown", t); return () => window.removeEventListener("keydown", t);
  }, [doe]);
  const start = useRef<[number, number] | null>(null);
  return (
    <Kader lang={lang} id="nestjesstapelen" titel={tx(lang, { nl: "Nestjes stapelen", en: "Nest stacker", es: "Apila nidos" })} lvl={ronde.lvl}
      uitleg={tx(lang, { nl: `Veeg over het bord: alle eitjes schuiven mee. Twee dezelfde worden samen één. Kun jij ${ronde.p.doel} maken?`, en: `Swipe the board: all eggs slide. Two the same join into one. Can you make ${ronde.p.doel}?`, es: `Desliza: todos los huevos se mueven. Dos iguales se juntan. ¿Puedes llegar a ${ronde.p.doel}?` })}
      voorlezen={leest(band)} klaar={eind !== null} result={ronde.result} onNieuw={ronde.nieuw} rustig={eind === "vast"}
      klaarTitel={eind === "win" ? tx(lang, { nl: `Je hebt ${ronde.p.doel} gemaakt in ${zetten} zetten!`, en: `You made ${ronde.p.doel} in ${zetten} moves!`, es: `¡Hiciste ${ronde.p.doel} en ${zetten} movimientos!` }) : tx(lang, { nl: "Het bord zit vol. Nog een keer?", en: "The board is full. Again?", es: "El tablero está lleno. ¿Otra vez?" })}
      extra={<div className="ns-pijlen" role="group" aria-label="Schuiven">
        <button onClick={() => doe("op")} aria-label="omhoog">▲</button>
        <button onClick={() => doe("links")} aria-label="links">◀</button>
        <button onClick={() => doe("neer")} aria-label="omlaag">▼</button>
        <button onClick={() => doe("rechts")} aria-label="rechts">▶</button>
      </div>}>
      <div className="ns-doel"><span>{tx(lang, { nl: "Doel", en: "Goal", es: "Meta" })}</span><Eitje v={ronde.p.doel} /></div>
      <div className="ks-bord ns-bord"
        onPointerDown={(e) => { start.current = [e.clientX, e.clientY]; }}
        onPointerUp={(e) => {
          if (!start.current) return;
          const dx = e.clientX - start.current[0], dy = e.clientY - start.current[1]; start.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          doe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "rechts" : "links") : (dy > 0 ? "neer" : "op"));
        }}>
        {b.map((v, i) => <span key={i} className="ns-vak">{v ? <Eitje key={v} v={v} /> : null}</span>)}
      </div>
    </Kader>
  );
}
