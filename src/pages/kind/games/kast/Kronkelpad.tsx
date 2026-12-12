import { vertaald } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";
import { toon } from "./reeks";

// Kronkelpad: trek één lijn langs de getallen 1, 2, 3... op volgorde en kom door elk vakje precies één keer.
// De puzzel is een willekeurig pad door het hele raster (gehusseld met "backbite"-stappen), dus altijd op te lossen.
// Hoe ouder, hoe groter het raster en hoe minder getallen als hulp.

function maakPad(g: number): number[] {
  let pad: [number, number][] = [];
  for (let r = 0; r < g; r++) for (let c = 0; c < g; c++) pad.push([r, r % 2 ? g - 1 - c : c]);
  const buren = ([r, c]: [number, number]) => ([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]] as [number, number][]).filter(([a, b]) => a >= 0 && b >= 0 && a < g && b < g);
  for (let s = 0; s < g * g * 60; s++) {
    if (Math.random() < 0.5) pad.reverse();
    const kop = pad[pad.length - 1], bs = buren(kop), nb = bs[Math.floor(Math.random() * bs.length)];
    const i = pad.findIndex(([a, b]) => a === nb[0] && b === nb[1]);
    if (i >= pad.length - 2) continue;
    pad = pad.slice(0, i + 1).concat(pad.slice(i + 1).reverse());
  }
  return pad.map(([r, c]) => r * g + c);
}
function maak(groep: number, l: number) {
  const g = [[3, 3, 4, 4, 4], [4, 4, 5, 5, 5], [5, 6, 6, 7, 7], [6, 7, 7, 8, 8]][groep][l - 1];
  const pad = maakPad(g), N = pad.length;
  const k = Math.min(N, groep === 0 ? Math.ceil(N / 2) : groep === 1 ? Math.ceil(N / 3) : Math.max(5, Math.round(N / (2.6 + l * 0.5))));
  const idx = new Set([0, N - 1]), stap = (N - 1) / (k - 1);
  for (let i = 1; i < k - 1; i++) {
    let j = Math.round(i * stap + (Math.random() - 0.5) * stap * 0.6); j = Math.max(1, Math.min(N - 2, j));
    while (idx.has(j) && j < N - 2) j++;
    idx.add(j);
  }
  const nummers: Record<number, number> = {};
  [...idx].sort((a, b) => a - b).forEach((j, n) => { nummers[pad[j]] = n + 1; });
  return { g, nummers, laatste: idx.size };
}

export default function Kronkelpad({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const groep = GROEP[band];
  const ronde = useRonde(startLevel, (l) => maak(groep, l), onRound);
  const p = ronde.p;
  const [pad, setPad] = useState<number[]>([]);
  const [af, setAf] = useState(false);
  const opnieuw = useRef(0);
  const trekt = useRef(false);
  useEffect(() => { setPad([]); setAf(false); opnieuw.current = 0; }, [ronde.id]);

  const volgendNummer = (pd: number[]) => {
    let n = 1; for (const c of pd) if (p.nummers[c] === n) n++;
    return n;
  };
  function raak(c: number, begin: boolean) {
    if (af) return;
    const i = pad.indexOf(c);
    if (begin) {
      ronde.begin();
      if (p.nummers[c] === 1) { if (pad.length > 1) opnieuw.current++; setPad([c]); trekt.current = true; return; }
      if (i >= 0) { setPad(pad.slice(0, i + 1)); trekt.current = true; }
      return;
    }
    if (!trekt.current || !pad.length) return;
    if (i >= 0) { if (i === pad.length - 2) setPad(pad.slice(0, -1)); return; }
    const kop = pad[pad.length - 1];
    const naast = Math.abs(Math.floor(kop / p.g) - Math.floor(c / p.g)) + Math.abs((kop % p.g) - (c % p.g)) === 1;
    if (!naast) return;
    if (p.nummers[kop] === p.laatste) return;
    const n = p.nummers[c];
    if (n !== undefined && n !== volgendNummer(pad)) return;
    const nieuw = [...pad, c]; setPad(nieuw);
    if (n !== undefined) toon(500 + n * 40, 90);
    if (nieuw.length === p.g * p.g && p.nummers[c] === p.laatste) {
      setAf(true); trekt.current = false;
      ronde.klaar(opnieuw.current <= 1 ? "up" : opnieuw.current > 4 ? "down" : "same");
    }
  }
  const cel = (e: React.PointerEvent) => {
    const el = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest("[data-cel]") as HTMLElement | null;
    return el ? Number(el.dataset.cel) : null;
  };
  const z = 100 / p.g, mid = (c: number) => `${(c % p.g + 0.5) * z},${(Math.floor(c / p.g) + 0.5) * z}`;
  return (
    <Kader lang={lang} id="kronkelpad" titel={tx(lang, vertaald("spel.kronkelpad.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.kronkelpad.uitleg"))} voorlezen={leest(band)}
      klaar={af} result={ronde.result} onNieuw={ronde.nieuw} klaarTitel={tx(lang, vertaald("spel.kronkelpad.klaar"))}
      extra={<div className="k2-keuzes"><button className="secondary" onClick={() => { setPad([]); opnieuw.current++; }}>{tx(lang, vertaald("spel.kader.opnieuw"))}</button></div>}>
      <div className="kp-bord" style={{ gridTemplateColumns: `repeat(${p.g}, 1fr)` }}
        onPointerDown={(e) => { const c = cel(e); if (c !== null) { (e.target as HTMLElement).releasePointerCapture?.(e.pointerId); raak(c, true); } }}
        onPointerMove={(e) => { if (trekt.current) { const c = cel(e); if (c !== null) raak(c, false); } }}
        onPointerUp={() => { trekt.current = false; }} onPointerCancel={() => { trekt.current = false; }}>
        {Array.from({ length: p.g * p.g }, (_, c) => (
          <span key={c} data-cel={c} className={`kp-cel ${pad.includes(c) ? "aan" : ""}`}>
            {p.nummers[c] !== undefined && <b className={pad.includes(c) ? "aan" : ""}>{p.nummers[c]}</b>}
          </span>
        ))}
        <svg className="kp-lijn" viewBox="0 0 100 100">
          {pad.length > 1 && <polyline points={pad.map(mid).join(" ")} fill="none" stroke="#c8643b" strokeWidth={z * 0.32} strokeLinecap="round" strokeLinejoin="round" opacity=".85" />}
        </svg>
      </div>
    </Kader>
  );
}
