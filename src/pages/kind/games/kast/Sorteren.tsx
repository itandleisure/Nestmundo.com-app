import { vertaald } from "../../../../lib/taalpakket";
import { useEffect, useMemo, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { speak } from "../../../../lib/words";
import { GROEP, kies, leest, type SpelProps } from "./gemeen";
import { rnd, schudden, Stippen, toon, useReeks } from "./reeks";

// Sorteren: tik de dingen op volgorde. Kleuters sorteren plaatjes van klein naar groot,
// 6-7 jaar getallen tot 20, 8-9 jaar tot 1000, 10-12 jaar ook kommagetallen, breuken en getallen onder nul.

const DINGEN = ["🐘", "🐻", "🐢", "🐟", "🍎", "🌳", "🏠", "🚗", "🎈", "🐥"];
interface Kaart { waarde: number; label: string; grootte?: number }

function getallen(n: number, min: number, max: number) {
  const s = new Set<number>(); while (s.size < n) s.add(rnd(min, max)); return [...s];
}
function vraag(g: number, l: number, lang: string): { kaarten: Kaart[]; omhoog: boolean; plaatje?: string } {
  const loc = lang === "nl" ? "nl-NL" : lang;
  if (g === 0) {
    const n = Math.min(5, 2 + Math.ceil(l / 2)), ding = kies(DINGEN);
    const stap = l <= 2 ? 0.28 : l <= 4 ? 0.2 : 0.14;
    return { plaatje: ding, omhoog: true, kaarten: schudden(Array.from({ length: n }, (_, i) => ({ waarde: i, label: ding, grootte: 1 + i * stap * 2.2 }))) };
  }
  const omhoog = l < 3 || Math.random() < 0.6;
  if (g === 1) return { omhoog, kaarten: getallen(Math.min(5, 3 + Math.floor(l / 2)), 0, l <= 2 ? 10 : 20).map((w) => ({ waarde: w, label: String(w) })) };
  if (g === 2) {
    const max = [50, 100, 200, 1000, 1000][l - 1] ?? 1000;
    const basis = rnd(0, max - 30);
    const dicht = l >= 4; // getallen die op elkaar lijken
    return { omhoog, kaarten: getallen(Math.min(6, 4 + Math.floor(l / 3)), dicht ? basis : 0, dicht ? basis + 30 : max).map((w) => ({ waarde: w, label: String(w) })) };
  }
  const soort = l <= 1 ? 0 : l === 2 ? kies([0, 1]) : kies([0, 1, 2, 3]);
  const n = Math.min(6, 4 + Math.floor(l / 2));
  if (soort === 0) return { omhoog, kaarten: getallen(n, 1, 99).map((w) => ({ waarde: w / 10, label: (w / 10).toLocaleString(loc) })) };
  if (soort === 1) return { omhoog, kaarten: getallen(n, -20, 20).map((w) => ({ waarde: w, label: String(w).replace("-", "−") })) };
  if (soort === 2) {
    const br = schudden([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [1, 8], [5, 8], [7, 8], [1, 10], [9, 10]]);
    const uit: Kaart[] = [];
    for (const [a, b] of br) if (!uit.some((k) => Math.abs(k.waarde - a / b) < 1e-9) && uit.length < n) uit.push({ waarde: a / b, label: `${a}/${b}` });
    return { omhoog, kaarten: uit };
  }
  // gemengd: kommagetallen en breuken door elkaar
  const uit: Kaart[] = [];
  for (const [a, b] of schudden([[1, 2], [1, 4], [3, 4], [1, 5]]).slice(0, 2)) uit.push({ waarde: a / b, label: `${a}/${b}` });
  for (const w of schudden([0.3, 0.6, 0.45, 0.9, 0.1, 0.7, 0.35])) if (uit.length < n && !uit.some((k) => Math.abs(k.waarde - w) < 1e-9)) uit.push({ waarde: w, label: w.toLocaleString(loc) });
  return { omhoog, kaarten: schudden(uit) };
}

export default function Sorteren({ lang = "nl", band = "3-5", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => ({ l }), onRound);
  const reeks = useReeks(ronde, 5);
  const v = useMemo(() => vraag(g, ronde.p.l, lang), [ronde.id, reeks.nr, g]); // eslint-disable-line react-hooks/exhaustive-deps
  const volgorde = useMemo(() => [...v.kaarten].sort((a, b) => (v.omhoog ? a.waarde - b.waarde : b.waarde - a.waarde)), [v]);
  const [gelegd, setGelegd] = useState<Kaart[]>([]);
  const [schud, setSchud] = useState<string | null>(null);
  useEffect(() => { setGelegd([]); }, [v]);
  const opdracht = tx(lang, vertaald(g === 0 ? "spel.sorteren.opdracht-klein" : v.omhoog ? "spel.sorteren.opdracht-op" : "spel.sorteren.opdracht-neer"));
  useEffect(() => { if (g >= 1 && reeks.nr > 0) speak(opdracht, lang); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps

  function tik(k: Kaart) {
    if (gelegd.includes(k)) return;
    const verwacht = volgorde[gelegd.length];
    if (Math.abs(verwacht.waarde - k.waarde) > 1e-9) { setSchud(k.label + k.waarde); setTimeout(() => setSchud(null), 400); reeks.fout(); return; }
    const n = [...gelegd, k]; setGelegd(n); toon(400 + n.length * 70, 120);
    if (n.length === volgorde.length) setTimeout(() => reeks.goed(), 450);
  }
  return (
    <Kader lang={lang} id="sorteren" titel={tx(lang, vertaald("spel.sorteren.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(g === 0 ? "spel.sorteren.uitleg-klein" : "spel.sorteren.uitleg"))} voorlezen={leest(band)}
      klaar={reeks.klaar} result={ronde.result} onNieuw={ronde.nieuw} klaarTitel={tx(lang, vertaald("spel.sorteren.klaar"))}>
      <Stippen n={reeks.aantal} nu={reeks.nr} />
      <p className="k2-opdracht">{opdracht}</p>
      <div className="k2-veld so-tafel">
        {v.kaarten.map((k, i) => (
          <button key={`${reeks.nr}-${i}`} className={`so-kaart ${g === 0 ? "plaatje" : ""} ${gelegd.includes(k) ? "weg" : ""} ${schud === k.label + k.waarde ? "k2-schud" : ""}`}
            onClick={() => tik(k)} style={g === 0 ? { fontSize: `${2.2 * (k.grootte ?? 1)}rem` } : undefined}>{k.label}</button>
        ))}
      </div>
      <div className="so-rij">
        {volgorde.map((_, i) => <span key={i} className="so-plek">{gelegd[i] && <span className={g === 0 ? "plaatje" : ""} style={g === 0 ? { fontSize: `${1.1 * (gelegd[i].grootte ?? 1)}rem` } : undefined}>{gelegd[i].label}</span>}</span>)}
      </div>
    </Kader>
  );
}
