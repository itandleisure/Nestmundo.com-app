import { useMemo, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";
import { speak } from "../../../../lib/words";
import Kader, { TIP, tx, uitslag } from "./Kader";
import { nummers, type Kruis } from "./kruis";
import { drieLetters, kruiswoordConfig, maakKruiswoord, vertaalTaal } from "./kruiswoord";
import { isTaal, type LexWoord, type Taal } from "./lexicon";
import { useRonde } from "./ronde";
import { TaalKeuze, Toetsen } from "./Toetsen";

// Plaatjes-kruiswoord. Kies-uit-drie voor de jongsten, typen voor de ouderen, en voor 10-12 een vertaalpuzzel.

const UITLEG_KIES = {
  nl: "Tik op een vakje. Kies uit drie letters de goede. Tik op een plaatje om het woord te horen.",
  en: "Tap a square. Pick the right letter out of three. Tap a picture to hear the word.",
  es: "Toca una casilla. Elige la letra correcta entre tres. Toca un dibujo para oír la palabra.",
};
const UITLEG_TYP = {
  nl: "Tik op een vakje en typ het woord bij het plaatje. → is van links naar rechts, ↓ van boven naar beneden.",
  en: "Tap a square and type the word for the picture. → goes left to right, ↓ goes top to bottom.",
  es: "Toca una casilla y escribe la palabra del dibujo. → va de izquierda a derecha, ↓ de arriba abajo.",
};
const VERTAAL = {
  nl: " Bij elk plaatje staat het woord in een andere taal: vertaal het!",
  en: " Each picture has the word in another language: translate it!",
  es: " Cada dibujo tiene la palabra en otro idioma: ¡tradúcela!",
};

export default function Kruiswoord({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const [taal, setTaal] = useState<Taal>(isTaal(lang) ? lang : "nl");
  return <Spel key={taal} lang={lang} taal={taal} setTaal={setTaal} band={band} startLevel={startLevel} onRound={onRound} />;
}

function Spel({ lang, taal, setTaal, band, startLevel, onRound }: {
  lang: string; taal: Taal; setTaal: (t: Taal) => void; band: AgeLevel; startLevel: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => ({ cfg: kruiswoordConfig(band, l), k: maakKruiswoord(kruiswoordConfig(band, l), taal) }), onRound);
  const { cfg, k } = ronde.p;
  return (
    <Kader lang={lang} id="kruiswoord" titel={tx(lang, { nl: "Kruiswoord", en: "Crossword", es: "Crucigrama" })} lvl={ronde.lvl}
      uitleg={tx(lang, cfg.kiezen ? UITLEG_KIES : UITLEG_TYP) + (cfg.vertaal ? tx(lang, VERTAAL) : "")} voorlezen={cfg.kiezen}
      klaar={ronde.result !== null} result={ronde.result} onNieuw={ronde.nieuw}>
      <TaalKeuze taal={taal} onTaal={setTaal} />
      <Bord key={ronde.id} lang={lang} taal={taal} k={k} kiezen={cfg.kiezen} vertaal={cfg.vertaal} onBegin={ronde.begin} onKlaar={ronde.klaar} />
    </Kader>
  );
}

function Bord({ lang, taal, k, kiezen, vertaal, onBegin, onKlaar }: {
  lang: string; taal: Taal; k: Kruis<LexWoord>; kiezen: boolean; vertaal: boolean; onBegin: () => void; onKlaar: (r: RoundResult) => void;
}) {
  const [g, setG] = useState<string[]>(() => k.letters.map(() => ""));
  const [sel, setSel] = useState<{ cel: number; slot: number } | null>(null);
  const [fouten, setFouten] = useState(0);
  const [tips, setTips] = useState(0);
  const [schud, setSchud] = useState<string | null>(null);
  const [klaar, setKlaar] = useState(false);
  const nr = useMemo(() => nummers(k), [k]);
  const slot = sel ? k.slots[sel.slot] : null;
  const opties = useMemo(() => (sel && kiezen ? drieLetters(k.letters[sel.cel]!, taal) : []), [sel, kiezen, k, taal]);

  function kiesCel(c: number) {
    if (k.letters[c] === null || klaar) return;
    const hier = k.slots.filter((s) => s.cells.includes(c));
    // Nog eens tikken op hetzelfde vakje wisselt tussen → en ↓.
    const huidig = sel && sel.cel === c ? hier.findIndex((s) => s.id === sel.slot) : -1;
    const s = hier[(huidig + 1) % hier.length] ?? hier[0];
    setSel({ cel: c, slot: s.id });
  }
  function vul(letter: string, extraTip = 0) {
    if (!sel || !slot || klaar) return;
    onBegin();
    const goed = k.letters[sel.cel] === letter;
    if (kiezen && !goed) {
      setFouten((f) => f + 1); setSchud(letter); setTimeout(() => setSchud(null), 500); return;
    }
    const f = !goed ? fouten + 1 : fouten;
    if (!goed) setFouten(f);
    const nieuw = g.map((x, i) => (i === sel.cel ? letter : x));
    setG(nieuw);
    // Woord af? Dan even voorlezen.
    if (slot.cells.every((c) => nieuw[c] === k.letters[c])) speak(slot.ref.tekst, taal);
    if (k.letters.every((l, i) => l === null || nieuw[i] === l)) { setKlaar(true); setSel(null); onKlaar(uitslag(Math.max(0, f - 1), tips + extraTip)); return; }
    // Naar het volgende lege vakje in dit woord.
    const i = slot.cells.indexOf(sel.cel);
    const volgende = [...slot.cells.slice(i + 1), ...slot.cells.slice(0, i)].find((c) => nieuw[c] !== k.letters[c]);
    if (volgende !== undefined) setSel({ cel: volgende, slot: slot.id });
  }
  function tip() {
    const c = sel && g[sel.cel] !== k.letters[sel.cel] ? sel.cel : k.letters.findIndex((l, i) => l !== null && g[i] !== l);
    if (c < 0) return;
    setTips((t) => t + 1);
    const s = k.slots.find((x) => x.cells.includes(c))!;
    const doel = { cel: c, slot: sel && k.slots[sel.slot].cells.includes(c) ? sel.slot : s.id };
    setSel(doel);
    // Direct invullen met de goede letter.
    const nieuw = g.map((x, i) => (i === c ? k.letters[c]! : x));
    setG(nieuw);
    if (k.letters.every((l, i) => l === null || nieuw[i] === l)) { setKlaar(true); setSel(null); onKlaar(uitslag(fouten, tips + 1)); }
  }

  const n = k.w;
  const omschrijving = (s: (typeof k.slots)[number]) => (
    <button key={s.id} className={`kw-oms ${slot?.id === s.id ? "on" : ""} ${s.cells.every((c) => g[c] === k.letters[c]) ? "af" : ""}`}
      onClick={() => { setSel({ cel: s.cells.find((c) => g[c] !== k.letters[c]) ?? s.cells[0], slot: s.id }); if (kiezen) speak(s.ref.tekst, taal); }}>
      <b>{nr.get(s.cells[0])}{s.dir === "H" ? "→" : "↓"}</b> <span className="kw-emoji">{s.ref.emoji}</span>
      {vertaal && <small>{s.ref[vertaalTaal(taal)]}</small>}
    </button>
  );

  return (
    <>
      <div className="kw-board" style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, fontSize: `calc(min(92vw, 520px) / ${n} * .5)` }}>
        {k.letters.map((l, c) => l === null ? <div key={c} className="kw-leeg" /> : (
          <button key={c} onClick={() => kiesCel(c)}
            className={`kw-cel ${sel?.cel === c ? "sel" : slot?.cells.includes(c) ? "woord" : ""} ${g[c] && g[c] !== l ? "bad" : ""} ${g[c] === l ? "goed" : ""}`}>
            {nr.has(c) && <small className="kw-nr">{nr.get(c)}</small>}
            {g[c]}
          </button>
        ))}
      </div>
      <div className="kw-lijst">
        {[...k.slots].sort((a, b) => nr.get(a.cells[0])! - nr.get(b.cells[0])! || (a.dir === "H" ? -1 : 1)).map(omschrijving)}
      </div>
      {!klaar && sel && (kiezen ? (
        <div className="kw-drie">
          {opties.map((l) => <button key={l} className={schud === l ? "fout" : ""} onClick={() => vul(l)}>{l}</button>)}
        </div>
      ) : <Toetsen taal={taal} onLetter={(l) => vul(l)} onWis={() => setG((x) => x.map((v, i) => (i === sel.cel ? "" : v)))} />)}
      {!klaar && <div className="row pz-tools"><button className="secondary" onClick={tip}>{tx(lang, TIP)}</button></div>}
    </>
  );
}
