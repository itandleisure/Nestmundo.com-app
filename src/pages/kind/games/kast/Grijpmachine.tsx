import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { SpelDoek, geluid, rondRect, useToetsen } from "../actie/basis";
import { GROEP, leest, type SpelProps } from "./gemeen";
import { figuurBeeld } from "../../../../huisstijl/Figuurtje";
import type { Karakter } from "../../../../huisstijl/karakters";

// Grijpmachine: de grijper schuift heen en weer. Tik op het juiste moment: de grijper zakt en pakt het knuffeltje
// eronder. Breng het naar het luik. Kleuters: brede grijper die langzaam gaat en altijd goed vasthoudt.
// Oudere kinderen: smallere grijper, sneller, de knuffels liggen op een lopende band en glippen soms weg.

const B = 400, H = 520;
// De knuffels zijn de figuren van Nestmundo.
const KNUFFELS: Karakter[] = ["nesto", "mila", "teo", "kiko", "lina", "oma", "opa"];
function cfg(g: number, l: number) {
  return {
    snel: [70, 100, 140, 175][g] + l * 12, marge: [34, 26, 20, 15][g] - l, band: g >= 2 ? (g === 2 ? 22 : 34) + l * 4 : 0,
    glip: [0, 0.05, 0.15, 0.25][g], beurten: [6, 7, 8, 8][g], doel: [3, 4, 5, 6][g],
  };
}
interface Knuffel { x: number; t: Karakter; weg: boolean }

export default function Grijpmachine({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const [stand, setStand] = useState({ gepakt: 0, beurten: c.beurten, klaar: false });
  const w = useRef({ x: 60, dir: 1, fase: "schuif" as "schuif" | "zak" | "op" | "terug" | "los", y: 0, vast: null as Knuffel | null, knuffels: [] as Knuffel[], gepakt: 0, beurten: 0, uit: false, mis: 0 });
  useEffect(() => {
    const k: Knuffel[] = Array.from({ length: 7 }, (_, i) => ({ x: 120 + i * 40 + (Math.random() - 0.5) * 10, t: KNUFFELS[Math.floor(Math.random() * KNUFFELS.length)], weg: false }));
    Object.assign(w.current, { x: 60, dir: 1, fase: "schuif", y: 0, vast: null, knuffels: k, gepakt: 0, beurten: c.beurten, uit: false, mis: 0 });
    setStand({ gepakt: 0, beurten: c.beurten, klaar: false });
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function grijp() {
    const s = w.current; if (s.fase !== "schuif" || s.uit) return;
    ronde.begin(); s.fase = "zak"; geluid.tik();
  }
  useToetsen((k) => { if (k === " " || k === "ArrowDown") grijp(); });
  const BODEM = 430, LUIK = 50;

  function stap(ctx: CanvasRenderingContext2D, cw: number, ch: number, dt: number) {
    const s = w.current;
    if (!s.uit) {
      if (c.band) for (const k of s.knuffels) { k.x -= c.band * dt; if (k.x < 105) k.x += 280; }
      if (s.fase === "schuif") { s.x += s.dir * c.snel * dt; if (s.x > 370) s.dir = -1; if (s.x < 110) s.dir = 1; }
      else if (s.fase === "zak") {
        s.y += 260 * dt;
        if (s.y >= BODEM - 90) {
          const dicht = s.knuffels.filter((k) => !k.weg).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
          if (dicht && Math.abs(dicht.x - s.x) <= c.marge) { s.vast = dicht; dicht.weg = true; geluid.hup(); }
          s.fase = "op";
        }
      } else if (s.fase === "op") {
        s.y -= 200 * dt;
        if (s.vast && Math.random() < c.glip * dt * 1.2) { s.vast.weg = false; s.vast.x = s.x; s.vast = null; geluid.oei(); }
        if (s.y <= 0) { s.y = 0; s.fase = "terug"; }
      } else if (s.fase === "terug") {
        s.x -= 220 * dt;
        if (s.x <= LUIK) {
          s.x = LUIK; s.beurten--;
          if (s.vast) { s.gepakt++; s.vast = null; geluid.ping(); } else s.mis++;
          setStand({ gepakt: s.gepakt, beurten: s.beurten, klaar: false });
          if (s.gepakt >= c.doel || s.beurten <= 0) {
            s.uit = true; const ok = s.gepakt >= c.doel; if (ok) geluid.feest();
            setStand({ gepakt: s.gepakt, beurten: s.beurten, klaar: true });
            ronde.klaar(ok ? (s.beurten >= 2 ? "up" : "same") : s.gepakt >= c.doel / 2 ? "same" : "down");
            if (s.knuffels.every((k) => k.weg)) s.knuffels.forEach((k) => { k.weg = false; });
          }
          s.fase = "los"; setTimeout(() => { s.fase = "schuif"; s.x = 110; s.dir = 1; }, 400);
        }
      }
    }
    const sc = Math.min(cw / B, ch / H), ox = (cw - B * sc) / 2, oy = (ch - H * sc) / 2;
    ctx.clearRect(0, 0, cw, ch); ctx.save(); ctx.translate(ox, oy); ctx.scale(sc, sc);
    ctx.fillStyle = "#c8643b"; rondRect(ctx, 0, 0, B, H, 26); ctx.fill();
    ctx.fillStyle = g >= 2 ? "#163a5b" : "#cfe6f9"; rondRect(ctx, 16, 16, B - 32, BODEM - 6, 16); ctx.fill();
    ctx.fillStyle = "#ffffff30"; ctx.beginPath(); ctx.moveTo(30, 30); ctx.lineTo(90, 30); ctx.lineTo(40, 200); ctx.lineTo(30, 200); ctx.fill();
    ctx.fillStyle = "#a54f2c"; ctx.fillRect(16, 36, B - 32, 8);
    ctx.fillStyle = "#163a5b"; rondRect(ctx, 20, BODEM - 70, 66, 70, 8); ctx.fill(); // luik
    ctx.fillStyle = "#efc56b"; ctx.font = "bold 20px system-ui"; ctx.textAlign = "center"; ctx.fillText("⬇", 53, BODEM - 80);
    ctx.fillStyle = c.band ? "#8a9bb0" : "#e9d9b3"; ctx.fillRect(96, BODEM - 20, B - 112, 20);
    if (c.band) { ctx.strokeStyle = "#00000030"; for (let x = 100 - ((performance.now() / 1000) * c.band) % 20; x < B - 16; x += 20) { ctx.beginPath(); ctx.moveTo(x, BODEM - 20); ctx.lineTo(x, BODEM); ctx.stroke(); } }
    ctx.font = "44px system-ui"; ctx.textBaseline = "middle";
    const knuffel = (k: Karakter, x: number, y: number) => { const img = figuurBeeld(k); if (img.complete && img.naturalWidth > 0) ctx.drawImage(img, x - 27, y - 30, 54, 54); };
    for (const k of s.knuffels) if (!k.weg) knuffel(k.t, k.x, BODEM - 46);
    // grijper
    const gx = s.x, gy = 44 + s.y;
    ctx.strokeStyle = "#163a5b"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(gx, 44); ctx.lineTo(gx, gy); ctx.stroke();
    ctx.fillStyle = "#efc56b"; rondRect(ctx, gx - 18, gy - 6, 36, 16, 6); ctx.fill();
    const open = s.fase === "zak" || s.fase === "schuif" ? 1 : 0.3;
    ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 6; ctx.lineCap = "round";
    for (const z of [-1, 1]) { ctx.beginPath(); ctx.moveTo(gx + z * 12, gy + 8); ctx.lineTo(gx + z * (12 + c.marge * 0.5 * open), gy + 34); ctx.lineTo(gx + z * 8, gy + 50); ctx.stroke(); }
    if (s.vast) knuffel(s.vast.t, gx, gy + 48);
    ctx.restore();
  }
  return (
    <Kader lang={lang} id="grijpmachine" titel={tx(lang, vertaald("spel.grijpmachine.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(c.band ? "spel.grijpmachine.uitleg-band" : "spel.grijpmachine.uitleg"))} voorlezen={leest(band)}
      klaar={stand.klaar} result={ronde.result} onNieuw={ronde.nieuw} rustig={stand.gepakt < c.doel}
      klaarTitel={tx(lang, vertaaldMet(stand.gepakt >= c.doel ? "spel.grijpmachine.gewonnen" : "spel.grijpmachine.op", { n: stand.gepakt }))}>
      <div className="bf-stand">
        <span>{tx(lang, vertaaldMet("spel.grijpmachine.gepakt", { n: stand.gepakt, d: c.doel }))}</span>
        <span>{tx(lang, vertaaldMet("spel.grijpmachine.beurten", { n: stand.beurten }))}</span>
      </div>
      {!stand.klaar && <SpelDoek className="gm-doek" label={tx(lang, vertaald("spel.grijpmachine.titel"))} stap={stap} onDown={grijp} />}
    </Kader>
  );
}
