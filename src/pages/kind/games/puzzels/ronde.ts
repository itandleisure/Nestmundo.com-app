import { useEffect, useRef, useState } from "react";
import type { RoundResult } from "../../../../lib/gameLevel";
import { volgendNiveau } from "./Kader";

// Eén puzzelronde: niveau, de puzzel zelf, de uitslag en "nieuwe puzzel".
// Het niveau komt pas binnen na het laden; is het kind nog niet begonnen, dan wordt de puzzel meteen aangepast.
export function useRonde<P>(startLevel: number, maak: (lvl: number) => P, onRound?: (r: RoundResult) => void) {
  const [lvl, setLvl] = useState(startLevel);
  const [p, setP] = useState(() => maak(startLevel));
  const [id, setId] = useState(0);
  const [result, setResult] = useState<RoundResult | null>(null);
  const begonnen = useRef(false);
  useEffect(() => {
    if (begonnen.current || startLevel === lvl) return;
    setLvl(startLevel); setP(maak(startLevel)); setId((x) => x + 1);
  }, [startLevel]); // eslint-disable-line react-hooks/exhaustive-deps
  return {
    lvl, p, id, result,
    begin: () => { begonnen.current = true; },
    klaar: (r: RoundResult) => { if (result) return; setResult(r); onRound?.(r); },
    nieuw: () => {
      const n = volgendNiveau(lvl, result);
      setLvl(n); setP(maak(n)); setId((x) => x + 1); setResult(null); begonnen.current = false;
    },
  };
}
