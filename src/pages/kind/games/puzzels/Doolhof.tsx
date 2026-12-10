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
  nl: " Het eten zit op slot 🔒, dus haal onderweg de sleutel 🔑. Er zijn meerdere wegen: zoek de kortste!",
  en: " The food is locked 🔒, so pick up the key 🔑 on the way. There are several paths: find the shortest!",
  es: " La comida está bajo llave 🔒, así que recoge la llave 🔑 por el camino. Hay varios caminos: ¡busca el más corto!",
};
const ZOOM_IN = { nl: "🔍 Groter", en: "🔍 Zoom in", es: "🔍 Acercar" };
const ZOOM_UIT = { nl: "🗺️ Hele doolhof", en: "🗺️ Whole maze", es: "🗺️ Todo el laberinto" };
const ZOOM_KEY = "nm-doolhof-zoom";

// Groot doolhof op een klein scherm: standaard ingezoomd. De keuze van het kind wordt onthouden (alleen op dit toestel).
function beginZoom(w: number): number {
  const opgeslagen = Number(localStorage.getItem(ZOOM_KEY));
  if (opgeslagen >= 1) return w >= 11 ? opgeslagen : 1;
  return w >= 15 && window.innerWidth < 800 ? 2 : 1;
}

export default function Doolhof({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => ({ d: maakDoolhof(doolhofConfig(band, l)), f: FIGUREN[Math.floor(Math.random() * FIGUREN.length)] }), onRound);
  const { d, f } = ronde.p;
  return (
    <Kader lang={lang} id="doolhof" titel={tx(lang, { nl: "Doolhof", en: "Maze", es: "Laberinto" })} lvl={ronde.lvl}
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
  const FW = w * S + 8, FH = h * S + 8;
  const kanZoomen = w >= 11;
  const [zoom, setZoomState] = useState(() => beginZoom(w));
  const setZoom = (z: number) => { setZoomState(z); try { localStorage.setItem(ZOOM_KEY, String(z)); } catch { /* geen opslag */ } };

  // Ingezoomd: het beeld loopt mee met het dier (zachtjes schuiven).
  const doelKijk = (() => {
    const vw = FW / zoom, vh = FH / zoom;
    const cx = (hier % w) * S + S / 2, cy = Math.floor(hier / w) * S + S / 2;
    const x = Math.min(Math.max(cx - vw / 2, -4), FW - 4 - vw), y = Math.min(Math.max(cy - vh / 2, -4), FH - 4 - vh);
    return { x, y, vw, vh };
  })();
  const [kijk, setKijk] = useState(doelKijk);
  const kijkRef = useRef(kijk);
  useEffect(() => {
    const van = kijkRef.current, naar = doelKijk;
    if (Object.keys(naar).every((k) => Math.abs(van[k as keyof typeof van] - naar[k as keyof typeof naar]) < 0.5)) return;
    const snel = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now(), duur = snel ? 0 : 220;
    let raf = 0;
    const stap = (t: number) => {
      const p = duur ? Math.min(1, (t - t0) / duur) : 1, e = 1 - (1 - p) * (1 - p);
      const k = { x: van.x + (naar.x - van.x) * e, y: van.y + (naar.y - van.y) * e, vw: van.vw + (naar.vw - van.vw) * e, vh: van.vh + (naar.vh - van.vh) * e };
      kijkRef.current = k; setKijk(k);
      if (p < 1) raf = requestAnimationFrame(stap);
    };
    raf = requestAnimationFrame(stap);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doelKijk.x, doelKijk.y, doelKijk.vw, doelKijk.vh]);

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

  // Vinger-positie omrekenen naar een vakje; werkt ook als er ingezoomd is.
  const vakVan = (e: React.PointerEvent) => {
    const el = svg.current!, m = el.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const c = Math.floor(p.x / S), r = Math.floor(p.y / S);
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
      <svg ref={svg} className="pz-svg dh-svg" viewBox={`${kijk.x} ${kijk.y} ${kijk.vw} ${kijk.vh}`}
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
        <div className="row pz-tools dh-tools">
          {kanZoomen && zoom > 1 && (
            // Kleine kaart van het hele doolhof, zodat je ingezoomd toch ziet waar de sleutel en het eten liggen.
            <svg className="dh-kaart" viewBox={`-4 -4 ${FW} ${FH}`} onClick={() => setZoom(1)} role="img"
              aria-label={tx(lang, ZOOM_UIT)}>
              <rect x="-4" y="-4" width={FW} height={FH} rx="14" fill="#fff" />
              <path d={muren} stroke="#1f4e79" strokeWidth={8} strokeLinecap="round" fill="none" opacity=".55" />
              <rect x={kijk.x} y={kijk.y} width={kijk.vw} height={kijk.vh} fill="#c8643b" fillOpacity=".12" stroke="#c8643b" strokeWidth={10} rx="10" />
              {d.sleutel !== null && !sleutel && em(d.sleutel, "🔑", 2.2)}
              {em(d.doel, doelEmoji, 2.2)}
              <circle cx={(hier % w) * S + S / 2} cy={Math.floor(hier / w) * S + S / 2} r={S * 0.9} fill="#c8643b" />
            </svg>
          )}
          {kanZoomen && zoom < 3 && <button className="secondary" onClick={() => setZoom(zoom + 1)}>{tx(lang, ZOOM_IN)}</button>}
          {kanZoomen && zoom > 1 && <button className="secondary" onClick={() => setZoom(1)}>{tx(lang, ZOOM_UIT)}</button>}
          <button className="secondary" onClick={tip}>{tx(lang, TIP)}</button>
        </div>
      )}
    </>
  );
}
