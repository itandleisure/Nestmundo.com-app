import { useRef, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { useGameLevel, type RoundResult } from "../../../../lib/gameLevel";
import { COMPUTER_SPELERS, KLEUR_INFO } from "../spelbasis/shared";
import { EindScherm, SpelDoek, StartScherm, geluid, isStoer, taalVan, useToetsen, zeg, type Taal, type Tekst } from "./basis";

// Landjepik: een eigen Nestmundo-spel. Je trekt een lijn vanuit je eigen land; kom je terug, dan wordt alles
// wat je hebt omcirkeld van jou. De vogels uit het nest doen ook mee.
// 3-5: één vriendelijke vogel, niks kan misgaan. 6-7: wordt je lijn geraakt, dan begin je weer thuis.
// 8-12: botsen op je eigen lijn of geraakt worden = af, met meer en slimmere vogels en een klok.

type Dir = [number, number];
const DIRS: Dir[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const zelfde = (a: Dir | null, b: Dir | null) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
const terug = (a: Dir | null, b: Dir | null) => !!a && !!b && a[0] === -b[0] && a[1] === -b[1];

interface Cfg { n: number; ai: number; mensStap: number; aiStap: number; doel: number; tijd: number; dodelijk: boolean; vriendelijk: boolean; agressief: boolean; plan: number; aiMax: number }
function cfgVoor(band: AgeLevel, niveau: number): Cfg {
  const k = niveau - 1;
  switch (band) {
    case "3-5": return { n: 18, ai: 1, mensStap: 0.24, aiStap: 0.36, doel: 30 + k * 3, tijd: 0, dodelijk: false, vriendelijk: true, agressief: false, plan: 3, aiMax: 20 };
    case "6-7": return { n: 22, ai: 1, mensStap: 0.2, aiStap: 0.28 - k * 0.01, doel: 35 + k * 3, tijd: 0, dodelijk: false, vriendelijk: niveau < 3, agressief: false, plan: 4, aiMax: 25 };
    case "8-9": return { n: 28, ai: 2, mensStap: 0.15, aiStap: 0.21 - k * 0.01, doel: 40 + k * 3, tijd: 150, dodelijk: true, vriendelijk: false, agressief: niveau >= 4, plan: 5, aiMax: 40 };
    case "10-12": return { n: 32, ai: 3, mensStap: 0.13, aiStap: 0.17 - k * 0.008, doel: 42 + k * 3, tijd: 150, dodelijk: true, vriendelijk: false, agressief: niveau >= 2, plan: 6, aiMax: 100 };
  }
}

const T: Record<string, Tekst> = {
  uitleg: { nl: "Veeg om te rijden. Maak een rondje en kom terug in je eigen land!", en: "Swipe to move. Make a loop and come back to your own land!", es: "Desliza para moverte. ¡Haz una vuelta y vuelve a tu tierra!" },
  oei: { nl: "Oei! Je lijn is weg.", en: "Oops! Your line is gone.", es: "¡Uy! Tu línea desapareció." },
  gewonnen: { nl: "Gewonnen! Wat een groot land!", en: "You win! What a big land!", es: "¡Ganaste! ¡Qué tierra tan grande!" },
};

interface Speler {
  id: number; naam: string; icoon: string; kleur: string; land: string; spoorKleur: string; mens: boolean;
  x: number; y: number; px: number; py: number; dir: Dir | null; wil: Dir | null; acc: number; stap: number;
  spoor: number[]; levend: boolean; wacht: number; plan: Dir[]; thuis: number; cellen: number;
}

class Wereld {
  n: number; eigen: Int8Array; spoor: Int8Array; spelers: Speler[] = []; tijd = 0; klaar = false; oeis = 0; flits = 0;
  constructor(public cfg: Cfg, public stoer: boolean, public taal: Taal, public band: AgeLevel, public onEinde: (g: boolean, w: Wereld) => void) {
    this.n = cfg.n;
    this.eigen = new Int8Array(this.n * this.n).fill(-1);
    this.spoor = new Int8Array(this.n * this.n).fill(-1);
    const neon = ["#36e0a0", "#ff4fa3", "#4fc3ff", "#ffcf3d"];
    const kleuren = (["zee", "veer", "bes", "zon"] as const).map((k) => KLEUR_INFO[k]);
    const plekken = [[0.25, 0.7], [0.72, 0.28], [0.72, 0.72], [0.28, 0.25]];
    for (let i = 0; i <= cfg.ai; i++) {
      const mens = i === 0;
      const kl = kleuren[i];
      const p: Speler = {
        id: i, naam: mens ? "Jij" : COMPUTER_SPELERS[i - 1].naam, icoon: mens ? "🙂" : COMPUTER_SPELERS[i - 1].icoon,
        kleur: stoer ? neon[i] : kl.kleur, land: stoer ? neon[i] + "55" : kl.licht, spoorKleur: stoer ? neon[i] + "aa" : kl.kleur + "99", mens,
        x: 0, y: 0, px: 0, py: 0, dir: null, wil: null, acc: 0, stap: mens ? cfg.mensStap : cfg.aiStap,
        spoor: [], levend: true, wacht: 0, plan: [], thuis: 0, cellen: 0,
      };
      this.spelers.push(p);
      this.plaats(p, Math.round(plekken[i][0] * (this.n - 1)), Math.round(plekken[i][1] * (this.n - 1)));
    }
    this.tel();
  }
  plaats(p: Speler, cx: number, cy: number) {
    const n = this.n;
    cx = Math.max(2, Math.min(n - 3, cx)); cy = Math.max(2, Math.min(n - 3, cy));
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) this.eigen[y * n + x] = p.id;
    p.x = p.px = cx; p.y = p.py = cy; p.levend = true; p.spoor = []; p.plan = []; p.thuis = cy * n + cx;
    p.dir = p.mens ? null : DIRS[Math.floor(Math.random() * 4)];
  }
  vrijePlek(): [number, number] | null {
    const n = this.n;
    for (let poging = 0; poging < 80; poging++) {
      const cx = 2 + Math.floor(Math.random() * (n - 4)), cy = 2 + Math.floor(Math.random() * (n - 4));
      let ok = true;
      for (let y = cy - 2; y <= cy + 2 && ok; y++) for (let x = cx - 2; x <= cx + 2 && ok; x++) {
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        if (this.eigen[y * n + x] !== -1 || this.spoor[y * n + x] !== -1) ok = false;
      }
      if (ok) return [cx, cy];
    }
    return null;
  }
  tel() {
    for (const p of this.spelers) p.cellen = 0;
    for (let i = 0; i < this.eigen.length; i++) if (this.eigen[i] >= 0) this.spelers[this.eigen[i]].cellen++;
  }
  procent(p: Speler) { return (p.cellen / (this.n * this.n)) * 100; }

  stuur(d: Dir) { const m = this.spelers[0]; if (!terug(d, m.dir) || m.spoor.length === 0) m.wil = d; }

  // Een speler raakt zijn lijn kwijt (jonge kinderen) of is af.
  af(q: Speler, door?: Speler) {
    for (const i of q.spoor) if (this.spoor[i] === q.id) this.spoor[i] = -1;
    q.spoor = [];
    if (q.mens && !this.cfg.dodelijk) {
      // Jonge kinderen: niet af, gewoon terug naar huis.
      this.oeis++; this.flits = 0.6;
      geluid.oei(); zeg(this.taal, T.oei, this.band);
      const t = q.thuis, n = this.n;
      q.x = q.px = t % n; q.y = q.py = Math.floor(t / n); q.dir = null; q.wil = null;
      return;
    }
    q.levend = false;
    if (q.mens) { this.einde(false); return; }
    if (door?.mens) geluid.ping();
    for (let i = 0; i < this.eigen.length; i++) if (this.eigen[i] === q.id) this.eigen[i] = -1;
    q.wacht = 3;
    this.tel();
  }
  einde(g: boolean) {
    if (this.klaar) return;
    this.klaar = true;
    if (g) { geluid.feest(); zeg(this.taal, T.gewonnen, this.band); } else geluid.oei();
    setTimeout(() => this.onEinde(g, this), 700);
  }
  // Terug in eigen land: de lijn en alles wat erbinnen ligt wordt van jou.
  vang(p: Speler) {
    const n = this.n, id = p.id;
    for (const i of p.spoor) { this.eigen[i] = id; this.spoor[i] = -1; }
    p.spoor = [];
    const buiten = new Uint8Array(n * n), rij: number[] = [];
    for (let i = 0; i < n; i++) for (const c of [i, (n - 1) * n + i, i * n, i * n + n - 1]) {
      if (this.eigen[c] !== id && !buiten[c]) { buiten[c] = 1; rij.push(c); }
    }
    while (rij.length) {
      const c = rij.pop()!, x = c % n, y = (c - x) / n;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
        const nc = ny * n + nx;
        if (!buiten[nc] && this.eigen[nc] !== id) { buiten[nc] = 1; rij.push(nc); }
      }
    }
    const geraakt = new Set<number>();
    let nieuw = 0;
    for (let c = 0; c < n * n; c++) {
      if (buiten[c] || this.eigen[c] === id) continue;
      // Vriendelijke vogels pakken geen land van het kind af.
      if (this.cfg.vriendelijk && !p.mens && this.eigen[c] === 0) continue;
      this.eigen[c] = id; nieuw++;
      if (this.spoor[c] >= 0 && this.spoor[c] !== id) geraakt.add(this.spoor[c]);
      for (const q of this.spelers) if (q.levend && q.id !== id && q.y * n + q.x === c) geraakt.add(q.id);
    }
    for (const qid of geraakt) {
      const q = this.spelers[qid];
      if (this.cfg.vriendelijk && (q.mens || p.mens)) continue;
      this.af(q, p);
    }
    if (p.mens) { if (nieuw > 0 || p.spoor.length === 0) geluid.kassa(); }
    this.tel();
  }
  vrij(p: Speler, x: number, y: number, d: Dir) {
    const n = this.n;
    if (x < 0 || y < 0 || x >= n || y >= n) return false;
    if (terug(d, p.dir) && p.spoor.length > 0) return false;
    const s = this.spoor[y * n + x];
    if (s === p.id) return false;
    if (s >= 0 && this.cfg.vriendelijk && this.spelers[s].mens) return false;
    return true;
  }
  // Kortste weg (BFS) naar een cel die aan een voorwaarde voldoet; geeft de eerste richting terug.
  zoek(p: Speler, doel: (c: number) => boolean, max = 400): Dir | null {
    const n = this.n, start = p.y * n + p.x;
    const eerste = new Int16Array(n * n).fill(-1);
    const gezien = new Uint8Array(n * n); gezien[start] = 1;
    let rij = [start], stappen = 0;
    while (rij.length && stappen < max) {
      const volgende: number[] = [];
      for (const c of rij) {
        const x = c % n, y = (c - x) / n;
        for (let k = 0; k < 4; k++) {
          const d = DIRS[k], nx = x + d[0], ny = y + d[1];
          if (c === start ? !this.vrij(p, nx, ny, d) : nx < 0 || ny < 0 || nx >= n || ny >= n || this.spoor[ny * n + nx] === p.id) continue;
          const nc = ny * n + nx;
          if (gezien[nc]) continue;
          gezien[nc] = 1; eerste[nc] = c === start ? k : eerste[c];
          if (doel(nc)) return DIRS[eerste[nc]];
          volgende.push(nc); stappen++;
        }
      }
      rij = volgende;
    }
    return null;
  }
  denk(p: Speler) {
    const n = this.n, cfg = this.cfg, mens = this.spelers[0];
    const opLand = this.eigen[p.y * n + p.x] === p.id;
    // Slimme vogels gaan op jacht naar jouw lijn als die dichtbij is.
    if (cfg.agressief && mens.spoor.length > 2 && !cfg.vriendelijk) {
      const dichtbij = mens.spoor.some((c) => Math.abs((c % n) - p.x) + Math.abs(Math.floor(c / n) - p.y) <= 6);
      if (dichtbij && p.spoor.length < 10) {
        const d = this.zoek(p, (c) => this.spoor[c] === 0, 120);
        if (d) { p.dir = d; p.plan = []; return; }
      }
    }
    // Jonge kinderen: de vogels worden niet te groot, zodat er genoeg land overblijft.
    if (opLand && p.plan.length === 0 && this.procent(p) < cfg.aiMax) {
      const opties = DIRS.filter((d) => {
        const x = p.x + d[0] * 3, y = p.y + d[1] * 3;
        return x >= 0 && y >= 0 && x < n && y < n && this.eigen[y * n + x] !== p.id && this.vrij(p, p.x + d[0], p.y + d[1], d);
      });
      if (opties.length && Math.random() < 0.85) {
        const d0 = opties[Math.floor(Math.random() * opties.length)];
        const draai = Math.random() < 0.5 ? 1 : -1;
        const d1: Dir = [-d0[1] * draai, d0[0] * draai];
        const a = 2 + Math.floor(Math.random() * cfg.plan), b = 2 + Math.floor(Math.random() * cfg.plan);
        p.plan = [...Array(a).fill(d0), ...Array(b).fill(d1), ...Array(a).fill([-d0[0], -d0[1]])];
      }
    }
    while (p.plan.length) {
      const d = p.plan[0];
      if (this.vrij(p, p.x + d[0], p.y + d[1], d)) { p.dir = d; p.plan.shift(); return; }
      p.plan = [];
    }
    if (!opLand || p.spoor.length > 0) {
      const d = this.zoek(p, (c) => this.eigen[c] === p.id);
      if (d) { p.dir = d; return; }
    }
    // Rondrijden over eigen land
    let kan = DIRS.filter((d) => this.vrij(p, p.x + d[0], p.y + d[1], d) && !terug(d, p.dir));
    if (this.procent(p) >= cfg.aiMax) { // groot genoeg: binnen het eigen land blijven
      const binnen = kan.filter((d) => this.eigen[(p.y + d[1]) * n + p.x + d[0]] === p.id);
      kan = binnen.length ? binnen : DIRS.filter((d) => this.vrij(p, p.x + d[0], p.y + d[1], d) && this.eigen[(p.y + d[1]) * n + p.x + d[0]] === p.id);
    }
    if (p.dir && kan.some((d) => zelfde(d, p.dir)) && Math.random() < 0.7) return;
    if (kan.length) p.dir = kan[Math.floor(Math.random() * kan.length)];
  }
  beweeg(p: Speler) {
    const n = this.n;
    if (p.mens) {
      if (p.wil && !(terug(p.wil, p.dir) && p.spoor.length > 0)) p.dir = p.wil;
      if (!p.dir) return;
    } else this.denk(p);
    const d = p.dir!;
    const nx = p.x + d[0], ny = p.y + d[1];
    if (nx < 0 || ny < 0 || nx >= n || ny >= n) { p.px = p.x; p.py = p.y; if (!p.mens) p.plan = []; return; }
    const i = ny * n + nx, s = this.spoor[i];
    p.px = p.x; p.py = p.y;
    if (s === p.id) {
      if (this.cfg.dodelijk || !p.mens) { this.af(p); return; }
    } else if (s >= 0) {
      const q = this.spelers[s];
      if (!(this.cfg.vriendelijk && (q.mens || p.mens))) this.af(q, p);
    }
    p.x = nx; p.y = ny;
    if (this.eigen[i] === p.id) {
      p.thuis = i;
      if (p.spoor.length) this.vang(p);
    } else if (this.spoor[i] !== p.id) {
      this.spoor[i] = p.id; p.spoor.push(i);
    }
  }
  update(dt: number) {
    this.tijd += dt;
    this.flits = Math.max(0, this.flits - dt);
    for (const p of this.spelers) {
      if (this.klaar) return;
      if (!p.levend) {
        p.wacht -= dt;
        if (p.wacht <= 0 && !p.mens) { const plek = this.vrijePlek(); if (plek) { this.plaats(p, plek[0], plek[1]); this.tel(); } else p.wacht = 2; }
        continue;
      }
      p.acc += dt;
      while (p.acc >= p.stap && p.levend && !this.klaar) { p.acc -= p.stap; this.beweeg(p); }
    }
    const mens = this.spelers[0];
    if (this.procent(mens) >= this.cfg.doel) this.einde(true);
    else if (this.cfg.tijd && this.tijd >= this.cfg.tijd) this.einde(false);
  }
  stap(ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) {
    if (!this.klaar) this.update(dt);
    this.teken(ctx, w, h);
  }
  teken(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const n = this.n, s = this.stoer, top = 48;
    const cel = Math.floor(Math.min(w - 16, h - top - 8) / n);
    const ox = Math.floor((w - cel * n) / 2), oy = top + Math.floor((h - top - cel * n) / 2);
    ctx.fillStyle = s ? "#0f1520" : "#eaf4f8"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = s ? "#18202e" : "#fbf8f2"; ctx.fillRect(ox, oy, cel * n, cel * n);
    // raster
    ctx.strokeStyle = s ? "rgba(255,255,255,.04)" : "rgba(29,36,48,.05)"; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) { ctx.moveTo(ox + i * cel, oy); ctx.lineTo(ox + i * cel, oy + n * cel); ctx.moveTo(ox, oy + i * cel); ctx.lineTo(ox + n * cel, oy + i * cel); }
    ctx.stroke();
    for (let c = 0; c < n * n; c++) {
      const e = this.eigen[c], sp = this.spoor[c];
      if (e < 0 && sp < 0) continue;
      const x = ox + (c % n) * cel, y = oy + Math.floor(c / n) * cel;
      if (e >= 0) { ctx.fillStyle = this.spelers[e].land; ctx.fillRect(x, y, cel, cel); }
      if (sp >= 0) { ctx.fillStyle = this.spelers[sp].spoorKleur; ctx.fillRect(x + cel * 0.2, y + cel * 0.2, cel * 0.6, cel * 0.6); }
    }
    // spelers
    for (const p of this.spelers) {
      if (!p.levend) continue;
      const f = p.dir ? Math.min(1, p.acc / p.stap) : 1;
      const x = ox + (p.px + (p.x - p.px) * f + 0.5) * cel, y = oy + (p.py + (p.y - p.py) * f + 0.5) * cel;
      const r = cel * 0.72;
      if (s) { ctx.shadowColor = p.kleur; ctx.shadowBlur = 14; }
      ctx.fillStyle = p.kleur; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = `${Math.round(r * 1.2)}px system-ui`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(p.icoon, x, y + 1);
    }
    if (this.flits > 0) { ctx.fillStyle = `rgba(224,82,63,${this.flits * 0.4})`; ctx.fillRect(ox, oy, cel * n, cel * n); }
    // bovenbalk
    ctx.textBaseline = "middle"; ctx.textAlign = "left";
    const mens = this.spelers[0], pr = this.procent(mens);
    const bx = 12, bw = Math.min(260, w * 0.45);
    ctx.fillStyle = s ? "#2d3a50" : "#e4ded6"; ctx.beginPath(); ctx.roundRect(bx, 14, bw, 20, 10); ctx.fill();
    ctx.fillStyle = mens.kleur; ctx.beginPath(); ctx.roundRect(bx, 14, Math.max(10, bw * Math.min(1, pr / this.cfg.doel)), 20, 10); ctx.fill();
    ctx.fillStyle = s ? "#e9eef6" : "#1d2430"; ctx.font = "800 15px system-ui";
    ctx.fillText(this.band === "3-5" ? "🙂" : `🙂 ${Math.floor(pr)}% / ${this.cfg.doel}%`, bx + 8, 24);
    let x = bx + bw + 14;
    ctx.font = "700 14px system-ui";
    for (const p of this.spelers.slice(1)) {
      ctx.fillStyle = p.kleur; ctx.fillText(`${p.icoon} ${p.levend ? Math.floor(this.procent(p)) + "%" : "💤"}`, x, 24);
      x += 70;
    }
    if (this.cfg.tijd) {
      const rest = Math.max(0, Math.ceil(this.cfg.tijd - this.tijd));
      ctx.textAlign = "right"; ctx.font = "800 18px system-ui";
      ctx.fillStyle = rest <= 20 ? "#e0523f" : s ? "#e9eef6" : "#1d2430";
      ctx.fillText(`⏱ ${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, "0")}`, w - 12, 24);
    }
    ctx.textBaseline = "alphabetic";
  }
}

function Spel({ band, niveau, taal, onEinde }: { band: AgeLevel; niveau: number; taal: Taal; onEinde: (g: boolean, w: Wereld) => void }) {
  const stoer = isStoer(band);
  const ref = useRef<Wereld | null>(null);
  ref.current ??= new Wereld(cfgVoor(band, niveau), stoer, taal, band, onEinde);
  const w = ref.current;
  if (import.meta.env.DEV) (window as unknown as { nmSpel: Wereld }).nmSpel = w; // voor tests
  const veeg = useRef<{ x: number; y: number } | null>(null);
  const toets: Record<string, Dir> = { ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowUp: [0, -1], d: [1, 0], s: [0, 1], a: [-1, 0], w: [0, -1] };
  useToetsen((k) => { if (toets[k]) w.stuur(toets[k]); });
  const beweeg = (x: number, y: number) => {
    const v = veeg.current;
    if (!v) return;
    const dx = x - v.x, dy = y - v.y;
    if (Math.hypot(dx, dy) < 18) return;
    w.stuur(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
    veeg.current = { x, y };
  };
  return (
    <>
      <SpelDoek className={stoer ? "ac-stoer" : ""} label="Landjepik: veeg of gebruik de pijlen om te sturen."
        stap={(ctx, cw, ch, dt) => w.stap(ctx, cw, ch, dt)}
        onDown={(x, y) => { veeg.current = { x, y }; }} onMove={beweeg} onUp={() => { veeg.current = null; }} />
      <div className="ac-pijlen" role="group" aria-label="Sturen">
        <button className="op secondary" aria-label="Omhoog" onPointerDown={() => w.stuur([0, -1])}>⬆️</button>
        <button className="li secondary" aria-label="Links" onPointerDown={() => w.stuur([-1, 0])}>⬅️</button>
        <button className="ne secondary" aria-label="Omlaag" onPointerDown={() => w.stuur([0, 1])}>⬇️</button>
        <button className="re secondary" aria-label="Rechts" onPointerDown={() => w.stuur([1, 0])}>➡️</button>
      </div>
    </>
  );
}

export default function Landjepik({ memberId, band, lang, onSluit }: { memberId?: string; band: AgeLevel; lang: string; onSluit: () => void }) {
  const taal = taalVan(lang);
  const [niveau, bewaar] = useGameLevel(memberId, "spel-landjepik");
  const [ronde, setRonde] = useState(0);
  const [speelt, setSpeelt] = useState(false);
  const [einde, setEinde] = useState<{ gewonnen: boolean; tekst: string } | null>(null);
  const stoer = isStoer(band);
  const cfg = cfgVoor(band, niveau);
  const regels = [
    "Veeg over het speelveld of gebruik de pijlen om te sturen.",
    "Ga uit je eigen land: je trekt een lijn. Kom terug in je land, dan wordt alles binnen je lijn van jou!",
    cfg.dodelijk
      ? "Pas op: bots niet op je eigen lijn, en laat een vogel je lijn niet raken. Dan ben je af. Raak jij hun lijn, dan zijn zij af!"
      : "Raakt een vogel je lijn? Dan is je lijn weg en begin je weer in je eigen land.",
    `Win door ${cfg.doel}% van het veld te pakken${cfg.tijd ? ` binnen ${Math.round(cfg.tijd / 60 * 10) / 10} minuten` : ""}.`,
  ];
  function klaar(g: boolean, w: Wereld) {
    const pr = w.procent(w.spelers[0]);
    let r: RoundResult;
    if (g) r = (cfg.tijd ? w.tijd < cfg.tijd * 0.6 : true) && w.oeis <= 1 ? "up" : "same";
    else r = pr < cfg.doel / 2 ? "down" : "same";
    bewaar(r);
    setEinde({ gewonnen: g, tekst: g ? `${T.gewonnen[taal]} ${Math.floor(pr)}%` : `${Math.floor(pr)}% / ${cfg.doel}%` });
  }
  if (!speelt) {
    return <StartScherm titel="Landjepik" icoon="🟩" vak="landjepik" band={band} taal={taal} niveau={niveau} stoer={stoer} regels={regels}
      plaatjes={["👆", "🙂", "➰", "🟩"]} voorlezen={T.uitleg} onStart={() => setSpeelt(true)} />;
  }
  return (
    <div className={`ac-speel ${stoer ? "ac-stoer" : ""}`}>
      <Spel key={ronde} band={band} niveau={niveau} taal={taal} onEinde={klaar} />
      {einde && <EindScherm gewonnen={einde.gewonnen} titel={einde.gewonnen ? "🏆" : "💥"} tekst={einde.tekst} taal={taal}
        onNog={() => { setEinde(null); setRonde((r) => r + 1); }} onSluit={onSluit} />}
    </div>
  );
}
