import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { speak } from "../../../../lib/words";
import { GROEP, kleuter, leest, type SpelProps } from "./gemeen";

// Hoger of lager: er ligt een kaart open. Is de volgende kaart hoger of lager? Tien kaarten per ronde.
// Een gelijke kaart telt altijd als goed. Kleuters zien stippen (1 tot 6) en horen het getal; oudere kinderen
// spelen met grotere getallen en moeten 7 van de 10 goed hebben om een niveau omhoog te gaan.

const BEREIK = [[6, 6, 6, 8, 10], [10, 10, 12, 15, 20], [20, 30, 50, 75, 100], [50, 100, 100, 500, 1000]];
const RONDE = 10;

// Balk onder de open kaart: van 1 tot het hoogste getal, met een streepje waar de kaart zit. Het stuk links
// (lager) is blauw en het stuk rechts (hoger) groen, net als de knoppen. Zo zie je zonder te lezen welke kant groter is.
function Bereikbalk({ v, max }: { v: number; max: number }) {
  const pos = max > 1 ? ((v - 1) / (max - 1)) * 100 : 50;
  return <div className="hl-balk" aria-hidden="true">
    <span className="hl-balk-eind">1</span>
    <span className="hl-balk-baan">
      <span className="hl-balk-lager" style={{ width: `${pos}%` }} />
      <span className="hl-balk-hoger" style={{ width: `${100 - pos}%` }} />
      <span className="hl-balk-punt" style={{ left: `${pos}%` }}>{v}</span>
    </span>
    <span className="hl-balk-eind">{max}</span>
  </div>;
}

function Kaart({ v, stippen, dicht }: { v: number; stippen: boolean; dicht?: boolean }) {
  if (dicht) return <span className="hl-kaart dicht" aria-hidden="true"><svg viewBox="0 0 60 80"><path d="M14 56C12 34 26 18 48 18c2 22-12 38-34 38z" fill="#fff" opacity=".5" /></svg></span>;
  const p: Record<number, number[][]> = { 1: [[30, 40]], 2: [[20, 26], [40, 54]], 3: [[18, 22], [30, 40], [42, 58]],
    4: [[20, 26], [40, 26], [20, 54], [40, 54]], 5: [[18, 22], [42, 22], [30, 40], [18, 58], [42, 58]],
    6: [[20, 22], [40, 22], [20, 40], [40, 40], [20, 58], [40, 58]] };
  return <span className="hl-kaart" key={v}>
    {stippen && v <= 6
      ? <svg viewBox="0 0 60 80" aria-label={String(v)}>{p[v].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" fill="#c8643b" />)}</svg>
      : <b style={{ fontSize: v >= 100 ? "1.7rem" : undefined }}>{v}</b>}
  </span>;
}

export default function HogerOfLager({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const trek = (max: number) => 1 + Math.floor(Math.random() * max);
  const ronde = useRonde(startLevel, (l) => ({ max: BEREIK[g][l - 1] ?? 10 }), onRound);
  const [kaarten, setKaarten] = useState<number[]>(() => [trek(ronde.p.max)]);
  const [goed, setGoed] = useState(0);
  const [laatste, setLaatste] = useState<boolean | null>(null);
  const af = kaarten.length > RONDE;
  useEffect(() => { setKaarten([trek(ronde.p.max)]); setGoed(0); setLaatste(null); }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function raad(hoger: boolean) {
    if (af) return; ronde.begin();
    const oud = kaarten[kaarten.length - 1];
    let nieuw = trek(ronde.p.max);
    if (ronde.p.max > 6) while (nieuw === oud) nieuw = trek(ronde.p.max); // gelijk alleen bij stippen
    const ok = nieuw === oud || (hoger ? nieuw > oud : nieuw < oud);
    const k = [...kaarten, nieuw], z = goed + (ok ? 1 : 0);
    setKaarten(k); setGoed(z); setLaatste(ok);
    if (kleuter(band)) speak(String(nieuw), lang);
    if (k.length > RONDE) ronde.klaar(z >= 7 ? "up" : z <= 4 ? "down" : "same");
  }
  const open = kaarten[kaarten.length - 1];
  return (
    <Kader lang={lang} id="hogerlager" titel={tx(lang, vertaald("spel.hogerlager.hoger-of-lager"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.hogerlager.uitleg"))} voorlezen={leest(band)} klaar={af} result={ronde.result} onNieuw={ronde.nieuw}
      klaarTitel={tx(lang, vertaaldMet("spel.hogerlager.goed-van", { n: goed, van: RONDE }))}>
      <div className="hl-tafel">
        <p className="hl-bereik">{tx(lang, vertaaldMet("spel.hogerlager.bereik", { max: ronde.p.max }))}</p>
        <div className="hl-vorige">{kaarten.slice(-5, -1).map((v, i) => <Kaart key={i} v={v} stippen={kleuter(band)} />)}</div>
        <div className={`hl-nu ${laatste === true ? "goed" : laatste === false ? "fout" : ""}`}>
          <Kaart v={open} stippen={kleuter(band)} />
          {!af && <Kaart v={0} stippen={false} dicht />}
        </div>
        <Bereikbalk v={open} max={ronde.p.max} />
        <p className="ks-beurt">{tx(lang, vertaaldMet("spel.hogerlager.kaart-van", { n: Math.min(kaarten.length, RONDE), van: RONDE }))} · ⭐ {goed}</p>
        {!af && <div className="hl-knoppen">
          <button className="hl-knop hoger" onClick={() => raad(true)}>▲ {tx(lang, vertaald("spel.hogerlager.hoger"))}</button>
          <button className="hl-knop lager" onClick={() => raad(false)}>▼ {tx(lang, vertaald("spel.hogerlager.lager"))}</button>
        </div>}
      </div>
    </Kader>
  );
}
