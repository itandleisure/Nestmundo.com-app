import { useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";
import Kader, { OPNIEUW, TIP, tx, uitslag } from "./Kader";
import { brugConfig, klopt, magBrug, maakBruggen, sleutel, type Brug, type Bruggen as BrugPuzzel } from "./bruggen";
import { useRonde } from "./ronde";

// Eilandbruggen: tik op een eiland en dan op een ander eiland om een brug te bouwen.
// Nog eens tikken: dubbele brug (vanaf 6-7 jaar), en nog eens: weg.

const UITLEG = {
  nl: "Tik op een eiland en dan op een ander eiland om een brug te bouwen. Het getal zegt hoeveel bruggen er aan het eiland vastzitten. Bruggen gaan recht en kruisen elkaar niet. Alle eilanden moeten met elkaar verbonden zijn.",
  en: "Tap an island and then another island to build a bridge. The number says how many bridges connect to the island. Bridges go straight and never cross. All islands must be connected.",
  es: "Toca una isla y luego otra para construir un puente. El número dice cuántos puentes tiene la isla. Los puentes van rectos y no se cruzan. Todas las islas deben quedar unidas.",
};
const DUBBEL = {
  nl: " Tussen twee eilanden mogen ook twee bruggen: tik nog een keer.",
  en: " Two islands may have two bridges between them: tap again.",
  es: " Entre dos islas puede haber dos puentes: toca otra vez.",
};

export default function Bruggen({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => maakBruggen(brugConfig(band, l)), onRound);
  const p = ronde.p;
  return (
    <Kader lang={lang} id="bruggen" titel={tx(lang, { nl: "Eilandbruggen", en: "Island bridges", es: "Puentes entre islas" })} lvl={ronde.lvl}
      uitleg={tx(lang, UITLEG) + (p.dubbel ? tx(lang, DUBBEL) : "")} voorlezen={band === "3-5" || band === "6-7"}
      klaar={ronde.result !== null} result={ronde.result} onNieuw={ronde.nieuw}>
      <Bord key={ronde.id} lang={lang} p={p} stippen={band === "3-5"} onBegin={ronde.begin} onKlaar={ronde.klaar} />
    </Kader>
  );
}

function Bord({ lang, p, stippen, onBegin, onKlaar }: {
  lang: string; p: BrugPuzzel; stippen: boolean; onBegin: () => void; onKlaar: (r: RoundResult) => void;
}) {
  const [bruggen, setBruggen] = useState<Brug[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [fout, setFout] = useState<number | null>(null);
  const [fouten, setFouten] = useState(0);
  const [tips, setTips] = useState(0);
  const [klaar, setKlaar] = useState(false);
  const telling = p.eilanden.map((e) => bruggen.reduce((s, b) => s + (b.a === e.id || b.b === e.id ? b.aantal : 0), 0));

  function bouw(a: number, b: number, aantal: number | null, extraTip = 0) {
    onBegin();
    const k = sleutel(a, b);
    const oud = bruggen.find((x) => sleutel(x.a, x.b) === k)?.aantal ?? 0;
    const nieuwAantal = aantal ?? (oud + 1) % (p.dubbel ? 3 : 2);
    const rest = bruggen.filter((x) => sleutel(x.a, x.b) !== k);
    const nieuw = nieuwAantal ? [...rest, { a: Math.min(a, b), b: Math.max(a, b), aantal: nieuwAantal }] : rest;
    let f = fouten;
    const teVeel = [a, b].some((id) => nieuw.reduce((s, x) => s + (x.a === id || x.b === id ? x.aantal : 0), 0) > p.eilanden[id].getal);
    if (teVeel && nieuwAantal > oud) { f++; setFouten(f); }
    setBruggen(nieuw);
    if (klopt(p, nieuw)) { setKlaar(true); onKlaar(uitslag(f, tips + extraTip)); }
  }

  function tik(id: number) {
    if (klaar) return;
    if (sel === null) { setSel(id); return; }
    if (sel === id) { setSel(null); return; }
    if (magBrug(p, bruggen, sel, id)) bouw(sel, id, null);
    else { setFout(id); setTimeout(() => setFout(null), 500); }
    setSel(null);
  }

  function tip() {
    // Eerst een brug die er niet hoort weghalen of verkleinen, anders een brug van de oplossing bouwen.
    const opl = new Map(p.oplossing.map((b) => [sleutel(b.a, b.b), b.aantal]));
    const teVeel = bruggen.find((b) => b.aantal > (opl.get(sleutel(b.a, b.b)) ?? 0));
    setTips((t) => t + 1);
    if (teVeel) { bouw(teVeel.a, teVeel.b, opl.get(sleutel(teVeel.a, teVeel.b)) ?? 0, 1); return; }
    const mist = p.oplossing.find((b) => (bruggen.find((x) => sleutel(x.a, x.b) === sleutel(b.a, b.b))?.aantal ?? 0) < b.aantal);
    if (mist && magBrug(p, bruggen, mist.a, mist.b)) bouw(mist.a, mist.b, mist.aantal, 1);
  }

  const S = 100, n = p.n, R = 34;
  const xy = (id: number) => [p.eilanden[id].c * S + S / 2, p.eilanden[id].r * S + S / 2];

  return (
    <>
      <svg className="pz-svg br-svg" viewBox={`0 0 ${n * S} ${n * S}`} role="img" aria-label="Eilanden">
        <rect x="0" y="0" width={n * S} height={n * S} rx="30" fill="#dcf3f5" />
        {Array.from({ length: 14 }, (_, i) => (
          <path key={i} d={`M ${(i * 137) % (n * S)} ${(i * 211) % (n * S)} q 12 -10 24 0 q 12 10 24 0`} stroke="#b5e3e8" strokeWidth="5" fill="none" />
        ))}
        {bruggen.map((b) => {
          const [x1, y1] = xy(b.a), [x2, y2] = xy(b.b);
          const hor = y1 === y2;
          const offs = b.aantal === 2 ? [-9, 9] : [0];
          return offs.map((o) => (
            <line key={`${b.a}-${b.b}-${o}`} x1={x1 + (hor ? 0 : o)} y1={y1 + (hor ? o : 0)} x2={x2 + (hor ? 0 : o)} y2={y2 + (hor ? o : 0)}
              stroke="#8a5a2b" strokeWidth="9" strokeLinecap="round" />
          ));
        })}
        {p.eilanden.map((e) => {
          const [x, y] = xy(e.id), t = telling[e.id];
          const kleur = t === e.getal ? "#0a7a55" : t > e.getal ? "#b3261e" : "#c8643b";
          return (
            <g key={e.id} onClick={() => tik(e.id)} style={{ cursor: "pointer" }} className={fout === e.id ? "br-fout" : ""}>
              <circle cx={x} cy={y} r={R + 10} fill="transparent" />
              <circle cx={x} cy={y} r={R} fill={t === e.getal ? "#e3f6ef" : "#fff"} stroke={sel === e.id ? "#ffd54a" : kleur}
                strokeWidth={sel === e.id ? 10 : 6} />
              {stippen
                ? Array.from({ length: e.getal }, (_, k) => {
                  const hoek = (k / e.getal) * Math.PI * 2 - Math.PI / 2, rr = e.getal === 1 ? 0 : 14;
                  return <circle key={k} cx={x + Math.cos(hoek) * rr} cy={y + Math.sin(hoek) * rr} r="7" fill={kleur} />;
                })
                : <text x={x} y={y + 13} textAnchor="middle" fontSize="38" fontWeight="800" fill={kleur}>{e.getal}</text>}
            </g>
          );
        })}
      </svg>
      {!klaar && (
        <div className="row pz-tools">
          <button className="secondary" onClick={tip}>{tx(lang, TIP)}</button>
          <button className="secondary" onClick={() => { setBruggen([]); setSel(null); }}>{tx(lang, OPNIEUW)}</button>
        </div>
      )}
    </>
  );
}
