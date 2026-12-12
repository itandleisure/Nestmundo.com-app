import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { SpelDoek, geluid, rondRect } from "../actie/basis";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Poolen: biljarten op een tafel van bovenaf. Trek vanaf de witte bal naar achteren (zoals een katapult) en laat los.
// Hoe verder je trekt, hoe harder. Stop alle gekleurde ballen in de gaten met zo min mogelijk stoten.
// Kleuters: grote gaten, 3 ballen en een lange hulplijn. 10-12 jaar: kleine gaten, 9 ballen en een korte hulplijn.

const B = 640, H = 360, R = 11;
const KLEUR = ["#c8643b", "#efc56b", "#3aa66a", "#3d8fd1", "#eba07a", "#1f4e79", "#a54f2c", "#5cbd86", "#d9a441"];
function cfg(g: number, l: number) {
  const n = [3, 5, 7, 9][g] + (l >= 4 ? 1 : 0);
  return { n: Math.min(9, n), gat: [30, 25, 21, 18][g] - l * 0.6, hulp: [400, 260, 160, 90][g] - l * 10, stoten: [n * 3, n * 2 + 2, n * 2, Math.ceil(n * 1.6)][g] };
}
interface Bal { x: number; y: number; vx: number; vy: number; k: number; in: boolean }
const GATEN = [[24, 24], [B / 2, 18], [B - 24, 24], [24, H - 24], [B / 2, H - 18], [B - 24, H - 24]];

export default function Poolen({ lang = "nl", band = "8-9", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const [stand, setStand] = useState({ over: c.n, stoten: 0, klaar: false });
  const w = useRef({ ballen: [] as Bal[], mik: null as null | { x: number; y: number }, stoten: 0, uit: false, liep: false, sc: 1, ox: 0, oy: 0 });
  useEffect(() => {
    const ballen: Bal[] = [{ x: 160, y: H / 2, vx: 0, vy: 0, k: -1, in: false }];
    let i = 0;
    for (let rij = 0; rij < 5 && i < c.n; rij++) for (let j = 0; j <= rij && i < c.n; j++, i++)
      ballen.push({ x: 430 + rij * R * 1.85, y: H / 2 + (j - rij / 2) * R * 2.1, vx: 0, vy: 0, k: i, in: false });
    Object.assign(w.current, { ballen, mik: null, stoten: 0, uit: false, liep: false });
    setStand({ over: c.n, stoten: 0, klaar: false });
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const rust = () => w.current.ballen.every((b) => b.in || Math.hypot(b.vx, b.vy) < 1);
  function natuur(dt: number) {
    const bs = w.current.ballen.filter((b) => !b.in);
    for (const b of bs) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      const f = Math.pow(0.55, dt); b.vx *= f; b.vy *= f;
      if (Math.hypot(b.vx, b.vy) < 4) { b.vx = 0; b.vy = 0; }
      for (const [gx, gy] of GATEN) if (Math.hypot(b.x - gx, b.y - gy) < c.gat) {
        b.in = true; b.vx = b.vy = 0;
        if (b.k < 0) { geluid.oei(); } else geluid.ping();
      }
      if (b.in) continue;
      if (b.x < 20 + R) { b.x = 20 + R; b.vx = Math.abs(b.vx) * 0.85; }
      if (b.x > B - 20 - R) { b.x = B - 20 - R; b.vx = -Math.abs(b.vx) * 0.85; }
      if (b.y < 20 + R) { b.y = 20 + R; b.vy = Math.abs(b.vy) * 0.85; }
      if (b.y > H - 20 - R) { b.y = H - 20 - R; b.vy = -Math.abs(b.vy) * 0.85; }
    }
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= 2 * R || d === 0 || a.in || b.in) continue;
      const nx = dx / d, ny = dy / d, over = 2 * R - d;
      a.x -= nx * over / 2; a.y -= ny * over / 2; b.x += nx * over / 2; b.y += ny * over / 2;
      const p = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (p > 0) { a.vx -= p * nx; a.vy -= p * ny; b.vx += p * nx; b.vy += p * ny; if (p > 60) geluid.tik(); }
    }
  }
  function naRust() {
    const s = w.current; s.liep = false;
    const wit = s.ballen[0];
    if (wit.in) { wit.in = false; wit.x = 160; wit.y = H / 2; while (s.ballen.some((b) => b !== wit && !b.in && Math.hypot(b.x - wit.x, b.y - wit.y) < 2 * R)) wit.x -= 2 * R; }
    const over = s.ballen.filter((b) => b.k >= 0 && !b.in).length;
    setStand({ over, stoten: s.stoten, klaar: false });
    if (over === 0 || s.stoten >= c.stoten) {
      s.uit = true; if (!over) geluid.feest();
      setStand({ over, stoten: s.stoten, klaar: true });
      ronde.klaar(over === 0 ? (s.stoten <= c.stoten * 0.7 ? "up" : "same") : over <= c.n / 3 ? "same" : "down");
    }
  }
  const tafel = (x: number, y: number) => { const s = w.current; return { x: (x - s.ox) / s.sc, y: (y - s.oy) / s.sc }; };
  function stap(ctx: CanvasRenderingContext2D, cw: number, ch: number, dt: number) {
    const s = w.current;
    if (s.liep) { for (let i = 0; i < 6; i++) natuur(dt / 6); if (rust()) naRust(); }
    s.sc = Math.min(cw / B, ch / H); s.ox = (cw - B * s.sc) / 2; s.oy = (ch - H * s.sc) / 2;
    ctx.clearRect(0, 0, cw, ch); ctx.save(); ctx.translate(s.ox, s.oy); ctx.scale(s.sc, s.sc);
    ctx.fillStyle = "#8a5a3c"; rondRect(ctx, 0, 0, B, H, 26); ctx.fill();
    ctx.fillStyle = g >= 2 ? "#1f4e79" : "#3aa66a"; rondRect(ctx, 20, 20, B - 40, H - 40, 8); ctx.fill();
    ctx.fillStyle = "#163a5b"; for (const [gx, gy] of GATEN) { ctx.beginPath(); ctx.arc(gx, gy, c.gat, 0, 7); ctx.fill(); }
    const wit = s.ballen[0];
    if (s.mik && !s.liep) {
      const dx = wit.x - s.mik.x, dy = wit.y - s.mik.y, d = Math.hypot(dx, dy) || 1;
      ctx.strokeStyle = "#ffffffaa"; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.moveTo(wit.x, wit.y); ctx.lineTo(wit.x + (dx / d) * c.hulp, wit.y + (dy / d) * c.hulp); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = "#efc56b"; ctx.lineWidth = 7; ctx.lineCap = "round";
      const kracht = Math.min(160, d);
      ctx.beginPath(); ctx.moveTo(wit.x - (dx / d) * (R + 6), wit.y - (dy / d) * (R + 6)); ctx.lineTo(wit.x - (dx / d) * (R + 6 + kracht), wit.y - (dy / d) * (R + 6 + kracht)); ctx.stroke();
    }
    for (const b of s.ballen) {
      if (b.in) continue;
      ctx.fillStyle = b.k < 0 ? "#fff" : KLEUR[b.k]; ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, 7); ctx.fill();
      ctx.fillStyle = "#ffffff88"; ctx.beginPath(); ctx.arc(b.x - 3.5, b.y - 3.5, 3.5, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  return (
    <Kader lang={lang} id="poolen" titel={tx(lang, vertaald("spel.poolen.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.poolen.uitleg"))} voorlezen={leest(band)}
      klaar={stand.klaar} result={ronde.result} onNieuw={ronde.nieuw} rustig={stand.over > 0}
      klaarTitel={tx(lang, stand.over === 0 ? vertaaldMet("spel.poolen.gewonnen", { n: stand.stoten }) : vertaaldMet("spel.poolen.op", { n: stand.over }))}>
      <div className="bf-stand pl-stand">
        <span>{tx(lang, vertaaldMet("spel.poolen.ballen", { n: stand.over }))}</span>
        <span>{tx(lang, vertaaldMet("spel.poolen.stoten", { n: c.stoten - stand.stoten }))}</span>
      </div>
      {!stand.klaar && <SpelDoek className="pl-doek" label={tx(lang, vertaald("spel.poolen.titel"))} stap={stap}
        onDown={(x, y) => { const s = w.current; if (s.liep || s.uit) return; s.mik = tafel(x, y); }}
        onMove={(x, y) => { const s = w.current; if (s.mik) s.mik = tafel(x, y); }}
        onUp={(x, y) => {
          const s = w.current; if (!s.mik || s.liep) return;
          const p = tafel(x, y), wit = s.ballen[0], dx = wit.x - p.x, dy = wit.y - p.y, d = Math.hypot(dx, dy); s.mik = null;
          if (d < 12) return;
          const kracht = Math.min(160, d) * 7.5;
          wit.vx = (dx / d) * kracht; wit.vy = (dy / d) * kracht; s.stoten++; s.liep = true; ronde.begin(); geluid.plof();
          setStand((z) => ({ ...z, stoten: s.stoten }));
        }} />}
    </Kader>
  );
}
