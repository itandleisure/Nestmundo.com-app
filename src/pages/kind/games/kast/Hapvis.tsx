import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import { speak } from "../../../../lib/words";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { SpelDoek, geluid, useToetsen } from "../actie/basis";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Hapvis: jij bent de gele vis met een paar punten. Vissen met minder punten dan jij eet je op; hun punten komen erbij
// en je wordt groter. Vissen met evenveel of meer punten ontwijk je. Af en toe zwemt de reuzenvis voorbij: pas als jij
// meer punten hebt dan hij, kun je hem opeten en heb je gewonnen. Sleep met je vinger (of de pijltjes) om te zwemmen.
// De reuzenvis heeft altijd 5000 punten. Kleuters: de grote vissen kijken boos en je kunt niet af (je botst alleen even weg).
// 6-7: drie hartjes. 8-9 en 10-12: grote vissen jagen op je.

// Het speelveld: liggend op tablet en computer, staand op een telefoon die rechtop staat (dan is het veld veel groter).
let B = 960, H = 600, BODEM = H - 46;
function kiesVeld() {
  const staand = typeof window !== "undefined" && window.innerHeight > window.innerWidth * 1.15;
  [B, H] = staand ? [600, 860] : [960, 600]; BODEM = H - 46;
  return { B, H };
}
function cfg(g: number, l: number) {
  const i = l - 1;
  return {
    start: [2, 2, 4, 4][g],
    baas: 5000, // de reuzenvis heeft altijd 5000 punten (wens van Frans); het niveau maakt het spel sneller en lastiger
    vissen: [6, 8, 9, 10][g] + (l >= 4 ? 1 : 0),
    klein: [0.78, 0.68, 0.62, 0.58][g] - i * 0.025, // kans dat een nieuwe vis kleiner is dan jij
    tempo: [45, 60, 75, 90][g] * (1 + i * 0.08),
    jaag: [0, 0, 0.35, 0.55][g] + i * 0.05,          // hoe hard grote vissen achter je aan komen
    levens: g === 0 ? 99 : 3,
    boos: g <= 1,                                    // grote vissen kijken boos (hulp voor jonge kinderen)
    baasNa: [10, 12, 14, 16][g],                     // seconden tussen twee keer reuzenvis
  };
}
interface Vis { x: number; y: number; vx: number; v: number; kleur: string; fase: number; baas?: boolean; weg?: boolean }
interface Plop { x: number; y: number; t: number; tekst: string }
const KLEUREN = ["#3d8fd1", "#c8643b", "#3aa66a", "#eba07a", "#5cbd86", "#a54f2c", "#7a6fd1"];
const kans = (a: number, b: number) => a + Math.random() * (b - a);

export default function Hapvis({ lang = "nl", band = "8-9", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const [veld, setVeld] = useState(kiesVeld);
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const [stand, setStand] = useState({ punten: c.start, levens: c.levens, klaar: false, gewonnen: false });
  const w = useRef({
    x: B / 2, y: H / 2, v: c.start, kijk: 1, doel: null as null | { x: number; y: number }, vinger: false,
    vissen: [] as Vis[], plops: [] as Plop[], levens: c.levens, schild: 0, botsen: 0, zwemt: false, uit: false,
    tijd: 0, baasKlok: 0, groot: false, toets: { x: 0, y: 0 }, sc: 1, ox: 0, oy: 0,
  });
  useEffect(() => {
    setVeld(kiesVeld());
    Object.assign(w.current, {
      x: B / 2, y: H / 2, v: c.start, kijk: 1, doel: null, vinger: false, vissen: [], plops: [], levens: c.levens,
      schild: 0, botsen: 0, zwemt: false, uit: false, tijd: 0, baasKlok: c.baasNa * 0.6, groot: false, toets: { x: 0, y: 0 },
    });
    setStand({ punten: c.start, levens: c.levens, klaar: false, gewonnen: false });
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Grootte: hoe meer punten, hoe groter (op een log-schaal, zodat 4 en 900 allebei op het scherm passen).
  const straal = (v: number) => 16 + 66 * Math.min(1, Math.log(Math.max(1, v)) / Math.log(c.baas * 1.6));

  function start() {
    const s = w.current; if (s.zwemt || s.uit) return;
    s.zwemt = true; ronde.begin(); geluid.hup();
  }
  function nieuweVis(baas = false): Vis {
    const s = w.current, links = Math.random() < 0.5;
    let v: number;
    if (baas) v = c.baas;
    else if (Math.random() < c.klein || s.v > c.baas) v = Math.max(1, Math.min(s.v - 1, Math.ceil(s.v * kans(0.12, 0.85))));
    else v = Math.min(c.baas - 1, Math.max(s.v + 1, Math.ceil(s.v * kans(1.15, 2.4))));
    if (!baas && v >= c.baas) v = Math.max(1, Math.min(s.v - 1, Math.ceil(s.v * 0.5)));
    // Groter dan de reuzenvis? Dan nog maar kleine hapjes, zodat je punten niet doorschieten tot tienduizenden.
    // Vlak onder de reuzenvis: niet in één hap ver over hem heen.
    if (!baas && s.v <= c.baas) v = Math.max(1, Math.min(v, Math.ceil(c.baas * 1.15) - s.v));
    if (!baas && s.v > c.baas) v = Math.max(1, Math.min(v, Math.ceil(c.baas * 0.05)));
    const r = straal(v), snel = c.tempo * (baas ? 0.55 : kans(0.7, 1.3));
    return { x: links ? -r * 1.6 : B + r * 1.6, y: kans(r + 20, BODEM - r - 10), vx: links ? snel : -snel, v,
      kleur: baas ? "#163a5b" : KLEUREN[Math.floor(Math.random() * KLEUREN.length)], fase: Math.random() * 6, baas };
  }
  function eind(gewonnen: boolean) {
    const s = w.current; s.uit = true;
    if (gewonnen) geluid.feest(); else geluid.oei();
    setStand({ punten: s.v, levens: s.levens, klaar: true, gewonnen });
    const foutjes = g === 0 ? Math.max(0, s.botsen - 1) : s.botsen;
    ronde.klaar(gewonnen && foutjes === 0 ? "up" : gewonnen ? "same" : "down");
  }

  useToetsen(
    (k) => {
      const t = w.current.toets;
      if (k === "ArrowLeft") t.x = -1; if (k === "ArrowRight") t.x = 1; if (k === "ArrowUp") t.y = -1; if (k === "ArrowDown") t.y = 1;
      if (k.startsWith("Arrow") || k === " ") { w.current.doel = null; start(); }
    },
    (k) => {
      const t = w.current.toets;
      if ((k === "ArrowLeft" && t.x < 0) || (k === "ArrowRight" && t.x > 0)) t.x = 0;
      if ((k === "ArrowUp" && t.y < 0) || (k === "ArrowDown" && t.y > 0)) t.y = 0;
    },
  );
  const zee = (x: number, y: number) => { const s = w.current; return { x: (x - s.ox) / s.sc, y: (y - s.oy) / s.sc }; };

  function stap(ctx: CanvasRenderingContext2D, cw: number, ch: number, dt: number) {
    const s = w.current;
    s.tijd += dt;
    const rIk = straal(s.v);
    if (s.zwemt && !s.uit) {
      // Zelf zwemmen: naar de vinger toe, of met de pijltjes.
      const max = [250, 280, 310, 340][g];
      let dx = 0, dy = 0;
      if (s.toets.x || s.toets.y) { dx = s.toets.x * max; dy = s.toets.y * max; }
      else if (s.doel) {
        const ax = s.doel.x - s.x, ay = s.doel.y - s.y, d = Math.hypot(ax, ay);
        if (d > 4) { const v = Math.min(max, d * 5); dx = (ax / d) * v; dy = (ay / d) * v; }
      }
      s.x = Math.max(rIk, Math.min(B - rIk, s.x + dx * dt));
      s.y = Math.max(rIk, Math.min(BODEM - rIk * 0.6, s.y + dy * dt));
      if (Math.abs(dx) > 8) s.kijk = dx > 0 ? 1 : -1;
      s.schild = Math.max(0, s.schild - dt);

      // Nieuwe vissen en af en toe de reuzenvis.
      const gewoon = s.vissen.filter((v) => !v.baas && !v.weg).length;
      if (gewoon < c.vissen && Math.random() < dt * 1.6) s.vissen.push(nieuweVis());
      const baasEr = s.vissen.some((v) => v.baas && !v.weg);
      if (!baasEr) { s.baasKlok -= dt * (s.v > c.baas ? 6 : 1); if (s.baasKlok <= 0) { s.vissen.push(nieuweVis(true)); s.baasKlok = c.baasNa; } }
      if (!s.groot && s.v > c.baas) {
        s.groot = true; geluid.kassa();
        if (!baasEr) { s.vissen.push(nieuweVis(true)); s.baasKlok = c.baasNa; } // de reuzenvis komt meteen
        if (leest(band)) speak(tx(lang, vertaald("spel.hapvis.groot-genoeg")), lang);
      }

      for (const v of s.vissen) {
        if (v.weg) continue;
        const r = straal(v.v);
        v.x += v.vx * dt; v.fase += dt * 3;
        v.y += Math.sin(v.fase) * 12 * dt;
        // Grote vissen (vanaf 8 jaar) zwemmen een beetje naar je toe als je dichtbij bent.
        if (c.jaag > 0 && v.v >= s.v && Math.abs(v.x - s.x) < 260 && Math.sign(s.x - v.x) === Math.sign(v.vx))
          v.y += Math.sign(s.y - v.y) * c.tempo * c.jaag * dt;
        v.y = Math.max(r * 0.8, Math.min(BODEM - r * 0.7, v.y));
        if ((v.vx > 0 && v.x > B + r * 2) || (v.vx < 0 && v.x < -r * 2)) { v.weg = true; continue; }
        const d = Math.hypot(v.x - s.x, v.y - s.y);
        if (d > (r + rIk) * 0.72) continue;
        if (v.v < s.v) {
          v.weg = true; s.v += v.v; geluid.ping();
          s.plops.push({ x: v.x, y: v.y, t: 0, tekst: `+${v.v}` });
          setStand((x) => ({ ...x, punten: s.v }));
          if (v.baas) { eind(true); break; }
        } else if (s.schild <= 0) {
          s.schild = 1.6; s.botsen++; geluid.oei();
          // Even wegduwen, zodat je niet meteen weer botst.
          const ux = (s.x - v.x) / (d || 1), uy = (s.y - v.y) / (d || 1);
          s.x = Math.max(rIk, Math.min(B - rIk, s.x + ux * 70)); s.y = Math.max(rIk, Math.min(BODEM - rIk * 0.6, s.y + uy * 70));
          s.doel = null;
          if (c.levens < 99) {
            s.levens--; setStand((x) => ({ ...x, levens: s.levens }));
            if (s.levens <= 0) { eind(false); break; }
          }
        }
      }
      s.vissen = s.vissen.filter((v) => !v.weg);
    }
    s.plops.forEach((p) => { p.t += dt; p.y -= 40 * dt; });
    s.plops = s.plops.filter((p) => p.t < 1);

    // Tekenen
    s.sc = Math.min(cw / B, ch / H); s.ox = (cw - B * s.sc) / 2; s.oy = (ch - H * s.sc) / 2;
    ctx.clearRect(0, 0, cw, ch); ctx.save(); ctx.translate(s.ox, s.oy); ctx.scale(s.sc, s.sc);
    ctx.beginPath(); ctx.roundRect(0, 0, B, H, 26); ctx.clip();
    const lucht = ctx.createLinearGradient(0, 0, 0, H);
    if (g >= 2) { lucht.addColorStop(0, "#2f74ad"); lucht.addColorStop(1, "#0f2a44"); }
    else { lucht.addColorStop(0, "#a9d0f0"); lucht.addColorStop(1, "#3d8fd1"); }
    ctx.fillStyle = lucht; ctx.fillRect(0, 0, B, H);
    // lichtstralen en belletjes
    ctx.fillStyle = "#ffffff14";
    for (let i = 0; i < 4; i++) { const x = 120 + i * 240 + Math.sin(s.tijd * 0.3 + i) * 30; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 70, 0); ctx.lineTo(x - 40, H); ctx.lineTo(x - 110, H); ctx.fill(); }
    ctx.strokeStyle = "#ffffff66"; ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const x = (i * 83 + 40) % B, y = H - ((s.tijd * (30 + i * 4) + i * 57) % H); ctx.beginPath(); ctx.arc(x + Math.sin(s.tijd + i) * 6, y, 3 + (i % 3) * 2, 0, 7); ctx.stroke(); }
    // bodem met zand, wier en schelpjes
    ctx.fillStyle = g >= 2 ? "#a5875a" : "#efd9a6";
    ctx.beginPath(); ctx.moveTo(0, BODEM); for (let x = 0; x <= B; x += 40) ctx.lineTo(x, BODEM + Math.sin(x / 70) * 8); ctx.lineTo(B, H); ctx.lineTo(0, H); ctx.fill();
    ctx.strokeStyle = g >= 2 ? "#2b8253" : "#3aa66a"; ctx.lineWidth = 9; ctx.lineCap = "round";
    for (const x0 of [60, 210, 470, 700, 890].map((x) => (x * B) / 960)) for (let j = 0; j < 3; j++) {
      ctx.beginPath(); ctx.moveTo(x0 + j * 14, BODEM + 6);
      ctx.quadraticCurveTo(x0 + j * 14 + Math.sin(s.tijd * 1.4 + j + x0) * 18, BODEM - 50, x0 + j * 14 + Math.sin(s.tijd + j) * 10, BODEM - 80 - j * 16); ctx.stroke();
    }
    // vissen
    for (const v of s.vissen) if (!v.weg) tekenVis(ctx, v.x, v.y, straal(v.v), v.vx > 0 ? 1 : -1, v.kleur, v.v, {
      boos: c.boos && v.v >= s.v, baas: v.baas, bang: c.boos && v.v < s.v,
    });
    // jij
    if (!s.uit) {
      const knipper = s.schild > 0 && Math.floor(s.tijd * 10) % 2 === 0;
      if (!knipper) {
        ctx.fillStyle = "#ffffff40"; ctx.beginPath(); ctx.arc(s.x, s.y, rIk * 1.45, 0, 7); ctx.fill();
        tekenVis(ctx, s.x, s.y, rIk, s.kijk, "#efc56b", s.v, { ik: true });
      }
    }
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const p of s.plops) { ctx.globalAlpha = 1 - p.t; ctx.fillStyle = "#fff"; ctx.strokeStyle = "#163a5b"; ctx.lineWidth = 5; ctx.font = "bold 30px system-ui"; ctx.strokeText(p.tekst, p.x, p.y); ctx.fillText(p.tekst, p.x, p.y); }
    ctx.globalAlpha = 1;
    if (!s.zwemt && !s.uit) {
      const t = tx(lang, vertaald("spel.hapvis.tik-om-te-starten"));
      ctx.font = "bold 30px system-ui"; const bw = Math.min(B - 40, ctx.measureText(t).width + 64);
      ctx.fillStyle = "#163a5b99"; ctx.beginPath(); ctx.roundRect(B / 2 - bw / 2, H / 2 + 60, bw, 64, 32); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.fillText(t, B / 2, H / 2 + 93);
    }
    ctx.restore();
  }

  const punten = vertaaldMet("spel.hapvis.punten", { n: stand.punten });
  const baas = vertaaldMet("spel.hapvis.reuzenvis", { d: c.baas });
  return (
    <Kader lang={lang} id="hapvis" titel={tx(lang, vertaald("spel.hapvis.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, c.levens < 99 ? vertaaldMet("spel.hapvis.uitleg", { n: c.start, d: c.baas }) : vertaaldMet("spel.hapvis.uitleg-klein", { d: c.baas }))}
      voorlezen={leest(band)} klaar={stand.klaar} result={ronde.result} onNieuw={ronde.nieuw} rustig={!stand.gewonnen}
      klaarTitel={tx(lang, vertaaldMet(stand.gewonnen ? "spel.hapvis.gewonnen" : "spel.hapvis.op", { n: stand.punten }))}>
      <div className="bf-stand hv-stand">
        <span className={stand.punten > c.baas ? "hv-groot" : ""}>🐟 {tx(lang, punten)}</span>
        <span>{tx(lang, baas)}</span>
        {c.levens < 99 && <span>{"❤️".repeat(Math.max(0, stand.levens))}</span>}
      </div>
      {!stand.klaar && <SpelDoek className="hv-doek" stijl={{ aspectRatio: `${veld.B} / ${veld.H}` }} label={tx(lang, vertaald("spel.hapvis.titel"))} stap={stap}
        onDown={(x, y) => { const s = w.current; s.vinger = true; s.doel = zee(x, y); start(); }}
        onMove={(x, y) => { const s = w.current; if (s.vinger) s.doel = zee(x, y); }}
        onUp={() => { w.current.vinger = false; }} />}
    </Kader>
  );
}

// Een vis met code getekend: lijf, staart, vin, oog en zijn punten in het midden.
function tekenVis(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, kant: number, kleur: string, v: number,
  o: { ik?: boolean; boos?: boolean; baas?: boolean; bang?: boolean }) {
  ctx.save(); ctx.translate(x, y); ctx.scale(kant, 1);
  // staart
  ctx.fillStyle = kleur;
  ctx.beginPath(); ctx.moveTo(-r * 0.95, 0); ctx.lineTo(-r * 1.7, -r * 0.7); ctx.quadraticCurveTo(-r * 1.45, 0, -r * 1.7, r * 0.7); ctx.closePath(); ctx.fill();
  // lijf
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r * 0.88, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffffff30"; ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.35, r * 0.9, r * 0.38, 0, 0, 7); ctx.fill();
  // rugvin
  ctx.fillStyle = kleur; ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.75); ctx.quadraticCurveTo(-r * 0.1, -r * 1.4, r * 0.35, -r * 0.8); ctx.fill();
  if (o.ik || o.baas) { // kroontje voor jou en voor de reuzenvis
    ctx.fillStyle = o.baas ? "#c8643b" : "#d9a441";
    const k = r * 0.32, ky = -r * 0.95;
    ctx.beginPath(); ctx.moveTo(-k, ky); ctx.lineTo(-k, ky - k); ctx.lineTo(-k / 2, ky - k * 0.5); ctx.lineTo(0, ky - k * 1.2); ctx.lineTo(k / 2, ky - k * 0.5); ctx.lineTo(k, ky - k); ctx.lineTo(k, ky); ctx.fill();
  }
  // oog
  const ox = r * 0.72, oy = -r * 0.22, or = Math.max(4, r * 0.2);
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ox, oy, or, 0, 7); ctx.fill();
  ctx.fillStyle = "#163a5b"; ctx.beginPath(); ctx.arc(ox + or * 0.25, oy, or * 0.55, 0, 7); ctx.fill();
  if (o.boos || o.baas) { // boze wenkbrauw en tandjes
    ctx.strokeStyle = "#163a5b"; ctx.lineWidth = Math.max(3, r * 0.08); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(ox - or * 1.2, oy - or * 1.5); ctx.lineTo(ox + or * 1.1, oy - or * 0.8); ctx.stroke();
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 3; i++) { const tx0 = r * 0.82 + i * r * 0.12; ctx.beginPath(); ctx.moveTo(tx0, r * 0.22); ctx.lineTo(tx0 + r * 0.06, r * 0.36); ctx.lineTo(tx0 + r * 0.12, r * 0.22); ctx.fill(); }
  } else if (o.bang) { // kleine visjes kijken een beetje bang: open mondje
    ctx.fillStyle = "#163a5b"; ctx.beginPath(); ctx.ellipse(r * 1.05, r * 0.25, r * 0.08, r * 0.12, 0, 0, 7); ctx.fill();
  } else {
    ctx.strokeStyle = "#163a5b"; ctx.lineWidth = Math.max(2, r * 0.06); ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(r * 0.88, r * 0.12, r * 0.18, 0.2, 1.6); ctx.stroke();
  }
  ctx.restore();
  // punten (niet gespiegeld)
  const f = Math.max(15, Math.min(40, r * (v >= 1000 ? 0.5 : v >= 100 ? 0.62 : 0.78)));
  ctx.font = `800 ${f}px system-ui`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(3, f * 0.18); ctx.strokeStyle = "#163a5b"; ctx.fillStyle = "#fff";
  const px = x - kant * r * 0.15, py = y + r * 0.12;
  ctx.strokeText(String(v), px, py); ctx.fillText(String(v), px, py);
}
