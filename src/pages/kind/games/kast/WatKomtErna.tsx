import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useState } from "react";
import Kader, { schud, tx, uitslag } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, kies, leest, type SpelProps } from "./gemeen";

// Wat komt erna? Kijk naar het rijtje en kies wat er op het lege plekje hoort.
// Kleuters: rijtjes van vormen en kleuren (rood-geel-rood-geel). Vanaf 6 jaar: getallenrijen, steeds lastiger
// (+1, +2, terugtellen, tafels, verdubbelen, twee stappen om en om, kwadraten).

const VRAGEN = 8;
type Vorm = { v: "rond" | "vierkant" | "driehoek" | "ster"; k: string };
type Item = number | Vorm;
const KL = ["#c8643b", "#efc56b", "#3aa66a", "#3d8fd1"];
const VORMEN: Vorm["v"][] = ["rond", "vierkant", "driehoek", "ster"];

function vormVraag(l: number): { rij: Item[]; antw: Item; keuzes: Item[] } {
  const patronen = l <= 1 ? ["AB"] : l <= 2 ? ["AB", "AAB"] : l <= 3 ? ["AAB", "ABB", "ABC"] : ["ABC", "AABB", "ABBC"];
  const pat = kies(patronen);
  const stukken = schud(VORMEN).slice(0, 3).map((v, i) => ({ v, k: KL[(i + Math.floor(Math.random() * 4)) % 4] }));
  const reeks = Array.from({ length: Math.max(6, pat.length * 2 + 1) }, (_, i) => stukken[pat.charCodeAt(i % pat.length) - 65]);
  const antw = reeks[reeks.length - 1];
  const keuzes = schud([...new Set(stukken)].slice(0, 3));
  return { rij: reeks.slice(0, -1), antw, keuzes };
}
function getalVraag(g: number, l: number): { rij: Item[]; antw: Item; keuzes: Item[] } {
  const r = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
  const regels: (() => number[])[] = [];
  const op = (s: number, d: number) => () => Array.from({ length: 6 }, (_, i) => s + i * d);
  if (g === 1) regels.push(op(r(0, 5), 1), op(r(0, 4), 2), ...(l >= 3 ? [op(r(14, 20), -1), op(r(0, 5), 5)] : []), ...(l >= 4 ? [op(r(20, 30), -2), op(0, 10)] : []));
  if (g === 2) regels.push(op(r(1, 20), r(2, 5)), op(r(40, 60), -r(2, 5)), ...(l >= 2 ? [op(0, r(6, 9))] : []),
    ...(l >= 3 ? [() => { const s = r(1, 3); return Array.from({ length: 6 }, (_, i) => s * 2 ** i); }] : []),
    ...(l >= 4 ? [() => { const a = r(2, 5), b = r(1, 3), s = r(1, 10); let x = s; return Array.from({ length: 6 }, (_, i) => (i === 0 ? x : (x += i % 2 ? a : -b))); }] : []));
  if (g === 3) regels.push(op(r(10, 99), r(6, 15)), () => { const s = r(1, 3); return Array.from({ length: 6 }, (_, i) => s * 3 ** i); },
    () => { const s = r(1, 4); return Array.from({ length: 6 }, (_, i) => (s + i) ** 2); },
    ...(l >= 2 ? [() => { const a = [r(1, 3), r(2, 4)]; for (let i = 2; i < 6; i++) a.push(a[i - 1] + a[i - 2]); return a; }] : []),
    ...(l >= 3 ? [() => { let x = r(2, 6), d = 1; return Array.from({ length: 6 }, (_, i) => (i === 0 ? x : (x += d++))); }] : []),
    ...(l >= 4 ? [() => { const s = r(200, 400), d = r(11, 25); return Array.from({ length: 6 }, (_, i) => s - i * d); }] : []));
  const reeks = kies(regels)();
  const antw = reeks[5];
  const opties = new Set([antw]);
  for (const d of schud([1, -1, 2, -2, 3, 10, -10, reeks[5] - reeks[4]])) { if (opties.size >= 3) break; const x = antw + d; if (x >= 0 && x !== antw) opties.add(x); }
  return { rij: reeks.slice(0, 5), antw, keuzes: schud([...opties]) };
}

function Stuk({ x }: { x: Item }) {
  if (typeof x === "number") return <b>{x}</b>;
  const d = { rond: <circle cx="50" cy="50" r="36" />, vierkant: <rect x="16" y="16" width="68" height="68" rx="10" />,
    driehoek: <path d="M50 12l40 74H10z" />, ster: <path d="M50 8l12 26 28 3-21 19 6 28-25-14-25 14 6-28-21-19 28-3z" /> }[x.v];
  return <svg viewBox="0 0 100 100" fill={x.k} aria-label={x.v}>{d}</svg>;
}

export default function WatKomtErna({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const maak = (l: number) => (g === 0 ? vormVraag(l) : getalVraag(g, l));
  const ronde = useRonde(startLevel, (l) => ({ l }), onRound);
  const [vraag, setVraag] = useState(() => maak(ronde.p.l));
  const [nr, setNr] = useState(0);
  const [fouten, setFouten] = useState(0);
  const [mis, setMis] = useState<number | null>(null);
  const [goed, setGoed] = useState(false);
  const af = nr >= VRAGEN;
  useEffect(() => { setVraag(maak(ronde.p.l)); setNr(0); setFouten(0); setGoed(false); }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function kiesAntw(x: Item, i: number) {
    if (af || goed) return; ronde.begin();
    if (x !== vraag.antw) { setFouten((f) => f + 1); setMis(i); setTimeout(() => setMis(null), 500); return; }
    setGoed(true);
    setTimeout(() => {
      const n = nr + 1; setNr(n); setGoed(false);
      if (n >= VRAGEN) ronde.klaar(uitslag(Math.max(0, fouten - 1), 0)); else setVraag(maak(ronde.p.l));
    }, 700);
  }
  return (
    <Kader lang={lang} id="watkomterna" titel={tx(lang, vertaald("spel.watkomterna.wat-komt-erna"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(g === 0 ? "spel.watkomterna.uitleg-kleuter" : "spel.watkomterna.uitleg"))} voorlezen={leest(band)}
      klaar={af} result={ronde.result} onNieuw={ronde.nieuw}>
      <p className="ks-beurt">{tx(lang, vertaaldMet("spel.watkomterna.vraag-van", { n: Math.min(nr + 1, VRAGEN), van: VRAGEN }))}</p>
      <div className="wk-rij">
        {vraag.rij.map((x, i) => <span key={i} className="wk-stuk"><Stuk x={x} /></span>)}
        <span className={`wk-stuk wk-leeg ${goed ? "goed" : ""}`}>{goed ? <Stuk x={vraag.antw} /> : "?"}</span>
      </div>
      <div className="wk-keuzes">
        {vraag.keuzes.map((x, i) => <button key={i} className={`wk-keuze ${mis === i ? "fout" : ""}`} onClick={() => kiesAntw(x, i)}><Stuk x={x} /></button>)}
      </div>
    </Kader>
  );
}
