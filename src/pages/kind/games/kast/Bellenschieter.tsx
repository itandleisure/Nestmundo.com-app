import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { SpelDoek, geluid } from "../actie/basis";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Bellenschieter: onderaan staat Nesto's bellenblazer. Richt met je vinger en laat los om een bel te schieten.
// Raakt hij twee of meer bellen van dezelfde kleur (samen drie of meer), dan knappen ze. Bellen die nergens meer
// aan vastzitten vallen naar beneden. Maak het veld leeg! Vanaf 6 jaar zakt het plafond af en toe een rij;
// komen de bellen bij de streep, dan is het af. Kleuters: drie kleuren, een lange hulplijn en het plafond zakt niet.

const B = 600, H = 820;
function cfg(g: number, l: number) {
  const i = l - 1;
  return {
    kol: [7, 8, 9, 10][g],
    rijen: [3, 4, 5, 6][g] + Math.floor(i / 2),
    kleuren: Math.min(6, [3, 3, 4, 5][g] + (l >= 4 ? 1 : 0)),
    zak: g === 0 ? 0 : [0, 9, 7, 6][g] - Math.floor(i / 2), // na zoveel schoten een rij erbij (0 = nooit)
    hulplijn: [2, 1, 0.6, 0.35][g],                          // hoe lang de stippellijn is (2 = met kaatsen)
  };
}
const KLEUREN = ["#c8643b", "#3d8fd1", "#3aa66a", "#efc56b", "#7a6fd1", "#eba07a"];
type Cel = { k: number } | undefined;

export default function Bellenschieter({ lang = "nl", band = "8-9", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const R = B / (2 * c.kol), RY = R * Math.sqrt(3);
  const MAXR = Math.floor((H - 150) / RY); // de streep
  const [stand, setStand] = useState({ schoten: 0, klaar: false, gewonnen: false, tot: c.zak });
  const w = useRef({
    veld: [] as Cel[][], par: 0, bal: null as null | { x: number; y: number; vx: number; vy: number; k: number },
    nu: 0, straks: 0, mik: null as null | { x: number; y: number }, schoten: 0, tot: 0, hulp: 0, vallen: [] as { x: number; y: number; vy: number; k: number }[],
    knal: [] as { x: number; y: number; t: number; k: number }[], uit: false, begon: false, sc: 1, ox: 0, oy: 0, tijd: 0,
  });

  const scheef = (r: number) => (r + w.current.par) % 2 === 1;
  const breed = (r: number) => (scheef(r) ? c.kol - 1 : c.kol);
  const plek = (r: number, k: number) => ({ x: R + k * 2 * R + (scheef(r) ? R : 0), y: R + r * RY });
  const buren = (r: number, k: number): [number, number][] => scheef(r)
    ? [[r, k - 1], [r, k + 1], [r - 1, k], [r - 1, k + 1], [r + 1, k], [r + 1, k + 1]]
    : [[r, k - 1], [r, k + 1], [r - 1, k - 1], [r - 1, k], [r + 1, k - 1], [r + 1, k]];
  const geldig = (r: number, k: number) => r >= 0 && r <= MAXR + 1 && k >= 0 && k < breed(r);
  const bij = (r: number, k: number) => w.current.veld[r]?.[k];
  function kleurInVeld() {
    const s = new Set<number>();
    w.current.veld.forEach((rij) => rij.forEach((b) => b && s.add(b.k)));
    return [...s];
  }
  function nieuweKleur() {
    const er = kleurInVeld();
    return er.length ? er[Math.floor(Math.random() * er.length)] : Math.floor(Math.random() * c.kleuren);
  }
  function rij(r: number): Cel[] { return Array.from({ length: breed(r) }, () => ({ k: Math.floor(Math.random() * c.kleuren) })); }

  useEffect(() => {
    const s = w.current;
    Object.assign(s, { par: 0, bal: null, mik: null, schoten: 0, hulp: 0, tot: c.zak, vallen: [], knal: [], uit: false, begon: false });
    s.veld = [];
    for (let r = 0; r < c.rijen; r++) s.veld[r] = rij(r);
    s.nu = nieuweKleur(); s.straks = nieuweKleur();
    setStand({ schoten: 0, klaar: false, gewonnen: false, tot: c.zak });
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function eind(gewonnen: boolean) {
    const s = w.current; if (s.uit) return; s.uit = true;
    if (gewonnen) geluid.feest(); else geluid.oei();
    setStand((x) => ({ ...x, klaar: true, gewonnen }));
    const aantal = c.rijen * c.kol;
    ronde.klaar(!gewonnen ? "down" : s.schoten <= aantal / 2.2 && s.hulp === 0 ? "up" : "same");
  }

  // Een rij erbij bovenaan: alles schuift een rij omlaag.
  function zakken() {
    const s = w.current;
    s.par = 1 - s.par;
    s.veld.unshift(rij(0));
    geluid.plof();
  }

  function vastzetten(x: number, y: number, k: number) {
    const s = w.current;
    // Dichtstbijzijnde lege plek die aan het plafond of aan een andere bel vastzit.
    let best: [number, number] | null = null, bd = 1e9;
    for (let r = 0; r <= MAXR + 1; r++) for (let q = 0; q < breed(r); q++) {
      if (bij(r, q)) continue;
      if (r > 0 && !buren(r, q).some(([a, b]) => geldig(a, b) && bij(a, b))) continue;
      const p = plek(r, q), d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) { bd = d; best = [r, q]; }
    }
    if (!best) return;
    const [r, q] = best;
    (s.veld[r] ??= Array.from({ length: breed(r) }, () => undefined))[q] = { k };
    // Zelfde kleur eraan vast?
    const groep: [number, number][] = [[r, q]], gezien = new Set([`${r},${q}`]);
    for (let i = 0; i < groep.length; i++) for (const [a, b] of buren(...groep[i])) {
      if (!geldig(a, b) || gezien.has(`${a},${b}`) || bij(a, b)?.k !== k) continue;
      gezien.add(`${a},${b}`); groep.push([a, b]);
    }
    if (groep.length >= 3) {
      for (const [a, b] of groep) { const p = plek(a, b); s.knal.push({ ...p, t: 0, k }); s.veld[a][b] = undefined; }
      geluid.ping();
      // Wat niet meer aan het plafond vastzit, valt.
      const vast = new Set<string>(), rij0: [number, number][] = [];
      (s.veld[0] ?? []).forEach((b, i) => b && rij0.push([0, i]));
      rij0.forEach(([a, b]) => vast.add(`${a},${b}`));
      for (let i = 0; i < rij0.length; i++) for (const [a, b] of buren(...rij0[i])) {
        if (!geldig(a, b) || vast.has(`${a},${b}`) || !bij(a, b)) continue;
        vast.add(`${a},${b}`); rij0.push([a, b]);
      }
      s.veld.forEach((rr, a) => rr.forEach((b, i) => {
        if (b && !vast.has(`${a},${i}`)) { const p = plek(a, i); s.vallen.push({ ...p, vy: 0, k: b.k }); rr[i] = undefined; }
      }));
      if (s.vallen.length) geluid.kassa();
    } else geluid.tik();
    while (s.veld.length && s.veld[s.veld.length - 1].every((b) => !b)) s.veld.pop();
    if (!s.veld.some((rr) => rr.some(Boolean))) { eind(true); return; }
    if (c.zak) { s.tot--; if (s.tot <= 0) { zakken(); s.tot = c.zak; } }
    setStand((x) => ({ ...x, schoten: s.schoten, tot: s.tot }));
    if (s.veld.length > MAXR - 1 && s.veld.slice(MAXR - 1).some((rr) => rr.some(Boolean)) && g === 0) {
      // Kleuters kunnen niet af: de onderste rijen knappen vanzelf (Nesto helpt even).
      s.veld.slice(MAXR - 3).forEach((rr, i) => rr.forEach((b, q) => { if (b) { s.knal.push({ ...plek(MAXR - 3 + i, q), t: 0, k: b.k }); rr[q] = undefined; } }));
      s.hulp++; geluid.ping();
      if (!s.veld.some((rr) => rr.some(Boolean))) { eind(true); return; }
    }
    if (s.veld.length > MAXR + 1 && s.veld.slice(MAXR + 1).some((rr) => rr.some(Boolean))) { eind(false); return; }
    s.nu = s.straks; if (!kleurInVeld().includes(s.nu)) s.nu = nieuweKleur();
    s.straks = nieuweKleur();
  }

  const doek = (x: number, y: number) => { const s = w.current; return { x: (x - s.ox) / s.sc, y: (y - s.oy) / s.sc }; };
  const SX = B / 2, SY = H - 70;
  function richting(p: { x: number; y: number }) {
    let dx = p.x - SX, dy = Math.min(p.y - SY, -20);
    const d = Math.hypot(dx, dy);
    dx /= d; dy /= d;
    if (dy > -0.12) { dy = -0.12; dx = Math.sign(dx) * Math.sqrt(1 - dy * dy); }
    return { dx, dy };
  }
  function schiet() {
    const s = w.current; if (!s.mik || s.bal || s.uit) return;
    const { dx, dy } = richting(s.mik);
    const v = 1100;
    s.bal = { x: SX, y: SY, vx: dx * v, vy: dy * v, k: s.nu };
    s.schoten++; s.mik = null; s.begon = true; ronde.begin(); geluid.hup();
  }

  function stap(ctx: CanvasRenderingContext2D, cw: number, ch: number, dt: number) {
    const s = w.current;
    s.tijd += dt;
    if (s.bal && !s.uit) {
      const b = s.bal;
      // in kleine stapjes, zodat de bel niet door een andere bel heen schiet
      const n = 6;
      for (let i = 0; i < n && s.bal; i++) {
        b.x += (b.vx * dt) / n; b.y += (b.vy * dt) / n;
        if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); }
        if (b.x > B - R) { b.x = B - R; b.vx = -Math.abs(b.vx); }
        let raak = b.y <= R;
        if (!raak) for (let r = 0; r < s.veld.length && !raak; r++) for (let q = 0; q < breed(r); q++) {
          if (!bij(r, q)) continue;
          const p = plek(r, q);
          if (Math.hypot(p.x - b.x, p.y - b.y) < R * 1.75) { raak = true; break; }
        }
        if (raak) { s.bal = null; vastzetten(b.x, b.y, b.k); }
      }
    }
    s.vallen.forEach((v) => { v.vy += 1800 * dt; v.y += v.vy * dt; });
    s.vallen = s.vallen.filter((v) => v.y < H + 40);
    s.knal.forEach((k) => (k.t += dt));
    s.knal = s.knal.filter((k) => k.t < 0.35);

    // Tekenen
    s.sc = Math.min(cw / B, ch / H); s.ox = (cw - B * s.sc) / 2; s.oy = (ch - H * s.sc) / 2;
    ctx.clearRect(0, 0, cw, ch); ctx.save(); ctx.translate(s.ox, s.oy); ctx.scale(s.sc, s.sc);
    ctx.beginPath(); ctx.roundRect(0, 0, B, H, 24); ctx.clip();
    const lucht = ctx.createLinearGradient(0, 0, 0, H);
    if (g >= 2) { lucht.addColorStop(0, "#1f4e79"); lucht.addColorStop(1, "#163a5b"); } else { lucht.addColorStop(0, "#d8ecfa"); lucht.addColorStop(1, "#a9d0f0"); }
    ctx.fillStyle = lucht; ctx.fillRect(0, 0, B, H);
    // de streep
    const streep = R + (MAXR + 0.5) * RY;
    ctx.strokeStyle = "#c8643b88"; ctx.setLineDash([14, 10]); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, streep); ctx.lineTo(B, streep); ctx.stroke(); ctx.setLineDash([]);
    // bellen
    s.veld.forEach((rr, r) => rr.forEach((b, q) => { if (b) { const p = plek(r, q); bel(ctx, p.x, p.y, R, b.k); } }));
    s.vallen.forEach((v) => bel(ctx, v.x, v.y, R, v.k));
    s.knal.forEach((k) => {
      ctx.strokeStyle = KLEUREN[k.k]; ctx.lineWidth = 4; ctx.globalAlpha = 1 - k.t / 0.35;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, d = R * (1 + k.t * 4); ctx.beginPath(); ctx.moveTo(k.x + Math.cos(a) * d * 0.6, k.y + Math.sin(a) * d * 0.6); ctx.lineTo(k.x + Math.cos(a) * d, k.y + Math.sin(a) * d); ctx.stroke(); }
      ctx.globalAlpha = 1;
    });
    // hulplijn
    if (s.mik && !s.bal && !s.uit) {
      const { dx, dy } = richting(s.mik);
      let x = SX, y = SY, vx = dx, vy = dy, weg = 0;
      const max = H * c.hulplijn;
      ctx.fillStyle = g >= 2 ? "#ffffffaa" : "#163a5b88";
      while (weg < max && y > R) {
        x += vx * 22; y += vy * 22; weg += 22;
        if (x < R) { x = R; vx = -vx; if (c.hulplijn < 1) break; }
        if (x > B - R) { x = B - R; vx = -vx; if (c.hulplijn < 1) break; }
        ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
      }
    }
    if (s.bal) bel(ctx, s.bal.x, s.bal.y, R, s.bal.k);
    // de bellenblazer van Nesto: een groen nestje met de volgende bel
    ctx.fillStyle = "#c8643b"; ctx.beginPath(); ctx.ellipse(SX, SY + 34, 70, 26, 0, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = "#a54f2c"; ctx.lineWidth = 4;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(SX + i * 24 - 12, SY + 38); ctx.lineTo(SX + i * 24 + 12, SY + 50); ctx.stroke(); }
    if (!s.bal && !s.uit) bel(ctx, SX, SY, R, s.nu);
    bel(ctx, SX + 120, SY + 30, R * 0.7, s.straks);
    if (!s.begon && !s.uit) {
      ctx.fillStyle = "#163a5b99"; ctx.beginPath(); ctx.roundRect(B / 2 - 210, H / 2 - 30, 420, 60, 30); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "bold 26px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(tx(lang, vertaald("spel.bellenschieter.richt")), B / 2, H / 2);
    }
    ctx.restore();
  }

  return (
    <Kader lang={lang} id="bellenschieter" titel={tx(lang, vertaald("spel.bellenschieter.titel"))} lvl={ronde.lvl} maatje="lina"
      uitleg={tx(lang, c.zak ? vertaald("spel.bellenschieter.uitleg") : vertaald("spel.bellenschieter.uitleg-klein"))}
      voorlezen={leest(band)} klaar={stand.klaar} result={ronde.result} onNieuw={ronde.nieuw} rustig={!stand.gewonnen}
      klaarTitel={tx(lang, stand.gewonnen ? vertaaldMet("spel.bellenschieter.gewonnen", { n: stand.schoten }) : vertaald("spel.bellenschieter.op"))}>
      <div className="bf-stand bs-stand">
        <span>🫧 {tx(lang, vertaaldMet("spel.bellenschieter.schoten", { n: stand.schoten }))}</span>
        {c.zak > 0 && <span>{tx(lang, vertaaldMet("spel.bellenschieter.zakt", { n: stand.tot }))}</span>}
      </div>
      {!stand.klaar && <SpelDoek className="bs-doek" label={tx(lang, vertaald("spel.bellenschieter.titel"))} stap={stap}
        onDown={(x, y) => { w.current.mik = doek(x, y); }}
        onMove={(x, y) => { if (w.current.mik) w.current.mik = doek(x, y); }}
        onUp={(x, y) => { if (w.current.mik) { w.current.mik = doek(x, y); schiet(); } }} />}
    </Kader>
  );
}

// Een bel met een glimlichtje.
function bel(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, k: number) {
  const kl = KLEUREN[k];
  const gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.25, kl); gr.addColorStop(1, kl);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r * 0.94, 0, 7); ctx.fill();
  ctx.strokeStyle = "#00000022"; ctx.lineWidth = 2; ctx.stroke();
}
