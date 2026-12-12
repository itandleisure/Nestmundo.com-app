// Luisterverhalen van Nestmundo: elke dag één verhaal van 3 tot 5 minuten, voor alle kinderen hetzelfde (geen
// leeftijdsgroepen). Met de vaste figuren (docs/huisstijl.md), getekende plaatjes per stuk en vooraf ingesproken
// door de stem van Nestmundo (ElevenLabs). Hoe je een nieuw verhaal maakt: docs/luisterverhalen-plan.md.
//
// Per verhaal: een map in public/verhalen/<id>/ met verhaal.mp3 en 1.webp, 2.webp, ... en een JSON-bestand in
// ./verhalen/ met de tekst per stuk en de tijden van elk woord (die geeft ElevenLabs mee bij het inspreken).
// Nieuw verhaal? Zet het ACHTERAAN de lijst, anders schuift de volgorde van de dagen op.

import huisjeVoorNesto from "./verhalen/een-huisje-voor-nesto.json";
import hetHamertjeVanOpa from "./verhalen/het-hamertje-van-opa.json";
import deLangeReis from "./verhalen/de-lange-reis.json";
import eenHuisjeInDeOlijfboom from "./verhalen/een-huisje-in-de-olijfboom.json";
import opDeMarkt from "./verhalen/op-de-markt.json";
import kikoEnDeGolven from "./verhalen/kiko-en-de-golven.json";
import hetBootjeVanKarton from "./verhalen/het-bootje-van-karton.json";
import deNachtVanHetOnweer from "./verhalen/de-nacht-van-het-onweer.json";
import eenVerjaardagOpAfstand from "./verhalen/een-verjaardag-op-afstand.json";
import deVerdwaaldeSchildpad from "./verhalen/de-verdwaalde-schildpad.json";
import hetFeestOpHetPlein from "./verhalen/het-feest-op-het-plein.json";
import { webBestand } from "../../../lib/webadres";

export interface Stuk {
  plaatje: string;              // bestandsnaam in de map van het verhaal
  start: number; eind: number;  // seconden in verhaal.mp3
  tekst: string;                // woorden gescheiden door spaties, in dezelfde volgorde als `woorden`
  woorden: [number, number][];  // begin en eind van elk woord (seconden)
}

export interface Luisterverhaal {
  id: string;
  titel: string;
  stem: string;      // wie voorleest, voor in beeld
  map: string;       // bijv. /verhalen/een-huisje-voor-nesto/
  audio: string;
  duur: number;
  figuren: string[];
  stukken: Stuk[];
}

export const LUISTERVERHALEN: Luisterverhaal[] = [
  huisjeVoorNesto,
  hetHamertjeVanOpa,
  deLangeReis,
  eenHuisjeInDeOlijfboom,
  opDeMarkt,
  kikoEnDeGolven,
  hetBootjeVanKarton,
  deNachtVanHetOnweer,
  eenVerjaardagOpAfstand,
  deVerdwaaldeSchildpad,
  hetFeestOpHetPlein,
] as Luisterverhaal[];
// In de app staan de plaatjes en het geluid niet in het pakket maar op de website (zie webBestand).
for (const v of LUISTERVERHALEN) v.map = webBestand(v.map);

// Dagnummer (lokale tijd), zodat het verhaal om middernacht wisselt.
export function dagNummer(datum = new Date()) {
  return Math.floor(Date.UTC(datum.getFullYear(), datum.getMonth(), datum.getDate()) / 86400000);
}
export const vandaagSleutel = (datum = new Date()) => String(dagNummer(datum));

export function verhaalVanDeDag(datum = new Date()): Luisterverhaal {
  return LUISTERVERHALEN[dagNummer(datum) % LUISTERVERHALEN.length];
}

export const bestanden = (v: Luisterverhaal) => [v.map + v.audio, ...v.stukken.map((s) => v.map + s.plaatje)];

// Bestanden van een verhaal op het toestel bewaren, zodat het ook zonder internet speelt.
const CACHE = "nestmundo-verhalen";
export async function bewaarVerhaal(v: Luisterverhaal) {
  if (!("caches" in window)) return;
  const c = await caches.open(CACHE);
  for (const pad of bestanden(v)) {
    if (await c.match(pad)) continue;
    try { const r = await fetch(pad); if (r.ok) await c.put(pad, r); } catch { return; /* geen internet: later */ }
  }
}

// Staat dit verhaal helemaal op het toestel (geluid en alle plaatjes)? Dan speelt het ook zonder internet.
export async function verhaalOpToestel(v: Luisterverhaal): Promise<boolean> {
  if (!("caches" in window)) return false;
  try {
    const c = await caches.open(CACHE);
    for (const pad of bestanden(v)) if (!(await c.match(pad))) return false;
    return true;
  } catch { return false; }
}

// Het verhaal van vandaag én van morgen alvast bewaren (zo werkt het ook als je over middernacht offline bent).
export function bewaarKomendeVerhalen() {
  const morgen = new Date(); morgen.setDate(morgen.getDate() + 1);
  return bewaarVerhaal(verhaalVanDeDag()).then(() => bewaarVerhaal(verhaalVanDeDag(morgen)));
}

// Een bestand als blob-URL, eerst van het toestel. Lukt dat niet, dan gewoon het pad.
export async function bestandUrl(pad: string): Promise<string> {
  try {
    const c = "caches" in window ? await caches.open(CACHE) : null;
    let r = await c?.match(pad);
    if (!r) { r = await fetch(pad); if (r.ok) c?.put(pad, r.clone()).catch(() => {}); }
    if (r.ok) return URL.createObjectURL(await r.blob());
  } catch { /* val terug op het pad */ }
  return pad;
}
