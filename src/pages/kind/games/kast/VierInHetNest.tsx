import { useEffect, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { Bes, Blad, GROEP, leest, type SpelProps } from "./gemeen";

// Vier in het nest: laat om de beurt een blaadje of bes in een kolom vallen. Wie eerst een rij heeft (liggend,
// staand of schuin), wint. Kleuters spelen op een klein bord met drie op een rij. De vogel denkt verder vooruit
// naarmate het niveau hoger is.

type Vak = 0 | 1 | 2;
interface Cfg { k: number; r: number; nodig: number; diepte: number; fout: number }

function cfg(band: string, l: number): Cfg {
  const g = GROEP[band as keyof typeof GROEP] ?? 1;
  if (g === 0) return { k: 5, r: 4, nodig: 3, diepte: 1, fout: 0.5 - l * 0.06 };
  return { k: 7, r: 6, nodig: 4, diepte: Math.min(5, g + Math.ceil(l / 2)), fout: Math.max(0, 0.35 - g * 0.1 - l * 0.05) };
}

function valRij(b: Vak[], c: Cfg, kol: number) { for (let r = c.r - 1; r >= 0; r--) if (!b[r * c.k + kol]) return r; return -1; }

function rijVan(b: Vak[], c: Cfg): { wie: Vak; vakken: number[] } | null {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < c.r; r++) for (let k = 0; k < c.k; k++) {
    const v = b[r * c.k + k]; if (!v) continue;
    for (const [dr, dk] of dirs) {
      const vakken = [];
      for (let i = 0; i < c.nodig; i++) {
        const rr = r + dr * i, kk = k + dk * i;
        if (rr < 0 || rr >= c.r || kk < 0 || kk >= c.k || b[rr * c.k + kk] !== v) break;
        vakken.push(rr * c.k + kk);
      }
      if (vakken.length === c.nodig) return { wie: v, vakken };
    }
  }
  return null;
}

// Eenvoudige score: tel open rijtjes van 2 en 3 voor de vogel min die van het kind.
function score(b: Vak[], c: Cfg): number {
  let s = 0;
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < c.r; r++) for (let k = 0; k < c.k; k++) for (const [dr, dk] of dirs) {
    let v = 0, w = 0, ok = true;
    for (let i = 0; i < c.nodig; i++) {
      const rr = r + dr * i, kk = k + dk * i;
      if (rr < 0 || rr >= c.r || kk < 0 || kk >= c.k) { ok = false; break; }
      const x = b[rr * c.k + kk]; if (x === 2) v++; else if (x === 1) w++;
    }
    if (!ok || (v && w)) continue;
    s += v ? v * v : 0; s -= w ? w * w * 1.1 : 0;
  }
  return s;
}
function zoek(b: Vak[], c: Cfg, d: number, beurt: Vak): number {
  const w = rijVan(b, c);
  if (w) return w.wie === 2 ? 10000 + d : -10000 - d;
  if (d === 0 || !b.includes(0)) return score(b, c);
  let best = beurt === 2 ? -Infinity : Infinity;
  for (let k = 0; k < c.k; k++) {
    const r = valRij(b, c, k); if (r < 0) continue;
    const n = [...b]; n[r * c.k + k] = beurt;
    const s = zoek(n, c, d - 1, beurt === 2 ? 1 : 2);
    best = beurt === 2 ? Math.max(best, s) : Math.min(best, s);
  }
  return best;
}
function vogelKolom(b: Vak[], c: Cfg): number {
  const open = Array.from({ length: c.k }, (_, k) => k).filter((k) => valRij(b, c, k) >= 0);
  if (Math.random() < c.fout) return open[Math.floor(Math.random() * open.length)];
  let best = -Infinity, keus: number[] = [];
  for (const k of open) {
    const n = [...b]; n[valRij(b, c, k) * c.k + k] = 2;
    const s = zoek(n, c, c.diepte - 1, 1) - Math.abs(k - (c.k - 1) / 2) * 0.5;
    if (s > best) { best = s; keus = [k]; } else if (s === best) keus.push(k);
  }
  return keus[Math.floor(Math.random() * keus.length)];
}

export default function VierInHetNest({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const ronde = useRonde(startLevel, (l) => cfg(band, l), onRound);
  const c = ronde.p;
  const [b, setB] = useState<Vak[]>([]);
  const [uitslag, setUitslag] = useState<"win" | "gelijk" | "verlies" | null>(null);
  const [denkt, setDenkt] = useState(false);
  const [laatste, setLaatste] = useState(-1);
  useEffect(() => { setB(Array(c.k * c.r).fill(0)); setUitslag(null); setLaatste(-1); }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function klaar(u: "win" | "gelijk" | "verlies") { setUitslag(u); ronde.klaar(u === "win" ? "up" : u === "gelijk" ? "same" : "down"); }
  function laatVallen(kol: number) {
    if (uitslag || denkt) return;
    const r = valRij(b, c, kol); if (r < 0) return;
    ronde.begin();
    let n = [...b]; n[r * c.k + kol] = 1; setB(n); setLaatste(r * c.k + kol);
    if (rijVan(n, c)) return klaar("win");
    if (!n.includes(0)) return klaar("gelijk");
    setDenkt(true);
    setTimeout(() => {
      const k = vogelKolom(n, c); const rr = valRij(n, c, k);
      n = [...n]; n[rr * c.k + k] = 2; setB(n); setLaatste(rr * c.k + k); setDenkt(false);
      if (rijVan(n, c)) klaar("verlies"); else if (!n.includes(0)) klaar("gelijk");
    }, 550);
  }
  const rij = b.length ? rijVan(b, c) : null;
  const uitleg = c.nodig === 3
    ? tx(lang, { nl: "Tik op een kolom. Je blaadje valt naar beneden. Maak drie op een rij!", en: "Tap a column. Your leaf drops down. Make three in a row!", es: "Toca una columna. Tu hoja cae. ¡Haz tres en raya!" })
    : tx(lang, { nl: "Tik op een kolom om je blaadje te laten vallen. Vier op een rij wint: liggend, staand of schuin. Let op de bessen van de vogel!", en: "Tap a column to drop your leaf. Four in a row wins: across, down or diagonal. Watch the bird's berries!", es: "Toca una columna para soltar tu hoja. Gana cuatro en raya: horizontal, vertical o diagonal." });
  const titel = uitslag === "win" ? tx(lang, { nl: "Jij hebt gewonnen!", en: "You won!", es: "¡Has ganado!" })
    : uitslag === "gelijk" ? tx(lang, { nl: "Het nest is vol. Gelijkspel!", en: "The nest is full. A draw!", es: "El nido está lleno. ¡Empate!" })
    : tx(lang, { nl: "De vogel was je net voor. Nog een keer?", en: "The bird was just ahead of you. Again?", es: "El pájaro te ganó por poco. ¿Otra vez?" });
  return (
    <Kader lang={lang} id="vierinhetnest" titel={tx(lang, { nl: "Vier in het nest", en: "Four in the nest", es: "Cuatro en el nido" })} lvl={ronde.lvl}
      uitleg={uitleg} voorlezen={leest(band)} klaar={uitslag !== null} result={ronde.result} onNieuw={ronde.nieuw}
      klaarTitel={titel} rustig={uitslag === "verlies"}>
      <div className="ks-bord ks-vier" style={{ gridTemplateColumns: `repeat(${c.k}, 1fr)` }}>
        {b.map((v, i) => (
          <button key={`${ronde.id}-${i}`} className={`ks-gat ${rij?.vakken.includes(i) ? "ks-lijn" : ""} ${i === laatste ? "ks-val" : ""}`}
            onClick={() => laatVallen(i % c.k)} aria-label={`kolom ${(i % c.k) + 1}`}
            style={{ ["--rij" as string]: Math.floor(i / c.k) + 1 }}>
            {v === 1 ? <Blad /> : v === 2 ? <Bes /> : null}
          </button>
        ))}
      </div>
      {denkt && <p className="ks-beurt">{tx(lang, { nl: "De vogel denkt na…", en: "The bird is thinking…", es: "El pájaro está pensando…" })}</p>}
    </Kader>
  );
}
