import { useCallback, useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Kronkelworm: stuur de worm naar de bessen. Elke bes maakt hem langer. Bots niet tegen jezelf
// (en vanaf 8 jaar niet tegen de rand). Eet genoeg bessen om te winnen.

type P = [number, number];
const RICHTING: Record<string, P> = { op: [0, -1], neer: [0, 1], links: [-1, 0], rechts: [1, 0] };

function cfg(band: string, l: number) {
  const g = GROEP[band as keyof typeof GROEP] ?? 1;
  return { n: [10, 12, 14, 16][g], ms: Math.max(90, [330, 260, 190, 150][g] - l * 18), doel: [4, 6, 10, 14][g] + l * 2, muren: g >= 2 };
}

export default function Kronkelworm({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const ronde = useRonde(startLevel, (l) => cfg(band, l), onRound);
  const c = ronde.p;
  const midden = Math.floor(c.n / 2);
  const [worm, setWorm] = useState<P[]>([[midden, midden], [midden - 1, midden], [midden - 2, midden]]);
  const [bes, setBes] = useState<P>([midden + 3, midden]);
  const [loopt, setLoopt] = useState(false);
  const [eind, setEind] = useState<"win" | "bots" | null>(null);
  const richting = useRef<P>([1, 0]);
  const volgende = useRef<P>([1, 0]);
  const gegeten = worm.length - 3;
  const wormRef = useRef(worm);

  useEffect(() => {
    const w0: P[] = [[midden, midden], [midden - 1, midden], [midden - 2, midden]];
    wormRef.current = w0; setWorm(w0); setBes([midden + 3, midden]);
    setLoopt(false); setEind(null); richting.current = [1, 0]; volgende.current = [1, 0];
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const stuur = useCallback((r: string) => {
    const d = RICHTING[r]; if (!d || eind) return;
    const [dx, dy] = richting.current;
    if (d[0] === -dx && d[1] === -dy) return; // niet omkeren
    volgende.current = d;
    if (!loopt) { setLoopt(true); ronde.begin(); }
  }, [eind, loopt, ronde]);

  useEffect(() => {
    if (!loopt || eind) return;
    const t = setInterval(() => {
      const w = wormRef.current;
      richting.current = volgende.current;
      let [x, y] = [w[0][0] + richting.current[0], w[0][1] + richting.current[1]];
      if (!c.muren) { x = (x + c.n) % c.n; y = (y + c.n) % c.n; }
      const eet = x === bes[0] && y === bes[1];
      const lijf = eet ? w : w.slice(0, -1);
      if (x < 0 || y < 0 || x >= c.n || y >= c.n || lijf.some(([a, b]) => a === x && b === y)) {
        setEind("bots"); ronde.klaar(w.length - 3 >= c.doel / 2 ? "same" : "down"); return;
      }
      const n: P[] = [[x, y], ...lijf];
      wormRef.current = n; setWorm(n);
      if (eet) {
        if (n.length - 3 >= c.doel) { setEind("win"); ronde.klaar("up"); }
        else {
          let p: P; do { p = [Math.floor(Math.random() * c.n), Math.floor(Math.random() * c.n)]; } while (n.some(([a, b]) => a === p[0] && b === p[1]));
          setBes(p);
        }
      }
    }, c.ms);
    return () => clearInterval(t);
  }, [loopt, eind, bes, c, ronde]);

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      const r = ({ ArrowUp: "op", ArrowDown: "neer", ArrowLeft: "links", ArrowRight: "rechts" } as Record<string, string>)[e.key];
      if (r) { e.preventDefault(); stuur(r); }
    };
    window.addEventListener("keydown", t); return () => window.removeEventListener("keydown", t);
  }, [stuur]);
  const start = useRef<[number, number] | null>(null);
  const vak = 100 / c.n;
  return (
    <Kader lang={lang} id="kronkelworm" titel={tx(lang, { nl: "Kronkelworm", en: "Wiggle worm", es: "Gusano zigzag" })} lvl={ronde.lvl}
      uitleg={tx(lang, { nl: `Veeg of tik op de pijlen om de worm te sturen. Eet ${c.doel} bessen!${c.muren ? " Bots niet tegen de rand of tegen jezelf." : " Bots niet tegen jezelf."}`, en: `Swipe or tap the arrows to steer. Eat ${c.doel} berries!${c.muren ? " Don't hit the edge or yourself." : " Don't bite yourself."}`, es: `Desliza o toca las flechas. ¡Come ${c.doel} bayas!${c.muren ? " No choques con el borde ni contigo." : " No te muerdas."}` })}
      voorlezen={leest(band)} klaar={eind !== null} result={ronde.result} onNieuw={ronde.nieuw} rustig={eind === "bots"}
      klaarTitel={eind === "win" ? tx(lang, { nl: "De worm is lekker vol!", en: "The worm is nice and full!", es: "¡El gusano está lleno!" }) : tx(lang, { nl: `Botsing! Je at ${gegeten} bessen. Nog een keer?`, en: `Bump! You ate ${gegeten} berries. Again?`, es: `¡Choque! Comiste ${gegeten} bayas. ¿Otra vez?` })}
      extra={<div className="ns-pijlen" role="group" aria-label="Sturen">
        <button onClick={() => stuur("op")} aria-label="omhoog">▲</button>
        <button onClick={() => stuur("links")} aria-label="links">◀</button>
        <button onClick={() => stuur("neer")} aria-label="omlaag">▼</button>
        <button onClick={() => stuur("rechts")} aria-label="rechts">▶</button>
      </div>}>
      <div className="kw-teller">{Array.from({ length: c.doel }, (_, i) => <i key={i} className={i < gegeten ? "aan" : ""} />)}</div>
      <div className={`ks-bord kw-veld ${c.muren ? "muren" : ""}`}
        onPointerDown={(e) => { start.current = [e.clientX, e.clientY]; }}
        onPointerUp={(e) => {
          if (!start.current) return;
          const dx = e.clientX - start.current[0], dy = e.clientY - start.current[1]; start.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
          stuur(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "rechts" : "links") : (dy > 0 ? "neer" : "op"));
        }}>
        <svg viewBox="0 0 100 100" className="kw-svg">
          <circle cx={(bes[0] + .5) * vak} cy={(bes[1] + .5) * vak} r={vak * .38} fill="#c8643b" />
          <circle cx={(bes[0] + .35) * vak} cy={(bes[1] + .35) * vak} r={vak * .1} fill="#f8d6c2" />
          {[...worm].reverse().map(([x, y], i) => (
            <circle key={i} cx={(x + .5) * vak} cy={(y + .5) * vak} r={vak * (i === worm.length - 1 ? .48 : .42)} fill={i % 2 ? "#3aa66a" : "#5cbd86"} />
          ))}
          <circle cx={(worm[0][0] + .5 + richting.current[0] * .15 - richting.current[1] * .2) * vak} cy={(worm[0][1] + .5 + richting.current[1] * .15 + richting.current[0] * .2) * vak} r={vak * .1} fill="#163a5b" />
          <circle cx={(worm[0][0] + .5 + richting.current[0] * .15 + richting.current[1] * .2) * vak} cy={(worm[0][1] + .5 + richting.current[1] * .15 - richting.current[0] * .2) * vak} r={vak * .1} fill="#163a5b" />
        </svg>
        {!loopt && !eind && <span className="kw-start">{tx(lang, { nl: "Veeg om te beginnen", en: "Swipe to start", es: "Desliza para empezar" })}</span>}
      </div>
    </Kader>
  );
}
