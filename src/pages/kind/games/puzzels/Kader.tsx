import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { MAX_LEVEL } from "../../../../lib/ageBands";
import type { RoundResult } from "../../../../lib/gameLevel";
import { speak } from "../../../../lib/words";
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

export default function Kader({ lang, emoji, titel, lvl, uitleg, voorlezen, klaar, result, onNieuw, children, extra }: {
  lang: string; emoji: string; titel: string; lvl: number; uitleg: string; voorlezen: boolean;
  klaar: boolean; result: RoundResult | null; onNieuw: () => void; children: ReactNode; extra?: ReactNode;
}) {
  const sluit = useContext(PuzzelSluiten);
  const gezegd = useRef(false);
  useEffect(() => { if (voorlezen && !gezegd.current) { gezegd.current = true; speak(uitleg, lang); } }, [voorlezen, uitleg, lang]);
  useEffect(() => { if (klaar) speak(tx(lang, KLAAR), lang); }, [klaar, lang]);
  return (
    <div className="pz-game">
      <div className="row pz-top">
        <h1>{emoji} {titel}</h1>
        <span className="pz-level" aria-label={`${lvl} / ${MAX_LEVEL}`}>
          {"★".repeat(lvl)}<span className="pz-dim">{"★".repeat(MAX_LEVEL - lvl)}</span>
        </span>
      </div>
      <p className="muted">
        {uitleg} {voorlezen && <button className="link" onClick={() => speak(uitleg, lang)} aria-label="Voorlezen">🔊</button>}
      </p>
      {children}
      {!klaar && extra}
      {klaar && (
        <div className="ok pz-done">
          <span className="big-emoji">🏆</span>
          <div>
            <strong>{tx(lang, KLAAR)}</strong>
            {result === "up" && lvl < MAX_LEVEL && <div>{tx(lang, OMHOOG)}</div>}
            {result === "down" && lvl > 1 && <div>{tx(lang, OMLAAG)}</div>}
          </div>
          <div className="row pz-done-knoppen">
            <button className="opnieuw" onClick={onNieuw}>{tx(lang, NIEUW)}</button>
            {sluit && <button className="secondary" onClick={sluit}>{tx(lang, SLUITEN)}</button>}
          </div>
        </div>
      )}
    </div>
  );
}
