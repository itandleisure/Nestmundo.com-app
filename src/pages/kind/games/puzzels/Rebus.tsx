import { useEffect, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";
import { speak } from "../../../../lib/words";
import Kader, { TIP, tx, uitslag } from "./Kader";
import { isTaal, type Taal } from "./lexicon";
import { maakRebussen, notatie, rebusConfig, uitspraak, type Rebus as RebusPuzzel } from "./rebus";
import { useRonde } from "./ronde";
import { TaalKeuze, Toetsen } from "./Toetsen";

// Rebus: wat is het plaatje, en wat wordt het woord als je de letters verandert?
// Kleuters en beginnende lezers horen de rebus en kiezen het goede plaatje.

const UITLEG_KIES = {
  nl: "Luister naar de rebus en kies het goede plaatje. Tik op 🔊 om het nog eens te horen.",
  en: "Listen to the rebus and pick the right picture. Tap 🔊 to hear it again.",
  es: "Escucha el jeroglífico y elige el dibujo correcto. Toca 🔊 para oírlo otra vez.",
};
const UITLEG_TYP = {
  nl: "Wat is het plaatje? Verander de letters zoals erbij staat. P=B: maak van de P een B. −T: haal de T weg. Een getal is de plek van de letter.",
  en: "What is the picture? Change the letters as shown. P=B: change P into B. −T: take away the T. A number is the position of the letter.",
  es: "¿Qué es el dibujo? Cambia las letras como se indica. P=B: cambia la P por B. −T: quita la T. Un número es el lugar de la letra.",
};

export default function Rebus({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const [taal, setTaal] = useState<Taal>(isTaal(lang) ? lang : "nl");
  return <RebusSpel key={taal} lang={lang} taal={taal} setTaal={setTaal} band={band} startLevel={startLevel} onRound={onRound} />;
}

function RebusSpel({ lang, taal, setTaal, band, startLevel, onRound }: {
  lang: string; taal: Taal; setTaal: (t: Taal) => void; band: AgeLevel; startLevel: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => ({ cfg: rebusConfig(band, l), lijst: maakRebussen(rebusConfig(band, l), taal) }), onRound);
  const { cfg, lijst } = ronde.p;
  return (
    <Kader lang={lang} id="rebus" titel={tx(lang, { nl: "Rebus", en: "Rebus", es: "Jeroglífico" })} lvl={ronde.lvl}
      uitleg={tx(lang, cfg.kiezen ? UITLEG_KIES : UITLEG_TYP)} voorlezen={cfg.kiezen}
      klaar={ronde.result !== null} result={ronde.result} onNieuw={ronde.nieuw}>
      <TaalKeuze taal={taal} onTaal={setTaal} />
      <Reeks key={ronde.id} lang={lang} taal={taal} lijst={lijst} kiezen={cfg.kiezen} onBegin={ronde.begin} onKlaar={ronde.klaar} />
    </Kader>
  );
}

function Reeks({ lang, taal, lijst, kiezen, onBegin, onKlaar }: {
  lang: string; taal: Taal; lijst: RebusPuzzel[]; kiezen: boolean; onBegin: () => void; onKlaar: (r: RoundResult) => void;
}) {
  const [k, setK] = useState(0);
  const [antwoord, setAntwoord] = useState("");
  const [fouten, setFouten] = useState(0);
  const [tips, setTips] = useState(0);
  const [fout, setFout] = useState<string | null>(null);
  const [goed, setGoed] = useState(false);
  const r = lijst[k];
  const klaar = k >= lijst.length;

  useEffect(() => { if (r && kiezen) speak(uitspraak(r, taal), taal); }, [k]); // eslint-disable-line react-hooks/exhaustive-deps

  function volgende(extraTip = 0) {
    setGoed(true);
    speak(r.doel.tekst, taal);
    setTimeout(() => {
      setGoed(false); setAntwoord("");
      if (k + 1 >= lijst.length) onKlaar(uitslag(fouten, tips + extraTip));
      setK(k + 1);
    }, 1100);
  }
  function kies(letters: string) {
    if (goed) return;
    onBegin();
    if (letters === r.doel.letters) volgende();
    else { setFouten((f) => f + 1); setFout(letters); setTimeout(() => setFout(null), 600); }
  }
  function typ(l: string) {
    if (goed || antwoord.length >= r.doel.letters.length) return;
    onBegin();
    const nieuw = antwoord + l;
    setAntwoord(nieuw);
    if (nieuw.length === r.doel.letters.length) {
      if (nieuw === r.doel.letters) volgende();
      else { setFouten((f) => f + 1); setFout(nieuw); setTimeout(() => { setFout(null); setAntwoord(""); }, 700); }
    }
  }
  function tip() {
    setTips((t) => t + 1);
    if (kiezen) { speak(uitspraak(r, taal), taal); return; }
    // Zeg wat het plaatje is en vul de eerste letter in.
    if (goed) return;
    speak(r.bron.tekst, taal);
    const fout = [...antwoord].findIndex((c, i) => c !== r.doel.letters[i]);
    const nieuw = r.doel.letters.slice(0, (fout < 0 ? antwoord.length : fout) + 1);
    setAntwoord(nieuw);
    if (nieuw === r.doel.letters) volgende(1);
  }

  if (klaar) return null;
  return (
    <div className="rb-spel">
      <div className="rb-teller">{lijst.map((_, i) => (i < k ? "🟢" : i === k ? "🔵" : "⚪")).join(" ")}</div>
      <div className={`rb-rebus ${goed ? "goed" : ""}`}>
        <span className="rb-plaatje">{r.bron.emoji}</span>
        {notatie(r).map((n, i) => <span key={i} className="rb-stap">{n}</span>)}
        {kiezen && <button className="link rb-luister" onClick={() => speak(uitspraak(r, taal), taal)} aria-label="Luister">🔊</button>}
      </div>
      {kiezen ? (
        <div className="rb-keuzes">
          {r.keuzes.map((w) => (
            <button key={w.letters} className={`rb-keuze ${fout === w.letters ? "fout" : ""} ${goed && w === r.doel ? "goed" : ""}`} onClick={() => kies(w.letters)}>
              <span>{w.emoji}</span><small>{w.tekst}</small>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className={`rb-vakjes ${fout ? "fout" : ""} ${goed ? "goed" : ""}`}>
            {[...r.doel.letters].map((_, i) => <span key={i}>{antwoord[i] ?? ""}</span>)}
            {goed && <span className="rb-doel">{r.doel.emoji}</span>}
          </div>
          <Toetsen taal={taal} onLetter={typ} onWis={() => setAntwoord((a) => a.slice(0, -1))} uit={goed} />
        </>
      )}
      <div className="row pz-tools"><button className="secondary" onClick={tip}>{tx(lang, TIP)}</button></div>
    </div>
  );
}
