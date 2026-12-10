import { useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";
import Kader, { TIP, tx, uitslag } from "./Kader";
import { maakPlaat, THEMAS, verschilConfig, type Ding, type Plaat } from "./verschillen";
import { useRonde } from "./ronde";

// Zoek de verschillen: tik in een van de twee plaatjes op iets wat anders is.

const UITLEG = {
  nl: "Kijk goed: het rechterplaatje is net een beetje anders. Tik op de verschillen.",
  en: "Look closely: the right picture is a little bit different. Tap the differences.",
  es: "Mira bien: el dibujo de la derecha es un poco diferente. Toca las diferencias.",
};

export default function Verschillen({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => maakPlaat(verschilConfig(band, l)), onRound);
  return (
    <Kader lang={lang} id="verschillen" titel={tx(lang, { nl: "Zoek de verschillen", en: "Spot the difference", es: "Busca las diferencias" })}
      lvl={ronde.lvl} uitleg={tx(lang, UITLEG)} voorlezen={band === "3-5" || band === "6-7"}
      klaar={ronde.result !== null} result={ronde.result} onNieuw={ronde.nieuw}>
      <Bord key={ronde.id} lang={lang} p={ronde.p} onBegin={ronde.begin} onKlaar={ronde.klaar} />
    </Kader>
  );
}

function Tekening({ p, dingen, gevonden, flits, mis, onTik }: {
  p: Plaat; dingen: Ding[]; gevonden: number[]; flits: number | null; mis: [number, number] | null; onTik: (x: number, y: number) => void;
}) {
  const t = THEMAS[p.thema];
  return (
    <svg className="vs-svg" viewBox="0 0 300 220" onClick={(e) => {
      const b = e.currentTarget.getBoundingClientRect();
      onTik(((e.clientX - b.left) / b.width) * 300, ((e.clientY - b.top) / b.height) * 220);
    }}>
      <rect width="300" height="220" fill={t.lucht} />
      <path d="M0 120 Q 75 100 150 118 T 300 112 V 220 H 0 Z" fill={t.grond} />
      {dingen.map((d, i) => (
        <text key={i} x={d.x} y={d.y + d.grootte * 0.35} fontSize={d.grootte} textAnchor="middle"
          transform={d.spiegel ? `translate(${2 * d.x} 0) scale(-1 1)` : undefined}
          style={d.tint ? { filter: `hue-rotate(${d.tint}deg) saturate(1.6)` } : undefined}>{d.emoji}</text>
      ))}
      {gevonden.map((k) => {
        const v = p.verschillen[k];
        return <circle key={k} cx={v.x} cy={v.y} r={v.r} fill="none" stroke="#0a7a55" strokeWidth="4" />;
      })}
      {flits !== null && <circle cx={p.verschillen[flits].x} cy={p.verschillen[flits].y} r={p.verschillen[flits].r + 10} fill="none"
        stroke="#ffd54a" strokeWidth="5" className="vs-flits" />}
      {mis && <text x={mis[0]} y={mis[1] + 8} fontSize="24" textAnchor="middle" className="vs-mis">✖️</text>}
    </svg>
  );
}

function Bord({ lang, p, onBegin, onKlaar }: { lang: string; p: Plaat; onBegin: () => void; onKlaar: (r: RoundResult) => void }) {
  const [gevonden, setGevonden] = useState<number[]>([]);
  const [fouten, setFouten] = useState(0);
  const [tips, setTips] = useState(0);
  const [flits, setFlits] = useState<number | null>(null);
  const [mis, setMis] = useState<[number, number] | null>(null);
  const klaar = gevonden.length === p.verschillen.length;

  function tik(x: number, y: number, extraTip = 0) {
    if (klaar) return;
    onBegin();
    const k = p.verschillen.findIndex((v, i) => !gevonden.includes(i) && Math.hypot(v.x - x, v.y - y) <= v.r + 4);
    if (k < 0) {
      if (p.verschillen.some((v) => Math.hypot(v.x - x, v.y - y) <= v.r + 4)) return; // al gevonden
      setFouten((f) => f + 1);
      setMis([x, y]); setTimeout(() => setMis(null), 600);
      return;
    }
    const nieuw = [...gevonden, k];
    setGevonden(nieuw);
    // Wild tikken telt als fout, maar een paar misjes mag gewoon.
    if (nieuw.length === p.verschillen.length) onKlaar(uitslag(Math.max(0, fouten - 2), tips + extraTip));
  }
  function tip() {
    const k = p.verschillen.findIndex((_, i) => !gevonden.includes(i));
    if (k < 0) return;
    setTips((t) => t + 1);
    setFlits(k);
    setTimeout(() => setFlits(null), 1800);
  }
  const props = { p, gevonden, flits, mis, onTik: (x: number, y: number) => tik(x, y) };

  return (
    <>
      <div className="vs-platen">
        <Tekening {...props} dingen={p.links} />
        <Tekening {...props} dingen={p.rechts} />
      </div>
      <div className="row pz-tools">
        {!klaar && <button className="secondary" onClick={tip}>{tx(lang, TIP)}</button>}
        <span className="vs-teller">{p.verschillen.map((_, i) => (i < gevonden.length ? "🟢" : "⚪")).join(" ")}</span>
      </div>
    </>
  );
}
