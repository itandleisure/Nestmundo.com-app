import { geluid } from "../../../../lib/geluid";

// Het eigen muziekje van Wolkenwereld: een rustig, vrolijk deuntje dat met code wordt gespeeld (Web Audio),
// dus geen geluidsbestanden en ook zonder internet. Zacht marimba-achtig geluid met een baslijn en een melodie
// die elke keer net iets anders loopt. Kan aan en uit; dat wordt op het toestel onthouden.

const SLEUTEL = "nm.wolkenwereld.muziek";
const TEMPO = 96;                 // tellen per minuut
const ACHTSTE = 60 / TEMPO / 2;   // een achtste noot in seconden
// akkoorden per maat (C, Am, F, G en C, Em, F, G): grondtoon en akkoordtonen als midi-nummers
const AKKOORDEN = [[48, 60, 64, 67], [45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62], [48, 60, 64, 67], [40, 55, 59, 64], [41, 57, 60, 65], [43, 55, 59, 62]];
const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79];

let aan = (() => { try { return localStorage.getItem(SLEUTEL) !== "uit"; } catch { return true; } })();
let loopt = false;
let klok = 0;
let volgende = 0;      // tijd van de volgende achtste
let stap = 0;          // welke achtste in de muziek
let uit: GainNode | null = null;
let ctx: AudioContext | null = null;
const luisteraars = new Set<(a: boolean) => void>();

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function rnd(zaad: number) {
  return () => { zaad |= 0; zaad = (zaad + 0x6d2b79f5) | 0; let t = Math.imul(zaad ^ (zaad >>> 15), 1 | zaad); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// De melodie: per maat een paar noten uit de vijftonige toonladder, dicht bij het akkoord.
// Twee zinnetjes (A en B) die om de beurt komen, en na een rondje een nieuwe variant.
let melodie: (number | null)[] = [];
function maakMelodie(ronde: number) {
  const r = rnd(1234 + ronde * 7);
  const zin = (start: number) => {
    const noten: (number | null)[] = [];
    let i = start;
    for (let maat = 0; maat < 4; maat++) {
      const ritme = [[1, 0, 1, 0, 1, 0, 1, 1], [1, 0, 0, 1, 1, 0, 1, 0], [1, 1, 1, 0, 1, 0, 0, 0], [1, 0, 1, 1, 1, 0, 0, 0]][Math.floor(r() * 4)];
      for (let s = 0; s < 8; s++) {
        if (!ritme[s]) { noten.push(null); continue; }
        i = Math.max(0, Math.min(PENTA.length - 1, i + [-2, -1, -1, 0, 1, 1, 2][Math.floor(r() * 7)]));
        noten.push(PENTA[i]);
      }
    }
    return noten;
  };
  const a = zin(2), b = zin(4);
  melodie = [...a, ...b];
}

function noot(freq: number, t: number, duur: number, vol: number, soort: OscillatorType, naar: AudioNode) {
  const c = ctx!;
  const o = c.createOscillator(), g = c.createGain();
  o.type = soort; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duur);
  o.connect(g).connect(naar);
  o.start(t); o.stop(t + duur + 0.05);
}

// marimba: een zuivere toon plus een zachte boventoon, kort uitklinkend
function marimba(m: number, t: number, vol: number, naar: AudioNode) {
  noot(hz(m), t, 0.55, vol, "sine", naar);
  noot(hz(m) * 4, t, 0.08, vol * 0.18, "sine", naar);
}

function plan() {
  if (!ctx || !uit || !loopt) return;
  while (volgende < ctx.currentTime + 0.35) {
    const t = volgende;
    const maat = Math.floor(stap / 8) % AKKOORDEN.length, s = stap % 8;
    const ak = AKKOORDEN[maat];
    if (stap % 64 === 0) maakMelodie(Math.floor(stap / 64));
    // bas op tel 1 en 3
    if (s === 0 || s === 4) noot(hz(ak[0]), t, ACHTSTE * 3.5, 0.32, "triangle", uit);
    // zachte akkoordtonen als tikkertje
    if (s % 2 === 1) marimba(ak[1 + ((s >> 1) % 3)], t, 0.07, uit);
    // melodie
    const n = melodie[stap % melodie.length];
    if (n) marimba(n + 12, t, 0.16, uit);
    volgende += ACHTSTE; stap++;
  }
}

function zichtbaar() {
  if (!ctx || !uit) return;
  // in de achtergrond: stil
  uit.gain.setTargetAtTime(document.hidden || !aan ? 0 : 0.22, ctx.currentTime, 0.2);
}

/** Muziek starten (als hij aan staat). Roep stop() aan als het spel dicht gaat. */
export function startMuziek() {
  if (loopt) return;
  if (!aan) return;
  try {
    ctx = geluid();
    uit = ctx.createGain(); uit.gain.value = 0;
    // een beetje galm, zodat het zacht en ruimtelijk klinkt
    const echo = ctx.createDelay(1), terug = ctx.createGain(), nat = ctx.createGain();
    echo.delayTime.value = ACHTSTE * 3; terug.gain.value = 0.28; nat.gain.value = 0.22;
    uit.connect(ctx.destination); uit.connect(echo); echo.connect(terug).connect(echo); echo.connect(nat).connect(ctx.destination);
    uit.gain.setTargetAtTime(0.22, ctx.currentTime, 0.6);
    loopt = true; stap = 0; volgende = ctx.currentTime + 0.1;
    klok = window.setInterval(plan, 100);
    document.addEventListener("visibilitychange", zichtbaar);
    plan();
  } catch { loopt = false; }
}

export function stopMuziek() {
  if (!loopt) return;
  loopt = false;
  window.clearInterval(klok);
  document.removeEventListener("visibilitychange", zichtbaar);
  const u = uit, c = ctx;
  if (u && c) { u.gain.setTargetAtTime(0, c.currentTime, 0.15); window.setTimeout(() => u.disconnect(), 800); }
  uit = null;
}

export const muziekAan = () => aan;

export function zetMuziek(a: boolean) {
  aan = a;
  try { localStorage.setItem(SLEUTEL, a ? "aan" : "uit"); } catch { /* geen opslag */ }
  if (a) startMuziek(); else stopMuziek();
  luisteraars.forEach((f) => f(a));
}

export function opMuziek(f: (a: boolean) => void) { luisteraars.add(f); return () => { luisteraars.delete(f); }; }
