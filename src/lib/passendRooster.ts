import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

// Antwoorden met plaatjes moeten allemaal tegelijk op het scherm passen, zonder scrollen: een kind dat
// nog niet leest moet alle keuzes zien. Dit meet hoeveel ruimte er onder de vraag over is en kiest de
// verdeling (alles op één rij, of twee rijen) die de grootste tegels geeft.
const GAT = 14;      // ruimte tussen de tegels (px)
const ONDER = 20;    // ruimte onder de tegels (px)
const MIN = 88;      // kleiner wordt het niet: dan liever scrollen dan piepkleine plaatjes
const MAX = 340;     // groter is niet nodig, ook niet op een grote tablet

export function usePassendRooster(aantal: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [maat, setMaat] = useState<{ kol: number; tegel: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || aantal < 1) return;
    const meet = () => {
      const breed = (el.parentElement ?? el).clientWidth;
      const boven = el.getBoundingClientRect().top + window.scrollY;
      const hoog = window.innerHeight - boven - ONDER;
      let beste = { kol: aantal, tegel: 0 };
      for (const kol of new Set([aantal, Math.ceil(aantal / 2)])) {
        const rijen = Math.ceil(aantal / kol);
        const tegel = Math.min((breed - GAT * (kol - 1)) / kol, (hoog - GAT * (rijen - 1)) / rijen, MAX);
        if (tegel > beste.tegel) beste = { kol, tegel };
      }
      const tegel = Math.floor(Math.max(MIN, beste.tegel));
      setMaat((m) => (m && m.kol === beste.kol && m.tegel === tegel ? m : { kol: beste.kol, tegel }));
    };
    meet();
    const ro = new ResizeObserver(meet);
    ro.observe(document.body);
    window.addEventListener("resize", meet);
    window.addEventListener("orientationchange", meet);
    return () => { ro.disconnect(); window.removeEventListener("resize", meet); window.removeEventListener("orientationchange", meet); };
  }, [aantal]);

  const stijl: CSSProperties | undefined = maat
    ? ({ width: maat.kol * maat.tegel + (maat.kol - 1) * GAT, maxWidth: "100%", gap: GAT, "--tegel": `${maat.tegel}px` } as CSSProperties)
    : undefined;
  return { ref, stijl };
}
