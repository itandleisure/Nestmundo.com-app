import { vertaald, ui, uiv } from "../../../../lib/taalpakket";
import { useRef, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { useGameLevel, type RoundResult } from "../../../../lib/gameLevel";
import { figuurBeeld } from "../../../../huisstijl/Figuurtje";
import { EindScherm, SpelDoek, StartScherm, geluid, isStoer, rondRect, taalVan, useToetsen, willekeurig, zeg, type Taal, type Tekst } from "./basis";

// Hup Pakkie! Een eigen Nestmundo-behendigheidsspel: Pakkie (een sappakje met een gezichtje) springt met een salto
// van meubel naar meubel. Land je in het midden, dan blijft Pakkie staan. Land je op het randje, dan kiept hij om.
// 3-7 jaar: een meter gaat vanzelf op en neer, tik als hij in het groen staat. 8-12 jaar: houd ingedrukt om kracht
// op te bouwen en laat los; smallere meubels en (vanaf een hoger niveau) meubels die op en neer bewegen.

const VY = 9, G = 20, VXMAX = 8.9, STAP = 1 / 120;
const PB = 0.56, PH = 0.86; // breedte en hoogte van Pakkie (in meubel-eenheden)

interface Plank { x: number; w: number; top: number; soort: number; beweegt: boolean; fase: number; vast: boolean }
interface Bericht { tekst: string; x: number; y: number; t: number; kleur: string }

interface Cfg { doel: number; tol: number; breed: number; gat: [number, number]; auto: boolean; meterSnel: number; hint: boolean; beweeg: boolean; levens: number }
function cfgVoor(band: AgeLevel, n: number): Cfg {
  const k = n - 1;
  switch (band) {
    case "3-5": return { doel: 6 + k, tol: 1, breed: 2.7 - k * 0.1, gat: [0.8, 1.6], auto: true, meterSnel: 1.4 + k * 0.1, hint: true, beweeg: false, levens: 0 };
    case "6-7": return { doel: 8 + k, tol: 0.85 - k * 0.03, breed: 2.2 - k * 0.1, gat: [1, 2.2], auto: true, meterSnel: 1.9 + k * 0.15, hint: true, beweeg: false, levens: 5 };
    case "8-9": return { doel: 10 + k * 2, tol: 0.72 - k * 0.03, breed: 1.8 - k * 0.08, gat: [1.2, 2.8], auto: false, meterSnel: 1, hint: n <= 2, beweeg: n >= 4, levens: 3 };
    case "10-12": return { doel: 12 + k * 2, tol: 0.62 - k * 0.03, breed: 1.55 - k * 0.07, gat: [1.4, 3.2], auto: false, meterSnel: 1.15, hint: false, beweeg: n >= 2, levens: 3 };
  }
}

const T: Record<string, Tekst> = {
  uitleg: vertaald("spel.huppakkie.tik-als-de-meter-in-het-groen-staat-dan"),
  perfect: vertaald("spel.huppakkie.perfect"),
  goed: vertaald("spel.huppakkie.goed-zo"),
  oei: vertaald("spel.huppakkie.oei"),
  gewonnen: vertaald("spel.huppakkie.pakkie-is-er-knap-gesprongen"),
};
const tt = (taal: Taal, k: string) => T[k][taal];

function topVan(p: Plank, tijd: number) {
  return p.beweegt && !p.vast ? p.top + Math.sin(tijd * 1.6 + p.fase) * 0.7 : p.top;
}
// Hoe lang is Pakkie in de lucht als hij dy hoger (of lager) landt?
function luchtTijd(dy: number) {
  const d = VY * VY - 2 * G * dy;
  return d < 0 ? null : (VY + Math.sqrt(d)) / G;
}

class Wereld {
  planken: Plank[] = [];
  hier = 0;
  fase: "staan" | "laden" | "vliegen" | "kiepen" | "vallen" | "klaar" = "staan";
  x = 0; y = 0; vx = 0; vy = 0; hoek = 0; t = 0; tLand = 1; doelPlank: number | null = null; kiepKant = 1;
  laad = 0; laadOp = true; meterFase = 0; tijd = 0; acc = 0; cam = 0; squash = 0; wacht = 0;
  gehaald = 0; fouten = 0; perfect = 0; levens: number;
  juich = 0; // Mila en Teo aan de zijlijn springen even op na een goede sprong
  berichten: Bericht[] = [];
  lucht: { x: number; w: number; h: number; ramen: boolean[] }[] = [];
  constructor(public cfg: Cfg, public stoer: boolean, public taal: Taal, public band: AgeLevel, public onEinde: (g: boolean, w: Wereld) => void) {
    this.levens = cfg.levens;
    this.planken.push({ x: -0.8, w: 2.6, top: 1.4, soort: 0, beweegt: false, fase: 0, vast: true });
    for (let i = 0; i < cfg.doel + 2; i++) this.nieuwePlank();
    this.zetOp(0);
    for (let i = 0; i < 40; i++) {
      const h = willekeurig(2.5, 7.5);
      this.lucht.push({ x: i * 2.2 + willekeurig(-0.4, 0.4), w: willekeurig(1.4, 2.1), h, ramen: Array.from({ length: 24 }, () => Math.random() < 0.35) });
    }
  }
  nieuwePlank() {
    const v = this.planken[this.planken.length - 1];
    const w = Math.max(0.9, this.cfg.breed * willekeurig(0.85, 1.15));
    let top = v.top + willekeurig(-1.2, 1.2);
    top = Math.min(3.4, Math.max(0.8, Math.min(top, v.top + 1.3)));
    const gat = willekeurig(...this.cfg.gat);
    this.planken.push({ x: v.x + v.w + gat, w, top, soort: Math.floor(Math.random() * 4), beweegt: this.cfg.beweeg && Math.random() < 0.6, fase: Math.random() * 6, vast: false });
  }
  zetOp(i: number) {
    const p = this.planken[i];
    p.vast = true;
    this.hier = i; this.x = p.x + p.w / 2; this.y = p.top; this.hoek = 0; this.vx = 0; this.vy = 0;
    this.fase = "staan"; this.laad = 0; this.laadOp = true;
  }
  // Welke kracht (0-1) brengt Pakkie van hier naar het midden van de volgende plank? Voor het groene stukje op de meter.
  groen(): [number, number] | null {
    const a = this.planken[this.hier], b = this.planken[this.hier + 1];
    if (!b) return null;
    const t = luchtTijd(topVan(b, this.tijd) - a.top);
    if (!t) return null;
    const marge = (b.w / 2) * this.cfg.tol * 0.75;
    const mid = b.x + b.w / 2 - this.x;
    return [(mid - marge) / (VXMAX * t), (mid + marge) / (VXMAX * t)];
  }
  // Voorspel waar Pakkie landt, zodat de salto precies rond is bij de landing.
  voorspel(): { t: number; plank: number | null } {
    let x = this.x, y = this.y, vy = this.vy, t = 0, tijd = this.tijd;
    while (t < 4) {
      const py = y;
      x += this.vx * STAP; vy -= G * STAP; y += vy * STAP; t += STAP; tijd += STAP;
      if (vy < 0) {
        for (let i = this.hier; i < Math.min(this.planken.length, this.hier + 4); i++) {
          const p = this.planken[i], top = topVan(p, tijd);
          if (py >= top && y <= top && x >= p.x && x <= p.x + p.w) return { t, plank: i };
        }
      }
      if (y <= 0) return { t, plank: null };
    }
    return { t, plank: null };
  }
  spring() {
    if (this.fase !== "staan" && this.fase !== "laden") return;
    const p = Math.max(0.06, Math.min(1, this.laad));
    this.vx = p * VXMAX; this.vy = VY; this.t = 0; this.fase = "vliegen";
    const v = this.voorspel();
    this.tLand = v.t; this.doelPlank = v.plank;
    geluid.hup();
  }
  neer() {
    if (this.fase === "staan") {
      if (this.cfg.auto) this.spring();
      else { this.fase = "laden"; this.laad = 0; this.laadOp = true; }
    }
  }
  los() { if (this.fase === "laden") this.spring(); }
  bericht(tekst: string, kleur: string) { this.berichten.push({ tekst, x: this.x, y: this.y + 1.3, t: 0, kleur }); }
  mis() {
    this.fouten++;
    geluid.oei();
    this.bericht(tt(this.taal, "oei"), "#e0523f");
    if (this.cfg.levens > 0) this.levens--;
    this.fase = "vallen"; this.wacht = 1;
  }
  vast(dt: number) {
    this.tijd += dt;
    if (this.fase === "laden") {
      this.laad += (this.laadOp ? 1 : -1) * dt / this.cfg.meterSnel;
      if (this.laad >= 1) { this.laad = 1; this.laadOp = false; }
      if (this.laad <= 0) { this.laad = 0; this.laadOp = true; }
    } else if (this.fase === "staan" && this.cfg.auto) {
      this.meterFase += dt * this.cfg.meterSnel;
      this.laad = 0.5 - 0.5 * Math.cos(this.meterFase);
    } else if (this.fase === "vliegen") {
      const py = this.y;
      this.x += this.vx * dt; this.vy -= G * dt; this.y += this.vy * dt; this.t += dt;
      const f = Math.min(1, this.t / this.tLand);
      this.hoek = this.doelPlank !== null ? Math.PI * 2 * (0.5 - 0.5 * Math.cos(Math.PI * f)) : this.hoek + dt * 9;
      if (this.vy < 0 && !this.kiepVal) {
        for (let i = this.hier; i < Math.min(this.planken.length, this.hier + 4); i++) {
          const p = this.planken[i], top = topVan(p, this.tijd);
          if (py >= top && this.y <= top && this.x >= p.x && this.x <= p.x + p.w) { this.land(i, top); return; }
        }
      }
      // Tegen de zijkant van een meubel: terugstuiteren en vallen.
      for (let i = this.hier + 1; i < Math.min(this.planken.length, this.hier + 4); i++) {
        const p = this.planken[i];
        if (this.vx > 0 && this.x + PB / 2 >= p.x && this.x < p.x && this.y < topVan(p, this.tijd) - 0.05) { this.vx = -1.2; }
      }
      if (this.y <= 0) { this.y = 0; this.vy = 0; this.vx = 0; this.kiepVal = false; this.mis(); }
    } else if (this.fase === "kiepen") {
      this.t += dt;
      this.hoek += this.kiepKant * dt * 5;
      this.x += this.kiepKant * dt * 1.2;
      if (this.t > 0.35) { this.fase = "vliegen"; this.vx = this.kiepKant * 1.5; this.vy = 0; this.doelPlank = null; this.t = 0; this.kiepVal = true; }
    } else if (this.fase === "vallen") {
      this.wacht -= dt;
      if (this.wacht <= 0) {
        if (this.cfg.levens > 0 && this.levens <= 0) { this.fase = "klaar"; this.onEinde(false, this); }
        else this.zetOp(this.hier);
      }
    }
    if (this.squash > 0) this.squash = Math.max(0, this.squash - dt * 4);
    if (this.juich > 0) this.juich = Math.max(0, this.juich - dt);
  }
  kiepVal = false;
  land(i: number, top: number) {
    const p = this.planken[i];
    const off = (this.x - (p.x + p.w / 2)) / (p.w / 2);
    this.y = top;
    if (Math.abs(off) > this.cfg.tol) {
      // Op het randje: Pakkie kiept om en valt eraf.
      p.vast = true;
      this.fase = "kiepen"; this.t = 0; this.kiepKant = off > 0 ? 1 : -1; this.hoek = 0;
      geluid.plof();
      return;
    }
    p.vast = true;
    this.hoek = 0; this.squash = 1;
    const nieuw = i - this.hier;
    if (nieuw > 0) {
      this.gehaald += nieuw; this.juich = 1.2;
      if (Math.abs(off) < 0.2) { this.perfect++; this.bericht(`⭐ ${tt(this.taal, "perfect")}`, "#f2b01e"); geluid.ping(); }
      else { this.bericht(tt(this.taal, "goed"), "#2aa876"); geluid.plof(); }
    } else geluid.plof();
    this.zetOp(i);
    while (this.planken.length < this.hier + 5) this.nieuwePlank();
    if (this.gehaald >= this.cfg.doel) {
      this.fase = "klaar";
      geluid.feest();
      zeg(this.taal, T.gewonnen, this.band);
      setTimeout(() => this.onEinde(true, this), 700);
    }
  }
  stap(ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) {
    this.acc += dt;
    while (this.acc >= STAP) { this.vast(STAP); this.acc -= STAP; }
    for (const b of this.berichten) b.t += dt;
    this.berichten = this.berichten.filter((b) => b.t < 1.2);
    this.teken(ctx, w, h);
  }
  teken(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const u = Math.min(h / 7.5, w / 9.5);
    const grond = h - u * 0.7;
    const doelCam = this.planken[this.hier].x - 1.2;
    this.cam += (doelCam - this.cam) * 0.06;
    if (Math.abs(doelCam - this.cam) > 30) this.cam = doelCam;
    const sx = (x: number) => (x - this.cam) * u;
    const sy = (y: number) => grond - y * u;
    const s = this.stoer;

    // Achtergrond
    const g = ctx.createLinearGradient(0, 0, 0, h);
    if (s) { g.addColorStop(0, "#0d1220"); g.addColorStop(1, "#23305a"); } else { g.addColorStop(0, "#fdf6ec"); g.addColorStop(1, "#f1e2cc"); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const par = this.cam * 0.35;
    for (const b of this.lucht) {
      const bx = (b.x - par % 88) * u * 0.6;
      const x = ((bx % (88 * u * 0.6)) + 88 * u * 0.6) % (88 * u * 0.6) - u * 2;
      if (x > w + u || x < -u * 2) continue;
      if (s) {
        ctx.fillStyle = "#18213a";
        const bh = b.h * u * 0.55;
        ctx.fillRect(x, grond - bh, b.w * u * 0.6, bh);
        ctx.fillStyle = "#ffd76a";
        b.ramen.forEach((aan, k) => { if (aan) ctx.fillRect(x + 4 + (k % 3) * (b.w * u * 0.18), grond - bh + 8 + Math.floor(k / 3) * u * 0.32, 5, 7); });
      } else {
        // Ramen en schilderijtjes in de keuken
        if (b.ramen[0]) {
          ctx.fillStyle = "#cfe8f3"; rondRect(ctx, x, grond - u * 5.6, u * 1.3, u * 1.5, 8); ctx.fill();
          ctx.strokeStyle = "#e6d3b8"; ctx.lineWidth = 5; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x + u * 0.65, grond - u * 5.6); ctx.lineTo(x + u * 0.65, grond - u * 4.1); ctx.stroke();
        } else if (b.ramen[1]) {
          ctx.fillStyle = ["#f4b9a5", "#b9d7a8", "#a8c7e6"][Math.floor(b.h) % 3];
          rondRect(ctx, x, grond - u * 4.9, u * 0.8, u * 0.6, 4); ctx.fill();
        }
      }
    }
    // Vloer
    ctx.fillStyle = s ? "#0a0e18" : "#c99a6b";
    ctx.fillRect(0, grond, w, h - grond);
    ctx.fillStyle = s ? "#36e0a0" : "#b3855a";
    ctx.fillRect(0, grond, w, s ? 3 : 6);

    // Meubels
    for (let i = Math.max(0, this.hier - 2); i < this.planken.length; i++) {
      const p = this.planken[i];
      const x = sx(p.x), bw = p.w * u;
      if (x > w || x + bw < 0) continue;
      const top = topVan(p, this.tijd), y = sy(top);
      this.meubel(ctx, p, x, y, bw, grond, u, i === this.hier + 1 && this.cfg.hint && (this.fase === "staan" || this.fase === "laden"));
    }

    // Pakkie
    const px = sx(this.x), py = sy(this.y);
    ctx.save();
    ctx.translate(px, py - (PH * u) / 2);
    ctx.rotate(this.hoek);
    const sq = this.squash * 0.18;
    if (this.fase === "laden") ctx.scale(1 + this.laad * 0.12, 1 - this.laad * 0.15);
    else ctx.scale(1 + sq, 1 - sq);
    this.pakkie(ctx, u);
    ctx.restore();

    // Mila en Teo aan de zijlijn (linksonder, op de vloer, waar Pakkie al geweest is): ze juichen als Pakkie goed landt
    [["mila", 0], ["teo", 1]].forEach(([k, i]) => {
      const img = figuurBeeld(k as "mila" | "teo");
      if (!img.complete || !img.naturalWidth) return;
      const fs = u * (i ? 1.45 : 1.7), sprong = this.juich > 0 ? Math.abs(Math.sin((this.juich + Number(i) * 0.2) * 9)) * u * 0.35 : 0;
      ctx.drawImage(img, u * (i ? 2.3 : 1.05) - fs / 2, grond + u * 0.55 - fs * 0.94 - sprong, fs, fs);
    });

    // Krachtmeter
    if (this.fase === "staan" || this.fase === "laden") {
      const mx = 16, my = h * 0.18, mh = h * 0.5, mw = 22;
      ctx.fillStyle = s ? "#1d2636" : "#ffffff"; rondRect(ctx, mx - 4, my - 4, mw + 8, mh + 8, 14); ctx.fill();
      const gr = this.cfg.hint ? this.groen() : null;
      if (gr) {
        const a = Math.max(0, Math.min(1, gr[0])), b = Math.max(0, Math.min(1, gr[1]));
        ctx.fillStyle = "#3ccf86"; ctx.fillRect(mx, my + mh * (1 - b), mw, Math.max(4, mh * (b - a)));
      }
      ctx.fillStyle = s ? "#ff4fa3" : "#e0703a";
      const ly = my + mh * (1 - this.laad);
      rondRect(ctx, mx - 6, ly - 5, mw + 12, 10, 5); ctx.fill();
      ctx.strokeStyle = s ? "#3a465c" : "#d9cdbb"; ctx.lineWidth = 2; rondRect(ctx, mx, my, mw, mh, 8); ctx.stroke();
    }

    // Berichten
    ctx.textAlign = "center"; ctx.font = `800 ${Math.round(u * 0.42)}px system-ui, sans-serif`;
    for (const b of this.berichten) {
      ctx.globalAlpha = Math.max(0, 1 - b.t / 1.2);
      ctx.fillStyle = b.kleur;
      ctx.fillText(b.tekst, sx(b.x), sy(b.y + b.t * 0.8));
    }
    ctx.globalAlpha = 1;

    // Bovenbalk: voortgang, levens, sterren
    ctx.textAlign = "left"; ctx.font = `700 ${Math.round(Math.max(16, u * 0.3))}px system-ui, sans-serif`;
    ctx.fillStyle = s ? "#e9eef6" : "#1d2430";
    if (this.band === "3-5") {
      for (let i = 0; i < this.cfg.doel; i++) {
        ctx.beginPath(); ctx.arc(w / 2 - (this.cfg.doel - 1) * 13 + i * 26, 22, 9, 0, Math.PI * 2);
        ctx.fillStyle = i < this.gehaald ? "#3ccf86" : s ? "#2d3a50" : "#e4ded6"; ctx.fill();
      }
    } else {
      ctx.fillText(`🏁 ${Math.min(this.gehaald, this.cfg.doel)} / ${this.cfg.doel}`, 60, 30);
      if (this.cfg.levens > 0) ctx.fillText("❤️".repeat(Math.max(0, this.levens)), 60, 58);
    }
    ctx.textAlign = "right";
    ctx.fillText(`⭐ ${this.perfect}`, w - 14, 30);
  }
  meubel(ctx: CanvasRenderingContext2D, p: Plank, x: number, y: number, bw: number, grond: number, u: number, licht: boolean) {
    const s = this.stoer;
    if (s) {
      // Stoer: kratten en containers met neonrand
      ctx.fillStyle = ["#2b3550", "#3b2b50", "#203f45", "#45302a"][p.soort];
      ctx.fillRect(x, y, bw, grond - y);
      ctx.strokeStyle = "rgba(255,255,255,.08)"; ctx.lineWidth = 2;
      for (let yy = y + u * 0.5; yy < grond; yy += u * 0.5) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + bw, yy); ctx.stroke(); }
      ctx.fillStyle = ["#36e0a0", "#ff4fa3", "#4fc3ff", "#ffcf3d"][p.soort];
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
      ctx.fillRect(x, y - 4, bw, 6);
      ctx.shadowBlur = 0;
      if (p.beweegt && !p.vast) { ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.fillRect(x + bw / 2 - 2, y + 6, 4, u * 0.3); }
    } else {
      const hout = ["#b5743f", "#7fb069", "#e07f12", "#14899a"][p.soort];
      ctx.fillStyle = hout;
      if (p.soort === 0) { // tafel
        rondRect(ctx, x, y, bw, u * 0.25, 6); ctx.fill();
        ctx.fillRect(x + u * 0.12, y, u * 0.15, grond - y); ctx.fillRect(x + bw - u * 0.27, y, u * 0.15, grond - y);
      } else if (p.soort === 1) { // kruk
        rondRect(ctx, x, y, bw, u * 0.3, 14); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + bw * 0.25, y); ctx.lineTo(x + bw * 0.12, grond); ctx.lineTo(x + bw * 0.22, grond); ctx.lineTo(x + bw * 0.4, y);
        ctx.moveTo(x + bw * 0.75, y); ctx.lineTo(x + bw * 0.88, grond); ctx.lineTo(x + bw * 0.78, grond); ctx.lineTo(x + bw * 0.6, y); ctx.fill();
      } else if (p.soort === 2) { // kast
        rondRect(ctx, x, y, bw, grond - y, 6); ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,.18)"; ctx.lineWidth = 2;
        ctx.strokeRect(x + 6, y + 8, bw / 2 - 9, grond - y - 14); ctx.strokeRect(x + bw / 2 + 3, y + 8, bw / 2 - 9, grond - y - 14);
        ctx.fillStyle = "#fff"; ctx.fillRect(x + bw / 2 - 8, y + (grond - y) / 2, 4, 10); ctx.fillRect(x + bw / 2 + 4, y + (grond - y) / 2, 4, 10);
      } else { // stapel boeken
        const kleuren = ["#d0517a", "#14899a", "#7a4ea3", "#e07f12", "#7fb069"];
        let yy = grond, k = 0;
        while (yy > y + 1) {
          const bh = Math.min(u * 0.32, yy - y);
          ctx.fillStyle = kleuren[(k + Math.floor(p.x)) % kleuren.length];
          const insp = (k % 2) * 4;
          rondRect(ctx, x + insp, yy - bh, bw - insp * 2, bh - 1, 4); ctx.fill();
          yy -= bh; k++;
        }
      }
      if (p.beweegt && !p.vast) { ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(x + bw / 2 - 2, y + 4, 4, 10); }
    }
    if (licht) { // doelplek in het midden
      ctx.fillStyle = s ? "rgba(54,224,160,.55)" : "rgba(42,168,118,.45)";
      ctx.beginPath(); ctx.ellipse(x + bw / 2, y - 2, bw * 0.5 * this.cfg.tol * 0.75, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  pakkie(ctx: CanvasRenderingContext2D, u: number) {
    const bw = PB * u, bh = PH * u, s = this.stoer;
    // rietje
    ctx.strokeStyle = s ? "#ff4fa3" : "#e0523f"; ctx.lineWidth = Math.max(3, u * 0.05); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(bw * 0.18, -bh / 2 - bh * 0.1); ctx.lineTo(bw * 0.28, -bh / 2 - bh * 0.42); ctx.lineTo(bw * 0.45, -bh / 2 - bh * 0.46); ctx.stroke();
    // dakje
    ctx.fillStyle = s ? "#2b3550" : "#f3efe7";
    ctx.beginPath(); ctx.moveTo(-bw / 2, -bh / 2 + 2); ctx.lineTo(0, -bh / 2 - bh * 0.16); ctx.lineTo(bw / 2, -bh / 2 + 2); ctx.closePath(); ctx.fill();
    // lijf
    ctx.fillStyle = s ? "#1f2738" : "#ffffff";
    rondRect(ctx, -bw / 2, -bh / 2, bw, bh, u * 0.08); ctx.fill();
    ctx.strokeStyle = s ? "#36e0a0" : "#e4ded6"; ctx.lineWidth = 2; ctx.stroke();
    // etiket
    ctx.fillStyle = s ? "#36e0a0" : "#7fb069";
    ctx.fillRect(-bw / 2, bh * 0.08, bw, bh * 0.3);
    ctx.fillStyle = s ? "#1f2738" : "#e07f12";
    ctx.beginPath(); ctx.arc(0, bh * 0.23, bh * 0.09, 0, Math.PI * 2); ctx.fill();
    // gezicht
    const oy = -bh * 0.16;
    if (s) { // zonnebril
      ctx.fillStyle = "#0b0f18";
      rondRect(ctx, -bw * 0.38, oy - bh * 0.07, bw * 0.34, bh * 0.13, 5); ctx.fill();
      rondRect(ctx, bw * 0.04, oy - bh * 0.07, bw * 0.34, bh * 0.13, 5); ctx.fill();
      ctx.fillRect(-bw * 0.05, oy - bh * 0.04, bw * 0.1, 3);
      ctx.fillStyle = "rgba(79,195,255,.6)"; ctx.fillRect(-bw * 0.33, oy - bh * 0.05, bw * 0.08, 3); ctx.fillRect(bw * 0.09, oy - bh * 0.05, bw * 0.08, 3);
    } else {
      ctx.fillStyle = "#1d2430";
      ctx.beginPath(); ctx.arc(-bw * 0.17, oy, bh * 0.045, 0, Math.PI * 2); ctx.arc(bw * 0.17, oy, bh * 0.045, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f4a3a3";
      ctx.beginPath(); ctx.arc(-bw * 0.3, oy + bh * 0.08, bh * 0.04, 0, Math.PI * 2); ctx.arc(bw * 0.3, oy + bh * 0.08, bh * 0.04, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = s ? "#e9eef6" : "#1d2430"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, oy + bh * 0.05, bh * 0.07, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
}

function Spel({ band, niveau, taal, onEinde }: { band: AgeLevel; niveau: number; taal: Taal; onEinde: (g: boolean, w: Wereld) => void }) {
  const stoer = isStoer(band);
  const wereld = useRef<Wereld | null>(null);
  wereld.current ??= new Wereld(cfgVoor(band, niveau), stoer, taal, band, onEinde);
  const w = wereld.current;
  if (import.meta.env.DEV) (window as unknown as { nmSpel: Wereld }).nmSpel = w; // voor tests
  useToetsen((k) => { if (k === " " || k === "ArrowUp" || k === "Enter") w.neer(); }, (k) => { if (k === " " || k === "ArrowUp" || k === "Enter") w.los(); });
  return (
    <SpelDoek className={stoer ? "ac-stoer" : ""} label={ui("ui.kind.games.actie.huppakkie.hup_pakkie_tik_om_te")}
      stap={(ctx, cw, ch, dt) => w.stap(ctx, cw, ch, dt)} onDown={() => w.neer()} onUp={() => w.los()} />
  );
}

export default function HupPakkie({ memberId, band, lang, onSluit }: { memberId?: string; band: AgeLevel; lang: string; onSluit: () => void }) {
  const taal = taalVan(lang);
  const [niveau, bewaar] = useGameLevel(memberId, "spel-salto");
  const [ronde, setRonde] = useState(0);
  const [speelt, setSpeelt] = useState(false);
  const [einde, setEinde] = useState<{ gewonnen: boolean; tekst: string } | null>(null);
  const stoer = isStoer(band);
  const cfg = cfgVoor(band, niveau);
  const regels = [
    cfg.auto ? ui("ui.kind.games.actie.huppakkie.de_meter_gaat_vanzelf_op")
      : ui("ui.kind.games.actie.huppakkie.houd_je_vinger_op_het"),
    ui("ui.kind.games.actie.huppakkie.pakkie_maakt_een_salto_land"),
    uiv("ui.kind.games.actie.huppakkie.haal_doel_meubels_b_precies", { doel: cfg.doel, b: cfg.levens ? uiv("ui.kind.games.actie.huppakkie.je_hebt_n_levens", { n: cfg.levens }) : "" }),
    ...(cfg.beweeg ? [ui("ui.kind.games.actie.huppakkie.sommige_meubels_bewegen_op_en")] : []),
  ];
  function klaar(g: boolean, w: Wereld) {
    let r: RoundResult;
    if (band === "3-5") r = w.fouten <= 2 ? "up" : w.fouten > 6 ? "down" : "same";
    else r = g ? (w.fouten <= 1 ? "up" : "same") : w.gehaald < cfg.doel / 2 ? "down" : "same";
    bewaar(r);
    setEinde({ gewonnen: g, tekst: g ? `${tt(taal, "gewonnen")} ⭐ ${w.perfect}` : `${w.gehaald} / ${cfg.doel} 🏁` });
  }
  if (!speelt) {
    return <StartScherm titel={ui("ui.kind.games.actie.huppakkie.hup_pakkie")} icoon="🧃" vak="salto" band={band} taal={taal} niveau={niveau} stoer={stoer} regels={regels}
      plaatjes={["👆", "🧃", "🤸", "🪑", "⭐"]} voorlezen={T.uitleg} onStart={() => setSpeelt(true)} />;
  }
  return (
    <div className={`ac-speel ${stoer ? "ac-stoer" : ""}`}>
      <Spel key={ronde} band={band} niveau={niveau} taal={taal} onEinde={klaar} />
      {einde && <EindScherm gewonnen={einde.gewonnen} titel={einde.gewonnen ? "🎉" : tt(taal, "oei")} tekst={einde.tekst} taal={taal}
        onNog={() => { setEinde(null); setRonde((r) => r + 1); }} onSluit={onSluit} />}
    </div>
  );
}
