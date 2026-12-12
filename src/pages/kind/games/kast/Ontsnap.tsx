import { vertaald } from "../../../../lib/taalpakket";
import { useEffect, useMemo, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { speak } from "../../../../lib/words";
import { GROEP, kies, leest, type SpelProps } from "./gemeen";
import { schudden, toon } from "./reeks";

// Ontsnap!: je zit opgesloten in een kamer. Tik op de dingen in de kamer om te zoeken. Wat je vindt komt in je tas;
// tik op iets in je tas en daarna op een slot om het te gebruiken (de schaar voor de doos, de zaklamp onder het bed...).
// Elke kamer is anders: de app maakt steeds een nieuwe ketting van aanwijzingen. Kleuters: korte ketting, alles wordt
// voorgelezen en de lamp wijst de weg. Vanaf 8 jaar zit er ook een cijferslot op de deur; 10-12 jaar moet de code
// eerst uitrekenen.

const SLOT: Record<string, string> = { "📦": "schaar", "🗄️": "kastsleutel", "🛏️": "zaklamp", "🖼️": "schroevendraaier", "🐷": "hamer" };
const VRIJ = ["🪴", "📚", "🧸", "🧺", "🪑", "🕰️", "🛋️"];
const SPUL: Record<string, string> = { schaar: "✂️", kastsleutel: "🗝️", zaklamp: "🔦", schroevendraaier: "🪛", hamer: "🔨", deursleutel: "🔑", briefje: "📜" };
const KAMERS = [["#f8d6c2", "#eba07a"], ["#dcf2e5", "#5cbd86"], ["#e3effa", "#3d8fd1"], ["#fdf1d3", "#efc56b"]];

interface Ding { e: string; slot?: string; inhoud?: string; open: boolean }
function maak(g: number, l: number) {
  const stappen = [2, 3, 4, 5][g] + (l >= 4 ? 1 : 0);
  const sloten = schudden(Object.keys(SLOT)).slice(0, Math.min(5, stappen - 1));
  const vrij = schudden(VRIJ);
  const eerste = vrij[0];
  const ketting = [eerste, ...sloten];
  const dingen: Ding[] = ketting.map((e, i) => ({ e, slot: i === 0 ? undefined : SLOT[e], open: false,
    inhoud: i < ketting.length - 1 ? SLOT[ketting[i + 1]] : g >= 2 ? "briefje" : "deursleutel" }));
  for (const e of vrij.slice(1, 1 + [2, 3, 4, 4][g] + Math.floor(l / 2))) dingen.push({ e, open: false });
  const a = 2 + Math.floor(Math.random() * 8), b = 2 + Math.floor(Math.random() * 8), c = Math.floor(Math.random() * 20);
  const code = g === 3 ? String(a * b + c) : String(100 + Math.floor(Math.random() * 900));
  return { dingen: schudden(dingen), ketting, code, som: g === 3 ? `${a} × ${b} + ${c}` : code, kamer: kies(KAMERS) };
}

export default function Ontsnap({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => maak(g, l), onRound);
  const p = ronde.p;
  const [dingen, setDingen] = useState<Ding[]>(p.dingen);
  const [tas, setTas] = useState<string[]>([]);
  const [hand, setHand] = useState<string | null>(null);
  const [zin, setZin] = useState("");
  const [tips, setTips] = useState(0);
  const [mis, setMis] = useState(0);
  const [wijs, setWijs] = useState<string | null>(null);
  const [invoer, setInvoer] = useState("");
  const [codeOpen, setCodeOpen] = useState(false);
  const [vrij, setVrij] = useState(false);
  useEffect(() => { setDingen(p.dingen.map((d) => ({ ...d }))); setTas([]); setHand(null); setZin(""); setTips(0); setMis(0); setWijs(null); setInvoer(""); setCodeOpen(false); setVrij(false); }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const naam = (s: string) => tx(lang, vertaald(`spel.ontsnap.spul.${s}`));
  const meld = (t: string) => { setZin(t); if (g <= 1) speak(t, lang); };
  const heeftCodeslot = g >= 2;
  const deurKlaar = heeftCodeslot ? codeOpen : false;

  function tikDing(i: number) {
    if (vrij) return; ronde.begin(); setWijs(null);
    const d = dingen[i];
    if (d.open) { meld(tx(lang, vertaald("spel.ontsnap.leeg"))); return; }
    if (d.slot && hand !== d.slot) {
      setMis((m) => m + 1); toon(false);
      meld(tx(lang, vertaald("spel.ontsnap.op-slot")).replace("{d}", `${SPUL[d.slot]} ${naam(d.slot)}`)); return;
    }
    const n = dingen.map((x, j) => (j === i ? { ...x, open: true } : x)); setDingen(n);
    if (d.slot) { setTas((t) => t.filter((x) => x !== d.slot)); setHand(null); }
    if (d.inhoud) {
      setTas((t) => [...t.filter((x) => x !== d.slot), d.inhoud!]); setHand(d.inhoud); toon(true);
      meld(tx(lang, vertaald("spel.ontsnap.gevonden")).replace("{d}", `${SPUL[d.inhoud]} ${naam(d.inhoud)}`));
    } else { setMis((m) => m + 1); meld(tx(lang, vertaald("spel.ontsnap.niks"))); }
  }
  function tikDeur() {
    if (vrij) return; ronde.begin(); setWijs(null);
    const ok = heeftCodeslot ? deurKlaar : hand === "deursleutel";
    if (ok) {
      setVrij(true); toon(true);
      ronde.klaar(tips === 0 && mis <= 2 ? "up" : tips >= 3 || mis > 8 ? "down" : "same");
      return;
    }
    if (heeftCodeslot) { meld(tx(lang, vertaald("spel.ontsnap.codeslot"))); return; }
    setMis((m) => m + 1); meld(tx(lang, vertaald("spel.ontsnap.deur-dicht")));
  }
  function typCijfer(c: string) {
    if (codeOpen) return;
    const n = (invoer + c).slice(0, p.code.length); setInvoer(n);
    if (n.length === p.code.length) {
      if (n === p.code) { setCodeOpen(true); toon(true); meld(tx(lang, vertaald("spel.ontsnap.code-goed"))); }
      else { setMis((m) => m + 1); toon(false); setTimeout(() => setInvoer(""), 500); }
    }
  }
  function tip() {
    setTips((t) => t + 1);
    const volgend = p.ketting.find((e) => !dingen.find((d) => d.e === e)?.open);
    if (volgend) {
      const d = dingen.find((x) => x.e === volgend)!;
      setWijs(volgend);
      if (d.slot && hand !== d.slot) { setHand(d.slot); meld(tx(lang, vertaald("spel.ontsnap.tip-gebruik")).replace("{d}", `${SPUL[d.slot]} ${naam(d.slot)}`)); }
      else meld(tx(lang, vertaald("spel.ontsnap.tip-zoek")));
    } else { setWijs("deur"); if (!heeftCodeslot) setHand("deursleutel"); meld(tx(lang, vertaald(heeftCodeslot && !codeOpen ? "spel.ontsnap.tip-code" : "spel.ontsnap.tip-deur"))); }
  }
  const briefje = tas.includes("briefje");
  const cijfers = useMemo(() => ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"], []);
  return (
    <Kader lang={lang} id="ontsnap" titel={tx(lang, vertaald("spel.ontsnap.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(heeftCodeslot ? "spel.ontsnap.uitleg-code" : "spel.ontsnap.uitleg"))} voorlezen={leest(band)}
      klaar={vrij} result={ronde.result} onNieuw={ronde.nieuw} klaarTitel={tx(lang, vertaald("spel.ontsnap.vrij"))}>
      <div className="on-kamer" style={{ background: `linear-gradient(${p.kamer[0]} 0 62%, ${p.kamer[1]} 62%)` }}>
        <div className="on-dingen">
          {dingen.map((d, i) => <button key={i} className={`on-ding ${d.open ? "open" : ""} ${wijs === d.e ? "wijs" : ""}`} onClick={() => tikDing(i)}>
            <span>{d.e}</span>{d.slot && !d.open && <i>🔒</i>}</button>)}
        </div>
        <button className={`on-deur ${wijs === "deur" ? "wijs" : ""} ${vrij ? "open" : ""}`} onClick={tikDeur} aria-label="🚪">
          <span>🚪</span>{heeftCodeslot ? <i>{codeOpen ? "🔓" : "🔢"}</i> : <i>🔒</i>}</button>
      </div>
      <p className="k2-opdracht on-zin">{zin || " "}</p>
      {heeftCodeslot && !codeOpen && <div className="on-code">
        {briefje && <div className="on-briefje">📜 {g === 3 ? `${p.som} = ?` : p.code}</div>}
        <div className="on-invoer">{Array.from({ length: p.code.length }, (_, i) => <span key={i}>{invoer[i] ?? ""}</span>)}</div>
        <div className="on-toetsen">{cijfers.map((c) => <button key={c} onClick={() => typCijfer(c)}>{c}</button>)}
          <button onClick={() => setInvoer("")}>⌫</button></div>
      </div>}
      <div className="on-tas">
        <span className="on-tas-label">🎒</span>
        {tas.filter((t) => t !== "briefje").map((t) => <button key={t} className={`on-spul ${hand === t ? "hand" : ""}`} onClick={() => setHand(hand === t ? null : t)} aria-label={naam(t)}>{SPUL[t]}</button>)}
        <button className="on-tip" onClick={tip} aria-label="💡">💡</button>
      </div>
    </Kader>
  );
}
