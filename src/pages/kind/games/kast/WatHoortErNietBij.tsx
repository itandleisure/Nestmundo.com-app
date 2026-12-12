import { vertaald } from "../../../../lib/taalpakket";
import { useEffect, useMemo, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { speak } from "../../../../lib/words";
import { GROEP, kies, leest, type SpelProps } from "./gemeen";
import { rnd, schudden, Stippen, useReeks } from "./reeks";

// Wat hoort er niet bij? Eén plaatje (of getal) past niet bij de rest. Na het goede antwoord zegt Nesto waarom.
// Kleuters: groepen die heel anders zijn (dieren en fruit). 8-9 jaar: groepen die op elkaar lijken (zee en boerderij).
// 10-12 jaar: ook getallen (even, oneven, tafel van 3, priemgetallen, kwadraten).

const GROEPEN: Record<string, string[]> = {
  dieren: ["🐶", "🐱", "🐰", "🐻", "🦊", "🐼", "🐸", "🐵"],
  fruit: ["🍎", "🍌", "🍐", "🍇", "🍓", "🍒", "🍉", "🍍"],
  voertuigen: ["🚗", "🚌", "🚲", "🚂", "✈️", "🚜", "🛵", "🚀"],
  kleding: ["👕", "👖", "👗", "🧦", "🧢", "👟", "🧤", "🧣"],
  muziek: ["🎸", "🥁", "🎺", "🎻", "🎹", "🪗"],
  groente: ["🥕", "🥦", "🌽", "🥒", "🍅", "🥬", "🧅", "🫑"],
  weer: ["☀️", "🌧️", "❄️", "⛈️", "🌈", "☁️", "🌪️"],
  zee: ["🐟", "🐙", "🦀", "🐬", "🐳", "🦈", "🐠", "🦑"],
  boerderij: ["🐄", "🐖", "🐑", "🐓", "🐐", "🐴", "🐇"],
  vliegers: ["🦋", "🐝", "🐦", "🦅", "🦉", "🐞", "🦇"],
  water: ["⛵", "🚤", "🛶", "🚢", "⛴️"],
  weg: ["🚗", "🚌", "🚛", "🚕", "🏍️", "🚲", "🚓"],
  sport: ["⚽", "🏀", "🎾", "🏐", "🏈", "⚾", "🏓"],
  gereedschap: ["🔨", "🪚", "🔧", "🪛", "📏", "🪓"],
  keuken: ["🍴", "🥄", "🔪", "🍳", "🥣", "🫖"],
  bloemen: ["🌷", "🌻", "🌹", "🌼", "🌸", "💐"],
};
const VER: [string, string][] = [["dieren", "fruit"], ["dieren", "voertuigen"], ["fruit", "kleding"], ["voertuigen", "dieren"], ["kleding", "fruit"],
  ["muziek", "dieren"], ["groente", "voertuigen"], ["weer", "fruit"], ["bloemen", "voertuigen"], ["sport", "dieren"]];
const DICHT: [string, string][] = [["zee", "boerderij"], ["boerderij", "zee"], ["water", "weg"], ["weg", "water"], ["fruit", "groente"],
  ["groente", "fruit"], ["vliegers", "boerderij"], ["gereedschap", "keuken"], ["keuken", "gereedschap"]];
const priem = (n: number) => n > 1 && Array.from({ length: n - 2 }, (_, i) => i + 2).every((d) => n % d);
const GETAL: Record<string, (n: number) => boolean> = {
  even: (n) => n % 2 === 0, oneven: (n) => n % 2 === 1, drie: (n) => n % 3 === 0, vijf: (n) => n % 5 === 0,
  priem, kwadraat: (n) => Number.isInteger(Math.sqrt(n)),
};

function vraag(g: number, l: number) {
  const n = g === 0 ? (l <= 2 ? 3 : 4) : g === 1 ? 4 : 5;
  if (g === 3 && (l >= 2 && Math.random() < 0.5)) {
    const soort = kies(l <= 3 ? ["even", "oneven", "drie", "vijf"] : ["even", "oneven", "drie", "priem", "kwadraat"]);
    const t = GETAL[soort], max = soort === "kwadraat" ? 100 : 60;
    const goed = new Set<number>(), p = { n: 0 };
    while (goed.size < n - 1 && p.n++ < 2000) { const x = rnd(2, max); if (t(x)) goed.add(x); }
    let uit = rnd(2, max); while (t(uit)) uit = rnd(2, max);
    const items = schudden([...[...goed].map((x) => ({ t: String(x), uit: false })), { t: String(uit), uit: true }]);
    return { items, groep: soort, getal: true };
  }
  const [a, b] = kies(g <= 1 ? VER : l <= 2 ? VER : DICHT);
  const bij = schudden(GROEPEN[a].filter((x) => !GROEPEN[b].includes(x))).slice(0, n - 1);
  const uit = kies(GROEPEN[b].filter((x) => !GROEPEN[a].includes(x)));
  return { items: schudden([...bij.map((t) => ({ t, uit: false })), { t: uit, uit: true }]), groep: a, getal: false };
}

export default function WatHoortErNietBij({ lang = "nl", band = "3-5", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => ({ l }), onRound);
  const reeks = useReeks(ronde, 6);
  const v = useMemo(() => vraag(g, ronde.p.l), [ronde.id, reeks.nr, g]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mis, setMis] = useState<number[]>([]);
  const [waarom, setWaarom] = useState<string | null>(null);
  useEffect(() => { setMis([]); setWaarom(null); }, [v]);
  function tik(i: number) {
    if (waarom || mis.includes(i)) return;
    if (!v.items[i].uit) { setMis([...mis, i]); reeks.fout(); return; }
    const zin = tx(lang, vertaald("spel.nietbij.goed")).replace("{c}", tx(lang, vertaald(`spel.nietbij.groep.${v.groep}`)));
    setWaarom(zin); speak(zin, lang);
    setTimeout(() => reeks.goed(), 2200);
  }
  return (
    <Kader lang={lang} id="nietbij" titel={tx(lang, vertaald("spel.nietbij.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.nietbij.uitleg"))} voorlezen={leest(band)}
      klaar={reeks.klaar} result={ronde.result} onNieuw={ronde.nieuw} klaarTitel={tx(lang, vertaald("spel.nietbij.klaar"))}>
      <Stippen n={reeks.aantal} nu={reeks.nr} />
      <div className={`k2-veld nb-veld ${v.getal ? "getal" : ""}`}>
        {v.items.map((it, i) => <button key={`${reeks.nr}-${i}`} className={`nb-ding ${mis.includes(i) ? "mis" : ""} ${waarom && it.uit ? "uit" : ""}`}
          onClick={() => tik(i)}>{it.t}</button>)}
      </div>
      <p className="k2-opdracht nb-waarom">{waarom ?? " "}</p>
    </Kader>
  );
}
