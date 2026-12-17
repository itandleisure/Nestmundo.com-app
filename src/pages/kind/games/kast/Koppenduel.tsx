import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import { speak } from "../../../../lib/words";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { SpelDoek, geluid, useToetsen } from "../actie/basis";
import { GROEP, leest, type SpelProps } from "./gemeen";
import { linaHoofd, uilHoofd } from "./figuren";

// Koppenduel: één tegen één met grote hoofden. Jij bent Lina (links), de Uil speelt rechts.
// Kies voetbal (schiet de bal in het doel van de Uil) of basketbal (gooi de bal door de ring van de Uil).
// Lopen met de pijltjes, springen om te koppen, en de schietknop schopt of gooit de bal (hij mikt een beetje mee).
// Wie na de speeltijd de meeste punten heeft, wint. Kleuters: de Uil is langzaam en de doelen zijn groot.

const B = 960, H = 560, GY = 500, G = 1800, GB = 1250;
type Soort = "voet" | "basket";
function cfg(g: number, l: number) {
  const i = l - 1;
  return {
    tijd: [45, 60, 60, 75][g],
    uilSnel: [0.2, 0.4, 0.6, 0.75][g] + i * 0.05,
    uilMis: [0.35, 0.25, 0.16, 0.1][g] - i * 0.02,  // hoe slordig de Uil schiet
    uilKans: [0.15, 0.35, 0.55, 0.7][g] + i * 0.06,   // hoe vaak de Uil op tijd reageert
    mijnMis: [0, 0.04, 0.08, 0.12][g],                // hoe slordig jouw schot is (kleuters mikken precies)
    doelH: [210, 185, 170, 155][g],
    PR: [44, 40, 38, 36][g],
  };
}
interface Speler { x: number; y: number; vx: number; vy: number; schop: number; kijk: number; links: number; rechts: number; spring: boolean; schiet: boolean; denk: number }

export default function Koppenduel({ lang = "nl", band = "8-9", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const [soort, setSoort] = useState<Soort | null>(null);
  const [stand, setStand] = useState({ ik: 0, uil: 0, tijd: c.tijd, klaar: false });
  const nieuwSpeler = (x: number, kijk: number): Speler => ({ x, y: GY - c.PR - 30, vx: 0, vy: 0, schop: 0, kijk, links: 0, rechts: 0, spring: false, schiet: false, denk: 0 });
  const w = useRef({
    ik: nieuwSpeler(240, 1), uil: nieuwSpeler(B - 240, -1), bal: { x: B / 2, y: 160, vx: 0, vy: 0 }, pauze: 1, tijd: 0, punten: [0, 0],
    speelt: false, uit: false, tekst: null as null | { t: number; s: string }, sc: 1, ox: 0, oy: 0,
  });
  const BR = 20, GW = 72, RIMY = GY - 250;

  function aftrap(naar = 0) {
    const s = w.current;
    s.ik = nieuwSpeler(240, 1); s.uil = nieuwSpeler(B - 240, -1);
    s.bal = { x: B / 2, y: 150, vx: naar * 60, vy: 0 }; s.pauze = 0.9;
  }
  useEffect(() => {
    const s = w.current;
    aftrap(); Object.assign(s, { tijd: c.tijd, punten: [0, 0], speelt: false, uit: false, tekst: null });
    setStand({ ik: 0, uil: 0, tijd: c.tijd, klaar: false });
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function begin(k: Soort) { setSoort(k); const s = w.current; s.speelt = true; ronde.begin(); geluid.hup(); }
  function eind() {
    const s = w.current; if (s.uit) return; s.uit = true;
    const [a, b] = s.punten;
    if (a > b) geluid.feest(); else geluid.oei();
    setStand({ ik: a, uil: b, tijd: 0, klaar: true });
    ronde.klaar(a > b ? "up" : a === b ? "same" : "down");
  }
  function punt(wie: 0 | 1) {
    const s = w.current;
    s.punten[wie] += soort === "basket" ? 2 : 1;
    setStand((x) => ({ ...x, ik: s.punten[0], uil: s.punten[1] }));
    const t = tx(lang, vertaald(wie === 0 ? (soort === "basket" ? "spel.koppenduel.raak" : "spel.koppenduel.goal") : "spel.koppenduel.uil-scoort"));
    s.tekst = { t: 0, s: t };
    if (wie === 0) { geluid.kassa(); if (leest(band)) speak(t, lang); } else geluid.oei();
    aftrap(wie === 0 ? 1 : -1);
  }
  // Schieten: mik op het doel of de ring van de ander, met een beetje (of geen) slordigheid.
  function schiet(p: Speler, mis: number) {
    const s = w.current, b = s.bal, naarRechts = p.kijk > 0;
    const doelX = soort === "basket" ? (naarRechts ? B - 75 : 75) : (naarRechts ? B - GW / 2 : GW / 2);
    const doelY = soort === "basket" ? RIMY - 8 : GY - c.doelH * 0.45;
    const dx = doelX - b.x, dy = doelY - b.y;
    const T = Math.max(0.55, Math.min(1.25, Math.abs(dx) / (soort === "basket" ? 620 : 900)));
    const fout = 1 + (Math.random() * 2 - 1) * mis;
    b.vx = (dx / T) * fout; b.vy = (dy - 0.5 * GB * T * T) / T * (1 + (Math.random() * 2 - 1) * mis * 0.5);
    geluid.plof();
  }

  useToetsen(
    (k) => {
      const ik = w.current.ik;
      if (k === "ArrowLeft") ik.links = 1; if (k === "ArrowRight") ik.rechts = 1;
      if (k === "ArrowUp") ik.spring = true; if (k === " ") ik.schiet = true;
    },
    (k) => { const ik = w.current.ik; if (k === "ArrowLeft") ik.links = 0; if (k === "ArrowRight") ik.rechts = 0; },
  );

  function beweeg(p: Speler, snel: number, dt: number) {
    const R = c.PR;
    p.vx = (p.rechts - p.links) * 340 * snel;
    if (p.vx) p.kijk = p.vx > 0 ? 1 : -1;
    const opGrond = p.y >= GY - R - 30 - 0.5;
    if (p.spring && opGrond) { p.vy = -820; geluid.tik(); }
    p.spring = false;
    p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.y > GY - R - 30) { p.y = GY - R - 30; p.vy = 0; }
    p.x = Math.max(R, Math.min(B - R, p.x));
    p.schop = Math.max(0, p.schop - dt);
  }
  function botsRond(b: { x: number; y: number; vx: number; vy: number }, px: number, py: number, pr: number, pvx: number, pvy: number, e: number) {
    const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
    if (d >= pr + BR || d === 0) return false;
    const nx = dx / d, ny = dy / d;
    b.x = px + nx * (pr + BR); b.y = py + ny * (pr + BR);
    const rv = (b.vx - pvx) * nx + (b.vy - pvy) * ny;
    if (rv < 0) { b.vx -= (1 + e) * rv * nx; b.vy -= (1 + e) * rv * ny; }
    return true;
  }

  function denkUil(dt: number) {
    const s = w.current, u = s.uil, b = s.bal;
    u.denk -= dt;
    if (u.denk > 0) return;
    u.denk = 0.12 + (1 - c.uilKans) * 0.25;
    const opMijnHelft = b.x > B * 0.42;
    let doelX = opMijnHelft || b.vx > 150 ? b.x + c.PR * 0.7 : B * 0.72;
    if (b.x > u.x + 10 && opMijnHelft) doelX = b.x + c.PR * 1.2; // de bal ligt achter de Uil: eromheen lopen
    u.links = doelX < u.x - 12 ? 1 : 0; u.rechts = doelX > u.x + 12 ? 1 : 0;
    const dicht = Math.abs(b.x - u.x) < 140;
    if (dicht && b.y < u.y - 50 && b.vy > -200 && Math.random() < c.uilKans) u.spring = true;
    if (dicht && b.x < u.x && b.y > GY - 130 && Math.random() < c.uilKans) u.schiet = true;
  }

  function stap(ctx: CanvasRenderingContext2D, cw: number, ch: number, dt: number) {
    const s = w.current;
    if (s.tekst) { s.tekst.t += dt; if (s.tekst.t > 1.4) s.tekst = null; }
    if (s.speelt && !s.uit && soort) {
      s.tijd -= dt;
      const sec = Math.ceil(Math.max(0, s.tijd));
      setStand((x) => (x.tijd === sec ? x : { ...x, tijd: sec }));
      if (s.tijd <= 0) eind();
      denkUil(dt);
      beweeg(s.ik, 1, dt); beweeg(s.uil, c.uilSnel + 0.25, dt);
      const b = s.bal;
      if (s.pauze > 0) s.pauze -= dt;
      else {
        b.vy += GB * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 0.15 * dt;
        if (b.y > GY - BR) { b.y = GY - BR; b.vy = -Math.abs(b.vy) * 0.68; b.vx *= 0.92; if (Math.abs(b.vy) < 60) b.vy = 0; }
        if (b.y < BR) { b.y = BR; b.vy = Math.abs(b.vy) * 0.6; }
        if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx) * 0.75; }
        if (b.x > B - BR) { b.x = B - BR; b.vx = -Math.abs(b.vx) * 0.75; }
        for (const [p, mis] of [[s.ik, c.mijnMis], [s.uil, c.uilMis]] as [Speler, number][]) {
          botsRond(b, p.x, p.y, c.PR, p.vx, p.vy, 0.75);
          botsRond(b, p.x, p.y + c.PR + 12, 18, p.vx, p.vy, 0.5); // lijfje
          if (p.schiet) {
            p.schiet = false; p.schop = 0.25;
            const vx = p.x + p.kijk * c.PR * 0.9, vy = GY - 18;
            if (Math.hypot(b.x - vx, b.y - vy) < c.PR + BR + 34 || Math.hypot(b.x - p.x, b.y - p.y) < c.PR + BR + 30) schiet(p, mis);
          }
        }
        if (soort === "voet") {
          for (const kant of [0, 1]) {
            const lat = GY - c.doelH, x0 = kant === 0 ? 0 : B - GW, x1 = kant === 0 ? GW : B;
            if (b.x > x0 - BR * 0.3 && b.x < x1 + BR * 0.3 && Math.abs(b.y - lat) < BR) { b.vy = (b.y < lat ? -Math.abs(b.vy) : Math.abs(b.vy)) * 0.7; b.y = b.y < lat ? lat - BR : lat + BR; }
            botsRond(b, kant === 0 ? GW : B - GW, lat, 5, 0, 0, 0.6);
            const binnen = kant === 0 ? b.x < GW - BR * 0.4 : b.x > B - GW + BR * 0.4;
            if (binnen && b.y > lat) { punt(kant === 0 ? 1 : 0); break; }
          }
        } else {
          for (const kant of [0, 1]) {
            const plank = kant === 0 ? 30 : B - 30, voor = kant === 0 ? 112 : B - 112, achter = kant === 0 ? 40 : B - 40;
            if (b.y > RIMY - 110 && b.y < RIMY + 14) {
              if (kant === 0 && b.x - BR < plank) { b.x = plank + BR; b.vx = Math.abs(b.vx) * 0.6; }
              if (kant === 1 && b.x + BR > plank) { b.x = plank - BR; b.vx = -Math.abs(b.vx) * 0.6; }
            }
            const oudY = b.y - b.vy * dt;
            botsRond(b, voor, RIMY, 5, 0, 0, 0.55); botsRond(b, achter, RIMY, 5, 0, 0, 0.55);
            const lo = Math.min(voor, achter) + 6, hi = Math.max(voor, achter) - 6;
            if (oudY < RIMY && b.y >= RIMY && b.vy > 0 && b.x > lo && b.x < hi) { punt(kant === 0 ? 1 : 0); break; }
          }
        }
      }
    }

    // Tekenen
    s.sc = Math.min(cw / B, ch / H); s.ox = (cw - B * s.sc) / 2; s.oy = (ch - H * s.sc) / 2;
    ctx.clearRect(0, 0, cw, ch); ctx.save(); ctx.translate(s.ox, s.oy); ctx.scale(s.sc, s.sc);
    ctx.beginPath(); ctx.roundRect(0, 0, B, H, 24); ctx.clip();
    const lucht = ctx.createLinearGradient(0, 0, 0, H);
    if (g >= 2) { lucht.addColorStop(0, "#163a5b"); lucht.addColorStop(1, "#3d6f9e"); } else { lucht.addColorStop(0, "#a9d0f0"); lucht.addColorStop(1, "#e4f3fb"); }
    ctx.fillStyle = lucht; ctx.fillRect(0, 0, B, H);
    // tribune met vogeltjes
    ctx.fillStyle = g >= 2 ? "#24496d" : "#cfe3f3"; ctx.fillRect(0, GY - 210, B, 90);
    for (let i = 0; i < 24; i++) { ctx.fillStyle = ["#3aa66a", "#efc56b", "#c8643b", "#eba07a"][i % 4]; ctx.beginPath(); ctx.arc(20 + i * 40, GY - 165 + Math.sin(s.tijd * 4 + i) * 3, 11, 0, 7); ctx.fill(); }
    // veld
    ctx.fillStyle = soort === "basket" ? (g >= 2 ? "#a5733f" : "#e2b07a") : (g >= 2 ? "#2b8253" : "#5cbd86"); ctx.fillRect(0, GY, B, H - GY);
    ctx.strokeStyle = "#ffffffaa"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(B / 2, GY); ctx.lineTo(B / 2, H); ctx.stroke();
    if (soort === "basket") { ring(ctx, 0, RIMY); ring(ctx, 1, RIMY); }
    else { doel(ctx, 0, GW, c.doelH); doel(ctx, 1, GW, c.doelH); }
    speler(ctx, s.uil, c.PR, false); speler(ctx, s.ik, c.PR, true);
    // bal
    const b = s.bal;
    ctx.fillStyle = "#00000022"; ctx.beginPath(); ctx.ellipse(b.x, GY + 4, BR * (1 - Math.min(0.6, (GY - b.y) / 600)), 5, 0, 0, 7); ctx.fill();
    if (soort === "basket") {
      ctx.fillStyle = "#e07a2e"; ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, 7); ctx.fill();
      ctx.strokeStyle = "#7a3a12"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.x - BR, b.y); ctx.lineTo(b.x + BR, b.y); ctx.moveTo(b.x, b.y - BR); ctx.lineTo(b.x, b.y + BR); ctx.stroke();
    } else {
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, 7); ctx.fill();
      ctx.fillStyle = "#163a5b"; ctx.beginPath(); ctx.arc(b.x, b.y, BR * 0.35, 0, 7); ctx.fill();
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + b.x / 30; ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * BR * 0.8, b.y + Math.sin(a) * BR * 0.8, BR * 0.2, 0, 7); ctx.fill(); }
    }
    if (s.tekst) {
      ctx.globalAlpha = Math.min(1, 1.4 - s.tekst.t); ctx.font = "800 56px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 9; ctx.strokeStyle = "#163a5b"; ctx.fillStyle = "#efc56b";
      ctx.strokeText(s.tekst.s, B / 2, 130); ctx.fillText(s.tekst.s, B / 2, 130); ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // Vasthouden = blijven lopen.
  const houd = (k: "links" | "rechts") => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); w.current.ik[k] = 1; },
    onPointerUp: () => { w.current.ik[k] = 0; }, onPointerLeave: () => { w.current.ik[k] = 0; }, onPointerCancel: () => { w.current.ik[k] = 0; },
  });
  const tijd = vertaaldMet("spel.koppenduel.tijd", { n: stand.tijd });
  const uitslag = stand.ik > stand.uil ? "spel.koppenduel.gewonnen" : stand.ik === stand.uil ? "spel.koppenduel.gelijk" : "spel.koppenduel.verloren";
  return (
    <Kader lang={lang} id="koppenduel" titel={tx(lang, vertaald("spel.koppenduel.titel"))} lvl={ronde.lvl} maatje="lina"
      uitleg={tx(lang, vertaaldMet(g === 0 ? "spel.koppenduel.uitleg-klein" : "spel.koppenduel.uitleg", { n: c.tijd }))}
      voorlezen={leest(band)} klaar={stand.klaar} result={ronde.result} onNieuw={() => { setSoort(null); ronde.nieuw(); }} rustig={stand.ik <= stand.uil}
      klaarTitel={tx(lang, vertaaldMet(uitslag, { a: stand.ik, b: stand.uil }))}>
      {!soort && !stand.klaar && <div className="kd-keuze">
        <button className="terra ac-groot" onClick={() => begin("voet")}>⚽ {tx(lang, vertaald("spel.koppenduel.voetbal"))}</button>
        <button className="ac-groot" onClick={() => begin("basket")}>🏀 {tx(lang, vertaald("spel.koppenduel.basketbal"))}</button>
      </div>}
      {soort && !stand.klaar && <>
        <div className="bf-stand hv-stand kd-stand">
          <span>Lina {stand.ik}</span><span>⏱ {tx(lang, tijd)}</span><span>{stand.uil} {tx(lang, vertaald("spel.koppenduel.uil"))}</span>
        </div>
        <SpelDoek className="hv-doek kd-doek" label={tx(lang, vertaald("spel.koppenduel.titel"))} stap={stap} />
        <div className="kd-knoppen">
          <div><button className="ac-knop" aria-label="◀" {...houd("links")}>◀</button>
            <button className="ac-knop" aria-label="▶" {...houd("rechts")}>▶</button></div>
          <div><button className="ac-knop" aria-label={tx(lang, vertaald("spel.koppenduel.springen"))} onPointerDown={(e) => { e.preventDefault(); w.current.ik.spring = true; }}>⤒</button>
            <button className="ac-knop terra" aria-label={tx(lang, vertaald("spel.koppenduel.schieten"))} onPointerDown={(e) => { e.preventDefault(); w.current.ik.schiet = true; }}>{soort === "basket" ? "🏀" : "🦶"}</button></div>
        </div>
      </>}
    </Kader>
  );
}

function speler(ctx: CanvasRenderingContext2D, p: Speler, R: number, lina: boolean) {
  const voetY = p.y + R + 30;
  // lijfje en voet (bij schieten zwaait de voet naar voren)
  ctx.fillStyle = lina ? "#efc56b" : "#7a5a3a";
  ctx.beginPath(); ctx.roundRect(p.x - 16, p.y + R * 0.7, 32, 30, 10); ctx.fill();
  const schop = p.schop > 0 ? Math.sin((p.schop / 0.25) * Math.PI) : 0;
  ctx.fillStyle = lina ? "#c8643b" : "#d9a441";
  ctx.beginPath(); ctx.ellipse(p.x + p.kijk * (8 + schop * 30), voetY - 8 - schop * 14, 16, 9, 0, 0, 7); ctx.fill();
  if (lina) linaHoofd(ctx, p.x, p.y, R, p.kijk);
  else uilHoofd(ctx, p.x, p.y, R, p.kijk);
}
function doel(ctx: CanvasRenderingContext2D, kant: number, gw: number, h: number) {
  const x0 = kant === 0 ? 0 : B - gw;
  ctx.strokeStyle = "#ffffff88"; ctx.lineWidth = 2;
  for (let i = 0; i <= gw; i += 12) { ctx.beginPath(); ctx.moveTo(x0 + i, GY - h); ctx.lineTo(x0 + i, GY); ctx.stroke(); }
  for (let j = 0; j <= h; j += 12) { ctx.beginPath(); ctx.moveTo(x0, GY - j); ctx.lineTo(x0 + gw, GY - j); ctx.stroke(); }
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 8; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(kant === 0 ? 0 : B, GY - h); ctx.lineTo(kant === 0 ? gw : B - gw, GY - h); ctx.lineTo(kant === 0 ? gw : B - gw, GY); ctx.stroke();
}
function ring(ctx: CanvasRenderingContext2D, kant: number, y: number) {
  const plank = kant === 0 ? 30 : B - 30, voor = kant === 0 ? 112 : B - 112, achter = kant === 0 ? 40 : B - 40;
  ctx.fillStyle = "#163a5b"; ctx.fillRect(kant === 0 ? 0 : B - 14, y - 110, 14, GY - y + 110);
  ctx.fillStyle = "#fff"; ctx.fillRect(Math.min(plank, kant === 0 ? 14 : B - 30), y - 110, 16, 124);
  ctx.strokeStyle = "#c8643b"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(achter, y); ctx.lineTo(voor, y); ctx.stroke();
  ctx.strokeStyle = "#ffffffcc"; ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { const x = achter + ((voor - achter) * i) / 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(achter + ((voor - achter) * (0.2 + i * 0.15)), y + 44); ctx.stroke(); }
}
