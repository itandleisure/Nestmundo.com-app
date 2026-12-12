import { vertaald } from "../../../../lib/taalpakket";
import { useEffect, useMemo, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, kies, leest, type SpelProps } from "./gemeen";
import { schudden, Stippen, useReeks } from "./reeks";

// Patroon: een rij vormen met een gat. Welke vorm hoort in het gat?
// Kleuters: kleur of vorm herhaalt zich (AB, AAB). 6-7 jaar: langere patronen, het gat kan ook in het midden.
// 8-9 jaar: kleur en vorm lopen elk in hun eigen ritme. 10-12 jaar: ook draaiende en groeiende patronen.

interface Stuk { v: number; k: number; r: number; n: number }
const KLEUR = ["#c8643b", "#3d8fd1", "#3aa66a", "#efc56b", "#1f4e79"];
const gelijk = (a: Stuk, b: Stuk) => a.v === b.v && a.k === b.k && a.r % 360 === b.r % 360 && a.n === b.n;

function Vorm({ s }: { s: Stuk }) {
  const kl = KLEUR[s.k];
  const een = (x: number, y: number, z: number, key: number) => {
    const p = { fill: kl };
    if (s.v === 0) return <circle key={key} cx={x} cy={y} r={z} {...p} />;
    if (s.v === 1) return <rect key={key} x={x - z} y={y - z} width={z * 2} height={z * 2} rx={z * .25} {...p} />;
    if (s.v === 2) return <path key={key} d={`M${x} ${y - z}L${x + z} ${y + z * .8}H${x - z}z`} {...p} />;
    if (s.v === 3) return <path key={key} d={`M${x - z} ${y + z * .5}L${x} ${y - z}l${z} ${z * 1.5}h-${z * .6}v${z * .5}h-${z * .8}v-${z * .5}z`} {...p} />; // pijl
    return <path key={key} d={`M${x} ${y - z}l${z * .3} ${z * .65} ${z * .7} .1-${z * .55} ${z * .45}.2 ${z * .7}-${z * .65}-${z * .38}-${z * .65} ${z * .38}.2-${z * .7}-${z * .55}-${z * .45} ${z * .7}-.1z`} {...p} />;
  };
  const plekken = s.n === 1 ? [[50, 50]] : s.n === 2 ? [[30, 50], [70, 50]] : s.n === 3 ? [[50, 28], [28, 70], [72, 70]] : s.n === 4 ? [[30, 30], [70, 30], [30, 70], [70, 70]] : [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]];
  const z = s.n === 1 ? 34 : s.n <= 3 ? 20 : 16;
  return <svg viewBox="0 0 100 100" style={{ transform: `rotate(${s.r}deg)` }}>{plekken.map(([x, y], i) => een(x, y, z, i))}</svg>;
}

function vraag(g: number, l: number) {
  const lengte = g === 0 ? 6 : 8;
  let rij: Stuk[] = [];
  const soort = g <= 1 ? "eenheid" : g === 2 ? (l <= 2 ? "eenheid" : "twee") : kies(l <= 2 ? ["twee", "draai"] : ["twee", "draai", "groei", "groei"]);
  if (soort === "eenheid") {
    const eenheden = g === 0 ? (l <= 2 ? ["AB"] : l <= 4 ? ["AB", "AAB", "ABB"] : ["AAB", "ABC", "ABB"]) : ["ABC", "AABB", "ABB", "ABCD", "AABC"];
    const e = kies(eenheden);
    const vormen = schudden([0, 1, 2, 4]), kleuren = schudden([0, 1, 2, 3]);
    const wat = g === 0 ? (l <= 3 ? kies(["kleur", "vorm"]) : "beide") : kies(["kleur", "vorm", "beide"]);
    const vast = { v: vormen[0], k: kleuren[0] };
    rij = Array.from({ length: lengte }, (_, i) => {
      const x = e.charCodeAt(i % e.length) - 65;
      return { v: wat === "kleur" ? vast.v : vormen[x], k: wat === "vorm" ? vast.k : kleuren[x], r: 0, n: 1 };
    });
  } else if (soort === "twee") {
    const pv = kies([2, 3]), pk = pv === 2 ? 3 : kies([2, 4]);
    const vormen = schudden([0, 1, 2, 4]), kleuren = schudden([0, 1, 2, 3, 4]);
    rij = Array.from({ length: lengte }, (_, i) => ({ v: vormen[i % pv], k: kleuren[i % pk], r: 0, n: 1 }));
  } else if (soort === "draai") {
    const stap = kies([45, 90, -90, 135]), k = kies([0, 1, 2, 3]);
    rij = Array.from({ length: lengte }, (_, i) => ({ v: 3, k: l >= 4 ? (i % 2 ? k : (k + 1) % 5) : k, r: ((i * stap) % 360 + 360) % 360, n: 1 }));
  } else {
    const begin = kies([1, 1, 2]), k = kies([0, 1, 2, 3]), v = kies([0, 1, 4]);
    rij = Array.from({ length: 6 - begin }, (_, i) => ({ v, k, r: 0, n: begin + i }));
  }
  const gat = g === 0 || l <= 2 || soort === "groei" ? rij.length - 1 : 2 + Math.floor(Math.random() * (rij.length - 2));
  const goed = rij[gat];
  const opties: Stuk[] = [goed];
  const maak = (): Stuk => {
    const w = kies(soort === "draai" ? ["r", "r", "k"] : soort === "groei" ? ["n", "n", "k"] : ["v", "k"]);
    if (w === "r") return { ...goed, r: (goed.r + kies([45, 90, 180, 270])) % 360 };
    if (w === "n") return { ...goed, n: Math.max(1, Math.min(5, goed.n + kies([-2, -1, 1]))) };
    if (w === "k") return { ...goed, k: (goed.k + 1 + Math.floor(Math.random() * 3)) % 5 };
    return { ...goed, v: kies([0, 1, 2, 4].filter((x) => x !== goed.v)) };
  };
  let p = 0;
  while (opties.length < (g === 0 ? 3 : 4) && p++ < 200) { const o = maak(); if (!opties.some((x) => gelijk(x, o))) opties.push(o); }
  return { rij, gat, opties: schudden(opties) };
}

export default function Patroon({ lang = "nl", band = "3-5", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => ({ l }), onRound);
  const reeks = useReeks(ronde, g === 0 ? 5 : 6);
  const v = useMemo(() => vraag(g, ronde.p.l), [ronde.id, reeks.nr, g]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mis, setMis] = useState<number[]>([]);
  const [goed, setGoed] = useState(false);
  useEffect(() => { setMis([]); setGoed(false); }, [v]);
  function kiesStuk(i: number) {
    if (goed || mis.includes(i)) return;
    if (gelijk(v.opties[i], v.rij[v.gat])) { setGoed(true); setTimeout(() => reeks.goed(), 600); }
    else { setMis([...mis, i]); reeks.fout(); }
  }
  return (
    <Kader lang={lang} id="patroon" titel={tx(lang, vertaald("spel.patroon.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.patroon.uitleg"))} voorlezen={leest(band)}
      klaar={reeks.klaar} result={ronde.result} onNieuw={ronde.nieuw} klaarTitel={tx(lang, vertaald("spel.patroon.klaar"))}>
      <Stippen n={reeks.aantal} nu={reeks.nr} />
      <div className="k2-veld pt-rij">
        {v.rij.map((s, i) => <span key={i} className={`pt-vak ${i === v.gat ? (goed ? "gevuld" : "gat") : ""}`}>
          {(i !== v.gat || goed) && <Vorm s={s} />}{i === v.gat && !goed && "?"}</span>)}
      </div>
      <div className="k2-keuzes">
        {v.opties.map((s, i) => <button key={`${reeks.nr}-${i}`} className={`k2-knop pt-optie ${mis.includes(i) ? "mis" : ""}`} disabled={mis.includes(i)} onClick={() => kiesStuk(i)}><Vorm s={s} /></button>)}
      </div>
    </Kader>
  );
}
