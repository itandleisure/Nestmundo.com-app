import { vertaald } from "../../../../lib/taalpakket";
import { useEffect, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { Bes, Blad, GROEP, leest, type SpelProps } from "./gemeen";
import { BORD, NestoBeurt, uitslagNiveau, type Uitslag } from "./bord";

// Dag en Nacht: leg een blaadje zo dat je bessen van de vogel insluit (recht of schuin). Ingesloten bessen
// worden blaadjes. Wie aan het eind de meeste stukken heeft, wint. Kleuters spelen op een klein bord.

type Vak = 0 | 1 | 2; // 0 leeg, 1 kind, 2 vogel
const RICHT = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

function start(n: number): Vak[] {
  const b = Array(n * n).fill(0) as Vak[]; const m = n / 2;
  b[(m - 1) * n + m - 1] = 2; b[m * n + m] = 2; b[(m - 1) * n + m] = 1; b[m * n + m - 1] = 1;
  return b;
}
export function omgedraaid(b: Vak[], n: number, i: number, wie: Vak): number[] {
  if (b[i]) return [];
  const r0 = Math.floor(i / n), k0 = i % n, tegen = wie === 1 ? 2 : 1, uit: number[] = [];
  for (const [dr, dk] of RICHT) {
    const rij: number[] = []; let r = r0 + dr, k = k0 + dk;
    while (r >= 0 && r < n && k >= 0 && k < n && b[r * n + k] === tegen) { rij.push(r * n + k); r += dr; k += dk; }
    if (rij.length && r >= 0 && r < n && k >= 0 && k < n && b[r * n + k] === wie) uit.push(...rij);
  }
  return uit;
}
const zetten = (b: Vak[], n: number, wie: Vak) => b.map((_, i) => i).filter((i) => omgedraaid(b, n, i, wie).length > 0);
function speel(b: Vak[], n: number, i: number, wie: Vak): Vak[] {
  const x = [...b]; x[i] = wie; omgedraaid(b, n, i, wie).forEach((j) => { x[j] = wie; }); return x;
}
function waarde(n: number, i: number) {
  const r = Math.floor(i / n), k = i % n, rand = (v: number) => v === 0 || v === n - 1;
  if (rand(r) && rand(k)) return 12; // hoek
  if ((r <= 1 || r >= n - 2) && (k <= 1 || k >= n - 2)) return -4; // naast de hoek
  return rand(r) || rand(k) ? 3 : 0;
}
function vogelZet(b: Vak[], n: number, slim: number): number | null {
  const z = zetten(b, n, 2);
  if (!z.length) return null;
  if (Math.random() > slim) return z[Math.floor(Math.random() * z.length)];
  let best = -1e9, keuze = z[0];
  for (const i of z) {
    const na = speel(b, n, i, 2);
    const s = omgedraaid(b, n, i, 2).length + waarde(n, i) - zetten(na, n, 1).length * 0.5 + Math.random();
    if (s > best) { best = s; keuze = i; }
  }
  return keuze;
}
const tel = (b: Vak[], w: Vak) => b.filter((v) => v === w).length;

export default function DagEnNacht({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => ({ n: g === 0 ? 4 : g === 1 ? 6 : 8, slim: Math.min(1, [0.1, 0.3, 0.5, 0.65][g] + (l - 1) * 0.1) }), onRound);
  const { n, slim } = ronde.p;
  const [b, setB] = useState<Vak[]>(() => start(n));
  const [uitslag, setUitslag] = useState<Uitslag | null>(null);
  const [denkt, setDenkt] = useState(false);
  const [melding, setMelding] = useState("");
  useEffect(() => { setB(start(n)); setUitslag(null); setDenkt(false); setMelding(""); }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const mijn = uitslag || denkt ? [] : zetten(b, n, 1);
  function einde(x: Vak[]) {
    const a = tel(x, 1), v = tel(x, 2), u: Uitslag = a > v ? "win" : a === v ? "gelijk" : "verlies";
    setUitslag(u); ronde.klaar(uitslagNiveau(u));
  }
  function vogel(x: Vak[]) {
    setDenkt(true);
    setTimeout(() => {
      const v = vogelZet(x, n, slim);
      let y = x;
      if (v !== null) { y = speel(x, n, v, 2); setB(y); }
      if (zetten(y, n, 1).length) { setDenkt(false); setMelding(v === null ? tx(lang, BORD.overslaan) : ""); return; }
      if (zetten(y, n, 2).length) { setMelding(tx(lang, BORD.overslaan)); return vogel(y); }
      setDenkt(false); einde(y);
    }, 550);
  }
  function zet(i: number) {
    if (!mijn.includes(i)) return;
    ronde.begin(); setMelding("");
    const x = speel(b, n, i, 1); setB(x);
    if (zetten(x, n, 2).length) return vogel(x);
    if (zetten(x, n, 1).length) { setMelding(tx(lang, BORD.overslaan)); return; }
    einde(x);
  }
  const titel = uitslag === "win" ? tx(lang, BORD.gewonnen) : uitslag === "gelijk" ? tx(lang, BORD.gelijk) : tx(lang, BORD.verloren);
  return (
    <Kader lang={lang} id="dagennacht" titel={tx(lang, vertaald("spel.dagennacht.dag-en-nacht"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.dagennacht.uitleg"))} voorlezen={leest(band)} klaar={uitslag !== null} result={ronde.result}
      onNieuw={ronde.nieuw} klaarTitel={titel} rustig={uitslag === "verlies"}>
      <div className="dn-stand">
        <span><Blad klein /> {tx(lang, BORD.jij)}: <b>{tel(b, 1)}</b></span>
        <NestoBeurt denkt={denkt} tekst={denkt ? tx(lang, BORD.denkt) : melding || (uitslag ? "" : tx(lang, BORD.beurt))} />
        <span><Bes klein /> {tx(lang, BORD.vogel)}: <b>{tel(b, 2)}</b></span>
      </div>
      <div className="ks-bord dn-bord" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {b.map((v, i) => (
          <button key={i} className={`dn-vak ${mijn.includes(i) ? "kan" : ""}`} onClick={() => zet(i)}
            aria-label={["leeg", "blaadje", "bes"][v]}>{v === 1 ? <Blad key={`b${i}${v}`} /> : v === 2 ? <Bes key={`v${i}${v}`} /> : null}</button>
        ))}
      </div>
    </Kader>
  );
}
