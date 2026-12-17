import { vertaald, ui, uiv } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import { supabase } from "../../../../lib/supabase";
import { isSelfPlay } from "../../../../lib/session";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { useGameLevel, type RoundResult } from "../../../../lib/gameLevel";
import { COMPUTER_SPELERS } from "../spelbasis/shared";
import Figuurtje, { figuurBeeld } from "../../../../huisstijl/Figuurtje";
import { EindScherm, SpelDoek, StartScherm, geluid, isStoer, taalVan, useToetsen, zeg, type Taal, type Tekst } from "./basis";

// Landjepik: een eigen Nestmundo-spel. Je blokje rijdt vrij in alle richtingen; je stuurt met een joystick
// die verschijnt waar je je vinger neerzet. Ga buiten je land: je trekt een lijn. Kom je terug, dan wordt alles
// binnen je lijn van jou. De vogels uit het nest (computerspelers) doen ook mee.
// 3-5: één vriendelijke vogel, niks kan misgaan. 6-7: wordt je lijn geraakt, dan begin je weer thuis.
// 8-12: botsen op je eigen lijn of geraakt worden = af, met meer en slimmere vogels en een klok.

interface BotNiv { react: number; l1: [number, number]; l2: [number, number]; marge: number; jacht: number; maxSpoor: number; kijk: number; slim: number }
const BOTS: BotNiv[] = [
  { react: 0.42, l1: [3, 6], l2: [3, 6], marge: 0.55, jacht: 3, maxSpoor: 22, kijk: 0.5, slim: 0 },
  { react: 0.24, l1: [4, 8], l2: [4, 8], marge: 1, jacht: 5, maxSpoor: 32, kijk: 0.85, slim: 0.3 },
  { react: 0.12, l1: [5, 11], l2: [5, 10], marge: 1.4, jacht: 9, maxSpoor: 44, kijk: 1, slim: 0.7 },
  { react: 0.06, l1: [6, 14], l2: [6, 13], marge: 1.8, jacht: 14, maxSpoor: 56, kijk: 1, slim: 1 },
];

interface Cfg { G: number; ai: number; snel: number; botSnel: number; doel: number; tijd: number; dodelijk: boolean; vriendelijk: boolean; bot: number; jacht: boolean; aiMax: number; zicht: number; ronde: boolean }
// Vanaf 6 jaar kies je zelf: 1, 3 of 5 computerspelers en het niveau. Een ronde duurt 3 minuten;
// wie dan het meeste land heeft, wint (of eerder, als iemand 60% heeft).
export interface Keuze { niv: number; aantal: number }
const AANTALLEN = [1, 3, 5];
const RONDE = 180, WINST = 60;
function cfgVoor(band: AgeLevel, niveau: number, keuze?: Keuze): Cfg {
  const k = niveau - 1;
  if (band !== "3-5" && keuze) {
    const n = keuze.aantal + 1, niv = keuze.niv;
    return {
      G: n <= 2 ? 40 : n <= 4 ? 52 : 62, ai: keuze.aantal, snel: band === "6-7" ? 4.8 : band === "8-9" ? 5.6 : 6.2, botSnel: [4.4, 5.2, 5.8, 6.2][niv],
      // Echte regels: raak je iemands lijn, dan is die af; bots op je eigen lijn = af. Ook de vogels jagen op lijnen.
      doel: WINST, tijd: RONDE, dodelijk: true, vriendelijk: false, bot: niv, jacht: true,
      aiMax: 100, zicht: band === "6-7" ? 14 : band === "8-9" ? 17 : 19, ronde: true,
    };
  }
  const c = cfgBand(band, k);
  return { ...c, ronde: false };
}
function cfgBand(band: AgeLevel, k: number): Omit<Cfg, "ronde"> {
  const niveau = k + 1;
  switch (band) {
    case "3-5": return { G: 30, ai: 1, snel: 3.6, botSnel: 3.1, doel: 22 + k * 3, tijd: 0, dodelijk: false, vriendelijk: true, bot: 0, jacht: false, aiMax: 18, zicht: 12 };
    case "6-7": return { G: 36, ai: niveau >= 4 ? 2 : 1, snel: 4.4, botSnel: 3.9 + k * 0.15, doel: 25 + k * 3, tijd: 0, dodelijk: false, vriendelijk: niveau < 3, bot: niveau < 3 ? 0 : 1, jacht: false, aiMax: 22, zicht: 14 };
    case "8-9": return { G: 44, ai: 2, snel: 5.4, botSnel: 4.9 + k * 0.15, doel: 28 + k * 3, tijd: 150, dodelijk: true, vriendelijk: false, bot: niveau < 4 ? 1 : 2, jacht: niveau >= 4, aiMax: 35, zicht: 17 };
    case "10-12": return { G: 52, ai: 3, snel: 6, botSnel: 5.5 + k * 0.15, doel: 30 + k * 3, tijd: 150, dodelijk: true, vriendelijk: false, bot: niveau < 2 ? 1 : niveau < 4 ? 2 : 3, jacht: niveau >= 2, aiMax: 100, zicht: 19 };
  }
}

const T: Record<string, Tekst> = {
  uitleg: vertaald("spel.landjepik.veeg-om-te-rijden-maak-een-rondje-en-kom"),
  oei: vertaald("spel.landjepik.oei-je-lijn-is-weg"),
  gewonnen: vertaald("spel.landjepik.gewonnen-wat-een-groot-land"),
};

const KLEUREN = ["#2f7cf6", "#9b4dea", "#2fbf71", "#ff7a1a", "#ff5fa2", "#18b6c9"];
// De computerspelers zijn de figuren van Nestmundo: Mila, Teo, Lina, Kiko en Nesto (zie spelbasis/shared.ts).
const NIV_SLEUTELS = ["niveau_makkelijk", "niveau_normaal", "niveau_moeilijk", "niveau_expert"];
const nivNaam = (n: number) => ui(`ui.kind.games.actie.landjepik.${NIV_SLEUTELS[n]}`);
const DRAAI = 9; // hoe snel een blokje draait (radialen per seconde)
const JOY = 55; // straal van de joystick in pixels
const LETTER = 'system-ui, -apple-system, "Segoe UI", sans-serif';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const ri = (a: number, b: number) => Math.floor(rnd(a, b + 1));
const hoekVerschil = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
function licht(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f > 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; } else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

type Punt = [number, number];
interface Speler {
  k: number; naam: string; kleur: string; mens: boolean; snel: number; figuur: HTMLImageElement | null;
  x: number; y: number; hoek: number; doel: number; stil: boolean;
  levend: boolean; wacht: number; pad: number[]; cellen: number; cel: number; thuis: number;
  plan: { punten: Punt[]; i: number } | null; denkT: number; modus: "plan" | "terug" | "paniek" | "jacht";
}
interface Deeltje { x: number; y: number; vx: number; vy: number; l: number; k: string }
interface Zweef { x: number; y: number; t: string; l: number; k: string }

class Wereld {
  G: number; land: Uint8Array; spoor: Uint8Array; spelers: Speler[] = [];
  tijd = 0; klaar = false; oeis = 0; flits = 0; tip = 6;
  cam = { x: 0, y: 0 }; deeltjes: Deeltje[] = []; zweef: Zweef[] = [];
  joy: { bx: number; by: number; nx: number; ny: number } | null = null;
  mini = document.createElement("canvas"); landVersie = 0; miniVersie = -1;
  afstand: Int16Array; vorige: Int32Array; rij: Int32Array;

  constructor(public cfg: Cfg, public stoer: boolean, public taal: Taal, public band: AgeLevel, public onEinde: (g: boolean, w: Wereld) => void) {
    const G = (this.G = cfg.G);
    this.land = new Uint8Array(G * G); this.spoor = new Uint8Array(G * G);
    this.afstand = new Int16Array(G * G); this.vorige = new Int32Array(G * G); this.rij = new Int32Array(G * G);
    const n = cfg.ai + 1, a0 = Math.PI * 0.75;
    for (let i = 0; i < n; i++) {
      const mens = i === 0;
      const p: Speler = {
        k: i + 1, naam: mens ? ui("ui.kind.games.actie.landjepik.jij") : COMPUTER_SPELERS[i - 1].naam, kleur: KLEUREN[i], mens,
        figuur: mens ? null : figuurBeeld(COMPUTER_SPELERS[i - 1].karakter),
        snel: mens ? cfg.snel : cfg.botSnel, x: 0, y: 0, hoek: 0, doel: 0, stil: mens,
        levend: true, wacht: 0, pad: [], cellen: 0, cel: -1, thuis: -1, plan: null, denkT: rnd(0, 0.5), modus: "plan",
      };
      this.spelers.push(p);
      const a = a0 + (i / n) * Math.PI * 2, r = G * 0.3;
      this.plaats(p, G / 2 + Math.cos(a) * r, G / 2 + Math.sin(a) * r);
      p.hoek = p.doel = Math.atan2(G / 2 - p.y, G / 2 - p.x);
    }
    this.cam = { x: this.spelers[0].x, y: this.spelers[0].y };
    this.telLand();
  }

  plaats(p: Speler, cx: number, cy: number) {
    const G = this.G;
    cx = Math.max(4, Math.min(G - 5, Math.round(cx))); cy = Math.max(4, Math.min(G - 5, Math.round(cy)));
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      if (x * x + y * y > 11) continue;
      const c = (cy + y) * G + cx + x;
      if (this.spoor[c]) { const q = this.spelers[this.spoor[c] - 1]; if (q && q !== p) this.af(q, null); }
      // Vriendelijke vogels zetten hun nieuwe nest niet op het land van het kind.
      if (this.cfg.vriendelijk && !p.mens && this.land[c] === 1) continue;
      this.land[c] = p.k;
    }
    p.x = cx + 0.5; p.y = cy + 0.5; p.cel = p.thuis = cy * G + cx; p.pad = []; p.levend = true; p.wacht = 0; p.plan = null; p.modus = "plan";
    this.landVersie++;
  }
  vrijePlek(): Punt {
    const G = this.G; let best: Punt = [G / 2, G / 2], bs = -1;
    for (let t = 0; t < 40; t++) {
      const cx = ri(5, G - 6), cy = ri(5, G - 6); let s = 0;
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const c = (cy + y) * G + cx + x; if (!this.land[c] && !this.spoor[c]) s++; }
      let ver = 99; for (const q of this.spelers) if (q.levend) ver = Math.min(ver, Math.hypot(q.x - cx, q.y - cy));
      s += Math.min(ver, 14) * 3;
      if (s > bs) { bs = s; best = [cx, cy]; }
    }
    return best;
  }
  telLand() {
    const t = new Array(this.spelers.length + 1).fill(0);
    for (let i = 0; i < this.land.length; i++) t[this.land[i]]++;
    this.spelers.forEach((p, i) => (p.cellen = t[i + 1]));
  }
  procent(p: Speler) { return (p.cellen / (this.G * this.G)) * 100; }
  // Op welke plek staat het kind (1 = het meeste land)?
  plek() { const ik = this.spelers[0]; return 1 + this.spelers.filter((q) => q !== ik && q.cellen > ik.cellen).length; }

  // Joystick of toetsen: de richting waarin het blokje van het kind wil rijden.
  stuur(hoek: number) { const m = this.spelers[0]; m.doel = hoek; if (m.stil) { m.stil = false; m.hoek = hoek; } this.tip = Math.min(this.tip, 0.6); }

  vriendelijkTussen(a: Speler, b: Speler) { return this.cfg.vriendelijk && (a.mens || b.mens); }

  af(p: Speler, dader: Speler | null) {
    if (!p.levend) return;
    for (const c of p.pad) if (this.spoor[c] === p.k) this.spoor[c] = 0;
    p.pad = [];
    for (let i = 0; i < 18; i++) { const a = Math.random() * 7, v = rnd(2, 6); this.deeltjes.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, k: p.kleur }); }
    if (p.mens && !this.cfg.dodelijk) {
      // Jonge kinderen: niet af, gewoon terug naar huis.
      this.oeis++; this.flits = 0.6;
      geluid.oei(); zeg(this.taal, T.oei, this.band);
      let t = p.thuis;
      if (t < 0 || this.land[t] !== p.k) { t = -1; for (let i = 0; i < this.land.length; i++) if (this.land[i] === p.k) { t = i; break; } }
      if (t < 0) { const [cx, cy] = this.vrijePlek(); this.plaats(p, cx, cy); }
      else { p.x = (t % this.G) + 0.5; p.y = Math.floor(t / this.G) + 0.5; p.cel = p.thuis = t; }
      p.stil = true; this.landVersie++;
      return;
    }
    p.levend = false; p.wacht = 3;
    for (let i = 0; i < this.land.length; i++) if (this.land[i] === p.k) this.land[i] = 0;
    this.landVersie++;
    if (p.mens && this.cfg.ronde) { this.oeis++; geluid.oei(); return; } // in een ronde: na 3 tellen opnieuw
    if (p.mens) { this.einde(false); return; }
    if (dader?.mens) geluid.ping();
  }
  einde(g: boolean) {
    if (this.klaar) return;
    this.klaar = true;
    if (g) { geluid.feest(); zeg(this.taal, T.gewonnen, this.band); } else geluid.oei();
    setTimeout(() => this.onEinde(g, this), 900);
  }
  // Terug in eigen land: de lijn en alles wat erbinnen ligt wordt van jou.
  verover(p: Speler) {
    const G = this.G, N = G * G, land = this.land, spoor = this.spoor;
    const spaar = (c: number) => this.cfg.vriendelijk && !p.mens && land[c] === 1; // vriendelijke vogels pakken geen land van het kind
    for (const c of p.pad) { spoor[c] = 0; if (!spaar(c)) land[c] = p.k; }
    p.pad = [];
    const bereik = new Uint8Array(N), rij = this.rij; let kop = 0, staart = 0;
    const zaai = (c: number) => { if (!bereik[c] && land[c] !== p.k) { bereik[c] = 1; rij[staart++] = c; } };
    for (let i = 0; i < G; i++) { zaai(i); zaai((G - 1) * G + i); zaai(i * G); zaai(i * G + G - 1); }
    while (kop < staart) { const c = rij[kop++], x = c % G; if (x > 0) zaai(c - 1); if (x < G - 1) zaai(c + 1); if (c >= G) zaai(c - G); if (c < N - G) zaai(c + G); }
    let nieuw = 0; const geraakt = new Set<number>();
    for (let c = 0; c < N; c++) {
      if (bereik[c] || land[c] === p.k || spaar(c)) continue;
      land[c] = p.k; nieuw++;
      if (spoor[c] && spoor[c] !== p.k) geraakt.add(spoor[c] - 1);
    }
    this.landVersie++;
    for (const i of geraakt) { const q = this.spelers[i]; if (!this.vriendelijkTussen(p, q)) this.af(q, p); }
    this.telLand();
    for (const q of this.spelers) if (q !== p && q.levend && q.cellen === 0 && !this.vriendelijkTussen(p, q)) this.af(q, p);
    this.telLand();
    if (nieuw > 0) {
      this.zweef.push({ x: p.x, y: p.y, t: "+" + Math.max(0.1, Math.round((nieuw / N) * 1000) / 10) + "%", l: 1, k: p.kleur });
      if (p.mens) geluid.kassa();
    }
  }
  stapCel(p: Speler, c: number) {
    if (!p.levend) return;
    const s = this.spoor[c];
    if (s) {
      const q = this.spelers[s - 1];
      if (q === p) {
        if (p.pad.lastIndexOf(c) >= p.pad.length - 3) return;
        if (!(p.mens && !this.cfg.dodelijk)) { this.af(p, null); return; } // jonge kinderen mogen over hun eigen lijn
      } else if (!this.vriendelijkTussen(p, q)) this.af(q, p);
    }
    if (this.land[c] === p.k) { p.thuis = c; if (p.pad.length) this.verover(p); }
    else if (this.spoor[c] === 0) { this.spoor[c] = p.k; p.pad.push(c); }
  }
  beweeg(p: Speler, dt: number) {
    if (!p.levend || p.stil) return;
    const G = this.G;
    const d = hoekVerschil(p.hoek, p.doel), m = DRAAI * dt;
    p.hoek += Math.abs(d) < m ? d : Math.sign(d) * m;
    let nx = p.x + Math.cos(p.hoek) * p.snel * dt, ny = p.y + Math.sin(p.hoek) * p.snel * dt;
    // tegen de rand: langs de rand glijden
    if (nx < 0.5 || nx > G - 0.5) { nx = Math.max(0.5, Math.min(G - 0.5, nx)); const s = Math.sin(p.doel) || Math.sin(p.hoek) || 1; p.hoek = s >= 0 ? Math.PI / 2 : -Math.PI / 2; }
    if (ny < 0.5 || ny > G - 0.5) { ny = Math.max(0.5, Math.min(G - 0.5, ny)); const s = Math.cos(p.doel) || Math.cos(p.hoek) || 1; p.hoek = s >= 0 ? 0 : Math.PI; }
    p.x = nx; p.y = ny;
    const cx = Math.floor(nx), cy = Math.floor(ny), ox = p.cel % G, oy = Math.floor(p.cel / G);
    if (cx === ox && cy === oy) return;
    const voor = p.cel;
    if (cx !== ox && cy !== oy) { this.stapCel(p, oy * G + cx); if (!p.levend || p.cel !== voor) return; }
    p.cel = cy * G + cx; this.stapCel(p, p.cel);
  }

  /* ---------- computerspelers ---------- */
  bfs(p: Speler) {
    const G = this.G, N = G * G, afstand = this.afstand, vorige = this.vorige, rij = this.rij;
    afstand.fill(-1); let kop = 0, staart = 0; afstand[p.cel] = 0; vorige[p.cel] = -1; rij[staart++] = p.cel;
    while (kop < staart) {
      const c = rij[kop++], x = c % G, d = afstand[c] + 1;
      const buur = (n: number) => { if (afstand[n] < 0 && this.spoor[n] !== p.k) { afstand[n] = d; vorige[n] = c; rij[staart++] = n; } };
      if (x > 0) buur(c - 1); if (x < G - 1) buur(c + 1); if (c >= G) buur(c - G); if (c < N - G) buur(c + G);
    }
  }
  padNaar(doel: number) { const pad: number[] = []; let c = doel; while (c >= 0 && pad.length < 400) { pad.push(c); c = this.vorige[c]; } return pad.reverse(); }
  stuurNaarCel(p: Speler, c: number) { p.doel = Math.atan2(Math.floor(c / this.G) + 0.5 - p.y, (c % this.G) + 0.5 - p.x); }
  maakPlan(p: Speler) {
    const G = this.G, L = BOTS[this.cfg.bot]; let best: Punt[] | null = null, bs = -1e9;
    // Groot genoeg (jonge kinderen): binnen het eigen land rondrijden, zodat er genoeg over blijft.
    if (this.procent(p) >= this.cfg.aiMax) {
      for (let t = 0; t < 30; t++) { const c = ri(0, G * G - 1); if (this.land[c] === p.k) { p.plan = { punten: [[(c % G) + 0.5, Math.floor(c / G) + 0.5]], i: 0 }; return; } }
    }
    for (let t = 0; t < 10; t++) {
      const a = ri(0, 7) * Math.PI / 4 + (L.slim < 0.5 ? rnd(-0.3, 0.3) : 0), dx = Math.cos(a), dy = Math.sin(a);
      let x = p.x, y = p.y, k = 0;
      while (k < G && x > 1 && y > 1 && x < G - 1 && y < G - 1 && this.land[Math.floor(y) * G + Math.floor(x)] === p.k) { x += dx; y += dy; k++; }
      const l1 = ri(L.l1[0], L.l1[1]), l2 = ri(L.l2[0], L.l2[1]) * (Math.random() < 0.5 ? 1 : -1);
      const A: Punt = [x + dx * l1, y + dy * l1], B: Punt = [A[0] - dy * l2, A[1] + dx * l2], C: Punt = [B[0] - dx * (l1 + 2), B[1] - dy * (l1 + 2)];
      const binnen = (q: Punt) => q[0] > 1.5 && q[1] > 1.5 && q[0] < G - 1.5 && q[1] < G - 1.5;
      if (!binnen(A) || !binnen(B)) continue;
      let s = Math.random() * 4;
      if (L.slim) {
        const x0 = Math.floor(Math.max(0, Math.min(x, A[0], B[0], C[0]))), x1 = Math.floor(Math.min(G - 1, Math.max(x, A[0], B[0], C[0])));
        const y0 = Math.floor(Math.max(0, Math.min(y, A[1], B[1], C[1]))), y1 = Math.floor(Math.min(G - 1, Math.max(y, A[1], B[1], C[1])));
        for (let yy = y0; yy <= y1; yy += 2) for (let xx = x0; xx <= x1; xx += 2) { const v = this.land[yy * G + xx]; if (v !== p.k) s += v ? 2 * L.slim : 1; else s -= 1; }
        for (const q of this.spelers) if (q !== p && q.levend) { const dq = Math.min(Math.hypot(q.x - A[0], q.y - A[1]), Math.hypot(q.x - B[0], q.y - B[1])); if (dq < 8) s -= (8 - dq) * 3 * L.slim; }
      }
      if (s > bs) { bs = s; best = [A, B, C]; }
    }
    p.plan = best ? { punten: best, i: 0 } : null;
  }
  denk(p: Speler) {
    const G = this.G, L = BOTS[this.cfg.bot];
    this.bfs(p);
    let thuis = -1, thuisD = 1e9;
    if (p.pad.length) {
      for (let i = 0; i < G * G; i++) if (this.land[i] === p.k && this.afstand[i] >= 0 && this.afstand[i] < thuisD) { thuisD = this.afstand[i]; thuis = i; }
      if (thuis < 0) { p.modus = "paniek"; return; }
      // gevaar: hoe snel kan een ander bij mijn lijn?
      if (Math.random() < L.kijk) {
        let dichtst = 1e9;
        for (const q of this.spelers) {
          if (q === p || !q.levend || this.vriendelijkTussen(p, q)) continue;
          for (let j = 0; j < p.pad.length; j += 2) { const c = p.pad[j]; dichtst = Math.min(dichtst, Math.abs(q.x - ((c % G) + 0.5)) + Math.abs(q.y - (Math.floor(c / G) + 0.5))); }
        }
        if (dichtst < (thuisD + 2) * L.marge) p.modus = "terug";
      }
      if (p.pad.length > L.maxSpoor) p.modus = "terug";
    }
    // jagen op de lijn van een ander (alleen de slimme vogels voor de oudere kinderen)
    if (this.cfg.jacht && L.jacht && p.modus !== "terug") {
      let doel = -1, dd = 1e9;
      for (const q of this.spelers) {
        if (q === p || !q.levend || !q.pad.length) continue;
        const qThuis = Math.hypot(q.x - ((q.pad[0] % G) + 0.5), q.y - (Math.floor(q.pad[0] / G) + 0.5)) + 1;
        for (const c of q.pad) { const a = this.afstand[c]; if (a >= 0 && a < L.jacht && a < dd && a < qThuis * (1 + L.slim * 0.5) + 2) { dd = a; doel = c; } }
      }
      if (doel >= 0) { const pad = this.padNaar(doel); this.stuurNaarCel(p, pad[Math.min(1, pad.length - 1)]); p.modus = "jacht"; return; }
      if (p.modus === "jacht") p.modus = p.pad.length ? "terug" : "plan";
    }
    if (p.modus === "terug" || p.modus === "paniek") {
      if (!p.pad.length) { p.modus = "plan"; p.plan = null; }
      else if (thuis >= 0) {
        const pad = this.padNaar(thuis); let st = pad[Math.min(1, pad.length - 1)];
        if (pad.length > 2) { const c2 = pad[2]; if (![c2 - 1, c2 + 1, c2 - G, c2 + G].some((n) => this.spoor[n] === p.k)) st = c2; }
        this.stuurNaarCel(p, st); return;
      }
    }
    if (!p.pad.length && (!p.plan || p.plan.i >= p.plan.punten.length)) { this.maakPlan(p); p.modus = "plan"; }
    if (p.plan && p.plan.i < p.plan.punten.length) {
      const [wx, wy] = p.plan.punten[p.plan.i];
      if (Math.hypot(wx - p.x, wy - p.y) < 1) p.plan.i++;
      const q = p.plan.punten[Math.min(p.plan.i, p.plan.punten.length - 1)];
      p.doel = Math.atan2(q[1] - p.y, q[0] - p.x) + (L.slim < 0.5 ? rnd(-0.15, 0.15) : 0);
    } else if (p.pad.length) p.modus = "terug";
  }
  botStap(p: Speler, dt: number) {
    const G = this.G;
    p.denkT -= dt;
    // vlak voor je eigen lijn? meteen opnieuw nadenken
    const vx = p.x + Math.cos(p.hoek) * 1.1, vy = p.y + Math.sin(p.hoek) * 1.1;
    const voor = vx >= 0 && vy >= 0 && vx < G && vy < G ? Math.floor(vy) * G + Math.floor(vx) : -1;
    if (voor >= 0 && voor !== p.cel && this.spoor[voor] === p.k) { p.modus = "terug"; p.denkT = 0; }
    if (p.denkT <= 0) { p.denkT = BOTS[this.cfg.bot].react * rnd(0.7, 1.3); this.denk(p); }
  }

  /* ---------- spelverloop ---------- */
  sim(dt: number) {
    this.tijd += dt;
    for (const p of this.spelers) {
      if (!p.levend) {
        p.wacht -= dt;
        if (p.wacht <= 0 && (!p.mens || this.cfg.ronde)) { const [cx, cy] = this.vrijePlek(); this.plaats(p, cx, cy); p.hoek = p.doel = Math.atan2(this.G / 2 - p.y, this.G / 2 - p.x); this.telLand(); }
        continue;
      }
      if (!p.mens) this.botStap(p, dt);
    }
    for (const p of this.spelers) { this.beweeg(p, dt); if (this.klaar) return; }
    this.telLand();
    if (this.cfg.ronde) {
      if (this.tijd >= this.cfg.tijd || this.spelers.some((p) => this.procent(p) >= this.cfg.doel)) this.einde(this.plek() === 1);
    } else if (this.procent(this.spelers[0]) >= this.cfg.doel) this.einde(true);
    else if (this.cfg.tijd && this.tijd >= this.cfg.tijd) this.einde(false);
  }
  stap(ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) {
    this.flits = Math.max(0, this.flits - dt);
    if (this.tip > 0 && !this.spelers[0].stil) this.tip -= dt;
    if (!this.klaar) { const n = Math.max(1, Math.ceil(dt / (1 / 60))); for (let i = 0; i < n && !this.klaar; i++) this.sim(dt / n); }
    this.teken(ctx, w, h, dt);
  }

  /* ---------- tekenen ---------- */
  tekenMini() {
    const G = this.G, mini = this.mini;
    if (this.miniVersie === this.landVersie && mini.width === G) return;
    this.miniVersie = this.landVersie;
    mini.width = mini.height = G;
    const mg = mini.getContext("2d")!, im = mg.createImageData(G, G), kl = this.spelers.map((p) => rgb(p.kleur));
    for (let i = 0; i < G * G; i++) {
      const v = this.land[i], o = i * 4;
      const [r, g, b] = v ? kl[v - 1] : [236, 243, 252];
      im.data[o] = r; im.data[o + 1] = g; im.data[o + 2] = b; im.data[o + 3] = 255;
    }
    mg.putImageData(im, 0, 0);
  }
  teken(g: CanvasRenderingContext2D, W: number, H: number, dt: number) {
    const G = this.G, land = this.land, ik = this.spelers[0];
    const cs = Math.max(14, Math.min(42, Math.min(W, H) / this.cfg.zicht));
    if (ik.levend) { this.cam.x += (ik.x - this.cam.x) * Math.min(1, dt * 6); this.cam.y += (ik.y - this.cam.y) * Math.min(1, dt * 6); }
    // achtergrond buiten het veld
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#2a4fb8"); bg.addColorStop(1, "#16307a");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const ox = W / 2 - this.cam.x * cs, oy = H / 2 - this.cam.y * cs;
    g.fillStyle = "rgba(255,255,255,.07)";
    for (let y = ((oy % 40) + 40) % 40 - 40; y < H; y += 40) for (let x = ((ox % 40) + 40) % 40 - 40; x < W; x += 40) { g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }
    // veld met witte rand
    g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(ox - 6, oy + 2, G * cs + 12, G * cs + 12);
    g.fillStyle = "#fff"; g.fillRect(ox - 6, oy - 6, G * cs + 12, G * cs + 12);
    const x0 = Math.max(0, Math.floor(-ox / cs)), x1 = Math.min(G - 1, Math.ceil((W - ox) / cs));
    const y0 = Math.max(0, Math.floor(-oy / cs)), y1 = Math.min(G - 1, Math.ceil((H - oy) / cs));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { g.fillStyle = (x + y) & 1 ? "#eef4fc" : "#e5eefa"; g.fillRect(ox + x * cs, oy + y * cs, cs + 0.5, cs + 0.5); }
    // land: verhoogde tegels met een donkere zijkant en een glanzende bovenkant
    const zij = cs * 0.28, kleur = this.spelers.map((p) => p.kleur), donker = this.spelers.map((p) => licht(p.kleur, -0.28)), glans = this.spelers.map((p) => licht(p.kleur, 0.18));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const v = land[y * G + x]; if (!v) continue;
      if (y === G - 1 || land[(y + 1) * G + x] !== v) { g.fillStyle = donker[v - 1]; g.fillRect(ox + x * cs, oy + (y + 1) * cs - zij * 0.2, cs + 0.5, zij); }
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const v = land[y * G + x]; if (!v) continue;
      g.fillStyle = kleur[v - 1]; g.fillRect(ox + x * cs, oy + y * cs - zij * 0.2, cs + 0.5, cs + 0.5);
      if (y === 0 || land[(y - 1) * G + x] !== v) { g.fillStyle = glans[v - 1]; g.fillRect(ox + x * cs, oy + y * cs - zij * 0.2, cs + 0.5, cs * 0.18); }
    }
    // lijnen: halfdoorzichtig met witte streepjes
    g.lineCap = "round"; g.lineJoin = "round";
    for (const p of this.spelers) {
      if (!p.levend || !p.pad.length) continue;
      g.beginPath();
      p.pad.forEach((c, i) => { const px = ox + ((c % G) + 0.5) * cs, py = oy + (Math.floor(c / G) + 0.5) * cs; if (i) g.lineTo(px, py); else g.moveTo(px, py); });
      g.lineTo(ox + p.x * cs, oy + p.y * cs);
      g.strokeStyle = p.kleur; g.globalAlpha = 0.55; g.lineWidth = cs * 0.62; g.stroke(); g.globalAlpha = 1;
      g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = cs * 0.14; g.setLineDash([cs * 0.3, cs * 0.35]); g.stroke(); g.setLineDash([]);
    }
    // blokjes met oogjes die vooruit kijken
    for (const p of this.spelers) {
      if (!p.levend) continue;
      const px = ox + p.x * cs, py = oy + p.y * cs, r = cs * 0.62;
      if (px < -60 || py < -60 || px > W + 60 || py > H + 60) continue;
      g.save(); g.translate(px, py);
      g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.ellipse(0, r * 0.55, r * 0.95, r * 0.45, 0, 0, 7); g.fill();
      g.rotate(p.hoek);
      const gr = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.1); gr.addColorStop(0, licht(p.kleur, 0.45)); gr.addColorStop(1, licht(p.kleur, -0.15));
      g.fillStyle = gr; g.strokeStyle = "#fff"; g.lineWidth = Math.max(2, cs * 0.1);
      g.beginPath(); g.roundRect(-r, -r, r * 2, r * 2, r * 0.45); g.fill(); g.stroke();
      const fig = p.figuur && p.figuur.complete && p.figuur.naturalWidth > 0 ? p.figuur : null;
      if (!fig) for (const s of [-1, 1]) {
        g.fillStyle = "#fff"; g.beginPath(); g.arc(r * 0.3, s * r * 0.36, r * 0.27, 0, 7); g.fill();
        g.fillStyle = "#1d2340"; g.beginPath(); g.arc(r * 0.4, s * r * 0.36, r * 0.13, 0, 7); g.fill();
      }
      else { g.fillStyle = "#fff"; g.beginPath(); g.arc(r * 0.55, 0, r * 0.2, 0, 7); g.fill(); } // stipje: deze kant rijdt hij op
      g.restore();
      // De figuur staat rechtop in zijn blokje (voeten onderaan het blokje), zodat je ziet wie het is.
      const fs = r * 3.2, top = fig ? py + r * 0.75 - fs * 0.94 : py - r;
      if (fig) g.drawImage(fig, px - fs / 2, top, fs, fs);
      const naamY = fig ? top + fs * 0.12 : py - r;
      g.font = `800 ${Math.max(11, cs * 0.48)}px ${LETTER}`; const tw = g.measureText(p.naam).width;
      g.fillStyle = "rgba(16,32,90,.7)"; g.beginPath(); g.roundRect(px - tw / 2 - 6, naamY - cs * 0.95, tw + 12, cs * 0.7, 8); g.fill();
      g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(p.naam, px, naamY - cs * 0.6);
    }
    // deeltjes en zwevende procenten
    this.deeltjes = this.deeltjes.filter((d) => (d.l -= dt * 1.2) > 0);
    for (const d of this.deeltjes) { d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 0.96; d.vy *= 0.96; g.globalAlpha = d.l; g.fillStyle = d.k; g.fillRect(ox + d.x * cs - cs * 0.2, oy + d.y * cs - cs * 0.2, cs * 0.4, cs * 0.4); }
    this.zweef = this.zweef.filter((t) => (t.l -= dt * 0.7) > 0);
    for (const t of this.zweef) {
      g.globalAlpha = Math.min(1, t.l * 2); g.font = `800 ${cs * 0.9}px ${LETTER}`; g.textAlign = "center"; g.lineWidth = 4; g.strokeStyle = "#fff";
      const ty = oy + (t.y - (1 - t.l) * 2.5) * cs - cs; g.strokeText(t.t, ox + t.x * cs, ty); g.fillStyle = t.k; g.fillText(t.t, ox + t.x * cs, ty);
    }
    g.globalAlpha = 1;
    if (this.flits > 0) { g.fillStyle = `rgba(224,82,63,${this.flits * 0.4})`; g.fillRect(0, 0, W, H); }
    // joystick onder de vinger
    const j = this.joy;
    if (j) {
      g.fillStyle = "rgba(16,32,90,.18)"; g.beginPath(); g.arc(j.bx, j.by, JOY, 0, 7); g.fill();
      g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 3; g.stroke();
      g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.arc(j.nx, j.ny, 20, 0, 7); g.fill();
      g.strokeStyle = ik.kleur; g.lineWidth = 4; g.stroke();
    }
    // kaartje rechtsboven
    this.tekenMini();
    const ms = Math.min(130, Math.max(76, Math.min(W, H) * 0.22)), mx = W - ms - 10, my = 10;
    g.fillStyle = "rgba(16,32,90,.55)"; g.fillRect(mx - 4, my - 4, ms + 8, ms + 8);
    g.imageSmoothingEnabled = false; g.drawImage(this.mini, mx, my, ms, ms); g.imageSmoothingEnabled = true;
    // Jezelf: een geel stipje met een donkere rand en een kloppende ring, zodat je jezelf meteen ziet.
    for (const p of this.spelers) {
      if (!p.levend) continue;
      const kx = mx + (p.x / G) * ms, ky = my + (p.y / G) * ms;
      if (!p.mens) { g.fillStyle = "#1d2340"; g.beginPath(); g.arc(kx, ky, 2.5, 0, 7); g.fill(); continue; }
      const klop = (this.tijd * 1.5) % 1;
      g.strokeStyle = `rgba(255,210,63,${1 - klop})`; g.lineWidth = 2; g.beginPath(); g.arc(kx, ky, 5 + klop * 7, 0, 7); g.stroke();
      g.fillStyle = "#ffd23f"; g.strokeStyle = "#1d2340"; g.lineWidth = 2; g.beginPath(); g.arc(kx, ky, 5, 0, 7); g.fill(); g.stroke();
    }
    // ranglijst linksboven
    const kleuter = this.band === "3-5";
    const lijst = [...this.spelers].sort((a, b) => b.cellen - a.cellen);
    const fs = Math.max(12, Math.min(16, H / 32)), rh = fs + 8, bw = Math.min(170, Math.max(120, W * 0.3));
    lijst.forEach((p, i) => {
      const y = 10 + i * (rh + 3), pr = this.procent(p), w = Math.max(rh, bw * Math.min(1, pr / 50 + 0.25));
      g.fillStyle = "rgba(16,32,90,.55)"; g.fillRect(10, y, bw, rh);
      g.fillStyle = p.kleur; g.globalAlpha = p.levend ? 1 : 0.45; g.fillRect(10, y, w, rh); g.globalAlpha = 1;
      g.fillStyle = "#fff"; g.font = `800 ${fs}px ${LETTER}`; g.textAlign = "left"; g.textBaseline = "middle";
      g.save(); g.beginPath(); g.rect(10, y, bw - (kleuter ? 6 : 48), rh); g.clip(); g.fillText(`${i + 1}. ${p.naam}`, 16, y + rh / 2 + 1); g.restore();
      if (!kleuter) { g.textAlign = "right"; g.fillText(`${Math.floor(pr)}%`, 10 + bw - 6, y + rh / 2 + 1); }
    });
    // onderaan: hoe ver ben je met je doel, en de klok
    const pr = this.procent(ik), dw = Math.min(300, W * 0.6), dh = 30, dx = (W - dw) / 2, dy = H - dh - 12;
    g.fillStyle = "rgba(16,32,90,.6)"; g.beginPath(); g.roundRect(dx, dy, dw, dh, dh / 2); g.fill();
    g.fillStyle = ik.kleur; g.beginPath(); g.roundRect(dx + 3, dy + 3, Math.max(dh - 6, (dw - 6) * Math.min(1, pr / this.cfg.doel)), dh - 6, (dh - 6) / 2); g.fill();
    g.fillStyle = "#fff"; g.font = `800 15px ${LETTER}`; g.textAlign = "center"; g.textBaseline = "middle";
    let label = kleuter ? "🎯" : this.cfg.ronde ? `${Math.floor(pr)}%` : `🎯 ${Math.floor(pr)}% / ${this.cfg.doel}%`;
    if (this.cfg.tijd) { const rest = Math.max(0, Math.ceil(this.cfg.tijd - this.tijd)); label += `   ⏱ ${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, "0")}`; }
    g.fillText(label, W / 2, dy + dh / 2 + 1);
    // af in een ronde: groot aftellen tot je terug bent
    if (!ik.levend && !this.klaar) {
      g.font = `800 ${Math.min(W, H) * 0.25}px ${LETTER}`; g.lineWidth = 8; g.strokeStyle = "rgba(16,32,90,.6)"; g.fillStyle = "#fff";
      const t = String(Math.max(1, Math.ceil(ik.wacht))); g.strokeText(t, W / 2, H / 2); g.fillText(t, W / 2, H / 2);
    }
    // uitleg tot het kind gaat sturen
    if (this.tip > 0) {
      g.globalAlpha = Math.min(1, this.tip * 2);
      const tekst = ui("ui.kind.games.actie.landjepik.sleep_om_te_sturen");
      g.font = `800 ${Math.max(14, Math.min(18, W / 30))}px ${LETTER}`; const tw = g.measureText(tekst).width;
      g.fillStyle = "rgba(16,32,90,.8)"; g.beginPath(); g.roundRect(W / 2 - tw / 2 - 14, dy - 48, tw + 28, 36, 14); g.fill();
      g.fillStyle = "#fff"; g.fillText(tekst, W / 2, dy - 30);
      g.globalAlpha = 1;
    }
    g.textBaseline = "alphabetic";
  }
}

function Spel({ band, niveau, keuze, taal, onEinde }: { band: AgeLevel; niveau: number; keuze?: Keuze; taal: Taal; onEinde: (g: boolean, w: Wereld) => void }) {
  const stoer = isStoer(band);
  const ref = useRef<Wereld | null>(null);
  ref.current ??= new Wereld(cfgVoor(band, niveau, keuze), stoer, taal, band, onEinde);
  const w = ref.current;
  if (import.meta.env.DEV) (window as unknown as { nmSpel: Wereld }).nmSpel = w; // voor tests
  // Toetsenbord: pijltjes of WASD, ook schuin (twee tegelijk).
  const toetsen = useRef(new Set<string>());
  const richting = () => {
    const t = toetsen.current, x = (t.has("ArrowRight") || t.has("d") ? 1 : 0) - (t.has("ArrowLeft") || t.has("a") ? 1 : 0);
    const y = (t.has("ArrowDown") || t.has("s") ? 1 : 0) - (t.has("ArrowUp") || t.has("w") ? 1 : 0);
    if (x || y) w.stuur(Math.atan2(y, x));
  };
  const geldig = ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "w", "a", "s", "d"];
  useToetsen((k) => { if (geldig.includes(k)) { toetsen.current.add(k); richting(); } }, (k) => { toetsen.current.delete(k); });
  // Joystick: verschijnt waar de vinger neerkomt, overal op het speelveld.
  const beweeg = (x: number, y: number) => {
    const j = w.joy; if (!j) return;
    const dx = x - j.bx, dy = y - j.by, d = Math.hypot(dx, dy);
    if (d > 10) w.stuur(Math.atan2(dy, dx));
    if (d > JOY) { j.bx = x - (dx / d) * JOY; j.by = y - (dy / d) * JOY; }
    j.nx = x; j.ny = y;
  };
  return (
    <SpelDoek className={`lp-doek ${stoer ? "ac-stoer" : ""}`} label={ui("ui.kind.games.actie.landjepik.landjepik_veeg_of_gebruik_de")}
      stap={(ctx, cw, ch, dt) => w.stap(ctx, cw, ch, dt)}
      onDown={(x, y) => { w.joy = { bx: x, by: y, nx: x, ny: y }; }} onMove={beweeg} onUp={() => { w.joy = null; }} />
  );
}

// Top 10 en de laatste keuze staan alleen op dit toestel (privacy: er gaat niets naar de server).
interface Score { p: number; n: number; a: number; t: number }
const opslag = (memberId: string | undefined, wat: string) => `nestmundo.landjepik.${wat}.${memberId ?? "zelf"}`;
function lees<T>(sleutel: string, anders: T): T { try { return JSON.parse(localStorage.getItem(sleutel) ?? "") as T; } catch { return anders; } }
function bewaarLokaal(sleutel: string, waarde: unknown) { try { localStorage.setItem(sleutel, JSON.stringify(waarde)); } catch { /* vol of geblokkeerd */ } }

const procentTekst = (p: number, taal: string) => p.toLocaleString(taal, { maximumFractionDigits: 1 });

// Ranglijst: Gezin (naam en plaatje), Land en Wereld (alleen bijnaam + vlag). Zonder internet: de lijst op dit toestel.
type Bereik = "gezin" | "land" | "wereld";
interface Rij { plek: number; naam: string | null; avatar: string | null; vogel: number | null; nummer: number | null; land: string | null; score: number; aantal: number; eigen: boolean }
const vlag = (land: string | null) => land && /^[A-Z]{2}$/.test(land) ? String.fromCodePoint(...[...land].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "🌍";
const online = (memberId?: string) => !!memberId && !isSelfPlay() && navigator.onLine;

function Ranglijst({ memberId, lokaal, niv, nieuw, taal, versie }: { memberId?: string; lokaal: Score[]; niv: number; nieuw?: number; taal: string; versie: number }) {
  const [bereik, setBereik] = useState<Bereik>("gezin");
  const [rijen, setRijen] = useState<Rij[] | null>(null);
  const [mag, setMag] = useState(true);
  const kan = online(memberId);
  useEffect(() => {
    if (!kan) return;
    let weg = false;
    setRijen(null);
    supabase.rpc("spel_ranglijst", { p_member_id: memberId, p_spel: "landjepik", p_niveau: niv, p_bereik: bereik })
      .then(({ data, error }) => { if (!weg) setRijen(error ? [] : (data as Rij[])); });
    if (bereik !== "gezin") supabase.from("child_settings").select("ranglijst_openbaar").eq("member_id", memberId!).maybeSingle()
      .then(({ data }) => { if (!weg) setMag(data?.ranglijst_openbaar !== false); });
    return () => { weg = true; };
  }, [kan, memberId, niv, bereik, versie]);
  const kop = <strong>{ui("ui.kind.games.actie.landjepik.top10")} · {nivNaam(niv)}</strong>;
  if (!kan) {
    const lijst = lokaal.filter((x) => x.n === niv);
    return (
      <div className="lp-top">
        {kop}
        {lijst.length === 0 ? <p>{ui("ui.kind.games.actie.landjepik.top10_leeg")}</p> : (
          <ol>{lijst.map((x) => (
            <li key={x.t} className={x.t === nieuw ? "nieuw" : ""}><b>{procentTekst(x.p, taal)}%</b><span className="lp-tegen"><Figuurtje naam="mila" size={22} />×{x.a}</span></li>
          ))}</ol>
        )}
        {memberId && <p className="lp-klein">{ui("ui.kind.games.actie.landjepik.ranglijst_offline")}</p>}
      </div>
    );
  }
  return (
    <div className="lp-top">
      {kop}
      <div className="lp-tabs" role="tablist">
        {(["gezin", "land", "wereld"] as Bereik[]).map((b) => (
          <button key={b} role="tab" aria-selected={bereik === b} className={bereik === b ? "gekozen" : ""} onClick={() => setBereik(b)}>
            {b === "gezin" ? "🏠" : b === "land" ? "🚩" : "🌍"} {ui(`ui.kind.games.actie.landjepik.tab_${b}`)}
          </button>
        ))}
      </div>
      {rijen === null ? <p>…</p> : rijen.length === 0 ? <p>{ui(bereik === "gezin" ? "ui.kind.games.actie.landjepik.top10_leeg" : "ui.kind.games.actie.landjepik.ranglijst_nog_leeg")}</p> : (
        <ol>{rijen.map((r) => (
          <li key={r.plek} className={r.eigen ? "nieuw" : ""}>
            <b>{procentTekst(Number(r.score), taal)}%</b>
            <span>{r.naam !== null ? `${r.avatar ?? ""} ${r.naam}` : `${vlag(r.land)} ${ui(`ui.kind.games.actie.landjepik.vogel_${r.vogel}`)} ${r.nummer}`} · <Figuurtje naam="mila" size={20} />×{r.aantal}</span>
          </li>
        ))}</ol>
      )}
      {bereik !== "gezin" && !mag && <p className="lp-klein">{ui("ui.kind.games.actie.landjepik.ranglijst_uit")}</p>}
    </div>
  );
}

function KeuzeKnoppen({ keuze, zet }: { keuze: Keuze; zet: (k: Keuze) => void }) {
  return (
    <div className="lp-keuze">
      <span className="lp-label">{ui("ui.kind.games.actie.landjepik.computerspelers")}</span>
      <div className="lp-rij">
        {NIV_SLEUTELS.map((_, n) => (
          <button key={n} className={`lp-niv lp-niv-${n} ${keuze.niv === n ? "gekozen" : ""}`} aria-pressed={keuze.niv === n} onClick={() => zet({ ...keuze, niv: n })}>{nivNaam(n)}</button>
        ))}
      </div>
      <div className="lp-rij">
        <span className="lp-label">{ui("ui.kind.games.actie.landjepik.aantal")}</span>
        {AANTALLEN.map((a) => (
          <button key={a} className={`lp-aantal ${keuze.aantal === a ? "gekozen" : ""}`} aria-pressed={keuze.aantal === a} onClick={() => zet({ ...keuze, aantal: a })}>
            <span className="lp-figuren">{COMPUTER_SPELERS.slice(0, a).map((c) => <Figuurtje key={c.karakter} naam={c.karakter} size={30} />)}</span>{a}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Landjepik({ memberId, band, lang, onSluit }: { memberId?: string; band: AgeLevel; lang: string; onSluit: () => void }) {
  const taal = taalVan(lang);
  const [niveau, bewaar] = useGameLevel(memberId, "spel-landjepik");
  const [ronde, setRonde] = useState(0);
  const [speelt, setSpeelt] = useState(false);
  const [einde, setEinde] = useState<{ gewonnen: boolean; titel: string; tekst: string; lijst?: { lokaal: Score[]; nieuw?: number } } | null>(null);
  const stoer = isStoer(band);
  const kiezen = band !== "3-5";
  // Eerste keer: het niveau volgt wat het kind kan (niveau 1-5 → Makkelijk t/m Expert). Daarna de laatste keuze.
  const [gekozen, setGekozen] = useState<Keuze | null>(() => lees<Keuze | null>(opslag(memberId, "keuze"), null));
  const keuze: Keuze = gekozen ?? { niv: niveau <= 2 ? 0 : niveau - 2, aantal: 3 };
  const zet = (k: Keuze) => { setGekozen(k); bewaarLokaal(opslag(memberId, "keuze"), k); };
  const [top, setTop] = useState<Score[]>(() => lees<Score[]>(opslag(memberId, "top10"), []));
  const [versie, setVersie] = useState(0);
  // Scores die nog niet naar de ranglijst konden (geen internet) gaan mee zodra het weer kan.
  async function verstuur(nieuw: Score[]) {
    const sleutel = opslag(memberId, "wacht"), wacht = [...lees<Score[]>(sleutel, []), ...nieuw];
    if (!online(memberId)) { bewaarLokaal(sleutel, wacht.slice(-20)); return; }
    const over: Score[] = [];
    for (const x of wacht) {
      const { error } = await supabase.rpc("bewaar_spel_score", { p_member_id: memberId, p_spel: "landjepik", p_score: x.p, p_niveau: x.n, p_aantal: x.a });
      if (error && !navigator.onLine) over.push(x);
    }
    bewaarLokaal(sleutel, over);
    setVersie((v) => v + 1);
  }
  useEffect(() => { if (lees<Score[]>(opslag(memberId, "wacht"), []).length) verstuur([]); }, [memberId]); // eslint-disable-line react-hooks/exhaustive-deps
  const cfg = cfgVoor(band, niveau, kiezen ? keuze : undefined);
  const regels = cfg.ronde ? [
    ui("ui.kind.games.actie.landjepik.veeg_over_het_speelveld_of"),
    ui("ui.kind.games.actie.landjepik.ga_uit_je_eigen_land"),
    ui("ui.kind.games.actie.landjepik.pas_op_bots_niet_op"),
    ui("ui.kind.games.actie.landjepik.ronde_af"),
    ui("ui.kind.games.actie.landjepik.ronde_winnen"),
  ] : [
    ui("ui.kind.games.actie.landjepik.veeg_over_het_speelveld_of"),
    ui("ui.kind.games.actie.landjepik.ga_uit_je_eigen_land"),
    cfg.dodelijk
      ? ui("ui.kind.games.actie.landjepik.pas_op_bots_niet_op")
      : ui("ui.kind.games.actie.landjepik.raakt_een_vogel_je_lijn"),
    uiv("ui.kind.games.actie.landjepik.win_door_doel_van_het", { doel: cfg.doel, b: cfg.tijd ? ` binnen ${Math.round(cfg.tijd / 60 * 10) / 10} minuten` : "" }),
  ];
  function klaar(g: boolean, w: Wereld) {
    const pr = w.procent(w.spelers[0]);
    if (cfg.ronde) {
      const plek = w.plek(), n = w.spelers.length;
      bewaar(plek === 1 ? "up" : plek === n && n > 2 ? "down" : "same");
      const score: Score = { p: Math.round(pr * 10) / 10, n: keuze.niv, a: keuze.aantal, t: Date.now() };
      const lijst = [...top, score].sort((a, b) => b.p - a.p || b.n - a.n).slice(0, 10);
      const erin = lijst.includes(score);
      setTop(lijst); bewaarLokaal(opslag(memberId, "top10"), lijst);
      if (memberId && !isSelfPlay()) verstuur([score]);
      const extra = erin ? ui(lijst[0] === score && lijst.length > 1 ? "ui.kind.games.actie.landjepik.nieuw_record" : "ui.kind.games.actie.landjepik.nieuw_top10") : "";
      setEinde({
        gewonnen: plek === 1, titel: ["🏆", "🥈", "🥉"][plek - 1] ?? "🎯",
        tekst: `${uiv("ui.kind.games.actie.landjepik.plek", { plek, n, pct: procentTekst(score.p, taal) })}${extra ? " " + extra : ""}`,
        lijst: { lokaal: lijst, nieuw: erin ? score.t : undefined },
      });
      return;
    }
    let r: RoundResult;
    if (g) r = (cfg.tijd ? w.tijd < cfg.tijd * 0.6 : true) && w.oeis <= 1 ? "up" : "same";
    else r = pr < cfg.doel / 2 ? "down" : "same";
    bewaar(r);
    setEinde({ gewonnen: g, titel: g ? "🏆" : "💥", tekst: g ? `${T.gewonnen[taal]} ${Math.floor(pr)}%` : `${Math.floor(pr)}% / ${cfg.doel}%` });
  }
  if (!speelt) {
    return <StartScherm titel={ui("ui.kind.games.actie.landjepik.landjepik")} icoon="🟩" vak="landjepik" band={band} taal={taal} niveau={niveau} stoer={stoer} regels={regels}
      plaatjes={["👆", "🟦", "➰", "🟩"]} voorlezen={T.uitleg} onStart={() => setSpeelt(true)}
      extra={kiezen ? <><KeuzeKnoppen keuze={keuze} zet={zet} /><Ranglijst memberId={memberId} lokaal={top} niv={keuze.niv} taal={taal} versie={versie} /></> : undefined} />;
  }
  return (
    <div className={`ac-speel ${stoer ? "ac-stoer" : ""}`}>
      <Spel key={ronde} band={band} niveau={niveau} keuze={kiezen ? keuze : undefined} taal={taal} onEinde={klaar} />
      {einde && <EindScherm gewonnen={einde.gewonnen} titel={einde.titel} tekst={einde.tekst} extra={einde.lijst && <Ranglijst memberId={memberId} lokaal={einde.lijst.lokaal} niv={keuze.niv} nieuw={einde.lijst.nieuw} taal={taal} versie={versie} />} taal={taal}
        onNog={() => { setEinde(null); setRonde((r) => r + 1); }} onSluit={onSluit} />}
    </div>
  );
}
