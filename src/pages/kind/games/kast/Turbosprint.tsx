import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { SpelDoek, geluid, rondRect, useToetsen } from "../actie/basis";
import { GROEP, leest, type SpelProps } from "./gemeen";
import { figuurBeeld } from "../../../../huisstijl/Figuurtje";

// Turbosprint: rij met je autootje over de weg naar de finish. Tik links of rechts (of sleep) om van baan te wisselen.
// Pak de sterren, ontwijk de pionnen en plassen. Kleuters: drie brede banen, rustig tempo en geen botsingen
// (de auto rijdt er gewoon langs, je mist alleen de ster). Oudere kinderen: vier banen, sneller en drie hartjes.

const B = 400, H = 640;
function cfg(g: number, l: number) {
  return { banen: g === 0 ? 3 : g === 1 ? 3 : 4, snel: [170, 230, 300, 360][g] + l * 22, lengte: [1800, 2600, 3400, 4200][g] + l * 300,
    dicht: [0.9, 1.1, 1.3, 1.5][g] + l * 0.08, levens: g === 0 ? 99 : 3, sterDoel: [5, 8, 10, 12][g] };
}
interface Ding { baan: number; y: number; soort: "ster" | "pion" | "plas"; weg?: boolean }

export default function Turbosprint({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const [stand, setStand] = useState({ sterren: 0, levens: c.levens, klaar: false, finish: false, rijdt: false });
  const w = useRef({ baan: 1, x: 0, afstand: 0, dingen: [] as Ding[], volgende: 200, sterren: 0, levens: 0, uit: false, rijdt: false, bots: 0 });
  useEffect(() => {
    Object.assign(w.current, { baan: Math.floor(c.banen / 2), x: -1, afstand: 0, dingen: [], volgende: 300, sterren: 0, levens: c.levens, uit: false, rijdt: false, bots: 0 });
    setStand({ sterren: 0, levens: c.levens, klaar: false, finish: false, rijdt: false });
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const baanB = (B - 60) / c.banen, baanX = (b: number) => 30 + baanB * (b + 0.5);
  function stuur(d: number) {
    const s = w.current; if (s.uit) return;
    if (!s.rijdt) { s.rijdt = true; ronde.begin(); setStand((x) => ({ ...x, rijdt: true })); }
    s.baan = Math.max(0, Math.min(c.banen - 1, s.baan + d)); if (d) geluid.tik();
  }
  useToetsen((k) => { if (k === "ArrowLeft") stuur(-1); if (k === "ArrowRight") stuur(1); if (k === " " || k === "ArrowUp") stuur(0); });
  function eind(finish: boolean) {
    const s = w.current; s.uit = true;
    if (finish) geluid.feest(); else geluid.oei();
    setStand({ sterren: s.sterren, levens: s.levens, klaar: true, finish, rijdt: false });
    ronde.klaar(finish && s.sterren >= c.sterDoel && s.bots === 0 ? "up" : finish ? "same" : "down");
  }

  function stap(ctx: CanvasRenderingContext2D, cw: number, ch: number, dt: number) {
    const s = w.current;
    if (s.x < 0) s.x = baanX(s.baan);
    s.x += (baanX(s.baan) - s.x) * Math.min(1, dt * 12);
    const autoY = H - 110;
    if (s.rijdt && !s.uit) {
      const v = c.snel * dt; s.afstand += v;
      s.dingen.forEach((d) => { d.y += v; });
      s.dingen = s.dingen.filter((d) => d.y < H + 60);
      s.volgende -= v;
      if (s.volgende <= 0 && s.afstand < c.lengte - 400) {
        const vrij = Array.from({ length: c.banen }, (_, i) => i).sort(() => Math.random() - 0.5);
        const n = Math.random() < 0.3 * c.dicht && c.banen > 2 ? 2 : 1;
        vrij.slice(0, n).forEach((b) => s.dingen.push({ baan: b, y: -40, soort: Math.random() < 0.45 ? "ster" : Math.random() < 0.6 ? "pion" : "plas" }));
        s.volgende = (220 + Math.random() * 120) / c.dicht;
      }
      for (const d of s.dingen) {
        if (d.weg || Math.abs(d.y - autoY) > 34 || Math.abs(baanX(d.baan) - s.x) > baanB * 0.45) continue;
        d.weg = true;
        if (d.soort === "ster") { s.sterren++; geluid.ping(); }
        else if (c.levens < 99) { s.levens--; s.bots++; geluid.oei(); if (s.levens <= 0) { eind(false); break; } }
        else geluid.plof();
        setStand((x) => ({ ...x, sterren: s.sterren, levens: s.levens }));
      }
      if (s.afstand >= c.lengte && !s.uit) eind(true);
    }
    const sc = Math.min(cw / B, ch / H), ox = (cw - B * sc) / 2, oy = (ch - H * sc) / 2;
    ctx.clearRect(0, 0, cw, ch); ctx.save(); ctx.translate(ox, oy); ctx.scale(sc, sc);
    ctx.fillStyle = g >= 2 ? "#2b6b55" : "#5cbd86"; rondRect(ctx, 0, 0, B, H, 22); ctx.fill();
    ctx.fillStyle = g >= 2 ? "#3b4a5a" : "#8a9bb0"; ctx.fillRect(24, 0, B - 48, H);
    ctx.strokeStyle = "#ffffffaa"; ctx.lineWidth = 5; ctx.setLineDash([30, 30]); ctx.lineDashOffset = -s.afstand % 60;
    for (let b = 1; b < c.banen; b++) { ctx.beginPath(); ctx.moveTo(30 + baanB * b, 0); ctx.lineTo(30 + baanB * b, H); ctx.stroke(); }
    ctx.setLineDash([]);
    // bomen langs de weg
    for (let i = 0; i < 8; i++) { const y = ((i * 90 + s.afstand) % 720) - 60; ctx.fillStyle = "#2b8253"; ctx.beginPath(); ctx.arc(12, y, 12, 0, 7); ctx.arc(B - 12, y + 45, 12, 0, 7); ctx.fill(); }
    // finish
    const fy = autoY - (c.lengte - s.afstand);
    if (fy > -30) for (let i = 0; i < 18; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? "#fff" : "#163a5b"; ctx.fillRect(24 + i * ((B - 48) / 18), fy + j * 12, (B - 48) / 18, 12); }
    ctx.font = "40px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const d of s.dingen) {
      if (d.weg) continue;
      const x = baanX(d.baan);
      if (d.soort === "ster") ctx.fillText("⭐", x, d.y);
      else if (d.soort === "pion") { ctx.fillStyle = "#c8643b"; ctx.beginPath(); ctx.moveTo(x, d.y - 26); ctx.lineTo(x + 18, d.y + 20); ctx.lineTo(x - 18, d.y + 20); ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillRect(x - 10, d.y - 2, 20, 7); }
      else { ctx.fillStyle = "#3d8fd1aa"; ctx.beginPath(); ctx.ellipse(x, d.y, 30, 18, 0, 0, 7); ctx.fill(); }
    }
    // auto
    const ax = s.x, ay = autoY;
    ctx.fillStyle = "#163a5b"; [[-22, -22], [22, -22], [-22, 22], [22, 22]].forEach(([dx, dy]) => { rondRect(ctx, ax + dx - 6, ay + dy - 11, 12, 22, 4); ctx.fill(); });
    ctx.fillStyle = "#efc56b"; rondRect(ctx, ax - 22, ay - 40, 44, 80, 16); ctx.fill();
    ctx.fillStyle = "#a9d0f0"; rondRect(ctx, ax - 15, ay - 22, 30, 18, 6); ctx.fill();
    ctx.fillStyle = "#c8643b"; rondRect(ctx, ax - 4, ay - 40, 8, 80, 3); ctx.fill();
    // Mila stuurt
    const mila = figuurBeeld("mila");
    if (mila.complete && mila.naturalWidth > 0) ctx.drawImage(mila, ax - 26, ay - 30, 52, 52);
    if (!s.rijdt && !s.uit) { ctx.fillStyle = "#fff"; ctx.font = "bold 24px system-ui"; ctx.fillText(tx(lang, vertaald("spel.turbosprint.tik-om-te-starten")), B / 2, H / 2); }
    ctx.restore();
  }
  return (
    <Kader lang={lang} id="turbosprint" titel={tx(lang, vertaald("spel.turbosprint.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(c.levens < 99 ? "spel.turbosprint.uitleg" : "spel.turbosprint.uitleg-klein"))} voorlezen={leest(band)}
      klaar={stand.klaar} result={ronde.result} onNieuw={ronde.nieuw} rustig={!stand.finish}
      klaarTitel={tx(lang, vertaaldMet(stand.finish ? "spel.turbosprint.finish" : "spel.turbosprint.kapot", { n: stand.sterren }))}>
      <div className="bf-stand">
        <span>⭐ {stand.sterren}</span>
        {c.levens < 99 && <span>{"❤️".repeat(Math.max(0, stand.levens))}</span>}
      </div>
      {!stand.klaar && <SpelDoek className="bf-doek" label={tx(lang, vertaald("spel.turbosprint.titel"))} stap={stap}
        onDown={(x, _y, cw) => stuur(x < cw / 2 ? -1 : 1)} />}
    </Kader>
  );
}
