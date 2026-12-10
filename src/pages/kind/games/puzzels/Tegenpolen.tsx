import { useEffect, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";
import { speak } from "../../../../lib/words";
import Kader, { TIP, tx, uitslag } from "./Kader";
import { isTaal, lexicon, type Taal } from "./lexicon";
import { maakKeuzes, maakLadder, tegenConfig, type Ladder, type TegenCfg, type Vraag } from "./tegenpolen";
import { useRonde } from "./ronde";
import { TaalKeuze, Toetsen } from "./Toetsen";

// Tegenpolen: zoek het tegenovergestelde.

const UITLEG_KIES = {
  nl: "Wat is het tegenovergestelde? Kies het goede antwoord.",
  en: "What is the opposite? Pick the right answer.",
  es: "¿Qué es lo contrario? Elige la respuesta correcta.",
};
const UITLEG_LADDER = {
  nl: "Typ bij elk woord het tegenovergestelde. In de gekleurde kolom komt van boven naar beneden nog een woord te staan.",
  en: "Type the opposite of each word. The coloured column spells another word from top to bottom.",
  es: "Escribe lo contrario de cada palabra. En la columna de color aparece otra palabra de arriba abajo.",
};
const CODES = {
  nl: " Vakjes met hetzelfde getal hebben dezelfde letter.",
  en: " Squares with the same number have the same letter.",
  es: " Las casillas con el mismo número tienen la misma letra.",
};
const TEGEN = { nl: "Het tegenovergestelde van", en: "The opposite of", es: "Lo contrario de" };

export default function Tegenpolen({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const [taal, setTaal] = useState<Taal>(isTaal(lang) ? lang : "nl");
  return <Spel key={taal} lang={lang} taal={taal} setTaal={setTaal} band={band} startLevel={startLevel} onRound={onRound} />;
}

function Spel({ lang, taal, setTaal, band, startLevel, onRound }: {
  lang: string; taal: Taal; setTaal: (t: Taal) => void; band: AgeLevel; startLevel: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => {
    const cfg = tegenConfig(band, l);
    if (cfg.modus !== "ladder") return { cfg, vragen: maakKeuzes(cfg, taal), ladder: null };
    const [min, max] = band === "8-9" ? [4, 5 + Math.floor(l / 2)] : [5 + Math.floor(l / 2), 8];
    const woorden = lexicon(taal).map((w) => w.letters).filter((w) => w.length >= min && w.length <= max);
    return { cfg, vragen: [], ladder: maakLadder(cfg, taal, woorden) };
  }, onRound);
  const { cfg, vragen, ladder } = ronde.p;
  return (
    <Kader lang={lang} id="tegenpolen" titel={tx(lang, { nl: "Tegenpolen", en: "Opposites", es: "Contrarios" })} lvl={ronde.lvl}
      uitleg={tx(lang, cfg.modus === "ladder" ? UITLEG_LADDER : UITLEG_KIES) + (ladder?.codes ? tx(lang, CODES) : "")}
      voorlezen={cfg.modus !== "ladder"} klaar={ronde.result !== null} result={ronde.result} onNieuw={ronde.nieuw}>
      <TaalKeuze taal={taal} onTaal={setTaal} />
      {ladder
        ? <LadderBord key={ronde.id} lang={lang} taal={taal} l={ladder} onBegin={ronde.begin} onKlaar={ronde.klaar} />
        : <Keuzes key={ronde.id} lang={lang} taal={taal} cfg={cfg} vragen={vragen} onBegin={ronde.begin} onKlaar={ronde.klaar} />}
    </Kader>
  );
}

function Keuzes({ lang, taal, cfg, vragen, onBegin, onKlaar }: {
  lang: string; taal: Taal; cfg: TegenCfg; vragen: Vraag[]; onBegin: () => void; onKlaar: (r: RoundResult) => void;
}) {
  const [k, setK] = useState(0);
  const [fouten, setFouten] = useState(0);
  const [tips, setTips] = useState(0);
  const [fout, setFout] = useState<string | null>(null);
  const [goed, setGoed] = useState(false);
  const [flits, setFlits] = useState(false);
  const v = vragen[k];
  const zeg = () => v && speak(`${tx(taal, TEGEN)} ${v.vraag}?`, taal);
  useEffect(() => { zeg(); }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!v) return null;

  function kies(tekst: string) {
    if (goed) return;
    onBegin();
    if (tekst !== v.antwoord) { setFouten((f) => f + 1); setFout(tekst); setTimeout(() => setFout(null), 600); return; }
    setGoed(true);
    speak(v.antwoord, taal);
    setTimeout(() => {
      setGoed(false);
      if (k + 1 >= vragen.length) onKlaar(uitslag(fouten, tips));
      setK(k + 1);
    }, 1000);
  }
  const plaatjes = cfg.modus === "plaatjes";
  return (
    <div className="rb-spel">
      <div className="rb-teller">{vragen.map((_, i) => (i < k ? "🟢" : i === k ? "🔵" : "⚪")).join(" ")}</div>
      <div className="rb-rebus">
        {v.ev && <span className="rb-plaatje">{v.ev}</span>}
        <span className="tp-vraag">{v.vraag}</span>
        <button className="link rb-luister" onClick={zeg} aria-label="Luister">🔊</button>
      </div>
      <div className="rb-keuzes">
        {v.keuzes.map((c) => (
          <button key={c.tekst} className={`rb-keuze ${fout === c.tekst ? "fout" : ""} ${(goed || flits) && c.tekst === v.antwoord ? "goed" : ""}`}
            onClick={() => kies(c.tekst)}>
            {plaatjes && c.emoji ? <span>{c.emoji}</span> : c.emoji ? <span className="klein">{c.emoji}</span> : null}
            <small className={plaatjes ? "" : "groot"}>{c.tekst}</small>
          </button>
        ))}
      </div>
      <div className="row pz-tools">
        <button className="secondary" onClick={() => { setTips((t) => t + 1); setFlits(true); setTimeout(() => setFlits(false), 1200); }}>{tx(lang, TIP)}</button>
      </div>
    </div>
  );
}

function LadderBord({ lang, taal, l, onBegin, onKlaar }: {
  lang: string; taal: Taal; l: Ladder; onBegin: () => void; onKlaar: (r: RoundResult) => void;
}) {
  const [inv, setInv] = useState<string[]>(() => l.rijen.map(() => ""));
  const [rij, setRij] = useState(0);
  const [fouten, setFouten] = useState(0);
  const [tips, setTips] = useState(0);
  const [fout, setFout] = useState<number | null>(null);
  const [klaar, setKlaar] = useState(false);
  const breedte = Math.max(...l.rijen.map((r) => r.inspring + r.v.letters.length));
  const af = (i: number, x = inv) => x[i] === l.rijen[i].v.letters;

  function zet(nieuw: string[], extraTip = 0) {
    setInv(nieuw);
    if (nieuw.every((_, i) => af(i, nieuw))) {
      setKlaar(true);
      speak(l.woord.toLowerCase(), taal);
      onKlaar(uitslag(fouten, tips + extraTip));
      return;
    }
    if (af(rij, nieuw)) {
      const volgende = nieuw.findIndex((_, i) => !af(i, nieuw));
      if (volgende >= 0) setRij(volgende);
    }
  }
  function typ(letter: string) {
    if (klaar) return;
    onBegin();
    const doel = l.rijen[rij].v.letters;
    if (inv[rij].length >= doel.length) return;
    const nieuw = inv.map((x, i) => (i === rij ? x + letter : x));
    if (nieuw[rij].length === doel.length && nieuw[rij] !== doel) {
      setFouten((f) => f + 1); setFout(rij);
      setTimeout(() => { setFout(null); setInv((x) => x.map((y, i) => (i === rij ? "" : y))); }, 700);
      setInv(nieuw);
      return;
    }
    zet(nieuw);
  }
  function tip() {
    setTips((t) => t + 1);
    const doel = l.rijen[rij].v.letters;
    const goedTot = [...inv[rij]].findIndex((c, i) => c !== doel[i]);
    const basis = goedTot < 0 ? inv[rij] : inv[rij].slice(0, goedTot);
    zet(inv.map((x, i) => (i === rij ? doel.slice(0, basis.length + 1) : x)), 1);
  }

  return (
    <>
      <div className="tp-ladder" style={{ gridTemplateColumns: `minmax(6rem, auto) repeat(${breedte}, minmax(0, 2.4rem))` }}>
        {l.rijen.map((r, i) => (
          <div key={i} className={`tp-rij ${rij === i && !klaar ? "on" : ""} ${fout === i ? "fout" : ""} ${af(i) ? "af" : ""}`} style={{ display: "contents" }}
            onClick={() => !klaar && setRij(i)}>
            <button className="tp-woord" onClick={() => !klaar && setRij(i)}>{i + 1}. {r.v.vraag}</button>
            {Array.from({ length: breedte }, (_, c) => {
              const j = c - r.inspring;
              if (j < 0 || j >= r.v.letters.length) return <span key={c} />;
              const code = l.codes?.get(r.v.letters[j]);
              return (
                <span key={c} className={`tp-vak ${c === l.kolom ? "kolom" : ""}`} onClick={() => !klaar && setRij(i)}>
                  {code && <small>{code}</small>}{inv[i][j] ?? ""}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      {klaar && <div className="tp-oplossing">⬇ {l.woord} {lexicon(taal).find((w) => w.letters === l.woord)?.emoji}</div>}
      {!klaar && <>
        <Toetsen taal={taal} onLetter={typ} onWis={() => setInv((x) => x.map((y, i) => (i === rij ? y.slice(0, -1) : y)))} />
        <div className="row pz-tools"><button className="secondary" onClick={tip}>{tx(lang, TIP)}</button></div>
      </>}
    </>
  );
}
