import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { geluid } from "../actie/basis";
import { GROEP, kleuter, leest, type SpelProps } from "./gemeen";
import "./vruchtenruil.css";

// Vruchtenruil: drie-op-een-rij met ruilen. Schuif een vruchtje naar het vakje ernaast; drie of meer dezelfde
// op een rij verdwijnen, de rest valt naar beneden en er komen nieuwe vruchtjes bij. Verzamel de vruchtjes van de
// opdracht. Eigen ontwerp in de Nestmundo-kleuren, met eigen hulpjes:
// - 4 op een rij: het vruchtje krijgt vleugeltjes en vliegt over de hele rij (of kolom) als hij weer meedoet;
// - een hoekje of T (twee rijtjes die elkaar raken): een knalnoot, die alles om zich heen laat knallen;
// - 5 op een rij: een gouden ei. Ruil het met een vruchtje en alle vruchtjes van die soort verdwijnen.
// Een hulpje werkt als het in een rijtje meedoet, als je het verschuift, of als je er twee keer op tikt.
// Kleuters: klein bord, vier soorten, geen zetten-teller en snel een hint. 10-12 jaar: groot bord, zes soorten,
// drie opdrachten en weinig zetten.

type Hulp = "rij" | "kolom" | "bom" | "ei" | null;
interface Vrucht { id: number; k: number; h: Hulp; van?: number; weg?: boolean; nieuw?: boolean }
type Bord = (Vrucht | null)[][];
type Plek = [number, number];

const KLEUR = ["#c8643b", "#efc56b", "#3aa66a", "#3d8fd1", "#eba07a", "#1f4e79"];

function cfg(g: number, l: number) {
  const n = [6, 7, 8, 8][g];
  const soorten = Math.min(6, [4, 5, 5, 6][g] + (g === 2 && l >= 4 ? 1 : 0));
  const aantal = [1, 2, 2, 3][g] + (g === 2 && l >= 3 ? 1 : 0);
  const per = [8 + 2 * l, 9 + 2 * l, 11 + 3 * l, 12 + 3 * l][g];
  const zetten = g === 0 ? null : [0, 26, 24, 22][g] - (l - 1) * 2;
  const doelen = schud([...Array(soorten).keys()]).slice(0, aantal).map((k) => ({ k, n: per }));
  return { n, soorten, zetten, doelen };
}

function schud<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

let volgId = 1;
const maakVrucht = (k: number, h: Hulp = null): Vrucht => ({ id: volgId++, k, h });
const kopie = (b: Bord): Bord => b.map((r) => r.map((v) => (v ? { ...v } : null)));
const zelfde = (a: Vrucht | null, b: Vrucht | null) => !!a && !!b && a.h !== "ei" && b.h !== "ei" && a.k === b.k;

// Een nieuw bord zonder rijtjes, waarop wel een zet mogelijk is.
function nieuwBord(n: number, soorten: number): Bord {
  for (;;) {
    const b: Bord = Array.from({ length: n }, () => Array(n).fill(null));
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      let k: number;
      do k = Math.floor(Math.random() * soorten);
      while ((c >= 2 && b[r][c - 1]!.k === k && b[r][c - 2]!.k === k) || (r >= 2 && b[r - 1][c]!.k === k && b[r - 2][c]!.k === k));
      b[r][c] = maakVrucht(k);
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

// Een zet die iets oplevert (voor de hint en om te weten of het bord nog kan).
function zoekZet(b: Bord): [Plek, Plek] | null {
  const n = b.length;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (b[r][c]?.h) { const nb = buren(n, [r, c])[0]; if (nb) return [[r, c], nb]; }
    for (const z of [[r, c + 1], [r + 1, c]] as Plek[]) {
      if (z[0] >= n || z[1] >= n) continue;
      const x = kopie(b); wissel(x, [r, c], z);
      if (vindRijtjes(x).length) return [[r, c], z];
    }
  }
  return null;
}

const wacht = (ms: number) => new Promise((r) => setTimeout(r, ms));
const tweeFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

export default function Vruchtenruil({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const [bord, setBord] = useState<Bord>(() => nieuwBord(c.n, c.soorten));
  const [nodig, setNodig] = useState(c.doelen.map((d) => d.n));
  const [zetten, setZetten] = useState(0);
  const [kies, setKies] = useState<Plek | null>(null);
  const [hint, setHint] = useState<[Plek, Plek] | null>(null);
  const [melding, setMelding] = useState("");
  const [klaar, setKlaar] = useState<"gewonnen" | "op" | null>(null);
  const bezig = useRef(false);
  const weg = useRef(false);
  const b = useRef<Bord>(bord);
  const stand = useRef({ nodig, zetten });
  const veeg = useRef<{ p: Plek; x: number; y: number; klaar: boolean } | null>(null);
  const doekRef = useRef<HTMLDivElement>(null);
  const [rust, setRust] = useState(0);

  const toon = async (x: Bord) => { b.current = x; setBord(x); };

  useEffect(() => {
    const nb = nieuwBord(c.n, c.soorten);
    b.current = nb; setBord(nb);
    const nd = c.doelen.map((d) => d.n); setNodig(nd); setZetten(0);
    stand.current = { nodig: nd, zetten: 0 };
    setKies(null); setHint(null); setKlaar(null); setMelding(""); bezig.current = false;
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { weg.current = true; }, []);

  // Even niets gedaan: laat een zet zien. Kleuters krijgen de hint sneller.
  useEffect(() => {
    if (klaar) return;
    const t = setTimeout(() => { if (!bezig.current) setHint(zoekZet(b.current)); }, [3500, 6000, 9000, 12000][g]);
    return () => clearTimeout(t);
  }, [rust, klaar, g]);

  // Alle plekken die verdwijnen, met de hulpjes die daardoor ook afgaan (kettingreactie).
  function knal(x: Bord, start: Plek[], eiSoort?: number): Set<string> {
    const n = x.length, alles = new Set<string>(), rij = [...start], gedaan = new Set<string>();
    const voeg = (p: Plek) => { const s = `${p[0]},${p[1]}`; if (!alles.has(s) && x[p[0]][p[1]]) { alles.add(s); rij.push(p); } };
    start.forEach((p) => alles.add(`${p[0]},${p[1]}`));
    while (rij.length) {
      const [r, k] = rij.pop()!, v = x[r][k], s = `${r},${k}`;
      if (!v?.h || gedaan.has(s)) continue;
      gedaan.add(s);
      if (v.h === "rij") for (let i = 0; i < n; i++) voeg([r, i]);
      if (v.h === "kolom") for (let i = 0; i < n; i++) voeg([i, k]);
      if (v.h === "bom") for (let a = r - 1; a <= r + 1; a++) for (let d = k - 1; d <= k + 1; d++) if (a >= 0 && d >= 0 && a < n && d < n) voeg([a, d]);
      if (v.h === "ei") {
        // Het ei neemt de soort mee waarmee het geruild is, anders de soort die het meest op het bord ligt.
        const tel = Array(6).fill(0); x.forEach((rr) => rr.forEach((w) => { if (w && w.h !== "ei") tel[w.k]++; }));
        const soort = eiSoort ?? tel.indexOf(Math.max(...tel));
        eiSoort = undefined;
        x.forEach((rr, a) => rr.forEach((w, d) => { if (w && w.h !== "ei" && w.k === soort) voeg([a, d]); }));
      }
    }
    return alles;
  }

  // Ruim de plekken op, zet nieuwe hulpjes neer, laat alles vallen en vul aan. Daarna: kettingrijtjes.
  async function ruimOp(x: Bord, plekken: Set<string>, hulpjes: { p: Plek; v: Vrucht }[]) {
    const nd = [...stand.current.nodig];
    plekken.forEach((s) => {
      const [r, k] = s.split(",").map(Number), v = x[r][k];
      if (!v) return;
      const i = c.doelen.findIndex((d) => d.k === v.k && v.h !== "ei");
      if (i >= 0 && nd[i] > 0) nd[i]--;
      v.weg = true;
    });
    stand.current.nodig = nd; setNodig(nd);
    geluid.ping();
    await toon(kopie(x)); await wacht(230); if (weg.current) return;
    plekken.forEach((s) => { const [r, k] = s.split(",").map(Number); x[r][k] = null; });
    hulpjes.forEach(({ p, v }) => { x[p[0]][p[1]] = { ...v, nieuw: true }; });
    // Vallen en aanvullen: nieuwe vruchtjes beginnen boven het bord.
    const n = x.length;
    for (let k = 0; k < n; k++) {
      let onder = n - 1;
      for (let r = n - 1; r >= 0; r--) if (x[r][k]) { const v = x[r][k]!; x[r][k] = null; x[onder][k] = { ...v, van: r, weg: false }; onder--; }
      for (let r = onder, i = 1; r >= 0; r--, i++) x[r][k] = { ...maakVrucht(Math.floor(Math.random() * c.soorten)), van: -i };
    }
    await toon(kopie(x)); await tweeFrames();
    x.forEach((rr) => rr.forEach((v) => { if (v) { delete v.van; delete v.nieuw; } }));
    await toon(kopie(x)); await wacht(280); if (weg.current) return;
  }

  async function rijtjesWeg(x: Bord, focus: Plek[]) {
    for (let keer = 0; keer < 30; keer++) {
      const rijtjes = vindRijtjes(x);
      if (!rijtjes.length) return;
      const start: Plek[] = [], hulpjes: { p: Plek; v: Vrucht }[] = [], bezet = new Set<string>();
      rijtjes.forEach((rt) => start.push(...rt.plekken));
      const sleutel = (p: Plek) => `${p[0]},${p[1]}`;
      const plek = (rt: Rijtje) => rt.plekken.find((p) => focus.some((f) => f[0] === p[0] && f[1] === p[1])) ?? rt.plekken[Math.floor(rt.plekken.length / 2)];
      const zet = (p: Plek, v: Vrucht) => { if (bezet.has(sleutel(p))) return; bezet.add(sleutel(p)); hulpjes.push({ p, v }); };
      // 5 op een rij: gouden ei.
      rijtjes.filter((rt) => rt.plekken.length >= 5).forEach((rt) => zet(plek(rt), maakVrucht(-1, "ei")));
      // Hoekje of T: een plek in een liggend én een staand rijtje wordt een knalnoot.
      const h = rijtjes.filter((rt) => rt.richting === "h"), v = rijtjes.filter((rt) => rt.richting === "v");
      h.forEach((a) => v.forEach((d) => {
        const kruis = a.plekken.find((p) => d.plekken.some((q) => q[0] === p[0] && q[1] === p[1]));
        if (kruis) zet(kruis, maakVrucht(x[kruis[0]][kruis[1]]!.k, "bom"));
      }));
      // 4 op een rij: vleugeltjes in dezelfde richting.
      rijtjes.filter((rt) => rt.plekken.length === 4 && !rt.plekken.some((p) => bezet.has(sleutel(p)))).forEach((rt) => {
        const p = plek(rt); zet(p, maakVrucht(x[p[0]][p[1]]!.k, rt.richting === "h" ? "rij" : "kolom"));
      });
      if (hulpjes.length) geluid.hup();
      await ruimOp(x, knal(x, start), hulpjes);
      if (weg.current) return;
      focus = [];
    }
  }

  async function naZet(x: Bord) {
    const z = stand.current.zetten;
    if (stand.current.nodig.every((v) => v <= 0)) {
      setKlaar("gewonnen"); geluid.feest();
      const ruim = c.zetten === null ? z <= c.doelen.length * c.doelen[0].n / 2 : c.zetten - z >= c.zetten * 0.25;
      ronde.klaar(ruim ? "up" : "same");
      return;
    }
    if (c.zetten !== null && z >= c.zetten) {
      setKlaar("op"); geluid.oei();
      const over = stand.current.nodig.reduce((s, v) => s + v, 0), totaal = c.doelen.reduce((s, d) => s + d.n, 0);
      ronde.klaar(over > totaal / 2 ? "down" : "same");
      return;
    }
    if (!zoekZet(x)) {
      setMelding(tx(lang, vertaald("spel.vruchtenruil.geschud")));
      await wacht(700);
      let nb: Bord;
      do {
        const soorten = schud(x.flat().map((v) => v!));
        nb = x.map((rr, r) => rr.map((_, k) => soorten[r * x.length + k]));
      } while (vindRijtjes(nb).length || !zoekZet(nb));
      await toon(nb); await wacht(400);
      setMelding("");
    }
  }

  async function doeZet(a: Plek, z: Plek, alleen = false) {
    if (bezig.current || klaar) return;
    bezig.current = true; setKies(null); setHint(null); ronde.begin();
    const x = kopie(b.current);
    const va = x[a[0]][a[1]], vz = x[z[0]][z[1]];
    if (!va || (!alleen && !vz)) { bezig.current = false; return; }
    if (!alleen) { wissel(x, a, z); await toon(kopie(x)); await wacht(190); if (weg.current) return; }
    const hulp = alleen || !!va.h || !!vz?.h;
    if (!hulp && !vindRijtjes(x).length) {
      // Levert niets op: terugschuiven, kost geen zet.
      geluid.tik(); wissel(x, a, z); await toon(kopie(x)); await wacht(190);
      bezig.current = false; setRust((r) => r + 1); return;
    }
    stand.current.zetten++; setZetten(stand.current.zetten);
    if (hulp) {
      geluid.plof();
      // Na het ruilen staat va op z en vz op a.
      const plekA: Plek = alleen ? a : z, plekB: Plek = a;
      const vA = va, vB = alleen ? null : vz;
      const start: Plek[] = [];
      if (vA.h === "ei" && vB?.h === "ei") x.forEach((rr, r) => rr.forEach((_, k) => start.push([r, k])));
      else {
        if (vA.h) start.push(plekA);
        if (vB?.h) start.push(plekB);
      }
      const eiMet = vA.h === "ei" ? vB : vB?.h === "ei" ? vA : null;
      await ruimOp(x, knal(x, start, eiMet && eiMet.h !== "ei" ? eiMet.k : undefined), []);
      if (weg.current) return;
    }
    await rijtjesWeg(x, alleen ? [] : [a, z]);
    if (weg.current) return;
    await naZet(x);
    bezig.current = false; setRust((r) => r + 1);
  }

  // Bediening: vegen naar een buurvakje, of tikken op twee vakjes naast elkaar. Twee keer tikken op een hulpje laat het afgaan.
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
    const p = v.p, vr = b.current[p[0]][p[1]];
    if (kies && kies[0] === p[0] && kies[1] === p[1]) { if (vr?.h) doeZet(p, p, true); else setKies(null); return; }
    if (kies && naast(kies, p)) { doeZet(kies, p); return; }
    setKies(p); geluid.tik();
  }

  const n = c.n, pct = 100 / n;
  const isHint = (r: number, k: number) => !!hint && hint.some((p) => p[0] === r && p[1] === k);
  const titel = tx(lang, vertaald("spel.vruchtenruil.titel"));
  return (
    <Kader lang={lang} id="vruchtenruil" titel={titel} lvl={ronde.lvl}
      uitleg={tx(lang, kleuter(band) ? vertaald("spel.vruchtenruil.uitleg-kleuter") : vertaald("spel.vruchtenruil.uitleg"))}
      voorlezen={leest(band)} klaar={klaar !== null} result={ronde.result} onNieuw={ronde.nieuw} rustig={klaar === "op"}
      klaarTitel={tx(lang, klaar === "gewonnen" ? vertaald("spel.vruchtenruil.gewonnen") : vertaald("spel.vruchtenruil.op"))}
      extra={<div className="vr-hulpjes" aria-hidden={kleuter(band)}>
        <span><Stuk v={{ id: 0, k: 3, h: "rij" }} /> {tx(lang, vertaald("spel.vruchtenruil.vier"))}</span>
        <span><Stuk v={{ id: 0, k: 0, h: "bom" }} /> {tx(lang, vertaald("spel.vruchtenruil.hoek"))}</span>
        <span><Stuk v={{ id: 0, k: -1, h: "ei" }} /> {tx(lang, vertaald("spel.vruchtenruil.vijf"))}</span>
      </div>}>
      <div className="vr-stand">
        <div className="vr-doelen">
          {c.doelen.map((d, i) => (
            <span key={i} className={`vr-doel ${nodig[i] <= 0 ? "af" : ""}`}>
              <Stuk v={{ id: 0, k: d.k, h: null }} />
              <b>{nodig[i] <= 0 ? "✓" : nodig[i]}</b>
            </span>
          ))}
        </div>
        {c.zetten !== null && <span className={`vr-zetten ${c.zetten - zetten <= 3 ? "bijna" : ""}`}>
          {tx(lang, vertaaldMet("spel.vruchtenruil.zetten", { n: c.zetten - zetten }))}
        </span>}
      </div>
      {!klaar && <div ref={doekRef} className="vr-bord" role="grid" aria-label={titel}
        style={{ "--n": n } as React.CSSProperties}
        onPointerDown={neer} onPointerMove={beweeg} onPointerUp={op} onPointerCancel={() => { veeg.current = null; }}>
        {bord.flatMap((rij, r) => rij.map((v, k) => v && (
          <div key={v.id} className={`vr-vak ${v.weg ? "weg" : ""} ${v.nieuw ? "nieuw" : ""} ${v.van !== undefined ? "valt" : ""}
            ${kies && kies[0] === r && kies[1] === k ? "gekozen" : ""} ${isHint(r, k) ? "hint" : ""}`}
            style={{ left: `${k * pct}%`, top: `${(v.van ?? r) * pct}%`, width: `${pct}%`, height: `${pct}%` }}>
            <Stuk v={v} />
          </div>
        )))}
        {melding && <div className="vr-melding">{melding}</div>}
      </div>}
    </Kader>
  );
}

// De vruchtjes: elke soort een eigen kleur én een eigen vorm, zodat ook kleurenblinde kinderen ze uit elkaar houden.
function Stuk({ v }: { v: Vrucht }) {
  if (v.h === "ei") return (
    <svg className="vr-stuk vr-ei" viewBox="0 0 100 100" aria-hidden="true">
      <ellipse cx="50" cy="56" rx="30" ry="38" fill="#efc56b" stroke="#d9a441" strokeWidth="5" />
      <path d="M36 40c4-10 10-14 16-15" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M50 46l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#fff" />
      <path d="M14 18l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM84 70l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#efc56b" />
    </svg>
  );
  const kl = KLEUR[v.k] ?? KLEUR[0];
  const vorm = [
    // bes: rond met een blaadje
    <><circle cx="50" cy="56" r="30" fill={kl} /><path d="M50 26c2-10 10-14 18-12-2 8-8 12-18 12z" fill="#3aa66a" /></>,
    // citroentje: ovaal met puntjes
    <><path d="M14 54c6-20 24-28 36-28s30 8 36 28c-6 20-24 28-36 28S20 74 14 54z" fill={kl} /><circle cx="12" cy="54" r="5" fill={kl} /><circle cx="88" cy="54" r="5" fill={kl} /></>,
    // peertje
    <><path d="M50 20c10 0 12 12 12 20 10 6 18 14 18 26 0 14-14 22-30 22s-30-8-30-22c0-12 8-20 18-26 0-8 2-20 12-20z" fill={kl} /><path d="M50 20V10" stroke="#8a5a3c" strokeWidth="5" strokeLinecap="round" /></>,
    // bosbes: rond met een kroontje
    <><circle cx="50" cy="54" r="30" fill={kl} /><path d="M40 30l4 8 6-8 6 8 4-8v12H40z" fill="#1f4e79" /></>,
    // stervrucht: vijf punten
    <><path d="M50 14l10 24 26 2-20 17 7 25-23-14-23 14 7-25-20-17 26-2z" fill={kl} strokeLinejoin="round" stroke={kl} strokeWidth="8" /></>,
    // pruim: druppel
    <><path d="M50 12c14 18 32 34 32 52 0 16-14 26-32 26S18 80 18 64c0-18 18-34 32-52z" fill={kl} /></>,
  ][v.k];
  return (
    <svg className={`vr-stuk ${v.h ? `vr-${v.h}` : ""}`} viewBox="0 0 100 100" aria-hidden="true">
      {v.h === "bom" && <circle cx="50" cy="55" r="44" fill="#8a5a3c" />}
      {vorm}
      <path d="M34 44c3-7 8-11 14-12" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" opacity=".75" />
      {(v.h === "rij" || v.h === "kolom") && (
        <g transform={v.h === "kolom" ? "rotate(90 50 55)" : undefined}>
          <path d="M18 55C6 46 2 38 4 30c8 2 14 8 16 16M18 55C6 60 2 68 6 74c8-2 12-8 14-14" fill="#fff" stroke="#efc56b" strokeWidth="3" />
          <path d="M82 55c12-9 16-17 14-25-8 2-14 8-16 16M82 55c12 5 16 13 12 19-8-2-12-8-14-14" fill="#fff" stroke="#efc56b" strokeWidth="3" />
        </g>
      )}
      {v.h === "bom" && <>
        <path d="M70 22c6-8 14-8 18-4" stroke="#163a5b" strokeWidth="5" strokeLinecap="round" fill="none" />
        <path d="M90 6l3 7 7 2-7 3-3 7-3-7-7-3 7-2z" fill="#efc56b" />
      </>}
    </svg>
  );
}
