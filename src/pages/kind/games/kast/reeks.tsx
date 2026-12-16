import { geluid } from "../../../../lib/geluid";
import { useEffect, useState } from "react";
import type { RoundResult } from "../../../../lib/gameLevel";

// Gedeelde hulp voor spellen met een rijtje vragen (Tellen, Sorteren, Patroon, Wat hoort er niet bij?, Schaduw zoeken, Rijmpjes):
// een ronde is een vast aantal vragen; foutloos = volgende keer moeilijker, veel fouten = makkelijker.

interface Ronde { id: number; begin: () => void; klaar: (r: RoundResult) => void }

export function useReeks(ronde: Ronde, aantal: number) {
  const [nr, setNr] = useState(0);
  const [fouten, setFouten] = useState(0);
  const [klaar, setKlaar] = useState(false);
  useEffect(() => { setNr(0); setFouten(0); setKlaar(false); }, [ronde.id]);
  return {
    nr, fouten, klaar, aantal,
    fout: () => { ronde.begin(); setFouten((f) => f + 1); toon(false); },
    goed: () => {
      ronde.begin(); toon(true);
      if (nr + 1 >= aantal) { setKlaar(true); ronde.klaar(fouten === 0 ? "up" : fouten >= Math.max(3, aantal / 2) ? "down" : "same"); }
      else setNr(nr + 1);
    },
  };
}

export function Stippen({ n, nu }: { n: number; nu: number }) {
  return <div className="kw-teller k2-stippen">{Array.from({ length: n }, (_, i) => <i key={i} className={i < nu ? "aan" : ""} />)}</div>;
}

let ctx: AudioContext | null = null;
export function toon(goed: boolean | number, ms = 160) {
  try {
    ctx = geluid();
    const fs = typeof goed === "number" ? [goed] : goed ? [660, 880] : [220];
    fs.forEach((f, i) => {
      const t = ctx!.currentTime + i * 0.09, o = ctx!.createOscillator(), g = ctx!.createGain();
      o.type = typeof goed === "boolean" && !goed ? "triangle" : "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + ms / 1000 + 0.05);
    });
  } catch { /* geen geluid */ }
}

export const schudden = <T,>(a: T[]): T[] => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};
export const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
