import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { MAX_LEVEL } from "../../../../lib/ageBands";
import type { RoundResult } from "../../../../lib/gameLevel";
import { speak } from "../../../../lib/words";
import { SpelKlaar, SpelKop, SpelUitleg } from "../../../../huisstijl/Spel";
import "./puzzels.css";

// Gedeelde omlijsting voor de denkpuzzels: titel, sterren voor het niveau, uitleg (voorgelezen voor
// kinderen die nog niet lezen), en het "Klaar!"-blok met een nieuwe puzzel.

export type Tekst = { nl: string; en: string; es: string };
export const tx = (lang: string, t: Tekst) => (t as Record<string, string>)[lang] ?? t.nl;

const KLAAR: Tekst = { nl: "Knap gedaan! De puzzel is af!", en: "Well done! The puzzle is finished!", es: "¡Muy bien! ¡El puzle está terminado!" };
const NIEUW: Tekst = { nl: "Nog een keer", en: "Play again", es: "Otra vez" };
const SLUITEN: Tekst = { nl: "Sluiten", en: "Close", es: "Cerrar" };

// Het puzzelmenu geeft hier mee hoe je terugkomt in het menu, voor de knop "Sluiten" op het eindscherm.
export const PuzzelSluiten = createContext<(() => void) | null>(null);
const OMHOOG: Tekst = { nl: "Volgende keer een beetje moeilijker!", en: "Next time a bit harder!", es: "¡La próxima vez un poco más difícil!" };
const OMLAAG: Tekst = { nl: "Volgende keer iets makkelijker.", en: "Next time a bit easier.", es: "La próxima vez un poco más fácil." };
export const TIP: Tekst = { nl: "💡 Tip", en: "💡 Hint", es: "💡 Pista" };
export const OPNIEUW: Tekst = { nl: "↺ Opnieuw", en: "↺ Restart", es: "↺ Reiniciar" };

export function clampLevel(level: number) { return Math.min(Math.max(level, 1), MAX_LEVEL) - 1; }

export function schud<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

export function volgendNiveau(lvl: number, r: RoundResult | null) {
  return r === "up" ? Math.min(lvl + 1, MAX_LEVEL) : r === "down" ? Math.max(lvl - 1, 1) : lvl;
}

// Standaard: foutloos en zonder tips = omhoog, veel fouten of tips = omlaag.
export function uitslag(fouten: number, tips: number): RoundResult {
  if (fouten === 0 && tips === 0) return "up";
  if (fouten + tips >= 4) return "down";
  return "same";
}

// klaarTitel/rustig: voor spellen die je ook kunt verliezen (bordspellen tegen de vogels).
export default function Kader({ lang, id, titel, lvl, uitleg, voorlezen, klaar, result, onNieuw, children, extra, klaarTitel, rustig }: {
  lang: string; id: string; titel: string; lvl: number; uitleg: string; voorlezen: boolean; klaarTitel?: string; rustig?: boolean;
  klaar: boolean; result: RoundResult | null; onNieuw: () => void; children: ReactNode; extra?: ReactNode;
}) {
  const sluit = useContext(PuzzelSluiten);
  const gezegd = useRef(false);
  useEffect(() => { if (voorlezen && !gezegd.current) { gezegd.current = true; speak(uitleg, lang); } }, [voorlezen, uitleg, lang]);
  // Alles goed: feestgeluid en juichzin van Nesto. Anders zegt Nesto rustig dat de puzzel af is.
  useEffect(() => { if (klaar && result !== "up") speak(klaarTitel ?? tx(lang, KLAAR), lang); }, [klaar, result, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="pz-game">
      <SpelKop id={id} titel={titel} niveau={lvl} />
      {!klaar && <SpelUitleg voorlezen={() => speak(uitleg, lang)}>{uitleg}</SpelUitleg>}
      {children}
      {!klaar && extra}
      {klaar && (
        <SpelKlaar titel={klaarTitel ?? tx(lang, KLAAR)} rustig={rustig} geluid={result === "up" && !rustig} sterren={{ aantal: lvl, van: MAX_LEVEL }}
          knoppen={<>
            <button className="opnieuw" onClick={onNieuw}>{tx(lang, NIEUW)}</button>
            {sluit && <button className="secondary" onClick={sluit}>{tx(lang, SLUITEN)}</button>}
          </>}>
          {result === "up" && lvl < MAX_LEVEL && <span>{tx(lang, OMHOOG)}</span>}
          {result === "down" && lvl > 1 && <span>{tx(lang, OMLAAG)}</span>}
        </SpelKlaar>
      )}
    </div>
  );
}
