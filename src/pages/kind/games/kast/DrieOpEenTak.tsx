import { useEffect, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { Bes, Blad, GROEP, leest, type SpelProps } from "./gemeen";

// Drie op een tak: om de beurt een blaadje (jij) of een bes (de vogel). Drie op een rij wint.
// De vogel speelt slimmer naarmate het niveau en de leeftijdsgroep hoger zijn.

const LIJNEN = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
type Vak = 0 | 1 | 2; // 0 leeg, 1 kind, 2 vogel

export function winnaar(b: Vak[]): { wie: Vak; lijn: number[] } | null {
  for (const l of LIJNEN) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return { wie: b[l[0]], lijn: l };
  return null;
}
function minimax(b: Vak[], beurt: Vak): number {
  const w = winnaar(b);
  if (w) return w.wie === 2 ? 1 : -1;
  if (!b.includes(0)) return 0;
  const scores = b.map((v, i) => (v ? null : minimax(b.map((x, j) => (j === i ? beurt : x)) as Vak[], beurt === 2 ? 1 : 2))).filter((x): x is number => x !== null);
  return beurt === 2 ? Math.max(...scores) : Math.min(...scores);
}
function vogelZet(b: Vak[], slim: number): number {
  const vrij = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (Math.random() > slim) return vrij[Math.floor(Math.random() * vrij.length)];
  let best = -2, zetten: number[] = [];
  for (const i of vrij) {
    const s = minimax(b.map((x, j) => (j === i ? 2 : x)) as Vak[], 1);
    if (s > best) { best = s; zetten = [i]; } else if (s === best) zetten.push(i);
  }
  return zetten[Math.floor(Math.random() * zetten.length)];
}

const UITLEG = {
  nl: "Jij legt blaadjes, de vogel legt bessen. Wie het eerst drie op een rij heeft, wint!",
  en: "You place leaves, the bird places berries. Three in a row wins!",
  es: "Tú pones hojas, el pájaro pone bayas. ¡Gana quien haga tres en raya!",
};

export default function DrieOpEenTak({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  // Slimheid van de vogel: kans dat hij de beste zet doet.
  const slim = (l: number) => Math.min(1, [0.15, 0.35, 0.55, 0.75][GROEP[band]] + (l - 1) * 0.1);
  const ronde = useRonde(startLevel, (l) => ({ slim: slim(l), vogelBegint: Math.random() < 0.5 }), onRound);
  const [b, setB] = useState<Vak[]>(Array(9).fill(0));
  const [uitslag, setUitslag] = useState<"win" | "gelijk" | "verlies" | null>(null);
  const [denkt, setDenkt] = useState(false);
  useEffect(() => {
    setB(ronde.p.vogelBegint ? (() => { const n = Array(9).fill(0) as Vak[]; n[vogelZet(n, ronde.p.slim)] = 2; return n; })() : Array(9).fill(0));
    setUitslag(null);
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function zet(i: number) {
    if (b[i] || uitslag || denkt) return;
    ronde.begin();
    let n = b.map((x, j) => (j === i ? 1 : x)) as Vak[];
    const klaar = (u: "win" | "gelijk" | "verlies") => { setUitslag(u); ronde.klaar(u === "win" ? "up" : u === "gelijk" ? "same" : "down"); };
    if (winnaar(n)) { setB(n); return klaar("win"); }
    if (!n.includes(0)) { setB(n); return klaar("gelijk"); }
    setB(n); setDenkt(true);
    setTimeout(() => {
      setDenkt(false);
      const v = vogelZet(n, ronde.p.slim);
      n = n.map((x, j) => (j === v ? 2 : x)) as Vak[];
      setB(n);
      if (winnaar(n)) klaar("verlies"); else if (!n.includes(0)) klaar("gelijk");
    }, 450);
  }
  const w = winnaar(b);
  const titel = uitslag === "win" ? tx(lang, { nl: "Jij hebt gewonnen!", en: "You won!", es: "¡Has ganado!" })
    : uitslag === "gelijk" ? tx(lang, { nl: "Gelijkspel! Allebei knap.", en: "A draw! Well played.", es: "¡Empate! Bien jugado." })
    : tx(lang, { nl: "De vogel had drie op een rij. Nog een keer?", en: "The bird got three in a row. Again?", es: "El pájaro hizo tres en raya. ¿Otra vez?" });
  return (
    <Kader lang={lang} id="drieopeentak" titel={tx(lang, { nl: "Drie op een tak", en: "Three on a branch", es: "Tres en la rama" })} lvl={ronde.lvl}
      uitleg={tx(lang, UITLEG)} voorlezen={leest(band)} klaar={uitslag !== null} result={ronde.result} onNieuw={ronde.nieuw}
      klaarTitel={titel} rustig={uitslag === "verlies"}>
      <div className="ks-bord ks-ttt">
        {b.map((v, i) => (
          <button key={i} className={`ks-vak ${w?.lijn.includes(i) ? "ks-lijn" : ""}`} onClick={() => zet(i)}
            aria-label={["leeg", "blaadje", "bes"][v]}>{v === 1 ? <Blad /> : v === 2 ? <Bes /> : null}</button>
        ))}
      </div>
    </Kader>
  );
}
