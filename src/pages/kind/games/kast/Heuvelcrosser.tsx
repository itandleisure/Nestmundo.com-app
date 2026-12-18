import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import { speak } from "../../../../lib/words";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { SpelDoek, geluid, useToetsen } from "../actie/basis";
import { GROEP, leest, type SpelProps } from "./gemeen";
import { linaHoofd } from "./figuren";

// Heuvelcrosser: Lina fietst op haar crossfiets over de heuvels naar de finishvlag. Houd rechts ingedrukt om te trappen
// (in de lucht: naar voren kantelen), links om te remmen (in de lucht: naar achteren kantelen). Land op je wielen!
// Een salto in de lucht geeft een bonus. Kleuters: zachte heuvels en Lina valt nooit om. 6-7: lage bulten.
// 8-9 en 10-12: schansen, en wie scheef landt valt om en begint weer bij het laatste vlaggetje.

const B = 960, H = 600, G = 820, STAP = 16; // lage zwaartekracht: lang in de lucht, tijd voor een salto
function cfg(g: number, l: number) {
  const i = l - 1;
  return {
    lengte: [6000, 8000, 10000, 12000][g] + i * 1000,
    heuvel: [60, 115, 150, 185][g] + i * 15,       // hoge bergen om overheen te fietsen
    golf: [560, 500, 450, 410][g] - i * 15,
    schansen: g === 0 ? 0 : 2 + i + (g - 1) * 2,  // vanaf 6 jaar schansen om van af te springen
    schansHoog: [0, 150, 190, 230][g] + i * 12,
    max: [300, 500, 580, 640][g] + i * 12,
    kanVallen: g > 0,
    marge: [9, 1.2, 1.05, 0.95][g],   // hoe scheef je mag landen (radialen)
    salto: g >= 1,                    // vanaf 6 jaar kun je in de lucht helemaal rond draaien
  };
}

export default function Heuvelcrosser({ lang = "nl", band = "8-9", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const [stand, setStand] = useState({ klaar: false, saltos: 0, val: 0, tijd: 0 });
  const w = useRef({
    grond: [] as number[], x: 120, y: 0, vx: 0, vy: 0, hoek: 0, draai: 0, opGrond: true, rot: 0, saltos: 0, val: 0,
    gas: false, rem: false, rijdt: false, uit: false, neer: 0, vlag: 120, tijd: 0, tekst: null as null | { t: number; s: string },
    wolken: [] as { x: number; y: number; s: number }[], sc: 1, ox: 0, oy: 0, wiel: 0, bonus: 0, camY: 0,
  });

  // Het parcours: zachte golven, en vanaf 8 jaar schansen met een sprong erachter.
  function maakGrond() {
    const n = Math.ceil((c.lengte + B * 2) / STAP), f1 = Math.random() * 6, f2 = Math.random() * 6;
    const gr: number[] = [];
    for (let i = 0; i < n; i++) {
      const x = i * STAP, rust = Math.min(1, Math.max(0, (x - 300) / 500)) * Math.min(1, Math.max(0, (c.lengte - x) / 300));
      gr.push(H - 150 - rust * (c.heuvel * Math.sin(x / c.golf + f1) * 0.7 + c.heuvel * 0.45 * Math.sin(x / (c.golf * 0.47) + f2)));
    }
    for (let k = 0; k < c.schansen; k++) {
      const mid = 900 + ((c.lengte - 1500) * (k + 0.5)) / c.schansen, hoog = c.schansHoog * (0.8 + Math.random() * 0.4);
      for (let i = 0; i < n; i++) {
        const d = i * STAP - mid;
        const L = hoog * 1.9; // schans van ongeveer 28 graden, met een zacht begin
        if (d > -L && d < 0) { const u = (d + L) / L; gr[i] -= hoog * (u < 0.2 ? (u * u) / 0.4 : u - 0.1) / 0.9; }
        else if (d >= 0 && d < 700) gr[i] -= hoog * 0.25 * Math.pow(1 - d / 700, 2);  // daarna diep naar beneden, met een zachte landing
      }
    }
    return gr;
  }
  const grondOp = (x: number) => {
    const gr = w.current.grond, i = Math.max(0, Math.min(gr.length - 2, Math.floor(x / STAP))), f = x / STAP - i;
    return gr[i] * (1 - Math.min(1, Math.max(0, f))) + gr[i + 1] * Math.min(1, Math.max(0, f));
  };
  // Helling achter je wiel (niet ervoor): bij de rand van een schans kijkt de fiets nog omhoog en vliegt hij eraf.
  const helling = (x: number) => Math.atan2(grondOp(x + 2) - grondOp(x - 16), 18);

  useEffect(() => {
    const s = w.current;
    s.grond = maakGrond();
    Object.assign(s, { x: 120, vx: 0, vy: 0, hoek: helling(120), draai: 0, opGrond: true, rot: 0, saltos: 0, val: 0, gas: false, rem: false,
      rijdt: false, uit: false, neer: 0, vlag: 120, tijd: 0, tekst: null, bonus: 0,
      wolken: Array.from({ length: 6 }, (_, i) => ({ x: i * 320 + Math.random() * 200, y: 50 + Math.random() * 120, s: 0.6 + Math.random() * 0.6 })) });
    s.y = grondOp(120); s.camY = s.y - H * 0.6;
    setStand({ klaar: false, saltos: 0, val: 0, tijd: 0 });
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function start() { const s = w.current; if (s.rijdt || s.uit) return; s.rijdt = true; ronde.begin(); geluid.hup(); }
  function zeg(s: string) { w.current.tekst = { t: 0, s }; if (leest(band)) speak(s, lang); }

  useToetsen(
    (k) => { const s = w.current; if (k === "ArrowRight" || k === "ArrowUp") { s.gas = true; start(); } if (k === "ArrowLeft" || k === "ArrowDown") { s.rem = true; start(); } },
    (k) => { const s = w.current; if (k === "ArrowRight" || k === "ArrowUp") s.gas = false; if (k === "ArrowLeft" || k === "ArrowDown") s.rem = false; },
  );

  function eind() {
    const s = w.current; if (s.uit) return; s.uit = true; geluid.feest();
    setStand({ klaar: true, saltos: s.saltos, val: s.val, tijd: Math.max(1, Math.round(s.tijd - s.bonus)) }); // elke salto: 3 seconden eraf
    // Omhoog: niet gevallen, en (vanaf 6 jaar) minstens één salto gemaakt. Dat maakt het spannend.
    ronde.klaar(s.val === 0 && (!c.salto || s.saltos > 0) ? "up" : s.val <= 2 ? "same" : "down");
  }

  function stap(ctx: CanvasRenderingContext2D, cw: number, ch: number, dt: number) {
    const s = w.current;
    if (s.tekst) { s.tekst.t += dt; if (s.tekst.t > 1.6) s.tekst = null; }
    if (s.rijdt && !s.uit) {
      s.tijd += dt;
      if (s.neer > 0) {
        // omgevallen: even wachten, dan verder bij het laatste vlaggetje
        s.neer -= dt;
        if (s.neer <= 0) { s.x = s.vlag; s.y = grondOp(s.x); s.vx = s.vy = 0; s.hoek = helling(s.x); s.draai = 0; s.opGrond = true; }
      } else {
        const was = s.opGrond;
        // Op de grond trekt een helling minder hard aan je (anders kom je de schans niet op); in de lucht de volle zwaartekracht.
        s.vy += (was ? 430 : G) * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        const gy = grondOp(s.x), a = helling(s.x);
        if (s.y >= gy - (was ? 3 : 0)) {
          if (!was) {
            // landen: te scheef = omvallen
            let d = s.hoek - a; d = Math.atan2(Math.sin(d), Math.cos(d));
            if (c.kanVallen && Math.abs(d) > c.marge) {
              s.val++; s.neer = 1.2; geluid.oei(); zeg(tx(lang, vertaald("spel.heuvelcrosser.au")));
              setStand((x) => ({ ...x, val: s.val }));
            } else geluid.plof();
            const hele = Math.round(Math.abs(s.rot) / (Math.PI * 2));
            if (s.neer <= 0 && c.salto && hele > 0) {
              s.saltos += hele; s.bonus += hele * 3; geluid.kassa(); zeg(tx(lang, vertaaldMet("spel.heuvelcrosser.salto", { n: hele })));
              setStand((x) => ({ ...x, saltos: s.saltos }));
            }
          }
          s.opGrond = true; s.y = gy; s.rot = 0; s.draai = 0;
          const tx0 = Math.cos(a), ty0 = Math.sin(a);
          let v = s.vx * tx0 + s.vy * ty0;
          if (s.gas) v += (g === 0 ? 560 : 950) * dt;
          if (s.rem) v -= (v > 0 ? 900 : 260) * dt;
          v *= 1 - 0.25 * dt;
          v = Math.max(-120, Math.min(c.max, v));
          s.vx = v * tx0; s.vy = v * ty0;
          s.hoek += (a - s.hoek) * Math.min(1, dt * 18);
        } else {
          if (was && s.vy < -60 && c.salto) {
            // Van een schans af: de schans geeft een zetje, zodat je lang genoeg in de lucht bent voor een salto.
            const v = Math.hypot(s.vx, s.vy), min = c.max * 0.95;
            if (v < min) { s.vx *= min / v; s.vy *= min / v; }
          }
          s.opGrond = false;
          if (c.kanVallen) {
            s.draai += ((s.gas ? 1 : 0) - (s.rem ? 1 : 0)) * 13 * dt;   // rechts = voorover, links = achterover
            s.draai = Math.max(-9, Math.min(9, s.draai * (1 - 0.5 * dt)));
            // Niets ingedrukt: de fiets draait rustig mee met de grond eronder, zodat gewoon springen goed afloopt.
            if (!s.gas && !s.rem) { let d = helling(s.x + s.vx * 0.25) - s.hoek; d = Math.atan2(Math.sin(d), Math.cos(d)); s.draai += d * 6 * dt; s.draai *= 1 - 2.5 * dt; }
          } else s.draai = (0 - s.hoek) * 3; // kleuters: Lina komt vanzelf recht
          s.hoek += s.draai * dt; s.rot += s.draai * dt;
        }
        s.wiel += (s.vx * dt) / 18;
        // vlaggetjes onderweg
        const stuk = c.lengte / 4;
        if (s.opGrond && Math.floor(s.x / stuk) > Math.floor(s.vlag / stuk) && s.x < c.lengte) { s.vlag = Math.floor(s.x / stuk) * stuk + 20; geluid.ping(); }
        if (s.x >= c.lengte) eind();
      }
    }

    // Tekenen
    s.sc = Math.min(cw / B, ch / H); s.ox = (cw - B * s.sc) / 2; s.oy = (ch - H * s.sc) / 2;
    ctx.clearRect(0, 0, cw, ch); ctx.save(); ctx.translate(s.ox, s.oy); ctx.scale(s.sc, s.sc);
    ctx.beginPath(); ctx.roundRect(0, 0, B, H, 24); ctx.clip();
    // De camera volgt Lina, ook omhoog en omlaag over de hoge bergen.
    s.camY += (s.y - H * 0.6 - s.camY) * Math.min(1, dt * 4);
    const cam = Math.max(0, s.x - B * 0.32), camY = s.camY;
    const lucht = ctx.createLinearGradient(0, 0, 0, H);
    if (g >= 2) { lucht.addColorStop(0, "#f08a5d"); lucht.addColorStop(1, "#f7d59a"); } else { lucht.addColorStop(0, "#8fc7f0"); lucht.addColorStop(1, "#e4f3fb"); }
    ctx.fillStyle = lucht; ctx.fillRect(0, 0, B, H);
    ctx.fillStyle = "#ffffffcc";
    for (const wk of s.wolken) {
      const x = ((wk.x - cam * 0.15) % (B + 300) + B + 300) % (B + 300) - 150;
      ctx.beginPath(); ctx.arc(x, wk.y, 26 * wk.s, 0, 7); ctx.arc(x + 30 * wk.s, wk.y - 10 * wk.s, 32 * wk.s, 0, 7); ctx.arc(x + 62 * wk.s, wk.y, 24 * wk.s, 0, 7); ctx.fill();
    }
    // verre heuvels
    ctx.fillStyle = g >= 2 ? "#c9855f88" : "#9fd3a988";
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= B; x += 20) ctx.lineTo(x, H - 230 - Math.sin((x + cam * 0.3) / 170) * 40 - Math.sin((x + cam * 0.3) / 63) * 12);
    ctx.lineTo(B, H); ctx.fill();
    ctx.save(); ctx.translate(-cam, -camY);
    // de grond
    const i0 = Math.max(0, Math.floor(cam / STAP) - 1), i1 = Math.min(s.grond.length - 1, Math.ceil((cam + B) / STAP) + 1);
    ctx.fillStyle = g >= 2 ? "#8a5a3a" : "#b98b5e";
    ctx.beginPath(); ctx.moveTo(i0 * STAP, H + camY + 10);
    for (let i = i0; i <= i1; i++) ctx.lineTo(i * STAP, s.grond[i]);
    ctx.lineTo(i1 * STAP, H + camY + 10); ctx.fill();
    ctx.strokeStyle = g >= 2 ? "#5a9e4a" : "#3aa66a"; ctx.lineWidth = 14; ctx.lineJoin = "round";
    ctx.beginPath(); for (let i = i0; i <= i1; i++) { if (i === i0) ctx.moveTo(i * STAP, s.grond[i] + 5); else ctx.lineTo(i * STAP, s.grond[i] + 5); } ctx.stroke();
    // vlaggetjes en finish
    for (let k = 1; k < 4; k++) vlag(ctx, (c.lengte / 4) * k + 20, grondOp((c.lengte / 4) * k + 20), s.vlag >= (c.lengte / 4) * k ? "#3aa66a" : "#efc56b");
    finish(ctx, c.lengte, grondOp(c.lengte));
    // Lina op haar fiets
    fiets(ctx, s.x, s.y, s.hoek, s.wiel, s.neer > 0);
    ctx.restore();
    // voortgang
    const f = Math.min(1, s.x / c.lengte);
    ctx.fillStyle = "#00000025"; ctx.beginPath(); ctx.roundRect(B / 2 - 200, 18, 400, 16, 8); ctx.fill();
    ctx.fillStyle = "#c8643b"; ctx.beginPath(); ctx.roundRect(B / 2 - 200, 18, Math.max(16, 400 * f), 16, 8); ctx.fill();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (s.tekst) {
      ctx.globalAlpha = Math.min(1, 1.6 - s.tekst.t); ctx.font = "800 44px system-ui"; ctx.lineWidth = 8; ctx.strokeStyle = "#163a5b"; ctx.fillStyle = "#efc56b";
      ctx.strokeText(s.tekst.s, B / 2, 110 - s.tekst.t * 20); ctx.fillText(s.tekst.s, B / 2, 110 - s.tekst.t * 20); ctx.globalAlpha = 1;
    }
    if (!s.rijdt && !s.uit) {
      const t = tx(lang, vertaald("spel.heuvelcrosser.start"));
      ctx.font = "bold 28px system-ui"; const bw = Math.min(B - 40, ctx.measureText(t).width + 64); // de pil past zich aan de tekst aan (elke taal)
      ctx.fillStyle = "#163a5b99"; ctx.beginPath(); ctx.roundRect(B / 2 - bw / 2, H / 2 - 120, bw, 64, 32); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.fillText(t, B / 2, H / 2 - 88);
    }
    ctx.restore();
  }

  // Waar tikt het kind: linkerhelft remmen, rechterhelft trappen.
  // Onder het speelveld staan twee grote knoppen; elke vinger telt apart, dus beide tegelijk kan ook.
  const vingers = useRef(new Map<number, "gas" | "rem">());
  const [druk, setDruk] = useState({ gas: false, rem: false });
  function zet() {
    const s = w.current, v = [...vingers.current.values()];
    s.gas = v.includes("gas"); s.rem = v.includes("rem"); setDruk({ gas: s.gas, rem: s.rem });
  }
  const knop = (soort: "gas" | "rem") => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId);
      vingers.current.set(e.pointerId, soort); zet(); start();
    },
    onPointerUp: (e: React.PointerEvent) => { vingers.current.delete(e.pointerId); zet(); },
    onPointerCancel: (e: React.PointerEvent) => { vingers.current.delete(e.pointerId); zet(); },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  useToetsen(() => setDruk({ gas: w.current.gas, rem: w.current.rem }), () => setDruk({ gas: w.current.gas, rem: w.current.rem }));

  const uitleg = g === 0 ? "spel.heuvelcrosser.uitleg-klein" : c.salto ? "spel.heuvelcrosser.uitleg-salto" : "spel.heuvelcrosser.uitleg";
  return (
    <Kader lang={lang} id="heuvelcrosser" titel={tx(lang, vertaald("spel.heuvelcrosser.titel"))} lvl={ronde.lvl} maatje="lina"
      uitleg={tx(lang, vertaald(uitleg))} voorlezen={leest(band)} klaar={stand.klaar} result={ronde.result} onNieuw={ronde.nieuw}
      klaarTitel={tx(lang, vertaaldMet(stand.val === 0 ? "spel.heuvelcrosser.finish" : "spel.heuvelcrosser.finish-val", { t: stand.tijd, v: stand.val }))}
      extra={null}>
      {c.salto && <div className="bf-stand hv-stand"><span>🤸 {tx(lang, vertaaldMet("spel.heuvelcrosser.saltos", { n: stand.saltos }))}</span>
        {c.kanVallen && <span>💥 {stand.val}</span>}</div>}
      {stand.klaar && stand.saltos > 0 && <p className="hc-saltos">🤸 {tx(lang, vertaaldMet("spel.heuvelcrosser.saltos", { n: stand.saltos }))}</p>}
      {!stand.klaar && <div style={{ display: "contents" }} onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        vingers.current.set(e.pointerId, e.clientX - r.left < r.width / 2 ? "rem" : "gas"); zet(); start();
      }} onPointerUp={(e) => { vingers.current.delete(e.pointerId); zet(); }}
        onPointerCancel={(e) => { vingers.current.delete(e.pointerId); zet(); }}
        onPointerLeave={(e) => { vingers.current.delete(e.pointerId); zet(); }}>
        <SpelDoek className="hv-doek hc-doek" label={tx(lang, vertaald("spel.heuvelcrosser.titel"))} stap={stap} />
      </div>}
      {!stand.klaar && <div className="hc-knoppen">
        <button className={`hc-knop hc-rem ${druk.rem ? "aan" : ""}`} {...knop("rem")} aria-label={tx(lang, vertaald("spel.heuvelcrosser.knop-rem"))}>
          <PijlRond terug /><span>{tx(lang, vertaald(g === 0 ? "spel.heuvelcrosser.knop-rem-klein" : "spel.heuvelcrosser.knop-rem"))}</span>
        </button>
        <button className={`hc-knop hc-gas ${druk.gas ? "aan" : ""}`} {...knop("gas")} aria-label={tx(lang, vertaald("spel.heuvelcrosser.knop-gas"))}>
          <span>{tx(lang, vertaald(g === 0 ? "spel.heuvelcrosser.knop-gas-klein" : "spel.heuvelcrosser.knop-gas"))}</span><PijlRond />
        </button>
      </div>}
    </Kader>
  );
}

// Icoon op de knoppen: een pijl die rond draait (voorover of achterover kantelen), met een wieltje erin.
function PijlRond({ terug }: { terug?: boolean }) {
  return <svg viewBox="0 0 48 48" aria-hidden="true" style={terug ? { transform: "scaleX(-1)" } : undefined}>
    <circle cx="24" cy="26" r="9" fill="none" stroke="currentColor" strokeWidth="4" />
    <path d="M10 22a15 15 0 0 1 26-8" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    <path d="M38 6l0 11-11-1z" fill="currentColor" />
  </svg>;
}

function vlag(ctx: CanvasRenderingContext2D, x: number, y: number, kl: string) {
  ctx.strokeStyle = "#163a5b"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 70); ctx.stroke();
  ctx.fillStyle = kl; ctx.beginPath(); ctx.moveTo(x, y - 70); ctx.lineTo(x + 34, y - 60); ctx.lineTo(x, y - 50); ctx.fill();
}
function finish(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = "#163a5b"; ctx.fillRect(x - 4, y - 140, 8, 140); ctx.fillRect(x + 96, y - 140, 8, 140);
  for (let r = 0; r < 2; r++) for (let k = 0; k < 10; k++) { ctx.fillStyle = (r + k) % 2 ? "#fff" : "#163a5b"; ctx.fillRect(x + k * 10, y - 140 + r * 12, 10, 12); }
  // Nesto zit op de finishbalk
  ctx.fillStyle = "#3aa66a"; ctx.beginPath(); ctx.ellipse(x + 50, y - 162, 22, 20, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#efc56b"; ctx.beginPath(); ctx.moveTo(x + 68, y - 168); ctx.lineTo(x + 80, y - 164); ctx.lineTo(x + 68, y - 160); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x + 60, y - 170, 6, 0, 7); ctx.fill();
  ctx.fillStyle = "#163a5b"; ctx.beginPath(); ctx.arc(x + 61, y - 170, 3, 0, 7); ctx.fill();
}

// De crossfiets met Lina erop. (x, y) is het punt op de grond tussen de wielen.
function fiets(ctx: CanvasRenderingContext2D, x: number, y: number, hoek: number, wiel: number, gevallen: boolean) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(gevallen ? hoek + 1.4 : hoek);
  const WR = 19;
  for (const wx of [-30, 30]) {
    ctx.save(); ctx.translate(wx, -WR); ctx.rotate(wiel);
    ctx.strokeStyle = "#163a5b"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, WR - 3, 0, 7); ctx.stroke();
    ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * -WR, Math.sin(a) * -WR); ctx.lineTo(Math.cos(a) * WR, Math.sin(a) * WR); ctx.stroke(); }
    ctx.restore();
  }
  // frame
  ctx.strokeStyle = "#c8643b"; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(-30, -WR); ctx.lineTo(-6, -WR - 2); ctx.lineTo(18, -WR - 26); ctx.lineTo(-10, -WR - 24); ctx.lineTo(-6, -WR - 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(30, -WR); ctx.lineTo(18, -WR - 26); ctx.lineTo(16, -WR - 36); ctx.stroke();
  ctx.strokeStyle = "#163a5b"; ctx.beginPath(); ctx.moveTo(10, -WR - 38); ctx.lineTo(22, -WR - 36); ctx.stroke();
  // Lina: benen, lijf, armen, hoofd met helmpje
  ctx.strokeStyle = "#1f4e79"; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-10, -WR - 28); ctx.lineTo(0, -WR - 12); ctx.lineTo(-6, -WR - 2); ctx.stroke();
  ctx.strokeStyle = "#efc56b"; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(-10, -WR - 30); ctx.lineTo(0, -WR - 56); ctx.stroke();
  ctx.strokeStyle = "#c98f62"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-2, -WR - 52); ctx.lineTo(16, -WR - 38); ctx.stroke();
  linaHoofd(ctx, 4, -WR - 72, 15, 1, !gevallen);
  ctx.fillStyle = "#3d8fd1"; ctx.beginPath(); ctx.arc(4, -WR - 76, 16, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.restore();
}
