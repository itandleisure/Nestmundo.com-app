import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { geluid } from "../actie/basis";
import { speak } from "../../../../lib/words";
import { GROEP, kleuter, leest, type SpelProps } from "./gemeen";
import "./kristalruil.css";

// Kristalruil: het klassieke ruilspel met edelstenen (drie of meer op een rij), met een eigen naam en eigen
// getekende kristallen in de Nestmundo-kleuren. Schuif een kristal naar het vakje ernaast; drie of meer dezelfde
// op een rij verdwijnen, de rest valt naar beneden en er komen nieuwe bij. Er is geen zettenlimiet.
// Twee manieren:
// - Rustig: speel door tot je het puntendoel haalt. Geen zet meer mogelijk? Dan schudt Nesto de kristallen.
// - Snel: haal zoveel punten als je kunt in één minuut (kleuters en beginnende lezers krijgen meer tijd).
// Hulpkristallen:
// - 4 op een rij: knalkristal, laat alles eromheen (3x3) knallen;
// - een hoekje of T: sterkristal, maakt de hele rij en kolom leeg;
// - 5 op een rij: prisma. Ruil het met een kristal en alle kristallen van die kleur verdwijnen.
// Een hulpkristal werkt als het in een rijtje meedoet, als je het verschuift, of als je er twee keer op tikt.
// Kettingreacties (vallende kristallen die weer een rijtje maken) tellen dubbel, driedubbel, enzovoort.

type Hulp = "bom" | "kruis" | "prisma" | null;
type Modus = "rustig" | "snel" | "avontuur";
interface Kristal { id: number; k: number; h: Hulp; van?: number; weg?: boolean; nieuw?: boolean }
type Bord = (Kristal | null)[][];
type Plek = [number, number];

const KLEUR = ["#d9473a", "#efc56b", "#3aa66a", "#3d8fd1", "#eba07a", "#8a5ad1", "#e9eef5"];
const DONKER = ["#a52f25", "#d9a441", "#2b8253", "#28679e", "#c8643b", "#5f3a9e", "#a9b8c9"];

// Vormen voor "Avontuur": elk level een ander speelveld met inkepingen en gaten. true = hier ligt een kristal.
type Vormfn = (r: number, c: number, n: number) => boolean;
const VORMEN: Vormfn[] = [
  (r, c, n) => !((r === 0 || r === n - 1) && (c === 0 || c === n - 1)),                                   // afgeronde hoeken
  (r, c, n) => !((r === 0 || r === n - 1) && Math.abs(c - (n - 1) / 2) < 1) && !((c === 0 || c === n - 1) && Math.abs(r - (n - 1) / 2) < 1), // inkepingen
  (r, c, n) => { const m = (n - 1) / 2, d = Math.floor(n / 3) / 2; return !(Math.abs(r - m) < d && Math.abs(c - m) < d); },            // ring
  (r, c, n) => { const t = Math.floor(n / 3); return !((r < t || r >= n - t) && (c < t || c >= n - t)); },                             // plus
  (r, c, n) => { const m = (n - 1) / 2; return Math.abs(r - m) + Math.abs(c - m) <= m + 1; },                                          // ruit
  (r, c, n) => { const m = (n - 1) / 2, w = Math.abs(r - m) + 1.5; return Math.abs(c - m) <= Math.max(1.5, w); },                     // zandloper
  (r, c, n) => !(c === Math.floor(n / 2) && r > 1 && r < n - 2) && !((r === 0 || r === n - 1) && (c < 2 || c > n - 3)),              // twee torens
  (r, c, n) => { const m = (n - 1) / 2, dr = (r - m) / (m + .5), dc = (c - m) / (m + .5); return dr * dr + dc * dc <= 1.15; },        // rond
];

function cfg(g: number, l: number, modus: Modus) {
  const n = modus === "avontuur" ? [7, 8, 9, 10][g] : [6, 7, 8, 8][g];
  const vorm = modus === "avontuur" ? VORMEN[(l - 1 + Math.floor(Math.random() * 3)) % VORMEN.length] : () => true;
  const gat = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => !vorm(r, c, n)));
  const vakken = n * n - gat.flat().filter(Boolean).length;
  return {
    n, gat, vakken,
    soorten: [4, 5, 6, 7][g],
    doel: Math.round(([300, 600, 1000, 1500][g] + (l - 1) * [100, 150, 250, 350][g]) * (modus === "avontuur" ? 0.7 * vakken / [36, 49, 64, 64][g] : 1) / 50) * 50,
    snelDoel: [400, 700, 1100, 1500][g] + (l - 1) * [100, 150, 200, 300][g],
    tijd: [90, 75, 60, 60][g],
  };
}

function schud<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

let volgId = 1;
const maak = (k: number, h: Hulp = null): Kristal => ({ id: volgId++, k, h });
const kopie = (b: Bord): Bord => b.map((r) => r.map((v) => (v ? { ...v } : null)));
const zelfde = (a: Kristal | null, b: Kristal | null) => !!a && !!b && a.h !== "prisma" && b.h !== "prisma" && a.k === b.k;

// Een nieuw bord zonder rijtjes, waarop wel een zet mogelijk is.
function nieuwBord(n: number, soorten: number, gat: boolean[][]): Bord {
  for (;;) {
    const b: Bord = Array.from({ length: n }, () => Array(n).fill(null));
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (gat[r][c]) continue;
      let k: number;
      do k = Math.floor(Math.random() * soorten);
      while ((c >= 2 && b[r][c - 1]?.k === k && b[r][c - 2]?.k === k) || (r >= 2 && b[r - 1][c]?.k === k && b[r - 2][c]?.k === k));
      b[r][c] = maak(k);
    }
    if (zoekZet(b)) return b;
  }
}

interface Rijtje { plekken: Plek[]; richting: "h" | "v" }
function vindRijtjes(b: Bord): Rijtje[] {
  const n = b.length, uit: Rijtje[] = [];
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      let e = c + 1; while (e < n && zelfde(b[r][c], b[r][e])) e++;
      if (e - c >= 3) uit.push({ richting: "h", plekken: Array.from({ length: e - c }, (_, i) => [r, c + i] as Plek) });
      c = e;
    }
  }
  for (let c = 0; c < n; c++) {
    let r = 0;
    while (r < n) {
      let e = r + 1; while (e < n && zelfde(b[r][c], b[e][c])) e++;
      if (e - r >= 3) uit.push({ richting: "v", plekken: Array.from({ length: e - r }, (_, i) => [r + i, c] as Plek) });
      r = e;
    }
  }
  return uit;
}

const buren = (n: number, [r, c]: Plek): Plek[] => ([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]] as Plek[]).filter(([a, d]) => a >= 0 && d >= 0 && a < n && d < n);
const naast = (a: Plek, b: Plek) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
function wissel(b: Bord, a: Plek, z: Plek) { const t = b[a[0]][a[1]]; b[a[0]][a[1]] = b[z[0]][z[1]]; b[z[0]][z[1]] = t; }

// Een zet die iets oplevert (voor de hint en om te weten of er nog iets kan).
function zoekZet(b: Bord): [Plek, Plek] | null {
  const n = b.length;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    for (const z of [[r, c + 1], [r + 1, c]] as Plek[]) {
      if (z[0] >= n || z[1] >= n || !b[r][c] || !b[z[0]][z[1]]) continue;
      const x = kopie(b); wissel(x, [r, c], z);
      if (vindRijtjes(x).length) return [[r, c], z];
    }
  }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (b[r][c]?.h) { const nb = buren(n, [r, c]).find(([a, d]) => b[a][d]); if (nb) return [[r, c], nb]; }
  return null;
}

const wacht = (ms: number) => new Promise((r) => setTimeout(r, ms));
const tweeFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

export default function Kristalruil({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const [modus, setModus] = useState<Modus | null>(null);
  const titel = tx(lang, vertaald("spel.kristalruil.titel"));
  if (!modus) return <Keuze lang={lang} band={band} titel={titel} kies={setModus} />;
  return <Spel key={modus} modus={modus} lang={lang} band={band} startLevel={startLevel} onRound={onRound} titel={titel} />;
}

function Keuze({ lang, band, titel, kies }: { lang: string; band: SpelProps["band"]; titel: string; kies: (m: Modus) => void }) {
  const g = GROEP[band ?? "6-7"], tijd = cfg(g, 1, "snel").tijd;
  const rustig = tx(lang, vertaald("spel.kristalruil.rustig")), snel = tx(lang, vertaaldMet("spel.kristalruil.snel", { n: tijd }));
  const avontuur = tx(lang, vertaald("spel.kristalruil.avontuur"));
  useEffect(() => { if (kleuter(band ?? "6-7")) speak(tx(lang, vertaald("spel.kristalruil.kies")), lang); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="kr-keuze">
      <h2>{titel}</h2>
      <p>{tx(lang, vertaald("spel.kristalruil.kies"))}</p>
      <div className="kr-knoppen">
        <button onClick={() => kies("rustig")} onPointerEnter={() => kleuter(band ?? "6-7") && speak(rustig, lang)}>
          <span className="kr-knop-icoon"><Steen v={{ id: 0, k: 1, h: null }} /></span>{rustig}
        </button>
        <button className="avontuur" onClick={() => kies("avontuur")} onPointerEnter={() => kleuter(band ?? "6-7") && speak(avontuur, lang)}>
          <span className="kr-knop-icoon">🗺️</span>{avontuur}
        </button>
        <button className="snel" onClick={() => kies("snel")} onPointerEnter={() => kleuter(band ?? "6-7") && speak(snel, lang)}>
          <span className="kr-knop-icoon">⏱️</span>{snel}
        </button>
      </div>
    </div>
  );
}

function Spel({ modus, lang, band = "6-7", startLevel = 1, onRound, titel }: SpelProps & { modus: Modus; lang: string; titel: string }) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l, modus), onRound);
  const c = ronde.p;
  const doel = modus === "snel" ? c.snelDoel : c.doel;
  const [bord, setBord] = useState<Bord>(() => nieuwBord(c.n, c.soorten, c.gat));
  const [punten, setPunten] = useState(0);
  const [over, setOver] = useState<number>(c.tijd);
  const [kies, setKies] = useState<Plek | null>(null);
  const [hint, setHint] = useState<[Plek, Plek] | null>(null);
  const [melding, setMelding] = useState("");
  const [knal, setKnal] = useState<{ id: number; tekst: string } | null>(null);
  const [klaar, setKlaar] = useState<"gewonnen" | "tijd" | null>(null);
  const [gestart, setGestart] = useState(false);
  const bezig = useRef(false);
  const weg = useRef(false);
  const b = useRef<Bord>(bord);
  const stand = useRef({ punten: 0, zetten: 0, klaar: false });
  const veeg = useRef<{ p: Plek; x: number; y: number; klaar: boolean } | null>(null);
  const doekRef = useRef<HTMLDivElement>(null);
  const [rust, setRust] = useState(0);

  const toon = (x: Bord) => { b.current = x; setBord(x); };

  useEffect(() => {
    const nb = nieuwBord(c.n, c.soorten, c.gat); toon(nb);
    setPunten(0); setOver(c.tijd); stand.current = { punten: 0, zetten: 0, klaar: false };
    setKies(null); setHint(null); setKlaar(null); setMelding(""); setGestart(false); bezig.current = false;
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { weg.current = true; }, []);

  // Snel: de klok loopt vanaf de eerste zet.
  useEffect(() => {
    if (modus !== "snel" || !gestart || klaar) return;
    const t = setInterval(() => setOver((o) => Math.max(0, o - 1)), 1000);
    return () => clearInterval(t);
  }, [modus, gestart, klaar]);
  useEffect(() => {
    if (modus !== "snel" || !gestart || over > 0 || stand.current.klaar) return;
    eind(stand.current.punten >= doel ? "gewonnen" : "tijd");
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  // Even niets gedaan: laat een zet zien. Kleuters krijgen de hint sneller.
  useEffect(() => {
    if (klaar) return;
    const t = setTimeout(() => { if (!bezig.current) setHint(zoekZet(b.current)); }, [3500, 5000, 8000, 10000][g]);
    return () => clearTimeout(t);
  }, [rust, klaar, g]);

  function eind(hoe: "gewonnen" | "tijd") {
    if (stand.current.klaar) return;
    stand.current.klaar = true; setKlaar(hoe);
    const p = stand.current.punten;
    if (hoe === "gewonnen") {
      geluid.feest();
      // Rustig: snel (met weinig zetten) bij het doel = omhoog. Snel: ruim boven het doel = omhoog.
      ronde.klaar(modus === "snel" ? (p >= doel * 1.3 ? "up" : "same") : (stand.current.zetten <= [14, 18, 22, 26][g] ? "up" : "same"));
    } else {
      geluid.oei();
      ronde.klaar(p < doel / 2 ? "down" : "same");
    }
  }

  // Alle plekken die verdwijnen, met de hulpkristallen die daardoor ook afgaan (kettingreactie).
  function knalPlekken(x: Bord, start: Plek[], prismaKleur?: number): Set<string> {
    const n = x.length, alles = new Set<string>(), rij = [...start], gedaan = new Set<string>();
    const voeg = (p: Plek) => { const s = `${p[0]},${p[1]}`; if (!alles.has(s) && x[p[0]][p[1]]) { alles.add(s); rij.push(p); } };
    start.forEach((p) => alles.add(`${p[0]},${p[1]}`));
    while (rij.length) {
      const [r, k] = rij.pop()!, v = x[r][k], s = `${r},${k}`;
      if (!v?.h || gedaan.has(s)) continue;
      gedaan.add(s);
      if (v.h === "bom") for (let a = r - 1; a <= r + 1; a++) for (let d = k - 1; d <= k + 1; d++) if (a >= 0 && d >= 0 && a < n && d < n) voeg([a, d]);
      if (v.h === "kruis") for (let i = 0; i < n; i++) { voeg([r, i]); voeg([i, k]); }
      if (v.h === "prisma") {
        // Het prisma neemt de kleur mee waarmee het geruild is, anders de kleur die het meest op het bord ligt.
        const tel = Array(KLEUR.length).fill(0); x.forEach((rr) => rr.forEach((w) => { if (w && w.h !== "prisma") tel[w.k]++; }));
        const kleur = prismaKleur ?? tel.indexOf(Math.max(...tel));
        prismaKleur = undefined;
        x.forEach((rr, a) => rr.forEach((w, d) => { if (w && w.h !== "prisma" && w.k === kleur) voeg([a, d]); }));
      }
    }
    return alles;
  }

  // Ruim de plekken op, zet nieuwe hulpkristallen neer, laat alles vallen en vul aan.
  async function ruimOp(x: Bord, plekken: Set<string>, hulpjes: { p: Plek; v: Kristal }[], keten: number) {
    const erbij = plekken.size * 10 * keten + hulpjes.length * 50;
    stand.current.punten += erbij; setPunten(stand.current.punten);
    setKnal({ id: volgId++, tekst: keten > 1 ? `+${erbij}  ×${keten}` : `+${erbij}` });
    plekken.forEach((s) => { const [r, k] = s.split(",").map(Number); if (x[r][k]) x[r][k]!.weg = true; });
    if (keten > 1) { geluid.ping(); geluid.hup(); } else geluid.ping();
    toon(kopie(x)); await wacht(230); if (weg.current) return;
    plekken.forEach((s) => { const [r, k] = s.split(",").map(Number); x[r][k] = null; });
    hulpjes.forEach(({ p, v }) => { x[p[0]][p[1]] = { ...v, nieuw: true }; });
    const n = x.length;
    for (let k = 0; k < n; k++) {
      // Alleen de vakjes van het speelveld (zonder gaten); kristallen vallen over een gat heen.
      const rijen = Array.from({ length: n }, (_, r) => r).filter((r) => !c.gat[r][k]);
      const stenen = rijen.filter((r) => x[r][k]).map((r) => ({ v: x[r][k]!, van: r }));
      rijen.forEach((r) => { x[r][k] = null; });
      const leeg = rijen.length - stenen.length;
      rijen.forEach((r, i) => {
        if (i < leeg) x[r][k] = { ...maak(Math.floor(Math.random() * c.soorten)), van: (rijen[0] ?? 0) - (leeg - i) };
        else { const s = stenen[i - leeg]; x[r][k] = { ...s.v, van: s.van, weg: false }; }
      });
    }
    toon(kopie(x)); await tweeFrames();
    x.forEach((rr) => rr.forEach((v) => { if (v) { delete v.van; delete v.nieuw; } }));
    toon(kopie(x)); await wacht(280);
  }

  async function rijtjesWeg(x: Bord, focus: Plek[], keten: number) {
    for (; keten < 40; keten++) {
      const rijtjes = vindRijtjes(x);
      if (!rijtjes.length || weg.current) return;
      const start: Plek[] = [], hulpjes: { p: Plek; v: Kristal }[] = [], bezet = new Set<string>();
      rijtjes.forEach((rt) => start.push(...rt.plekken));
      const sleutel = (p: Plek) => `${p[0]},${p[1]}`;
      const plek = (rt: Rijtje) => rt.plekken.find((p) => focus.some((f) => f[0] === p[0] && f[1] === p[1])) ?? rt.plekken[Math.floor(rt.plekken.length / 2)];
      const zet = (p: Plek, v: Kristal) => { if (bezet.has(sleutel(p))) return; bezet.add(sleutel(p)); hulpjes.push({ p, v }); };
      rijtjes.filter((rt) => rt.plekken.length >= 5).forEach((rt) => zet(plek(rt), maak(-1, "prisma")));
      const h = rijtjes.filter((rt) => rt.richting === "h"), v = rijtjes.filter((rt) => rt.richting === "v");
      h.forEach((a) => v.forEach((d) => {
        const kruis = a.plekken.find((p) => d.plekken.some((q) => q[0] === p[0] && q[1] === p[1]));
        if (kruis) zet(kruis, maak(x[kruis[0]][kruis[1]]!.k, "kruis"));
      }));
      rijtjes.filter((rt) => rt.plekken.length === 4 && !rt.plekken.some((p) => bezet.has(sleutel(p)))).forEach((rt) => {
        const p = plek(rt); zet(p, maak(x[p[0]][p[1]]!.k, "bom"));
      });
      await ruimOp(x, knalPlekken(x, start), hulpjes, keten);
      focus = [];
    }
  }

  async function naZet(x: Bord) {
    if (modus !== "snel" && stand.current.punten >= doel) { eind("gewonnen"); return; }
    if (!zoekZet(x)) {
      setMelding(tx(lang, vertaald("spel.kristalruil.geschud")));
      await wacht(700);
      let nb: Bord;
      do {
        const alle = schud(x.flat().map((v) => v!));
        nb = x.map((rr, r) => rr.map((_, k) => alle[r * x.length + k]));
      } while (vindRijtjes(nb).length || !zoekZet(nb));
      toon(nb); await wacht(400);
      setMelding("");
    }
  }

  async function doeZet(a: Plek, z: Plek, alleen = false) {
    if (bezig.current || stand.current.klaar) return;
    bezig.current = true; setKies(null); setHint(null); ronde.begin(); setGestart(true);
    const x = kopie(b.current);
    const va = x[a[0]][a[1]], vz = x[z[0]][z[1]];
    if (!va || (!alleen && !vz)) { bezig.current = false; return; }
    if (!alleen) { wissel(x, a, z); toon(kopie(x)); await wacht(190); if (weg.current) return; }
    const hulp = alleen || !!va.h || !!vz?.h;
    if (!hulp && !vindRijtjes(x).length) {
      // Levert niets op: terugschuiven, kost niets.
      geluid.tik(); wissel(x, a, z); toon(kopie(x)); await wacht(190);
      bezig.current = false; setRust((r) => r + 1); return;
    }
    stand.current.zetten++;
    let keten = 1;
    if (hulp) {
      geluid.plof();
      // Na het ruilen staat va op z en vz op a.
      const plekA: Plek = alleen ? a : z, plekB: Plek = a;
      const vB = alleen ? null : vz;
      const start: Plek[] = [];
      if (va.h === "prisma" && vB?.h === "prisma") x.forEach((rr, r) => rr.forEach((_, k) => start.push([r, k])));
      else { if (va.h) start.push(plekA); if (vB?.h) start.push(plekB); }
      const met = va.h === "prisma" ? vB : vB?.h === "prisma" ? va : null;
      await ruimOp(x, knalPlekken(x, start, met && met.h !== "prisma" ? met.k : undefined), [], 1);
      if (weg.current) return;
      keten = 2;
    }
    await rijtjesWeg(x, alleen ? [] : [a, z], keten);
    if (weg.current) return;
    await naZet(x);
    bezig.current = false; setRust((r) => r + 1);
  }

  // Bediening: vegen naar een buurvakje, of tikken op twee vakjes naast elkaar. Twee keer tikken op een hulpkristal laat het afgaan.
  function plekVan(e: React.PointerEvent): Plek | null {
    const el = doekRef.current; if (!el) return null;
    const r = el.getBoundingClientRect(), n = c.n;
    const k = Math.floor(((e.clientX - r.left) / r.width) * n), rr = Math.floor(((e.clientY - r.top) / r.height) * n);
    return rr >= 0 && k >= 0 && rr < n && k < n ? [rr, k] : null;
  }
  function neer(e: React.PointerEvent) {
    const p = plekVan(e); if (!p || bezig.current) return;
    veeg.current = { p, x: e.clientX, y: e.clientY, klaar: false };
  }
  function beweeg(e: React.PointerEvent) {
    const v = veeg.current, el = doekRef.current; if (!v || v.klaar || !el) return;
    const dx = e.clientX - v.x, dy = e.clientY - v.y, vak = el.getBoundingClientRect().width / c.n;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < vak * 0.35) return;
    v.klaar = true;
    const z: Plek = Math.abs(dx) > Math.abs(dy) ? [v.p[0], v.p[1] + Math.sign(dx)] : [v.p[0] + Math.sign(dy), v.p[1]];
    if (z[0] >= 0 && z[1] >= 0 && z[0] < c.n && z[1] < c.n) doeZet(v.p, z);
  }
  function op() {
    const v = veeg.current; veeg.current = null;
    if (!v || v.klaar || bezig.current) return;
    const p = v.p, kr = b.current[p[0]][p[1]];
    if (kies && kies[0] === p[0] && kies[1] === p[1]) { if (kr?.h) doeZet(p, p, true); else setKies(null); return; }
    if (kies && naast(kies, p)) { doeZet(kies, p); return; }
    setKies(p); geluid.tik();
  }

  const n = c.n, pct = 100 / n;
  const isHint = (r: number, k: number) => !!hint && hint.some((p) => p[0] === r && p[1] === k);
  const vol = Math.min(1, punten / doel);
  return (
    <Kader lang={lang} id="kristalruil" titel={titel} lvl={ronde.lvl}
      uitleg={tx(lang, kleuter(band) ? vertaald("spel.kristalruil.uitleg-kleuter")
        : modus === "snel" ? vertaaldMet("spel.kristalruil.uitleg-snel", { n: c.tijd })
        : modus === "avontuur" ? vertaald("spel.kristalruil.uitleg-avontuur") : vertaald("spel.kristalruil.uitleg"))}
      voorlezen={leest(band)} klaar={klaar !== null} result={ronde.result} onNieuw={ronde.nieuw} rustig={klaar === "tijd"}
      klaarTitel={tx(lang, klaar === "gewonnen" ? vertaaldMet("spel.kristalruil.gewonnen", { n: punten }) : vertaaldMet("spel.kristalruil.tijd-op", { n: punten }))}
      extra={<div className="kr-hulpjes">
        <span><Steen v={{ id: 0, k: 3, h: "bom" }} /> {tx(lang, vertaald("spel.kristalruil.vier"))}</span>
        <span><Steen v={{ id: 0, k: 0, h: "kruis" }} /> {tx(lang, vertaald("spel.kristalruil.hoek"))}</span>
        <span><Steen v={{ id: 0, k: -1, h: "prisma" }} /> {tx(lang, vertaald("spel.kristalruil.vijf"))}</span>
      </div>}>
      <div className="kr-stand">
        <div className="kr-balk" role="progressbar" aria-valuemin={0} aria-valuemax={doel} aria-valuenow={punten}>
          <span style={{ width: `${vol * 100}%` }} />
          <b>{tx(lang, vertaaldMet("spel.kristalruil.punten", { n: punten, d: doel }))}</b>
        </div>
        {modus === "snel" && <span className={`kr-klok ${over <= 10 ? "bijna" : ""}`}>⏱️ {over}</span>}
      </div>
      {!klaar && <div ref={doekRef} className="kr-bord" role="grid" aria-label={titel}
        style={{ "--n": n } as React.CSSProperties}
        onPointerDown={neer} onPointerMove={beweeg} onPointerUp={op} onPointerCancel={() => { veeg.current = null; }}>
        {c.gat.flatMap((rij, r) => rij.map((gat, k) => !gat && (
          <span key={`v${r}-${k}`} className={`kr-veld ${(r + k) % 2 ? "b" : ""}`} style={{ left: `${k * pct}%`, top: `${r * pct}%`, width: `${pct}%`, height: `${pct}%` }} />
        )))}
        {bord.flatMap((rij, r) => rij.map((v, k) => v && (
          <div key={v.id} className={`kr-vak ${v.weg ? "weg" : ""} ${v.nieuw ? "nieuw" : ""} ${v.van !== undefined ? "valt" : ""} ${kies && kies[0] === r && kies[1] === k ? "gekozen" : ""} ${isHint(r, k) ? "hint" : ""}`}
            style={{ left: `${k * pct}%`, top: `${(v.van ?? r) * pct}%`, width: `${pct}%`, height: `${pct}%` }}>
            <Steen v={v} />
          </div>
        )))}
        {knal && <div key={knal.id} className="kr-plus">{knal.tekst}</div>}
        {melding && <div className="kr-melding">{melding}</div>}
      </div>}
    </Kader>
  );
}

// De kristallen: elke kleur een eigen vorm (ook voor kleurenblinde kinderen), met facetten voor de glans.
const VORM: string[] = [
  "M50 8 C66 30 82 46 82 62 A32 30 0 0 1 18 62 C18 46 34 30 50 8Z",           // druppel
  "M50 8l11 25 27 3-20 19 6 27-24-14-24 14 6-27-20-19 27-3Z",                  // ster
  "M50 8l36 21v42l-36 21-36-21V29Z",                                            // zeshoek
  "M50 6l40 44-40 44-40-44Z",                                                   // ruit
  "M50 88C30 74 10 58 10 36 10 20 22 12 34 12c8 0 13 4 16 10 3-6 8-10 16-10 12 0 24 8 24 24 0 22-20 38-40 52Z", // hart
  "M30 10h40l20 20v40L70 90H30L10 70V30Z",                                       // achthoek
  "M50 10l42 76H8Z",                                                            // driehoek
];
function Steen({ v }: { v: Kristal }) {
  if (v.h === "prisma") return (
    <svg className="kr-steen kr-prisma" viewBox="0 0 100 100" aria-hidden="true">
      <defs><linearGradient id="kr-regenboog" x1="0" y1="0" x2="1" y2="1">
        {KLEUR.slice(0, 6).map((k, i) => <stop key={i} offset={i / 5} stopColor={k} />)}
      </linearGradient></defs>
      <circle cx="50" cy="50" r="40" fill="url(#kr-regenboog)" />
      <path d="M50 10L90 50 50 90 10 50Z" fill="#fff" opacity=".35" />
      <path d="M50 26l6 18 18 6-18 6-6 18-6-18-18-6 18-6Z" fill="#fff" />
    </svg>
  );
  const k = v.k >= 0 ? v.k : 0;
  return (
    <svg className={`kr-steen ${v.h ? `kr-${v.h}` : ""}`} viewBox="0 0 100 100" aria-hidden="true">
      {v.h === "bom" && <circle cx="50" cy="50" r="48" fill={KLEUR[k]} opacity=".35" className="kr-gloed" />}
      <path d={VORM[k]} fill={DONKER[k]} />
      <path d={VORM[k]} fill={KLEUR[k]} transform="translate(50 50) scale(.78) translate(-50 -50)" />
      <path d={VORM[k]} fill="#fff" opacity=".22" transform="translate(50 50) scale(.42) translate(-50 -58)" />
      <path d="M34 36l8-10" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".85" />
      {v.h === "kruis" && <path d="M50 4v92M4 50h92" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".9" />}
      {v.h === "kruis" && <path d="M50 36l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="#fff" />}
    </svg>
  );
}
