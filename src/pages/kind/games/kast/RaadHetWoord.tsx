import { useEffect, useMemo, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { THEMAS, type Taal } from "../woordzoeker/thema";
import { BallonTekening } from "../Ballonnen";
import { speak } from "../../../../lib/words";
import { GROEP, kies, leest, type SpelProps } from "./gemeen";

// Raad het woord: kies letters. Elke foute letter laat één ballon van Nesto's mandje wegvliegen.
// Alle letters gevonden voordat de ballonnen op zijn = gewonnen. Jongere kinderen zien een plaatje als hint.

const kaal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

function maakRonde(band: string, l: number, taal: Taal) {
  const g = GROEP[band as keyof typeof GROEP] ?? 1;
  const [min, max] = g <= 1 ? [3, 4 + l] : [4 + Math.floor(l / 2), 6 + l * 2];
  const alle = THEMAS.flatMap((t) => t.woorden).filter((w) => /^[\p{L}]+$/u.test(w[taal]));
  const pas = alle.filter((w) => w[taal].length >= min && w[taal].length <= max);
  const w = kies(pas.length ? pas : alle);
  return { woord: w[taal], emoji: w.emoji, levens: Math.max(4, 9 - g - Math.floor(l / 2)), plaatje: g <= 1 || l <= 2 };
}

export default function RaadHetWoord({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const taal = (["nl", "es", "en"].includes(lang) ? lang : "nl") as Taal;
  const ronde = useRonde(startLevel, (l) => maakRonde(band, l, taal), onRound);
  const p = ronde.p;
  const [geraden, setGeraden] = useState<Set<string>>(new Set());
  useEffect(() => setGeraden(new Set()), [ronde.id]);
  const doel = kaal(p.woord);
  const fout = [...geraden].filter((x) => !doel.includes(x)).length;
  const gevonden = [...doel].every((x) => geraden.has(x));
  const op = fout >= p.levens;
  const letters = useMemo(() => [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", ...(taal === "es" ? ["Ñ"] : [])], [taal]);

  function raad(x: string) {
    if (geraden.has(x) || gevonden || op) return;
    ronde.begin();
    const n = new Set(geraden).add(x); setGeraden(n);
    const f = [...n].filter((y) => !doel.includes(y)).length;
    if ([...doel].every((y) => n.has(y))) { speak(p.woord, taal); ronde.klaar(f === 0 ? "up" : f >= p.levens - 1 ? "down" : "same"); }
    else if (f >= p.levens) ronde.klaar("down");
  }
  const titel = op && !gevonden
    ? tx(lang, { nl: `Het woord was ${p.woord.toUpperCase()}. Nog een keer?`, en: `The word was ${p.woord.toUpperCase()}. Again?`, es: `La palabra era ${p.woord.toUpperCase()}. ¿Otra vez?` })
    : tx(lang, { nl: `Goed geraden: ${p.woord.toUpperCase()}!`, en: `Well guessed: ${p.woord.toUpperCase()}!`, es: `¡Bien adivinado: ${p.woord.toUpperCase()}!` });
  return (
    <Kader lang={lang} id="raadhetwoord" titel={tx(lang, { nl: "Raad het woord", en: "Guess the word", es: "Adivina la palabra" })} lvl={ronde.lvl}
      uitleg={tx(lang, { nl: "Tik op letters. Zit de letter in het woord, dan komt hij op zijn plek. Een foute letter laat een ballon wegvliegen.", en: "Tap letters. A right letter goes in its place. A wrong letter lets a balloon fly away.", es: "Toca letras. Si está en la palabra, aparece. Una letra mala hace volar un globo." })}
      voorlezen={leest(band)} klaar={gevonden || op} result={ronde.result} onNieuw={ronde.nieuw} klaarTitel={titel} rustig={op && !gevonden}>
      <div className="rw-mand" aria-label={`${p.levens - fout} ballonnen over`}>
        {Array.from({ length: p.levens }, (_, i) => (
          <span key={i} className={`rw-ballon ${i < fout ? "weg" : ""}`} style={{ ["--i" as string]: i }}><BallonTekening kleur={i} /></span>
        ))}
        {p.plaatje && <span className="rw-plaatje" onClick={() => speak(p.woord, taal)}>{p.emoji}</span>}
      </div>
      <div className="rw-woord">
        {[...p.woord].map((ch, i) => <span key={i} className={geraden.has(kaal(ch)) || op ? "aan" : ""}>{geraden.has(kaal(ch)) || op ? ch.toUpperCase() : ""}</span>)}
      </div>
      {!gevonden && !op && <div className="pz-toetsen">
        {letters.map((x) => (
          <button key={x} disabled={geraden.has(x)} className={geraden.has(x) ? (doel.includes(x) ? "rw-goed" : "rw-fout") : ""} onClick={() => raad(x)}>{x}</button>
        ))}
      </div>}
    </Kader>
  );
}
