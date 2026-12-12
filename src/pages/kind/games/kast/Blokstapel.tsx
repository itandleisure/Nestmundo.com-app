import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { SpelDoek, geluid, rondRect, useToetsen } from "../actie/basis";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Blokstapel: houten blokjes vallen naar beneden. Schuif en draai ze zo dat er volle rijen ontstaan; een volle rij
// verdwijnt. Maak genoeg rijen vol voordat de stapel tot boven komt. Eigen ontwerp: houten blokken in de nestkleuren.
// Kleuters: smal veld, kleine vormpjes van 1 tot 4 blokjes, heel langzaam. 10-12 jaar: breed veld en snel.

type Vorm = number[][];
const KLEIN: Vorm[] = [[[1]], [[1, 1]], [[1, 1, 1]], [[1, 1], [1, 1]], [[1, 0], [1, 1]]];
const GROOT: Vorm[] = [[[1, 1, 1, 1]], [[1, 1], [1, 1]], [[0, 1, 0], [1, 1, 1]], [[1, 0, 0], [1, 1, 1]], [[0, 0, 1], [1, 1, 1]], [[1, 1, 0], [0, 1, 1]], [[0, 1, 1], [1, 1, 0]]];
const KLEUR = ["#c8643b", "#efc56b", "#3aa66a", "#3d8fd1", "#eba07a", "#1f4e79", "#a54f2c"];

function cfg(g: number, l: number) {
  return {
    b: [6, 8, 10, 10][g], h: [11, 14, 18, 20][g],
    vormen: g === 0 ? KLEIN.slice(0, 2 + l) : g === 1 ? [...KLEIN.slice(2), ...GROOT.slice(0, 2 + l)] : GROOT,
    val: Math.max(0.12, [1.1, 0.8, 0.55, 0.42][g] - (l - 1) * [0.08, 0.06, 0.05, 0.05][g]),
    doel: [3, 5, 8, 12][g] + (l - 1) * [1, 1, 2, 2][g],
  };
}
const draai = (v: Vorm): Vorm => v[0].map((_, c) => v.map((r) => r[c]).reverse());

export default function Blokstapel({ lang = "nl", band = "8-9", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const [stand, setStand] = useState({ rijen: 0, klaar: false, gewonnen: false });
  const veeg = useRef<[number, number] | null>(null);
  const w = useRef({ veld: [] as number[][], stuk: null as null | { v: Vorm; x: number; y: number; k: number }, klok: 0, rijen: 0, uit: false, snel: false, flits: 0 });

  const past = (v: Vorm, x: number, y: number) => v.every((r, i) => r.every((on, j) => !on || (x + j >= 0 && x + j < c.b && y + i < c.h && (y + i < 0 || w.current.veld[y + i][x + j] < 0))));
  function nieuw() {
    const s = w.current, k = Math.floor(Math.random() * c.vormen.length);
    const v = c.vormen[k], x = Math.floor((c.b - v[0].length) / 2);
    s.stuk = { v, x, y: -v.length + 1, k: k % KLEUR.length };
    if (!past(v, x, s.stuk.y)) eind(false);
  }
  function eind(gewonnen: boolean) {
    const s = w.current; if (s.uit) return; s.uit = true;
    setStand({ rijen: s.rijen, klaar: true, gewonnen });
    if (gewonnen) geluid.feest(); else geluid.oei();
    ronde.klaar(gewonnen ? "up" : s.rijen >= c.doel / 2 ? "same" : "down");
  }
  useEffect(() => {
    Object.assign(w.current, { veld: Array.from({ length: c.h }, () => Array(c.b).fill(-1)), rijen: 0, uit: false, klok: 0, flits: 0 });
    setStand({ rijen: 0, klaar: false, gewonnen: false }); nieuw();
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function vastzetten() {
    const s = w.current, st = s.stuk!; 
    st.v.forEach((r, i) => r.forEach((on, j) => { if (on && st.y + i >= 0) s.veld[st.y + i][st.x + j] = st.k; }));
    if (st.y < 0) return eind(false);
    const vol = s.veld.filter((r) => r.every((x) => x >= 0)).length;
    if (vol) {
      s.veld = [...Array.from({ length: vol }, () => Array(c.b).fill(-1)), ...s.veld.filter((r) => !r.every((x) => x >= 0))];
      s.rijen += vol; s.flits = 0.3; geluid.ping(); setStand((x) => ({ ...x, rijen: s.rijen }));
      if (s.rijen >= c.doel) return eind(true);
    } else geluid.plof();
    nieuw();
  }
  function doe(actie: "links" | "rechts" | "draai" | "neer") {
    const s = w.current, st = s.stuk; if (!st || s.uit) return;
    ronde.begin();
    if (actie === "links" && past(st.v, st.x - 1, st.y)) st.x--;
    if (actie === "rechts" && past(st.v, st.x + 1, st.y)) st.x++;
    if (actie === "draai") { const d = draai(st.v); for (const dx of [0, -1, 1, -2, 2]) if (past(d, st.x + dx, st.y)) { st.v = d; st.x += dx; geluid.tik(); break; } }
    if (actie === "neer") { while (past(st.v, st.x, st.y + 1)) st.y++; vastzetten(); }
  }
  useToetsen((k) => { if (k === "ArrowLeft") doe("links"); if (k === "ArrowRight") doe("rechts"); if (k === "ArrowUp" || k === " ") doe("draai"); if (k === "ArrowDown") w.current.snel = true; },
    (k) => { if (k === "ArrowDown") w.current.snel = false; });

  function stap(ctx: CanvasRenderingContext2D, cw: number, ch: number, dt: number) {
    const s = w.current;
    if (!s.uit && s.stuk) {
      s.klok += dt * (s.snel ? 8 : 1);
      if (s.klok >= c.val) { s.klok = 0; if (past(s.stuk.v, s.stuk.x, s.stuk.y + 1)) s.stuk.y++; else vastzetten(); }
    }
    s.flits = Math.max(0, s.flits - dt);
    const z = Math.min(cw / c.b, ch / c.h), ox = (cw - z * c.b) / 2, oy = (ch - z * c.h) / 2;
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = s.flits > 0 ? "#fdf1d3" : g >= 2 ? "#163a5b" : "#f7f3ee"; rondRect(ctx, ox - 4, oy - 4, z * c.b + 8, z * c.h + 8, 12); ctx.fill();
    ctx.strokeStyle = g >= 2 ? "#ffffff12" : "#1f4e7912"; ctx.lineWidth = 1;
    for (let x = 1; x < c.b; x++) { ctx.beginPath(); ctx.moveTo(ox + x * z, oy); ctx.lineTo(ox + x * z, oy + c.h * z); ctx.stroke(); }
    const blok = (x: number, y: number, k: number, schim = false) => {
      if (y < 0) return;
      ctx.globalAlpha = schim ? 0.25 : 1;
      ctx.fillStyle = KLEUR[k]; rondRect(ctx, ox + x * z + 1.5, oy + y * z + 1.5, z - 3, z - 3, z * 0.2); ctx.fill();
      ctx.fillStyle = "#ffffff55"; rondRect(ctx, ox + x * z + z * 0.18, oy + y * z + z * 0.15, z * 0.45, z * 0.14, z * 0.07); ctx.fill();
      ctx.strokeStyle = "#00000022"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ox + x * z + z * 0.2, oy + y * z + z * 0.6); ctx.lineTo(ox + x * z + z * 0.8, oy + y * z + z * 0.6); ctx.stroke();
      ctx.globalAlpha = 1;
    };
    s.veld.forEach((r, y) => r.forEach((k, x) => { if (k >= 0) blok(x, y, k); }));
    if (s.stuk && !s.uit) {
      const st = s.stuk; let sy = st.y; while (past(st.v, st.x, sy + 1)) sy++;
      st.v.forEach((r, i) => r.forEach((on, j) => { if (on) { blok(st.x + j, sy + i, st.k, true); blok(st.x + j, st.y + i, st.k); } }));
    }
  }
  return (
    <Kader lang={lang} id="blokstapel" titel={tx(lang, vertaald("spel.blokstapel.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.blokstapel.uitleg"))} voorlezen={leest(band)} klaar={stand.klaar} result={ronde.result}
      onNieuw={ronde.nieuw} rustig={!stand.gewonnen}
      klaarTitel={tx(lang, stand.gewonnen ? vertaaldMet("spel.blokstapel.gewonnen", { n: stand.rijen }) : vertaaldMet("spel.blokstapel.vol", { n: stand.rijen }))}
      extra={<div className="ns-pijlen bs-knoppen">
        <button onClick={() => doe("draai")} aria-label="↻">↻</button>
        <button onClick={() => doe("links")} aria-label="◀">◀</button>
        <button onClick={() => doe("neer")} aria-label="▼">▼</button>
        <button onClick={() => doe("rechts")} aria-label="▶">▶</button>
      </div>}>
      <div className="bf-stand"><span>{tx(lang, vertaaldMet("spel.blokstapel.rijen", { n: stand.rijen, d: c.doel }))}</span></div>
      {!stand.klaar && <SpelDoek className="bs-doek" label={tx(lang, vertaald("spel.blokstapel.titel"))} stap={stap}
        onDown={(x, y) => { veeg.current = [x, y]; }}
        onUp={(x, y, cw) => {
          if (!veeg.current) return; const dx = x - veeg.current[0], dy = y - veeg.current[1]; veeg.current = null;
          if (Math.abs(dx) < 15 && Math.abs(dy) < 15) doe(x < cw / 3 ? "links" : x > (cw * 2) / 3 ? "rechts" : "draai");
          else if (dy > 60 && dy > Math.abs(dx)) doe("neer");
          else if (Math.abs(dx) > Math.abs(dy)) for (let i = 0; i < Math.max(1, Math.round(Math.abs(dx) / 40)); i++) doe(dx > 0 ? "rechts" : "links");
        }} />}
    </Kader>
  );
}
