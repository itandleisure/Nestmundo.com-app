import { vertaald } from "../../../../lib/taalpakket";
import { useEffect, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";
import { BORD, NestoBeurt, uitslagNiveau, type Uitslag } from "./bord";

// Zaadjes zaaien: pak alle zaadjes uit een kuiltje aan jouw kant en leg ze één voor één in de volgende
// kuiltjes, tegen de klok in. Valt het laatste zaadje in jouw schuurtje, dan mag je nog een keer. Valt het in een
// leeg kuiltje aan jouw kant, dan krijg je ook de zaadjes van de vogel aan de overkant. Wie de meeste zaadjes heeft, wint.
// Vakjes 0-5 zijn van het kind (onder, links naar rechts), 6 is zijn schuurtje, 7-12 van de vogel, 13 het schuurtje van de vogel.

const SCHUUR = { 1: 6, 2: 13 } as const;
type Wie = 1 | 2;

export function zaai(b: number[], i: number, wie: Wie): { b: number[]; nogEens: boolean } {
  const x = [...b]; let z = x[i], p = i; x[i] = 0;
  while (z > 0) { p = (p + 1) % 14; if (p === SCHUUR[wie === 1 ? 2 : 1]) continue; x[p]++; z--; }
  const eigen = wie === 1 ? p >= 0 && p <= 5 : p >= 7 && p <= 12;
  if (eigen && x[p] === 1 && x[12 - p] > 0) { x[SCHUUR[wie]] += x[12 - p] + 1; x[12 - p] = 0; x[p] = 0; }
  const nogEens = p === SCHUUR[wie];
  // Is een kant leeg, dan gaan de overgebleven zaadjes naar hun eigen schuurtje.
  const kant = (a: number) => x.slice(a, a + 6).reduce((s, v) => s + v, 0);
  if (kant(0) === 0 || kant(7) === 0) {
    x[6] += kant(0); x[13] += kant(7); for (let k = 0; k < 13; k++) if (k !== 6) x[k] = 0;
  }
  return { b: x, nogEens };
}
const kuiltjes = (b: number[], wie: Wie) => (wie === 1 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]).filter((i) => b[i] > 0);
const klaar = (b: number[]) => kuiltjes(b, 1).length === 0 && kuiltjes(b, 2).length === 0;

function vogelZet(b: number[], slim: number): number {
  const z = kuiltjes(b, 2);
  if (Math.random() > slim) return z[Math.floor(Math.random() * z.length)];
  let best = -1e9, keuze = z[0];
  for (const i of z) {
    const { b: na, nogEens } = zaai(b, i, 2);
    const s = na[13] - b[13] - (na[6] - b[6]) + (nogEens ? 3 : 0) + Math.random() * 0.5;
    if (s > best) { best = s; keuze = i; }
  }
  return keuze;
}

function Zaadjes({ n }: { n: number }) {
  const getoond = Math.min(n, 14);
  return <span className="zz-zaad">
    {Array.from({ length: getoond }, (_, k) => <i key={k} style={{ "--a": `${(k * 137) % 360}deg`, "--r": `${k === 0 ? 0 : 7 + (k % 3) * 5}px` } as React.CSSProperties} />)}
    <b>{n}</b>
  </span>;
}

export default function ZaadjesZaaien({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => ({ zaad: g === 0 ? 2 : g === 1 ? 3 : 4, slim: Math.min(1, [0.15, 0.3, 0.5, 0.7][g] + (l - 1) * 0.1) }), onRound);
  const maak = () => Array.from({ length: 14 }, (_, i) => (i === 6 || i === 13 ? 0 : ronde.p.zaad));
  const [b, setB] = useState<number[]>(maak);
  const [uitslag, setUitslag] = useState<Uitslag | null>(null);
  const [denkt, setDenkt] = useState(false);
  const [laatste, setLaatste] = useState<number | null>(null);
  useEffect(() => { setB(maak()); setUitslag(null); setDenkt(false); setLaatste(null); }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function einde(x: number[]) {
    const u: Uitslag = x[6] > x[13] ? "win" : x[6] === x[13] ? "gelijk" : "verlies";
    setUitslag(u); ronde.klaar(uitslagNiveau(u));
  }
  function vogel(x: number[]) {
    setDenkt(true);
    setTimeout(() => {
      const i = vogelZet(x, ronde.p.slim);
      const { b: y, nogEens } = zaai(x, i, 2);
      setB(y); setLaatste(i);
      if (klaar(y)) { setDenkt(false); return einde(y); }
      if (nogEens || kuiltjes(y, 1).length === 0) return vogel(y);
      setDenkt(false);
    }, 750);
  }
  function kies(i: number) {
    if (uitslag || denkt || b[i] === 0 || i > 5) return;
    ronde.begin(); setLaatste(i);
    const { b: x, nogEens } = zaai(b, i, 1);
    setB(x);
    if (klaar(x)) return einde(x);
    if (!nogEens || kuiltjes(x, 1).length === 0) vogel(x);
  }
  const titel = uitslag === "win" ? tx(lang, BORD.gewonnen) : uitslag === "gelijk" ? tx(lang, BORD.gelijk) : tx(lang, BORD.verloren);
  return (
    <Kader lang={lang} id="zaadjeszaaien" titel={tx(lang, vertaald("spel.zaadjeszaaien.zaadjes-zaaien"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.zaadjeszaaien.uitleg"))} voorlezen={leest(band)} klaar={uitslag !== null} result={ronde.result}
      onNieuw={ronde.nieuw} klaarTitel={titel} rustig={uitslag === "verlies"}>
      <NestoBeurt denkt={denkt} tekst={denkt ? tx(lang, BORD.denkt) : uitslag ? "" : tx(lang, BORD.beurt)} />
      <div className="ks-bord zz-bord">
        <div className="zz-schuur vogel" aria-label={tx(lang, BORD.vogel)}><Zaadjes n={b[13]} /><small>{tx(lang, BORD.vogel)}</small></div>
        <div className="zz-rij">
          {[12, 11, 10, 9, 8, 7].map((i) => <div key={i} className={`zz-kuil vogel ${laatste === i ? "net" : ""}`}><Zaadjes n={b[i]} /></div>)}
        </div>
        <div className="zz-rij">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <button key={i} className={`zz-kuil ${b[i] && !denkt && !uitslag ? "kan" : ""} ${laatste === i ? "net" : ""}`} onClick={() => kies(i)}><Zaadjes n={b[i]} /></button>
          ))}
        </div>
        <div className="zz-schuur jij" aria-label={tx(lang, BORD.jij)}><Zaadjes n={b[6]} /><small>{tx(lang, BORD.jij)}</small></div>
      </div>
    </Kader>
  );
}
