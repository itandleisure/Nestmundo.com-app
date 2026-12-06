import { useEffect, useMemo, useRef, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";
import Kader, { TIP, tx } from "./Kader";
import { BOVEN, LINKS, buren, doolhofConfig, FIGUREN, maakDoolhof, type Doolhof as DoolhofPuzzel } from "./doolhof";
import { useRonde } from "./ronde";

// Doolhof: veeg met je vinger door de gangen (of gebruik de pijltjestoetsen).

const UITLEG = {
  nl: "Veeg met je vinger door de gangen en breng het dier naar zijn eten.",
  en: "Swipe through the paths and bring the animal to its food.",
  es: "Desliza el dedo por los pasillos y lleva al animal hasta su comida.",
};
const SLEUTEL = {
  nl: " Pak eerst de sleutel, anders blijft het slot dicht.",
  en: " Get the key first, or the lock stays shut.",
  es: " Primero coge la llave, si no, el candado sigue cerrado.",
};

export default function Doolhof({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => ({ d: maakDoolhof(doolhofConfig(band, l)), f: FIGUREN[Math.floor(Math.random() * FIGUREN.length)] }), onRound);
  const { d, f } = ronde.p;
  return (
    <Kader lang={lang} emoji="🌀" titel={tx(lang, { nl: "Doolhof", en: "Maze", es: "Laberinto" })} lvl={ronde.lvl}
      uitleg={tx(lang, UITLEG) + (d.sleutel !== null ? tx(lang, SLEUTEL) : "")} voorlezen={band === "3-5" || band === "6-7"}
      klaar={ronde.result !== null} result={ronde.result} onNieuw={ronde.nieuw}>
      <Bord key={ronde.id} lang={lang} d={d} wie={f.wie} doelEmoji={f.doel} onBegin={ronde.begin} onKlaar={ronde.klaar} />
    </Kader>
  );
}

function pad(d: DoolhofPuzzel, van: number, naar: number): number[] {
  const vorige = new Map<number, number>([[van, -1]]);
  const rij = [van];
  while (rij.length) {
    const x = rij.shift()!;
    if (x === naar) break;
    for (const y of buren(d, x)) if (!vorige.has(y)) { vorige.set(y, x); rij.push(y); }
  }
  const out: number[] = [];
  for (let x = naar; x !== -1; x = vorige.get(x)!) out.unshift(x);
  return out;
}

function Bord({ lang, d, wie, doelEmoji, onBegin, onKlaar }: {
  lang: string; d: DoolhofPuzzel; wie: string; doelEmoji: string; onBegin: () => void; onKlaar: (r: RoundResult) => void;
}) {
  const [spoor, setSpoor] = useState<number[]>([d.start]);
  const [stappen, setStappen] = useState(0);
  const [sleutel, setSleutel] = useState(d.sleutel === null);
  const [tips, setTips] = useState(0);
  const [hulp, setHulp] = useState<number[] | null>(null);
  const [klaar, setKlaar] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const omlaag = useRef(false);
  const hier = spoor[spoor.length - 1];
  const S = 40, { w, h } = d;

  function stapNaar(n: number) {
    if (klaar || !buren(d, hier).includes(n)) return false;
    onBegin();
    const nieuwSpoor = spoor.length >= 2 && spoor[spoor.length - 2] === n ? spoor.slice(0, -1) : [...spoor, n];
    setSpoor(nieuwSpoor);
    const st = stappen + 1;
    setStappen(st);
    let heeft = sleutel;
    if (!heeft && n === d.sleutel) { heeft = true; setSleutel(true); }
    if (n === d.doel && heeft) {
      setKlaar(true);
      onKlaar(tips === 0 && st <= d.kortste * 1.6 ? "up" : tips >= 2 || st > d.kortste * 3 ? "down" : "same");
    }
    return true;
  }

  // Naar een vakje in dezelfde rij of kolom lopen zolang er geen muur is.
  function loopNaar(doel: number) {
    let x = hier;
    const stappenLijst: number[] = [];
    while (x !== doel) {
      const r = Math.floor(x / w), c = x % w, tr = Math.floor(doel / w), tc = doel % w;
      if (r !== tr && c !== tc) break;
      const n = r === tr ? x + Math.sign(tc - c) : x + Math.sign(tr - r) * w;
      if (!buren(d, x).includes(n)) break;
      stappenLijst.push(n); x = n;
    }
    if (stappenLijst.length) {
      // Eén voor één, zodat sleutel en spoor goed bijgehouden worden.
      let s = [...spoor], st = stappen, heeft = sleutel;
      for (const n of stappenLijst) {
        s = s.length >= 2 && s[s.length - 2] === n ? s.slice(0, -1) : [...s, n];
        st++;
        if (!heeft && n === d.sleutel) heeft = true;
        if (n === d.doel && heeft) break;
      }
      onBegin();
      setSpoor(s); setStappen(st); setSleutel(heeft);
      if (s[s.length - 1] === d.doel && heeft && !klaar) {
        setKlaar(true);
        onKlaar(tips === 0 && st <= d.kortste * 1.6 ? "up" : tips >= 2 || st > d.kortste * 3 ? "down" : "same");
      }
    }
  }

  const vakVan = (e: React.PointerEvent) => {
    const b = svg.current!.getBoundingClientRect();
    const c = Math.floor(((e.clientX - b.left) / b.width) * w), r = Math.floor(((e.clientY - b.top) / b.height) * h);
    return r >= 0 && c >= 0 && r < h && c < w ? r * w + c : null;
  };

  useEffect(() => {
    const toets = (e: KeyboardEvent) => {
      const r = Math.floor(hier / w), c = hier % w;
      const n = { ArrowUp: r > 0 ? hier - w : -1, ArrowDown: r < h - 1 ? hier + w : -1, ArrowLeft: c > 0 ? hier - 1 : -1, ArrowRight: c < w - 1 ? hier + 1 : -1 }[e.key];
      if (n !== undefined) { e.preventDefault(); if (n >= 0) stapNaar(n); }
    };
    window.addEventListener("keydown", toets);
    return () => window.removeEventListener("keydown", toets);
  });

  function tip() {
    const naar = !sleutel && d.sleutel !== null ? d.sleutel : d.doel;
    setHulp(pad(d, hier, naar).slice(0, Math.max(4, Math.ceil(d.kortste / 3))));
    setTips((t) => t + 1);
    setTimeout(() => setHulp(null), 2500);
  }

  const midden = (i: number) => `${(i % w) * S + S / 2},${Math.floor(i / w) * S + S / 2}`;
  const muren = useMemo(() => {
    const out: string[] = [];
    for (let i = 0; i < w * h; i++) {
      const x = (i % w) * S, y = Math.floor(i / w) * S;
      if (!(d.open[i] & BOVEN)) out.push(`M${x} ${y}h${S}`);
      if (!(d.open[i] & LINKS)) out.push(`M${x} ${y}v${S}`);
    }
    out.push(`M${w * S} 0v${h * S}M0 ${h * S}h${w * S}`);
    return out.join("");
  }, [d, w, h]);
  const em = (i: number, t: string, schaal = 0.7) => (
    <text x={(i % w) * S + S / 2} y={Math.floor(i / w) * S + S / 2 + S * schaal * 0.36} fontSize={S * schaal} textAnchor="middle">{t}</text>
  );

  return (
    <>
      <svg ref={svg} className="pz-svg dh-svg" viewBox={`-4 -4 ${w * S + 8} ${h * S + 8}`}
        onPointerDown={(e) => { omlaag.current = true; (e.currentTarget as Element).setPointerCapture(e.pointerId); const v = vakVan(e); if (v !== null) loopNaar(v); }}
        onPointerMove={(e) => { if (!omlaag.current) return; const v = vakVan(e); if (v !== null && v !== hier) loopNaar(v); }}
        onPointerUp={() => { omlaag.current = false; }} onPointerCancel={() => { omlaag.current = false; }}>
        <rect x="-4" y="-4" width={w * S + 8} height={h * S + 8} rx="14" fill="#fff" />
        {hulp && <polyline points={hulp.map(midden).join(" ")} fill="none" stroke="#ffd54a" strokeWidth={S * 0.3} strokeLinecap="round" strokeLinejoin="round" opacity=".8" />}
        <polyline points={spoor.map(midden).join(" ")} fill="none" stroke="#c8643b" strokeWidth={S * 0.22} strokeLinecap="round" strokeLinejoin="round" opacity=".55" />
        <path d={muren} stroke="#1f4e79" strokeWidth={w > 12 ? 4 : 5} strokeLinecap="round" fill="none" />
        {d.sleutel !== null && !sleutel && em(d.sleutel, "🔑")}
        {em(d.doel, doelEmoji)}
        {!sleutel && em(d.doel, "🔒", 0.4)}
        {em(hier, wie, 0.8)}
      </svg>
      {!klaar && (
        <div className="row pz-tools">
          <button className="secondary" onClick={tip}>{tx(lang, TIP)}</button>
        </div>
      )}
    </>
  );
}
