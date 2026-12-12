import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { SpelDoek, geluid, rondRect } from "../actie/basis";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Voetbal: penalty's tegen keeper Kiko (een vogel van Nesto). Veeg vanaf de bal naar het doel. Waar je naartoe veegt,
// gaat de bal heen. Vijf schoten; scoor genoeg doelpunten. Kleuters: groot doel en de bal gaat altijd tussen de palen.
// Oudere kinderen: Kiko raadt vaker de goede hoek, dus mik in de hoekjes. Vanaf 10 jaar beweegt Kiko al voor het schot.

const B = 400, H = 560, DOELY = 120, BALY = 470;
function cfg(g: number, l: number) {
  return { breed: [300, 260, 230, 210][g], slim: Math.min(0.85, [0.12, 0.3, 0.45, 0.55][g] + (l - 1) * 0.07), bereik: [44, 52, 60, 66][g] + l * 2,
    hulp: g === 0, beweegt: g === 3, doel: [3, 3, 3, 4][g] };
}

export default function Voetbal({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const [stand, setStand] = useState({ schoten: [] as boolean[], klaar: false });
  const w = useRef({ bal: { x: B / 2, y: BALY, t: 0 }, doelX: 0, doelY: 0, vliegt: false, keeper: B / 2, keeperDoel: B / 2, schoten: [] as boolean[], uit: false, start: null as null | { x: number; y: number }, melding: "", mt: 0, sc: 1, ox: 0, oy: 0 });
  useEffect(() => {
    Object.assign(w.current, { bal: { x: B / 2, y: BALY, t: 0 }, vliegt: false, keeper: B / 2, keeperDoel: B / 2, schoten: [], uit: false, melding: "", mt: 0 });
    setStand({ schoten: [], klaar: false });
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const links = B / 2 - c.breed / 2, rechts = B / 2 + c.breed / 2;

  function schiet(dx: number, dy: number) {
    const s = w.current; if (s.vliegt || s.uit || dy > -30) return;
    ronde.begin();
    let tx0 = B / 2 + dx * ((BALY - DOELY) / -dy);
    if (c.hulp) tx0 = Math.max(links + 18, Math.min(rechts - 18, tx0));
    s.doelX = tx0; s.doelY = DOELY + 10 + Math.max(0, 60 - Math.min(60, (-dy - 30) / 4)); s.vliegt = true; s.bal.t = 0;
    s.keeperDoel = Math.random() < c.slim ? tx0 : links + 20 + Math.random() * (c.breed - 40);
    geluid.plof();
  }
  function klaarSchot() {
    const s = w.current;
    const binnen = s.doelX > links + 8 && s.doelX < rechts - 8;
    const gered = Math.abs(s.keeper - s.doelX) < c.bereik;
    const goal = binnen && !gered;
    s.schoten = [...s.schoten, goal]; s.melding = goal ? "goal" : gered && binnen ? "gered" : "naast"; s.mt = 1.2;
    if (goal) geluid.feest(); else geluid.oei();
    setStand({ schoten: s.schoten, klaar: false });
    setTimeout(() => {
      s.bal = { x: B / 2, y: BALY, t: 0 }; s.vliegt = false; s.keeper = B / 2; s.keeperDoel = B / 2;
      if (s.schoten.length >= 5) {
        s.uit = true; const n = s.schoten.filter(Boolean).length;
        setStand({ schoten: s.schoten, klaar: true });
        ronde.klaar(n >= c.doel + 1 ? "up" : n >= c.doel ? "same" : "down");
      }
    }, 1300);
  }
  function stap(ctx: CanvasRenderingContext2D, cw: number, ch: number, dt: number) {
    const s = w.current;
    if (s.vliegt && s.bal.t < 1) {
      s.bal.t = Math.min(1, s.bal.t + dt / 0.55);
      const t = s.bal.t; s.bal.x = B / 2 + (s.doelX - B / 2) * t; s.bal.y = BALY + (s.doelY - BALY) * t;
      s.keeper += (s.keeperDoel - s.keeper) * Math.min(1, dt * 7);
      if (s.bal.t >= 1) klaarSchot();
    } else if (!s.vliegt && c.beweegt) s.keeper = B / 2 + Math.sin(performance.now() / 500) * (c.breed / 2 - 40);
    s.mt = Math.max(0, s.mt - dt);
    s.sc = Math.min(cw / B, ch / H); s.ox = (cw - B * s.sc) / 2; s.oy = (ch - H * s.sc) / 2;
    ctx.clearRect(0, 0, cw, ch); ctx.save(); ctx.translate(s.ox, s.oy); ctx.scale(s.sc, s.sc);
    ctx.fillStyle = "#3aa66a"; rondRect(ctx, 0, 0, B, H, 24); ctx.fill();
    ctx.fillStyle = "#5cbd86"; for (let i = 0; i < 7; i += 2) ctx.fillRect(0, i * 80, B, 80);
    ctx.strokeStyle = "#ffffffcc"; ctx.lineWidth = 4; ctx.strokeRect(40, DOELY + 70, B - 80, 0.1); ctx.beginPath(); ctx.arc(B / 2, BALY, 4, 0, 7); ctx.stroke();
    // doel met net
    ctx.fillStyle = "#ffffff30"; ctx.fillRect(links, DOELY - 40, c.breed, 70);
    ctx.strokeStyle = "#ffffff55"; ctx.lineWidth = 1;
    for (let x = links; x <= rechts; x += 14) { ctx.beginPath(); ctx.moveTo(x, DOELY - 40); ctx.lineTo(x, DOELY + 30); ctx.stroke(); }
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 8; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(links, DOELY + 30); ctx.lineTo(links, DOELY - 40); ctx.lineTo(rechts, DOELY - 40); ctx.lineTo(rechts, DOELY + 30); ctx.stroke();
    // keeper Kiko
    const kx = s.keeper, ky = DOELY + 8;
    ctx.fillStyle = "#c8643b"; ctx.beginPath(); ctx.ellipse(kx, ky, 22, 26, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#a54f2c"; ctx.beginPath(); ctx.ellipse(kx - 28, ky - 4, 18, 8, -0.5, 0, 7); ctx.ellipse(kx + 28, ky - 4, 18, 8, 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(kx - 7, ky - 10, 6, 0, 7); ctx.arc(kx + 7, ky - 10, 6, 0, 7); ctx.fill();
    ctx.fillStyle = "#163a5b"; ctx.beginPath(); ctx.arc(kx - 6, ky - 10, 3, 0, 7); ctx.arc(kx + 8, ky - 10, 3, 0, 7); ctx.fill();
    ctx.fillStyle = "#efc56b"; ctx.beginPath(); ctx.moveTo(kx - 5, ky - 3); ctx.lineTo(kx + 5, ky - 3); ctx.lineTo(kx, ky + 5); ctx.fill();
    // bal
    const r = 16 - s.bal.t * 6;
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s.bal.x, s.bal.y, r, 0, 7); ctx.fill();
    ctx.fillStyle = "#163a5b"; ctx.beginPath(); ctx.arc(s.bal.x, s.bal.y, r * 0.35, 0, 7); ctx.fill();
    if (s.mt > 0) {
      ctx.font = "bold 40px system-ui"; ctx.textAlign = "center"; ctx.fillStyle = "#fff";
      ctx.fillText(tx(lang, vertaald(`spel.voetbal.${s.melding}`)), B / 2, 300);
    } else if (!s.vliegt && !s.uit && s.schoten.length === 0) {
      ctx.font = "bold 22px system-ui"; ctx.textAlign = "center"; ctx.fillStyle = "#fff";
      ctx.fillText(tx(lang, vertaald("spel.voetbal.veeg")), B / 2, 330);
    }
    ctx.restore();
  }
  const p = (x: number, y: number) => { const s = w.current; return { x: (x - s.ox) / s.sc, y: (y - s.oy) / s.sc }; };
  const goals = stand.schoten.filter(Boolean).length;
  return (
    <Kader lang={lang} id="voetbal" titel={tx(lang, vertaald("spel.voetbal.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaaldMet("spel.voetbal.uitleg", { n: c.doel }))} voorlezen={leest(band)}
      klaar={stand.klaar} result={ronde.result} onNieuw={ronde.nieuw} rustig={goals < c.doel}
      klaarTitel={tx(lang, vertaaldMet(goals >= c.doel ? "spel.voetbal.gewonnen" : "spel.voetbal.verloren", { n: goals }))}>
      <div className="bf-stand"><span className="vb-schoten">{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < stand.schoten.length ? (stand.schoten[i] ? "goal" : "mis") : ""} />)}</span>
        <span>⚽ {goals}</span></div>
      {!stand.klaar && <SpelDoek className="bf-doek" label={tx(lang, vertaald("spel.voetbal.titel"))} stap={stap}
        onDown={(x, y) => { w.current.start = p(x, y); }}
        onUp={(x, y) => { const s = w.current; if (!s.start) return; const q = p(x, y); schiet(q.x - s.start.x, q.y - s.start.y); s.start = null; }} />}
    </Kader>
  );
}
