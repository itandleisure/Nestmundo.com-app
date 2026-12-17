import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { SpelDoek, geluid } from "../actie/basis";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Blokkenkist: onderaan liggen drie houten blokjes. Sleep ze in de kist. Is een rij of kolom helemaal vol, dan
// verdwijnt hij en krijg je punten. Vanaf 8 jaar tellen ook de vakken van 3 bij 3 mee. Haal de punten van het
// doel! Past er geen blokje meer, dan is het af. Kleuters: een kleine kist met kleine blokjes, en past er niets
// meer, dan krijg je nieuwe blokjes (je kunt niet af).

const B = 600, H = 820;
type Vorm = [number, number][];
const KLEIN: Vorm[] = [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1]]];
const MIDDEL: Vorm[] = [...KLEIN, [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [0, 1], [0, 2], [1, 2]],
  [[1, 0], [1, 1], [1, 2], [0, 2]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 1], [1, 1], [1, 0], [2, 0]], [[1, 0], [0, 1], [1, 1]]];
const GROOT: Vorm[] = [...MIDDEL, [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]], [[0, 0], [1, 1], [2, 2]], [[2, 0], [1, 1], [0, 2]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]];
function cfg(g: number, l: number) {
  const i = l - 1;
  return {
    n: [6, 8, 9, 9][g],
    vormen: [KLEIN, MIDDEL, MIDDEL, GROOT][g],
    vakken: g >= 2,
    doel: [60, 120, 220, 320][g] + i * [15, 30, 45, 60][g],
    kanAf: g > 0,
  };
}
const HOUT = ["#c8643b", "#d9a441", "#3aa66a", "#3d8fd1", "#a54f2c", "#7a6fd1"];
interface Stuk { vorm: Vorm; kleur: number; weg?: boolean }

export default function Blokkenkist({ lang = "nl", band = "8-9", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const [stand, setStand] = useState({ punten: 0, klaar: false, gewonnen: false });
  const w = useRef({
    kist: [] as (number | null)[][], stukken: [] as Stuk[], sleep: null as null | { i: number; x: number; y: number },
    punten: 0, uit: false, begon: false, hulp: 0, flits: [] as { x: number; y: number; t: number }[], sc: 1, ox: 0, oy: 0, plop: null as null | { t: number; tekst: string },
  });
  const CEL = Math.floor((B - 60) / c.n), KX = (B - CEL * c.n) / 2, KY = 70;
  const LADE = KY + CEL * c.n + 50, LCEL = Math.min(CEL * 0.55, c.vormen === GROOT ? 26 : 34);

  function trek(): Stuk[] {
    return [0, 1, 2].map(() => ({ vorm: c.vormen[Math.floor(Math.random() * c.vormen.length)], kleur: Math.floor(Math.random() * HOUT.length) }));
  }
  useEffect(() => {
    const s = w.current;
    s.kist = Array.from({ length: c.n }, () => Array(c.n).fill(null));
    Object.assign(s, { stukken: trek(), sleep: null, punten: 0, uit: false, begon: false, hulp: 0, flits: [], plop: null });
    setStand({ punten: 0, klaar: false, gewonnen: false });
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const past = (v: Vorm, x: number, y: number) => v.every(([a, b]) => {
    const X = x + a, Y = y + b;
    return X >= 0 && Y >= 0 && X < c.n && Y < c.n && w.current.kist[Y][X] === null;
  });
  const kanErgens = (v: Vorm) => { for (let y = 0; y < c.n; y++) for (let x = 0; x < c.n; x++) if (past(v, x, y)) return true; return false; };
  const maat = (v: Vorm) => ({ w: Math.max(...v.map((p) => p[0])) + 1, h: Math.max(...v.map((p) => p[1])) + 1 });
  // Waar in de lade ligt stuk i (midden van zijn vak)?
  const ladeMidden = (i: number) => ({ x: B / 6 + (i * B) / 3, y: LADE + 75 });

  function eind(gewonnen: boolean) {
    const s = w.current; if (s.uit) return; s.uit = true;
    if (gewonnen) geluid.feest(); else geluid.oei();
    setStand({ punten: s.punten, klaar: true, gewonnen });
    ronde.klaar(gewonnen ? (s.hulp === 0 ? "up" : "same") : s.punten >= c.doel * 0.6 ? "same" : "down");
  }

  function leg(i: number, x: number, y: number) {
    const s = w.current, st = s.stukken[i];
    st.vorm.forEach(([a, b]) => { s.kist[y + b][x + a] = st.kleur; });
    st.weg = true;
    let pt = st.vorm.length;
    // Volle rijen, kolommen en (vanaf 8 jaar) vakken van 3 bij 3 zoeken.
    const weg = new Set<string>();
    let lijnen = 0;
    for (let r = 0; r < c.n; r++) if (s.kist[r].every((v) => v !== null)) { lijnen++; for (let q = 0; q < c.n; q++) weg.add(`${q},${r}`); }
    for (let q = 0; q < c.n; q++) if (s.kist.every((rij) => rij[q] !== null)) { lijnen++; for (let r = 0; r < c.n; r++) weg.add(`${q},${r}`); }
    if (c.vakken && c.n === 9) for (let vy = 0; vy < 3; vy++) for (let vx = 0; vx < 3; vx++) {
      let vol = true;
      for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) if (s.kist[vy * 3 + r][vx * 3 + q] === null) vol = false;
      if (vol) { lijnen++; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) weg.add(`${vx * 3 + q},${vy * 3 + r}`); }
    }
    if (lijnen) {
      weg.forEach((k) => { const [q, r] = k.split(",").map(Number); s.kist[r][q] = null; s.flits.push({ x: q, y: r, t: 0 }); });
      pt += lijnen * c.n * (lijnen > 1 ? 2 : 1);
      s.plop = { t: 0, tekst: `+${pt}` };
      geluid.kassa();
    } else geluid.plof();
    s.punten += pt;
    setStand((x) => ({ ...x, punten: s.punten }));
    if (s.punten >= c.doel) { eind(true); return; }
    if (s.stukken.every((x) => x.weg)) s.stukken = trek();
    const over = s.stukken.filter((x) => !x.weg);
    if (!over.some((x) => kanErgens(x.vorm))) {
      if (!c.kanAf) {
        // Kleuters: nieuwe kleine blokjes. Past zelfs een enkel blokje niet meer? Dan maken we de kist een beetje leeg.
        s.hulp++;
        s.stukken = [0, 1, 2].map(() => ({ vorm: [[0, 0]] as Vorm, kleur: Math.floor(Math.random() * HOUT.length) }));
        if (!kanErgens([[0, 0]])) s.kist.forEach((rij) => rij.fill(null));
      } else eind(false);
    }
  }

  const doek = (x: number, y: number) => { const s = w.current; return { x: (x - s.ox) / s.sc, y: (y - s.oy) / s.sc }; };
  // Linksboven van het gesleepte stuk in de kist (het stuk zweeft een stukje boven je vinger).
  function doelPlek(i: number, px: number, py: number) {
    const v = w.current.stukken[i].vorm, m = maat(v);
    const lx = px - (m.w * CEL) / 2, ly = py - CEL * 1.2 - m.h * CEL;
    return { x: Math.round((lx - KX) / CEL), y: Math.round((ly - KY) / CEL), lx, ly };
  }

  function stap(ctx: CanvasRenderingContext2D, cw: number, ch: number, dt: number) {
    const s = w.current;
    s.flits.forEach((f) => (f.t += dt)); s.flits = s.flits.filter((f) => f.t < 0.4);
    if (s.plop) { s.plop.t += dt; if (s.plop.t > 1) s.plop = null; }
    s.sc = Math.min(cw / B, ch / H); s.ox = (cw - B * s.sc) / 2; s.oy = (ch - H * s.sc) / 2;
    ctx.clearRect(0, 0, cw, ch); ctx.save(); ctx.translate(s.ox, s.oy); ctx.scale(s.sc, s.sc);
    ctx.fillStyle = g >= 2 ? "#3b2a20" : "#f3e3c8"; ctx.beginPath(); ctx.roundRect(0, 0, B, H, 24); ctx.fill();
    // de kist
    ctx.fillStyle = g >= 2 ? "#24180f" : "#c9a876"; ctx.beginPath(); ctx.roundRect(KX - 12, KY - 12, CEL * c.n + 24, CEL * c.n + 24, 18); ctx.fill();
    for (let r = 0; r < c.n; r++) for (let q = 0; q < c.n; q++) {
      const donker = c.vakken && c.n === 9 && (Math.floor(r / 3) + Math.floor(q / 3)) % 2 === 1;
      ctx.fillStyle = g >= 2 ? (donker ? "#4a3326" : "#5e4634") : (donker ? "#ecd6b0" : "#f7ead2");
      ctx.fillRect(KX + q * CEL + 1, KY + r * CEL + 1, CEL - 2, CEL - 2);
      const v = s.kist[r]?.[q];
      if (v != null) blok(ctx, KX + q * CEL, KY + r * CEL, CEL, HOUT[v]);
    }
    // schaduw waar het gesleepte stuk komt
    if (s.sleep) {
      const p = doelPlek(s.sleep.i, s.sleep.x, s.sleep.y), st = s.stukken[s.sleep.i];
      if (past(st.vorm, p.x, p.y)) {
        ctx.globalAlpha = 0.35;
        st.vorm.forEach(([a, b]) => blok(ctx, KX + (p.x + a) * CEL, KY + (p.y + b) * CEL, CEL, HOUT[st.kleur]));
        ctx.globalAlpha = 1;
      }
    }
    s.flits.forEach((f) => { ctx.fillStyle = `rgba(255,255,255,${1 - f.t / 0.4})`; ctx.fillRect(KX + f.x * CEL, KY + f.y * CEL, CEL, CEL); });
    // de lade met drie blokjes
    ctx.fillStyle = g >= 2 ? "#2c1f17" : "#e9d3ad"; ctx.beginPath(); ctx.roundRect(16, LADE, B - 32, 150, 20); ctx.fill();
    s.stukken.forEach((st, i) => {
      if (st.weg || s.sleep?.i === i) return;
      const m = maat(st.vorm), mid = ladeMidden(i);
      const kan = kanErgens(st.vorm);
      ctx.globalAlpha = kan ? 1 : 0.35;
      st.vorm.forEach(([a, b]) => blok(ctx, mid.x - (m.w * LCEL) / 2 + a * LCEL, mid.y - (m.h * LCEL) / 2 + b * LCEL, LCEL, HOUT[st.kleur]));
      ctx.globalAlpha = 1;
    });
    if (s.sleep) {
      const p = doelPlek(s.sleep.i, s.sleep.x, s.sleep.y), st = s.stukken[s.sleep.i];
      st.vorm.forEach(([a, b]) => blok(ctx, p.lx + a * CEL, p.ly + b * CEL, CEL, HOUT[st.kleur]));
    }
    if (s.plop) {
      ctx.globalAlpha = 1 - s.plop.t; ctx.font = "800 46px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 7; ctx.strokeStyle = "#163a5b"; ctx.fillStyle = "#efc56b";
      ctx.strokeText(s.plop.tekst, B / 2, KY + (CEL * c.n) / 2 - s.plop.t * 60); ctx.fillText(s.plop.tekst, B / 2, KY + (CEL * c.n) / 2 - s.plop.t * 60);
      ctx.globalAlpha = 1;
    }
    // voortgang naar het doel
    const f = Math.min(1, s.punten / c.doel);
    ctx.fillStyle = "#00000022"; ctx.beginPath(); ctx.roundRect(40, 22, B - 80, 22, 11); ctx.fill();
    ctx.fillStyle = "#3aa66a"; ctx.beginPath(); ctx.roundRect(40, 22, Math.max(22, (B - 80) * f), 22, 11); ctx.fill();
    ctx.restore();
  }

  function neer(px: number, py: number) {
    const s = w.current; if (s.uit) return;
    const p = doek(px, py);
    if (p.y < LADE) return;
    const i = Math.min(2, Math.max(0, Math.floor(p.x / (B / 3))));
    if (s.stukken[i]?.weg) return;
    s.sleep = { i, x: p.x, y: p.y };
    if (!s.begon) { s.begon = true; ronde.begin(); }
    geluid.tik();
  }
  function los() {
    const s = w.current; if (!s.sleep) return;
    const { i, x, y } = s.sleep; s.sleep = null;
    const p = doelPlek(i, x, y);
    if (past(s.stukken[i].vorm, p.x, p.y)) leg(i, p.x, p.y);
  }

  return (
    <Kader lang={lang} id="blokkenkist" titel={tx(lang, vertaald("spel.blokkenkist.titel"))} lvl={ronde.lvl} maatje="lina"
      uitleg={tx(lang, c.kanAf ? vertaaldMet(c.vakken ? "spel.blokkenkist.uitleg-vakken" : "spel.blokkenkist.uitleg", { d: c.doel }) : vertaaldMet("spel.blokkenkist.uitleg-klein", { d: c.doel }))}
      voorlezen={leest(band)} klaar={stand.klaar} result={ronde.result} onNieuw={ronde.nieuw} rustig={!stand.gewonnen}
      klaarTitel={tx(lang, vertaaldMet(stand.gewonnen ? "spel.blokkenkist.gewonnen" : "spel.blokkenkist.op", { n: stand.punten }))}>
      <div className="bf-stand bs-stand">
        <span>🪵 {tx(lang, vertaaldMet("spel.blokkenkist.punten", { n: stand.punten, d: c.doel }))}</span>
      </div>
      {!stand.klaar && <SpelDoek className="bs-doek" label={tx(lang, vertaald("spel.blokkenkist.titel"))} stap={stap}
        onDown={neer}
        onMove={(x, y) => { const s = w.current; if (s.sleep) Object.assign(s.sleep, doek(x, y)); }}
        onUp={los} />}
    </Kader>
  );
}

// Een houten blokje met een lichte bovenkant en nerf.
function blok(ctx: CanvasRenderingContext2D, x: number, y: number, c: number, kl: string) {
  ctx.fillStyle = kl; ctx.beginPath(); ctx.roundRect(x + 2, y + 2, c - 4, c - 4, c * 0.16); ctx.fill();
  ctx.fillStyle = "#ffffff38"; ctx.beginPath(); ctx.roundRect(x + 5, y + 5, c - 10, (c - 10) * 0.35, c * 0.1); ctx.fill();
  ctx.strokeStyle = "#00000022"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + c * 0.2, y + c * 0.62); ctx.quadraticCurveTo(x + c * 0.5, y + c * 0.52, x + c * 0.8, y + c * 0.66); ctx.stroke();
}
