import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { SpelDoek, geluid, useToetsen } from "../actie/basis";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Bessenflipper: een flipperkast in het bos. De bal is een bes, de flippers zijn takjes en de bumpers zijn nestjes.
// Tik links of rechts op het scherm (of pijltjes links/rechts) om het takje omhoog te slaan. Je hebt 3 bessen.
// Haal het doel aan punten. Drie eitjes bovenin raken = bonus. Kleuters: grotere takjes, langzamere bal en een
// vangnet (valt de bes er snel uit, dan krijg je hem terug). Alles met code getekend en natuurkunde in een paar regels.

const B = 400, H = 640; // virtueel speelveld
type P = { x: number; y: number };
const MUREN: [number, number, number, number][] = [
  [20, 660, 20, 120], [20, 120, 80, 40], [80, 40, 320, 40], [320, 40, 380, 120], [380, 120, 380, 660],
  [20, 470, 120, 550], [380, 470, 280, 550],
];
const EITJES = [140, 200, 260];

function cfg(g: number, l: number) {
  return {
    lengte: [68, 64, 60, 58][g],
    zwaarte: [560, 720, 860, 960][g] + l * 25,
    bumpers: g === 0 ? 34 : 28,
    doel: [[600, 900, 1200, 1500, 1800], [1000, 1500, 2000, 2500, 3000], [1500, 2200, 3000, 3800, 4600], [2000, 3000, 4000, 5000, 6000]][g][l - 1],
    vangnet: g === 0 ? 10 : g === 1 ? 5 : 0,
  };
}

function dichtstbij(p: P, ax: number, ay: number, bx: number, by: number): P {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy)));
  return { x: ax + t * dx, y: ay + t * dy };
}

export default function Bessenflipper({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const [stand, setStand] = useState({ punten: 0, ballen: 3, bezig: false, klaar: false });
  const w = useRef({
    bal: { x: 200, y: 80, vx: 0, vy: 0, r: 10 }, inSpel: false, punten: 0, ballen: 3, sinds: 0,
    hoek: [0.5, 0.5], hoekV: [0, 0], omhoog: [false, false], eitjes: [false, false, false], flits: [0, 0, 0] as number[], wacht: 0,
  });
  useEffect(() => {
    Object.assign(w.current, { inSpel: false, punten: 0, ballen: 3, eitjes: [false, false, false], wacht: 0 });
    setStand({ punten: 0, ballen: 3, bezig: false, klaar: false });
  }, [ronde.id]);

  const BUMPERS = [{ x: 130, y: 210 }, { x: 270, y: 210 }, { x: 200, y: 310 }];
  const PIV = [{ x: 120, y: 550 }, { x: 280, y: 550 }];
  const tip = (k: number) => {
    const a = w.current.hoek[k], s = k === 0 ? 1 : -1;
    return { x: PIV[k].x + s * Math.cos(a) * c.lengte, y: PIV[k].y + Math.sin(a) * c.lengte };
  };

  function nieuweBal() {
    const s = w.current;
    s.bal = { x: 200 + (Math.random() - 0.5) * 60, y: 70, vx: (Math.random() - 0.5) * 260, vy: 40, r: 10 };
    s.inSpel = true; s.sinds = 0;
  }
  function start() {
    if (stand.klaar || w.current.inSpel || w.current.wacht > 0) return;
    ronde.begin(); nieuweBal(); setStand((x) => ({ ...x, bezig: true }));
  }
  function punten(n: number) { w.current.punten += n; setStand((x) => ({ ...x, punten: w.current.punten })); }
  function flip(k: number, aan: boolean) {
    if (aan && !w.current.inSpel) start();
    if (aan && !w.current.omhoog[k]) geluid.tik();
    w.current.omhoog[k] = aan;
  }
  useToetsen((k) => { if (k === "ArrowLeft" || k === "z") flip(0, true); if (k === "ArrowRight" || k === "m") flip(1, true); if (k === " ") start(); },
    (k) => { if (k === "ArrowLeft" || k === "z") flip(0, false); if (k === "ArrowRight" || k === "m") flip(1, false); });

  function natuur(dt: number) {
    const s = w.current, b = s.bal;
    for (let k = 0; k < 2; k++) {
      const doel = s.omhoog[k] ? -0.45 : 0.5, oud = s.hoek[k];
      const snel = s.omhoog[k] ? 20 : 11;
      s.hoek[k] = doel < oud ? Math.max(doel, oud - snel * dt) : Math.min(doel, oud + snel * dt);
      s.hoekV[k] = (s.hoek[k] - oud) / dt;
    }
    if (!s.inSpel) return;
    s.sinds += dt;
    b.vy += c.zwaarte * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    // muren
    for (const [ax, ay, bx, by] of MUREN) {
      const q = dichtstbij(b, ax, ay, bx, by), dx = b.x - q.x, dy = b.y - q.y, d = Math.hypot(dx, dy);
      if (d < b.r && d > 0) {
        const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        b.x = q.x + nx * b.r; b.y = q.y + ny * b.r;
        if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; }
      }
    }
    // flippers (takjes met dikte 8)
    for (let k = 0; k < 2; k++) {
      const t = tip(k), q = dichtstbij(b, PIV[k].x, PIV[k].y, t.x, t.y), dx = b.x - q.x, dy = b.y - q.y, d = Math.hypot(dx, dy), R = b.r + 8;
      if (d < R && d > 0) {
        const nx = dx / d, ny = dy / d, om = k === 0 ? s.hoekV[k] : -s.hoekV[k];
        const rx = q.x - PIV[k].x, ry = q.y - PIV[k].y, sx = -om * ry, sy = om * rx; // snelheid van het takje op dat punt
        const vx = b.vx - sx, vy = b.vy - sy, vn = vx * nx + vy * ny;
        b.x = q.x + nx * R; b.y = q.y + ny * R;
        if (vn < 0) { b.vx = sx + vx - 1.5 * vn * nx; b.vy = sy + vy - 1.5 * vn * ny; }
      }
    }
    // bumpers (nestjes)
    BUMPERS.forEach((m) => {
      const dx = b.x - m.x, dy = b.y - m.y, d = Math.hypot(dx, dy), R = b.r + c.bumpers;
      if (d < R && d > 0) {
        const nx = dx / d, ny = dy / d; b.x = m.x + nx * R; b.y = m.y + ny * R;
        const v = Math.max(480, Math.hypot(b.vx, b.vy)); b.vx = nx * v; b.vy = ny * v;
        geluid.plof(); punten(100);
      }
    });
    // eitjes bovenin
    EITJES.forEach((x, i) => {
      if (!s.eitjes[i] && Math.hypot(b.x - x, b.y - 90) < b.r + 14) {
        s.eitjes[i] = true; s.flits[i] = 0.6; geluid.ping(); punten(50);
        if (s.eitjes.every(Boolean)) { geluid.feest(); punten(500); setTimeout(() => { s.eitjes = [false, false, false]; }, 600); }
      }
    });
    const v = Math.hypot(b.vx, b.vy); if (v > 1300) { b.vx *= 1300 / v; b.vy *= 1300 / v; }
    // eruit gevallen
    if (b.y > H + 30) {
      s.inSpel = false;
      if (s.sinds < c.vangnet) { s.wacht = 0.8; return; } // vangnet: zelfde bes terug
      s.ballen -= 1; geluid.oei();
      if (s.ballen <= 0) {
        setStand({ punten: s.punten, ballen: 0, bezig: false, klaar: true });
        ronde.klaar(s.punten >= c.doel ? "up" : s.punten < c.doel / 3 ? "down" : "same");
      } else { setStand((x) => ({ ...x, ballen: s.ballen })); s.wacht = 0.8; }
    }
  }

  const avond = g >= 2;
  function stap(ctx: CanvasRenderingContext2D, cw: number, ch: number, dt: number) {
    const s = w.current;
    if (s.wacht > 0) { s.wacht -= dt; if (s.wacht <= 0 && s.ballen > 0 && !stand.klaar) nieuweBal(); }
    for (let i = 0; i < 4; i++) natuur(dt / 4);
    s.flits = s.flits.map((f) => Math.max(0, f - dt));
    const sc = Math.min(cw / B, ch / H), ox = (cw - B * sc) / 2, oy = (ch - H * sc) / 2;
    ctx.clearRect(0, 0, cw, ch);
    ctx.save(); ctx.translate(ox, oy); ctx.scale(sc, sc);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, avond ? "#163a5b" : "#cfe6f9"); bg.addColorStop(1, avond ? "#22574a" : "#dcf2e5");
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(20, 660); ctx.lineTo(20, 120); ctx.lineTo(80, 40); ctx.lineTo(320, 40); ctx.lineTo(380, 120); ctx.lineTo(380, 660); ctx.fill();
    ctx.lineCap = "round"; ctx.strokeStyle = "#8a5a3c"; ctx.lineWidth = 10;
    MUREN.forEach(([ax, ay, bx, by]) => { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); });
    EITJES.forEach((x, i) => {
      ctx.fillStyle = s.eitjes[i] ? "#efc56b" : avond ? "#ffffff40" : "#ffffffaa";
      ctx.beginPath(); ctx.ellipse(x, 90, 11 + s.flits[i] * 8, 14 + s.flits[i] * 8, 0, 0, 7); ctx.fill();
    });
    BUMPERS.forEach((m) => {
      ctx.fillStyle = "#6b4a2f"; ctx.beginPath(); ctx.arc(m.x, m.y, c.bumpers, 0, 7); ctx.fill();
      ctx.strokeStyle = "#a07850"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(m.x, m.y, c.bumpers - 5, 0, 7); ctx.stroke();
      ctx.fillStyle = "#a9d0f0"; [[-8, 2], [8, 2], [0, -7]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.ellipse(m.x + dx, m.y + dy, 6, 8, 0, 0, 7); ctx.fill(); });
    });
    for (let k = 0; k < 2; k++) {
      const t = tip(k);
      ctx.strokeStyle = "#2b8253"; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(PIV[k].x, PIV[k].y); ctx.lineTo(t.x, t.y); ctx.stroke();
      ctx.fillStyle = "#3aa66a"; ctx.beginPath(); ctx.ellipse(t.x, t.y - 6, 9, 5, k ? 0.6 : -0.6, 0, 7); ctx.fill();
      ctx.fillStyle = "#efc56b"; ctx.beginPath(); ctx.arc(PIV[k].x, PIV[k].y, 6, 0, 7); ctx.fill();
    }
    if (s.inSpel) {
      const b = s.bal;
      ctx.fillStyle = "#c8643b"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
      ctx.fillStyle = "#f8d6c2"; ctx.beginPath(); ctx.arc(b.x - 3, b.y - 3, 3, 0, 7); ctx.fill();
    } else if (!stand.klaar && s.wacht <= 0) {
      ctx.fillStyle = avond ? "#fff" : "#163a5b"; ctx.font = "bold 22px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(tx(lang, vertaald("spel.bessenflipper.tik-om-te-beginnen")), B / 2, 420);
    }
    ctx.restore();
  }

  return (
    <Kader lang={lang} id="bessenflipper" titel={tx(lang, vertaald("spel.bessenflipper.bessenflipper"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.bessenflipper.uitleg"))} voorlezen={leest(band)} klaar={stand.klaar} result={ronde.result}
      onNieuw={ronde.nieuw} rustig={stand.punten < c.doel}
      klaarTitel={tx(lang, vertaaldMet(stand.punten >= c.doel ? "spel.bessenflipper.doel-gehaald" : "spel.bessenflipper.punten", { n: stand.punten }))}>
      <div className="bf-stand">
        <span>⭐ {stand.punten}</span>
        <span>{tx(lang, vertaaldMet("spel.bessenflipper.doel", { n: c.doel }))}</span>
        <span className="bf-bessen">{Array.from({ length: 3 }, (_, i) => <i key={i} className={i < stand.ballen ? "aan" : ""} />)}</span>
      </div>
      {!stand.klaar && <SpelDoek className="bf-doek" label={tx(lang, vertaald("spel.bessenflipper.bessenflipper"))} stap={stap}
        onDown={(x, _y, cw) => flip(x < cw / 2 ? 0 : 1, true)}
        onUp={() => { flip(0, false); flip(1, false); }} />}
    </Kader>
  );
}
