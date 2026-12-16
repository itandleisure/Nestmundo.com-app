import { vertaald, vertaaldMet, ui } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { TIP, tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import Nesto from "../../../../huisstijl/Nesto";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Schuifplaatje: een plaatje in stukjes met één leeg vakje. Schuif de stukjes terug tot het plaatje klopt.
// Gehusseld door echte schuifjes vanaf het goede plaatje, dus hij is altijd op te lossen.
// De tipknop laat het stukje oplichten dat je nu het beste kunt schuiven.

function cfg(band: string, l: number) {
  const g = GROEP[band as keyof typeof GROEP] ?? 1;
  const n = g <= 1 ? 3 : g === 2 ? 4 : l <= 3 ? 4 : 5;
  const stappen = [[4, 6, 9, 12, 16], [10, 16, 24, 32, 44], [30, 45, 60, 80, 100], [60, 90, 120, 120, 160]][g][l - 1];
  return { n, stappen, nummers: g >= 2, plaatje: l % 3 };
}
const opgelost = (b: number[]) => b.every((v, j) => v === (j + 1) % b.length);

// Husselt met echte schuifjes en onthoudt elk tussenbord: terug langs die weg is altijd een oplossing.
function husselen(n: number, stappen: number): number[][] {
  const b = Array.from({ length: n * n }, (_, i) => (i + 1) % (n * n)); // 0 = leeg, rechtsonder
  const pad = [[...b]];
  let leeg = n * n - 1, vorig = -1;
  for (let s = 0; s < stappen; s++) {
    const r = Math.floor(leeg / n), k = leeg % n;
    const opties = [[r - 1, k], [r + 1, k], [r, k - 1], [r, k + 1]].filter(([a, b2]) => a >= 0 && a < n && b2 >= 0 && b2 < n).map(([a, b2]) => a * n + b2).filter((i) => i !== vorig);
    const kies = opties[Math.floor(Math.random() * opties.length)];
    [b[leeg], b[kies]] = [b[kies], b[leeg]]; vorig = leeg; leeg = kies;
    const al = pad.findIndex((p) => p.every((v, j) => v === b[j]));
    if (al >= 0) pad.length = al + 1; else pad.push([...b]);
  }
  return pad;
}

// Zoekt de kortste oplossing (IDA* met afstand per stukje) en geeft het vakje dat je als eerste moet aantikken.
// Duurt het te lang (grote borden), dan null: dan volgt de tip de weg terug.
function besteZet(bord: number[], n: number): number | null {
  const b = [...bord], N = n * n;
  const afst = (v: number, i: number) => Math.abs(Math.floor((v - 1) / n) - Math.floor(i / n)) + Math.abs(((v - 1) % n) - (i % n));
  let h = 0; for (let i = 0; i < N; i++) if (b[i]) h += afst(b[i], i);
  if (h === 0) return null;
  let knopen = 0, eerste = -1;
  const zoek = (leeg: number, g: number, h: number, grens: number, vorig: number): number => {
    const f = g + h; if (f > grens) return f;
    if (h === 0) return -1;
    if (++knopen > 150000) return Infinity;
    let min = Infinity;
    const r = Math.floor(leeg / n), k = leeg % n;
    for (const i of [r > 0 ? leeg - n : -1, r < n - 1 ? leeg + n : -1, k > 0 ? leeg - 1 : -1, k < n - 1 ? leeg + 1 : -1]) {
      if (i < 0 || i === vorig) continue;
      const v = b[i], nh = h - afst(v, i) + afst(v, leeg);
      b[leeg] = v; b[i] = 0;
      const t = zoek(i, g + 1, nh, grens, leeg);
      b[i] = v; b[leeg] = 0;
      if (t === -1) { if (g === 0) eerste = i; return -1; }
      if (t === Infinity) return Infinity;
      if (t < min) min = t;
    }
    return min;
  };
  for (let grens = h; grens < 200;) {
    const t = zoek(b.indexOf(0), 0, h, grens, -1);
    if (t === -1) return eerste;
    if (t === Infinity) return null;
    grens = t;
  }
  return null;
}

// Drie eigen plaatjes, met code getekend (viewBox 300x300).
export function Plaatje({ soort }: { soort: number }) {
  if (soort === 1) return <g>
    <rect width="300" height="300" fill="#a9d0f0" /><circle cx="230" cy="70" r="34" fill="#efc56b" />
    <path d="M0 200q75-30 150 0t150 0v100H0z" fill="#3d8fd1" /><path d="M0 230q75-25 150 0t150 0v70H0z" fill="#1f4e79" />
    <path d="M70 196l40-80 40 80z" fill="#fff" /><path d="M110 116v84" stroke="#163a5b" strokeWidth="5" /><path d="M60 200h110l-14 20H74z" fill="#c8643b" />
    <path d="M30 60q20-14 40 0M200 140q14-10 28 0" stroke="#163a5b" strokeWidth="4" fill="none" strokeLinecap="round" />
  </g>;
  if (soort === 2) return <g>
    <rect width="300" height="300" fill="#163a5b" />
    {[[40, 40], [250, 60], [150, 30], [60, 150], [270, 170], [200, 110]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="#fff" />)}
    <circle cx="90" cy="90" r="40" fill="#f3e2b0" /><circle cx="108" cy="78" r="36" fill="#163a5b" />
    <path d="M150 70l34 70h-68z" fill="#c8643b" /><rect x="132" y="140" width="36" height="70" rx="6" fill="#efc56b" />
    <path d="M140 210l-16 30M160 210l16 30" stroke="#eba07a" strokeWidth="8" strokeLinecap="round" />
    <rect y="250" width="300" height="50" fill="#2b6b55" />
  </g>;
  return <g>
    <rect width="300" height="300" fill="#cfe6f9" /><circle cx="240" cy="60" r="30" fill="#efc56b" />
    <path d="M0 210C80 160 160 170 300 200V300H0z" fill="#5cbd86" /><path d="M0 240C100 220 200 236 300 228V300H0z" fill="#3aa66a" />
    <rect x="190" y="150" width="70" height="60" fill="#f7f3ee" /><path d="M182 154l43-38 43 38z" fill="#c8643b" /><rect x="214" y="176" width="20" height="34" fill="#3d8fd1" />
    <svg x="30" y="110" width="140" height="140" viewBox="0 0 120 120"><Nesto size={120} stemming="rustig" /></svg>
  </g>;
}

export default function Schuifplaatje({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const ronde = useRonde(startLevel, (l) => cfg(band, l), onRound);
  const c = ronde.p;
  const pad = useRef<number[][]>([]); // van het goede plaatje tot nu, zonder rondjes
  const [b, setB] = useState<number[]>(() => { pad.current = husselen(c.n, c.stappen); return pad.current[pad.current.length - 1]; });
  const [zetten, setZetten] = useState(0);
  const [af, setAf] = useState(false);
  const [tips, setTips] = useState(0);
  const [wijs, setWijs] = useState<number | null>(null);
  useEffect(() => {
    pad.current = husselen(c.n, c.stappen);
    setB(pad.current[pad.current.length - 1]); setZetten(0); setAf(false); setTips(0); setWijs(null);
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function schuif(i: number) {
    if (af) return;
    const leeg = b.indexOf(0);
    const [r, k, lr, lk] = [Math.floor(i / c.n), i % c.n, Math.floor(leeg / c.n), leeg % c.n];
    if (r !== lr && k !== lk) return;
    ronde.begin();
    const n = [...b]; // hele rij of kolom schuift mee
    const stap = r === lr ? (k < lk ? -1 : 1) : (r < lr ? -c.n : c.n);
    for (let j = leeg; j !== i; j += stap) n[j] = n[j + stap];
    n[i] = 0;
    const al = pad.current.findIndex((p) => p.every((v, j) => v === n[j]));
    if (al >= 0) pad.current.length = al + 1; else pad.current.push(n);
    setB(n); setZetten((z) => z + 1); setWijs(null);
    if (opgelost(n)) {
      setAf(true);
      ronde.klaar(tips === 0 && zetten + 1 <= c.stappen * 1.5 ? "up" : tips >= 3 || zetten + 1 > c.stappen * 4 ? "down" : "same");
    }
  }
  // Tip: het stukje dat je nu het beste kunt aantikken gaat oplichten.
  function tip() {
    if (af) return;
    let i = besteZet(b, c.n);
    if (i === null && pad.current.length > 1) i = pad.current[pad.current.length - 2].indexOf(0);
    if (i === null) return;
    setTips((t) => t + 1); setWijs(i);
  }
  const z = 300 / c.n;
  return (
    <Kader lang={lang} id="schuifplaatje" titel={tx(lang, vertaald("spel.schuifplaatje.schuifplaatje"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.schuifplaatje.tik-op-een-stukje-naast-het-lege-vakje-o"))}
      voorlezen={leest(band)} klaar={af} result={ronde.result} onNieuw={ronde.nieuw}
      klaarTitel={tx(lang, vertaaldMet("spel.schuifplaatje.het-plaatje-is-heel-in-schuifjes", { a: zetten }))}
      extra={<div className="row pz-tools"><button className="secondary" onClick={tip}>{tx(lang, TIP)}</button></div>}>
      <div className="sch-rij">
        <div className="ks-bord sch-bord" style={{ gridTemplateColumns: `repeat(${c.n}, 1fr)` }}>
          {b.map((v, i) => v === 0 && !af ? <span key={i} className="sch-leeg" /> : (
            <button key={i} className={`sch-stuk ${wijs === i ? "tip" : ""}`} onClick={() => schuif(i)} aria-label={`stukje ${v || c.n * c.n}`}>
              <svg viewBox={`${((v || c.n * c.n) - 1) % c.n * z} ${Math.floor(((v || c.n * c.n) - 1) / c.n) * z} ${z} ${z}`} preserveAspectRatio="none"><Plaatje soort={c.plaatje} /></svg>
              {c.nummers && !af && <small>{v}</small>}
            </button>
          ))}
        </div>
        <div className="sch-voorbeeld" aria-label={ui("ui.kind.games.kast.schuifplaatje.voorbeeld")}><svg viewBox="0 0 300 300"><Plaatje soort={c.plaatje} /></svg></div>
      </div>
    </Kader>
  );
}
