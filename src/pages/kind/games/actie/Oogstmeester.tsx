import { vertaald, ui, uiv } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { useGameLevel, type RoundResult } from "../../../../lib/gameLevel";
import { figuurBeeld } from "../../../../huisstijl/Figuurtje";
import { EindScherm, SpelDoek, StartScherm, geluid, isStoer, rondRect, taalVan, useToetsen, zeg, type Taal, type Tekst } from "./basis";

// Oogstmeester: een eigen Nestmundo-spel. Je rijdt met de Kevermaaier over de velden, maait tarwe, wortels en
// pompoenen, en brengt de oogst naar de schuur. Daar verkoop je alles. Met het geld koop je een grotere bak,
// een snellere motor of een bredere maaier.
// 3-5: munten, geen tijd. 6-7: munten tellen tot ongeveer 20 per ritje. 8-9: euro's met centen en een klok.
// 10-12: spaardoel in de portemonnee, diesel kost geld: goed budgetteren.

type Soort = 1 | 2 | 3;
const CEL = 24; // pixels per vakje op het kaartbeeld
const GEWAS: Record<Soort, { naam: string; munt: number; cent: number }> = {
  1: { naam: "tarwe", munt: 1, cent: 10 },
  2: { naam: "wortel", munt: 1, cent: 25 },
  3: { naam: "pompoen", munt: 2, cent: 50 },
};
type Upgrade = "bak" | "motor" | "maaier";
const UPG: { id: Upgrade; icoon: string; naam: string }[] = [
  { id: "bak", icoon: "🧺", naam: ui("ui.kind.games.actie.oogstmeester.grotere_bak") },
  { id: "motor", icoon: "⚡", naam: ui("ui.kind.games.actie.oogstmeester.snellere_motor") },
  { id: "maaier", icoon: "🌾", naam: ui("ui.kind.games.actie.oogstmeester.bredere_maaier") },
];

interface Cfg { bw: number; bh: number; euro: boolean; doel: number; spaar: boolean; tijd: number; diesel: boolean; kosten: number[]; groei: number; bak: number }
function cfgVoor(band: AgeLevel, n: number): Cfg {
  const k = n - 1;
  switch (band) {
    case "3-5": return { bw: 22, bh: 16, euro: false, doel: 40 + k * 10, spaar: false, tijd: 0, diesel: false, kosten: [3, 5, 8, 12], groei: 15, bak: 20 };
    case "6-7": return { bw: 28, bh: 20, euro: false, doel: 80 + k * 20, spaar: false, tijd: 0, diesel: false, kosten: [10, 15, 20, 25], groei: 20, bak: 25 };
    case "8-9": return { bw: 34, bh: 24, euro: true, doel: 3000 + k * 700, spaar: false, tijd: 240, diesel: false, kosten: [250, 450, 700, 1000], groei: 25, bak: 25 };
    case "10-12": return { bw: 38, bh: 28, euro: true, doel: 4000 + k * 900, spaar: true, tijd: 180, diesel: true, kosten: [300, 550, 850, 1200], groei: 25, bak: 25 };
  }
}
export const bedrag = (euro: boolean, n: number) => (euro ? `€ ${(n / 100).toFixed(2).replace(".", ",")}` : `🪙 ${n}`);

const T: Record<string, Tekst> = {
  uitleg: vertaald("spel.oogstmeester.tik-waar-de-maaier-heen-moet-maai-alles"),
  vol: vertaald("spel.oogstmeester.vol-naar-de-schuur"),
  gewonnen: vertaald("spel.oogstmeester.hoera-jij-bent-de-oogstmeester"),
};

class Wereld {
  soort: Uint8Array; klaar: Uint8Array; teruggroei: { i: number; t: number }[] = [];
  kaart: HTMLCanvasElement; kctx: CanvasRenderingContext2D;
  schuur = { x: 1, y: 0, w: 4, h: 4 };
  x: number; y: number; hoek = 0; snelheid = 0; doel: { x: number; y: number } | null = null;
  toets = { li: false, re: false, op: false, ne: false };
  lading = 0; ladingWaarde = 0; geld = 0; verdiend = 0; uitgegeven = 0;
  niveaus: Record<Upgrade, number> = { bak: 0, motor: 0, maaier: 0 };
  diesel = 100; tijd = 0; klaarVlag = false; volGezegd = false;
  zwaai = 0; berichten: { tekst: string; x: number; y: number; t: number; kleur: string }[] = [];
  deeltjes: { x: number; y: number; vx: number; vy: number; t: number; kleur: string }[] = [];
  cam = { x: 0, y: 0 };

  constructor(public cfg: Cfg, public stoer: boolean, public taal: Taal, public band: AgeLevel,
    public onWijzig: () => void, public onEinde: (g: boolean, w: Wereld) => void) {
    const { bw, bh } = cfg;
    this.soort = new Uint8Array(bw * bh); this.klaar = new Uint8Array(bw * bh);
    this.schuur.y = Math.floor(bh / 2) - 2;
    // Velden in blokken, met zandpaden ertussen. Elk blok één gewas.
    for (let y = 1; y < bh - 1; y++) for (let x = 1; x < bw - 1; x++) {
      if (x <= this.schuur.x + this.schuur.w + 1) continue;
      if (x % 7 === 0 || y % 6 === 0) continue;
      const blok = Math.floor(x / 7) * 31 + Math.floor(y / 6) * 17;
      const s = (blok % 5 === 0 ? 3 : blok % 2 === 0 ? 2 : 1) as Soort;
      this.soort[y * bw + x] = s; this.klaar[y * bw + x] = 1;
    }
    this.x = this.schuur.x + this.schuur.w + 1; this.y = this.schuur.y + this.schuur.h / 2;
    this.kaart = document.createElement("canvas");
    this.kaart.width = bw * CEL * 2; this.kaart.height = bh * CEL * 2; // dubbele resolutie: scherp op tablets
    this.kctx = this.kaart.getContext("2d")!;
    this.kctx.scale(2, 2);
    this.tekenKaart();
  }
  get bak() { return this.cfg.bak + this.niveaus.bak * 15; }
  get maxSnel() { return 2.8 + this.niveaus.motor * 0.7; }
  get maaier() { return 1.4 + this.niveaus.maaier * 0.6; }
  prijs(u: Upgrade) { const n = this.niveaus[u]; return n >= this.cfg.kosten.length ? null : this.cfg.kosten[n]; }
  koop(u: Upgrade) {
    const p = this.prijs(u);
    if (p === null || this.geld < p || this.klaarVlag) return;
    this.geld -= p; this.uitgegeven += p; this.niveaus[u]++;
    geluid.ping(); this.bericht(`${UPG.find((x) => x.id === u)!.icoon} +1`, "#2aa876");
    this.onWijzig();
  }
  bericht(tekst: string, kleur: string) { this.berichten.push({ tekst, x: this.x, y: this.y - 1, t: 0, kleur }); }

  tekenKaart() {
    const c = this.kctx, { bw, bh } = this.cfg;
    c.fillStyle = this.stoer ? "#4f6b3a" : "#8cc26b"; c.fillRect(0, 0, bw * CEL, bh * CEL);
    for (let i = 0; i < bw * bh; i++) this.tekenCel(i);
    // schuur
    const s = this.schuur;
    c.fillStyle = "#d9c3a0"; c.fillRect((s.x - 0.5) * CEL, (s.y - 0.5) * CEL, (s.w + 1) * CEL, (s.h + 1) * CEL);
    c.fillStyle = this.stoer ? "#8f2d25" : "#c8443b";
    c.fillRect(s.x * CEL, s.y * CEL, s.w * CEL, s.h * CEL);
    c.fillStyle = this.stoer ? "#5e1e19" : "#9e3029";
    c.fillRect(s.x * CEL, (s.y + s.h / 2 - 0.15) * CEL, s.w * CEL, 0.3 * CEL);
    c.strokeStyle = "#fff"; c.lineWidth = 3; c.strokeRect(s.x * CEL + 2, s.y * CEL + 2, s.w * CEL - 4, s.h * CEL - 4);
    c.font = `${CEL * 1.4}px system-ui`; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(this.cfg.euro ? "💶" : "🪙", (s.x + s.w / 2) * CEL, (s.y + s.h / 2) * CEL);
  }
  tekenCel(i: number) {
    const c = this.kctx, bw = this.cfg.bw, x = (i % bw) * CEL, y = Math.floor(i / bw) * CEL, s = this.soort[i];
    if (!s) {
      const gx = i % bw, gy = Math.floor(i / bw);
      if (gx > this.schuur.x + this.schuur.w + 1 && (gx % 7 === 0 || gy % 6 === 0) && gx > 0 && gy > 0 && gx < bw - 1 && gy < this.cfg.bh - 1) {
        c.fillStyle = this.stoer ? "#8a7254" : "#d8bf91"; c.fillRect(x, y, CEL, CEL);
      }
      return;
    }
    c.fillStyle = this.stoer ? "#5b4330" : "#8a5d3b"; c.fillRect(x, y, CEL, CEL);
    c.fillStyle = "rgba(0,0,0,.12)"; c.fillRect(x, y + CEL / 2, CEL, 2);
    if (!this.klaar[i]) {
      c.fillStyle = "#c9a66b";
      for (let k = 0; k < 4; k++) c.fillRect(x + 3 + k * 5, y + 6 + (k % 2) * 8, 2, 4);
      return;
    }
    if (s === 1) {
      c.fillStyle = this.stoer ? "#d9a82e" : "#f2c94c"; c.fillRect(x + 1, y + 1, CEL - 2, CEL - 2);
      c.strokeStyle = this.stoer ? "#a8801d" : "#d6a92e"; c.lineWidth = 2;
      for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(x + 4 + k * 5, y + CEL - 3); c.lineTo(x + 6 + k * 5, y + 3); c.stroke(); }
    } else if (s === 2) {
      for (let k = 0; k < 2; k++) {
        const cx = x + 7 + k * 10, cy = y + 8 + k * 6;
        c.fillStyle = "#e8742a"; c.beginPath(); c.arc(cx, cy + 3, 3.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#4caf50"; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx - 4, cy - 6); c.lineTo(cx + 4, cy - 6); c.fill();
      }
    } else {
      c.fillStyle = "#3f8f3a"; c.fillRect(x + 2, y + 2, 6, 4);
      c.fillStyle = "#f08a24"; c.beginPath(); c.ellipse(x + CEL / 2, y + CEL / 2 + 1, 9, 7.5, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#c96b12"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + CEL / 2, y + 6); c.lineTo(x + CEL / 2, y + CEL - 4); c.stroke();
    }
  }

  stap(ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) {
    if (!this.klaarVlag) this.update(dt);
    this.teken(ctx, w, h);
  }
  update(dt: number) {
    const { bw, bh } = this.cfg;
    this.tijd += dt; this.zwaai += dt;
    // Sturen: naar de plek waar je tikt, of met de pijltjes.
    let gas = 0;
    if (this.toets.li) this.hoek -= dt * 3;
    if (this.toets.re) this.hoek += dt * 3;
    if (this.toets.op) gas = 1;
    if (this.toets.ne) gas = -0.5;
    if (this.doel && !this.toets.op && !this.toets.ne) {
      const dx = this.doel.x - this.x, dy = this.doel.y - this.y, d = Math.hypot(dx, dy);
      if (d < 0.35) this.doel = null;
      else {
        let verschil = Math.atan2(dy, dx) - this.hoek;
        while (verschil > Math.PI) verschil -= Math.PI * 2;
        while (verschil < -Math.PI) verschil += Math.PI * 2;
        this.hoek += Math.max(-1, Math.min(1, verschil * 4)) * dt * 3.5;
        gas = Math.max(0.25, 1 - Math.abs(verschil) / 1.6) * Math.min(1, d / 1.2 + 0.3);
      }
    }
    let max = this.maxSnel;
    if (this.cfg.diesel && this.diesel <= 0) max *= 0.35;
    this.snelheid += (gas * max - this.snelheid) * Math.min(1, dt * 5);
    this.x = Math.max(0.6, Math.min(bw - 0.6, this.x + Math.cos(this.hoek) * this.snelheid * dt));
    this.y = Math.max(0.6, Math.min(bh - 0.6, this.y + Math.sin(this.hoek) * this.snelheid * dt));
    if (this.cfg.diesel && Math.abs(this.snelheid) > 0.2) this.diesel = Math.max(0, this.diesel - dt * 2.4);

    // Maaien
    if (Math.abs(this.snelheid) > 0.1) {
      const fx = this.x + Math.cos(this.hoek) * 0.85, fy = this.y + Math.sin(this.hoek) * 0.85;
      const px = -Math.sin(this.hoek), py = Math.cos(this.hoek);
      const half = this.maaier / 2;
      for (let o = -half; o <= half + 0.001; o += 0.3) {
        const cx = Math.floor(fx + px * o), cy = Math.floor(fy + py * o);
        if (cx < 0 || cy < 0 || cx >= bw || cy >= bh) continue;
        const i = cy * bw + cx, s = this.soort[i] as Soort;
        if (!s || !this.klaar[i]) continue;
        if (this.lading >= this.bak) {
          if (!this.volGezegd) { this.volGezegd = true; this.bericht(`${T.vol[this.taal]} 🏠`, "#e0523f"); zeg(this.taal, T.vol, this.band); geluid.oei(); }
          break;
        }
        this.klaar[i] = 0; this.tekenCel(i);
        this.teruggroei.push({ i, t: this.tijd + this.cfg.groei });
        this.lading++; this.ladingWaarde += this.cfg.euro ? GEWAS[s].cent : GEWAS[s].munt;
        if (Math.random() < 0.5) this.deeltjes.push({ x: cx + 0.5, y: cy + 0.5, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, t: 0, kleur: s === 1 ? "#f2c94c" : "#f08a24" });
        if (this.lading % 2 === 0) geluid.tik();
      }
    }
    // Teruggroeien
    while (this.teruggroei.length && this.teruggroei[0].t <= this.tijd) {
      const { i } = this.teruggroei.shift()!;
      this.klaar[i] = 1; this.tekenCel(i);
    }
    // Schuur: verkopen en tanken
    const s = this.schuur;
    if (this.x > s.x - 0.3 && this.x < s.x + s.w + 0.3 && this.y > s.y - 0.3 && this.y < s.y + s.h + 0.3) {
      if (this.lading > 0) {
        this.geld += this.ladingWaarde; this.verdiend += this.ladingWaarde;
        this.bericht(`+ ${bedrag(this.cfg.euro, this.ladingWaarde)}`, "#2aa876");
        this.lading = 0; this.ladingWaarde = 0; this.volGezegd = false;
        geluid.kassa(); this.onWijzig();
      }
      if (this.cfg.diesel && this.diesel < 99.5) {
        const nodig = Math.ceil(100 - this.diesel); // 1 cent per liter
        const kan = Math.min(nodig, this.geld);
        if (kan > 0) {
          this.geld -= kan; this.uitgegeven += kan; this.diesel = Math.min(100, this.diesel + kan);
          this.bericht(`⛽ − ${bedrag(true, kan)}`, "#e07f12"); this.onWijzig();
        }
      }
    }
    for (const b of this.berichten) b.t += dt;
    this.berichten = this.berichten.filter((b) => b.t < 1.4);
    for (const d of this.deeltjes) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    this.deeltjes = this.deeltjes.filter((d) => d.t < 0.5);

    // Doel gehaald? Of is de tijd op?
    const stand = this.cfg.spaar ? this.geld : this.verdiend;
    if (stand >= this.cfg.doel) { this.klaarVlag = true; geluid.feest(); zeg(this.taal, T.gewonnen, this.band); setTimeout(() => this.onEinde(true, this), 600); }
    else if (this.cfg.tijd && this.tijd >= this.cfg.tijd) { this.klaarVlag = true; geluid.oei(); setTimeout(() => this.onEinde(false, this), 300); }
  }
  naarWereld(sx: number, sy: number, w: number, h: number) {
    const z = this.zoom(w, h);
    return { x: this.cam.x + (sx - w / 2) / z, y: this.cam.y + (sy - h / 2) / z };
  }
  zoom(w: number, h: number) { return Math.max(Math.min(w / 13, h / 9), 26); }

  teken(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const z = this.zoom(w, h), { bw, bh } = this.cfg;
    // camera volgt de maaier, maar blijft binnen de kaart
    const halfW = w / 2 / z, halfH = h / 2 / z;
    const cx = bw <= halfW * 2 ? bw / 2 : Math.max(halfW, Math.min(bw - halfW, this.x));
    const cy = bh <= halfH * 2 ? bh / 2 : Math.max(halfH, Math.min(bh - halfH, this.y));
    this.cam.x += (cx - this.cam.x) * 0.15; this.cam.y += (cy - this.cam.y) * 0.15;
    if (this.tijd < 0.1) { this.cam.x = cx; this.cam.y = cy; }
    ctx.fillStyle = this.stoer ? "#2c3b22" : "#6fa552"; ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2); ctx.scale(z, z); ctx.translate(-this.cam.x, -this.cam.y);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.kaart, 0, 0, bw, bh);

    // Tikdoel
    if (this.doel) {
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 0.08;
      ctx.beginPath(); ctx.arc(this.doel.x, this.doel.y, 0.35 + Math.sin(this.zwaai * 6) * 0.05, 0, Math.PI * 2); ctx.stroke();
    }
    for (const d of this.deeltjes) { ctx.fillStyle = d.kleur; ctx.fillRect(d.x - 0.08, d.y - 0.08, 0.16, 0.16); }
    this.maaierTekenen(ctx);
    // Teo zit in de cabine (rechtop, zodat je hem altijd goed ziet)
    const teo = figuurBeeld("teo");
    if (teo.complete && teo.naturalWidth > 0) {
      const cx = this.x + Math.cos(this.hoek) * 0.3, cy = this.y + Math.sin(this.hoek) * 0.3;
      ctx.drawImage(teo, cx - 0.55, cy - 0.95, 1.1, 1.1);
    }
    // Pijl naar de schuur als de bak vol is
    if (this.lading >= this.bak) {
      const sx = this.schuur.x + this.schuur.w / 2, sy = this.schuur.y + this.schuur.h / 2;
      const a = Math.atan2(sy - this.y, sx - this.x), r = 1.5 + Math.sin(this.zwaai * 5) * 0.15;
      ctx.save(); ctx.translate(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r); ctx.rotate(a);
      ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#e0523f"; ctx.lineWidth = 0.08;
      ctx.beginPath(); ctx.moveTo(0.45, 0); ctx.lineTo(-0.25, -0.35); ctx.lineTo(-0.1, 0); ctx.lineTo(-0.25, 0.35); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.textAlign = "center"; ctx.font = "800 0.6px system-ui, sans-serif";
    for (const b of this.berichten) {
      ctx.globalAlpha = Math.max(0, 1 - b.t / 1.4);
      ctx.lineWidth = 0.12; ctx.strokeStyle = "#ffffff"; ctx.strokeText(b.tekst, b.x, b.y - b.t * 0.9);
      ctx.fillStyle = b.kleur; ctx.fillText(b.tekst, b.x, b.y - b.t * 0.9);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    this.hud(ctx, w);
  }
  maaierTekenen(ctx: CanvasRenderingContext2D) {
    const s = this.stoer;
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.hoek);
    // schaduw
    ctx.fillStyle = "rgba(0,0,0,.2)"; rondRect(ctx, -0.75, -0.5, 1.5, 1.08, 0.3); ctx.fill();
    // wielen
    ctx.fillStyle = "#1d2430";
    for (const [wx, wy] of [[-0.45, -0.55], [-0.45, 0.4], [0.35, -0.52], [0.35, 0.38]]) { rondRect(ctx, wx, wy, 0.36, 0.16, 0.05); ctx.fill(); }
    // maaibalk met draaiende haspel
    const half = this.maaier / 2;
    ctx.fillStyle = s ? "#ff8a1f" : "#f2c94c"; rondRect(ctx, 0.62, -half, 0.34, half * 2, 0.08); ctx.fill();
    ctx.strokeStyle = s ? "#1d2430" : "#b3261e"; ctx.lineWidth = 0.05;
    const fase = (this.zwaai * Math.max(1, Math.abs(this.snelheid)) * 3) % 0.3;
    for (let o = -half + fase; o < half; o += 0.3) { ctx.beginPath(); ctx.moveTo(0.66, o); ctx.lineTo(0.92, o + 0.12); ctx.stroke(); }
    // lijf: een kever
    ctx.fillStyle = s ? "#262c38" : "#e0523f";
    ctx.beginPath(); ctx.ellipse(-0.05, 0, 0.72, 0.5, 0, 0, Math.PI * 2); ctx.fill();
    if (s) {
      ctx.fillStyle = "#ff8a1f";
      ctx.beginPath(); ctx.moveTo(-0.7, -0.08); ctx.lineTo(0.35, -0.08); ctx.lineTo(0.2, -0.2); ctx.lineTo(-0.55, -0.2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-0.7, 0.08); ctx.lineTo(0.35, 0.08); ctx.lineTo(0.2, 0.2); ctx.lineTo(-0.55, 0.2); ctx.fill();
    } else {
      ctx.fillStyle = "#1d2430";
      for (const [dx, dy] of [[-0.35, -0.25], [-0.35, 0.25], [0.05, -0.3], [0.05, 0.3], [-0.6, 0]]) { ctx.beginPath(); ctx.arc(dx, dy, 0.09, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = "#1d2430"; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(-0.75, 0); ctx.lineTo(0.2, 0); ctx.stroke();
    }
    // bak achterop, vult zich
    const vol = Math.min(1, this.lading / this.bak);
    ctx.fillStyle = s ? "#11151d" : "#6b3f22"; rondRect(ctx, -0.62, -0.28, 0.42, 0.56, 0.08); ctx.fill();
    ctx.fillStyle = vol >= 1 ? "#ff5a3c" : "#f2c94c"; rondRect(ctx, -0.6, -0.26 + 0.52 * (1 - vol), 0.38, 0.52 * vol, 0.06); ctx.fill();
    // cabine met ogen
    ctx.fillStyle = s ? "#4fc3ff" : "#bfe6f5"; rondRect(ctx, 0.12, -0.3, 0.36, 0.6, 0.12); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0.5, -0.17, 0.1, 0, Math.PI * 2); ctx.arc(0.5, 0.17, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1d2430";
    ctx.beginPath(); ctx.arc(0.53, -0.17, 0.05, 0, Math.PI * 2); ctx.arc(0.53, 0.17, 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  hud(ctx: CanvasRenderingContext2D, w: number) {
    const s = this.stoer, kleuter = this.band === "3-5";
    const paneel = s ? "rgba(15,21,32,.85)" : "rgba(255,255,255,.9)", tekst = s ? "#e9eef6" : "#1d2430";
    ctx.fillStyle = paneel; rondRect(ctx, 10, 10, Math.min(w - 20, 420), 62, 16); ctx.fill();
    ctx.fillStyle = tekst; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.font = "800 20px system-ui, sans-serif";
    ctx.fillText(bedrag(this.cfg.euro, this.geld), 22, 32);
    // Bak
    ctx.font = "16px system-ui"; ctx.fillText("🧺", 22, 58);
    const bx = 46, bwid = 110;
    ctx.fillStyle = s ? "#2d3a50" : "#eee6da"; rondRect(ctx, bx, 50, bwid, 14, 7); ctx.fill();
    ctx.fillStyle = this.lading >= this.bak ? "#e0523f" : "#f2b01e"; rondRect(ctx, bx, 50, bwid * Math.min(1, this.lading / this.bak), 14, 7); ctx.fill();
    if (!kleuter) { ctx.fillStyle = tekst; ctx.font = "13px system-ui"; ctx.fillText(`${this.lading}/${this.bak}`, bx + bwid + 6, 58); }
    // Doel
    const stand = this.cfg.spaar ? this.geld : this.verdiend;
    const dx = 200;
    ctx.fillStyle = tekst; ctx.font = "700 15px system-ui";
    ctx.fillText(kleuter ? "🏆" : w < 600 ? `🏆 ${bedrag(this.cfg.euro, this.cfg.doel)}` : `🏆 ${this.cfg.spaar ? ui("ui.kind.games.actie.oogstmeester.sparen") : ui("ui.kind.games.actie.oogstmeester.verdienen")}: ${bedrag(this.cfg.euro, this.cfg.doel)}`, dx, 30);
    ctx.fillStyle = s ? "#2d3a50" : "#eee6da"; rondRect(ctx, dx, 50, 150, 14, 7); ctx.fill();
    ctx.fillStyle = s ? "#36e0a0" : "#2aa876"; rondRect(ctx, dx, 50, 150 * Math.min(1, Math.max(0, stand / this.cfg.doel)), 14, 7); ctx.fill();
    // Klok en diesel rechtsboven
    // Op een smal scherm (telefoon) staan klok en diesel onder de bovenbalk, anders rechtsboven.
    const smal = w < 600, rx = smal ? 140 : w;
    let ry = smal ? 98 : 30;
    ctx.textAlign = "right";
    if (this.cfg.tijd || this.cfg.diesel) { ctx.fillStyle = paneel; rondRect(ctx, rx - 130, ry - 20, 120, this.cfg.diesel ? 62 : 40, 16); ctx.fill(); }
    if (this.cfg.tijd) {
      const rest = Math.max(0, Math.ceil(this.cfg.tijd - this.tijd));
      ctx.fillStyle = rest <= 20 ? "#e0523f" : tekst; ctx.font = "800 20px system-ui";
      ctx.fillText(`⏱ ${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, "0")}`, rx - 22, ry); ry += 28;
    }
    if (this.cfg.diesel) {
      ctx.font = "15px system-ui"; ctx.fillStyle = tekst; ctx.textAlign = "left"; ctx.fillText("⛽", rx - 120, ry);
      ctx.fillStyle = s ? "#2d3a50" : "#eee6da"; rondRect(ctx, rx - 96, ry - 7, 76, 14, 7); ctx.fill();
      ctx.fillStyle = this.diesel < 20 ? "#e0523f" : "#ffcf3d"; rondRect(ctx, rx - 96, ry - 7, 76 * this.diesel / 100, 14, 7); ctx.fill();
    }
    ctx.textBaseline = "alphabetic";
  }
}

function Spel({ band, niveau, taal, onEinde }: { band: AgeLevel; niveau: number; taal: Taal; onEinde: (g: boolean, w: Wereld) => void }) {
  const stoer = isStoer(band);
  const [, verf] = useState(0);
  const ref = useRef<Wereld | null>(null);
  ref.current ??= new Wereld(cfgVoor(band, niveau), stoer, taal, band, () => verf((n) => n + 1), onEinde);
  const w = ref.current;
  if (import.meta.env.DEV) (window as unknown as { nmSpel: Wereld }).nmSpel = w; // voor tests
  const knop = useRef(false);
  const toetsen: Record<string, keyof Wereld["toets"]> = { ArrowLeft: "li", ArrowRight: "re", ArrowUp: "op", ArrowDown: "ne", a: "li", d: "re", w: "op", s: "ne" };
  useToetsen((k) => { if (toetsen[k]) { w.toets[toetsen[k]] = true; w.doel = null; } }, (k) => { if (toetsen[k]) w.toets[toetsen[k]] = false; });
  useEffect(() => () => { knop.current = false; }, []);
  return (
    <>
      <SpelDoek className={stoer ? "ac-stoer" : ""} label={ui("ui.kind.games.actie.oogstmeester.oogstmeester_tik_waar_de_maaier")}
        stap={(ctx, cw, ch, dt) => w.stap(ctx, cw, ch, dt)}
        onDown={(x, y, cw, ch) => { knop.current = true; w.doel = w.naarWereld(x, y, cw, ch); }}
        onMove={(x, y, cw, ch) => { if (knop.current) w.doel = w.naarWereld(x, y, cw, ch); }}
        onUp={() => { knop.current = false; }} />
      <div className="ac-balk" role="group" aria-label={ui("ui.kind.games.actie.oogstmeester.winkel")}>
        {UPG.map((u) => {
          const p = w.prijs(u.id);
          const kan = p !== null && w.geld >= p;
          return (
            <button key={u.id} className={`ac-winkel ${kan ? "kan" : ""}`} disabled={!kan} onClick={() => w.koop(u.id)}
              aria-label={`${u.naam}${p !== null ? `, kost ${bedrag(w.cfg.euro, p)}` : ", maximaal"}`}>
              <b>{u.icoon}</b>
              {band !== "3-5" && <span>{u.naam}</span>}
              <span>{p === null ? "MAX" : bedrag(w.cfg.euro, p)}</span>
              <span className="lvl">{"●".repeat(w.niveaus[u.id])}{"○".repeat(4 - w.niveaus[u.id])}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

export default function Oogstmeester({ memberId, band, lang, onSluit }: { memberId?: string; band: AgeLevel; lang: string; onSluit: () => void }) {
  const taal = taalVan(lang);
  const [niveau, bewaar] = useGameLevel(memberId, "spel-oogst");
  const [ronde, setRonde] = useState(0);
  const [speelt, setSpeelt] = useState(false);
  const [einde, setEinde] = useState<{ gewonnen: boolean; tekst: string } | null>(null);
  const stoer = isStoer(band);
  const cfg = cfgVoor(band, niveau);
  const regels = [
    ui("ui.kind.games.actie.oogstmeester.tik_of_sleep_op_het"),
    ui("ui.kind.games.actie.oogstmeester.rijd_door_de_tarwe_wortels"),
    ui("ui.kind.games.actie.oogstmeester.is_de_bak_vol_rijd"),
    ui("ui.kind.games.actie.oogstmeester.koop_in_de_winkel_een"),
    cfg.spaar
      ? uiv("ui.kind.games.actie.oogstmeester.spaar_a_in_b_minuten", { a: bedrag(true, cfg.doel), b: cfg.tijd / 60 })
      : cfg.tijd ? uiv("ui.kind.games.actie.oogstmeester.verdien_a_in_b_minuten", { a: bedrag(true, cfg.doel), b: cfg.tijd / 60 }) : uiv("ui.kind.games.actie.oogstmeester.verdien_a", { a: bedrag(false, cfg.doel) }),
  ];
  function klaar(g: boolean, w: Wereld) {
    let r: RoundResult = "same";
    if (g) r = !cfg.tijd || w.tijd < cfg.tijd * 0.75 ? "up" : "same";
    else r = (cfg.spaar ? w.geld : w.verdiend) < cfg.doel * 0.6 ? "down" : "same";
    bewaar(r);
    const tekst = g
      ? `${T.gewonnen[taal]} ${cfg.spaar ? uiv("ui.kind.games.actie.oogstmeester.gespaard_a_uitgegeven_b", { a: bedrag(true, w.geld), b: bedrag(true, w.uitgegeven) }) : `${bedrag(cfg.euro, w.verdiend)}`}`
      : uiv("ui.kind.games.actie.oogstmeester.de_tijd_is_op_a", { a: cfg.spaar ? uiv("ui.kind.games.actie.oogstmeester.gespaard_a_van_b", { a: bedrag(true, w.geld), b: bedrag(true, cfg.doel) }) : uiv("ui.kind.games.actie.oogstmeester.verdiend_a_van_b", { a: bedrag(true, w.verdiend), b: bedrag(true, cfg.doel) }) });
    setEinde({ gewonnen: g, tekst });
  }
  if (!speelt) {
    return <StartScherm titel={ui("ui.kind.games.actie.oogstmeester.oogstmeester")} icoon="🚜" vak="oogst" band={band} taal={taal} niveau={niveau} stoer={stoer} regels={regels}
      plaatjes={["👆", "🐞", "🌾", "🏠", "🪙"]} voorlezen={T.uitleg} onStart={() => setSpeelt(true)} />;
  }
  return (
    <div className={`ac-speel ${stoer ? "ac-stoer" : ""}`}>
      <Spel key={ronde} band={band} niveau={niveau} taal={taal} onEinde={klaar} />
      {einde && <EindScherm gewonnen={einde.gewonnen} titel={einde.gewonnen ? "🏆" : "⏱"} tekst={einde.tekst} taal={taal}
        onNog={() => { setEinde(null); setRonde((r) => r + 1); }} onSluit={onSluit} />}
    </div>
  );
}
