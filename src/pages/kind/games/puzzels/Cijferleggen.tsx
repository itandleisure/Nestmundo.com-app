import { useMemo, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";
import { speak } from "../../../../lib/words";
import Kader, { TIP, tx, uitslag } from "./Kader";
import { cijferConfig, maakCijfers, type Cijfers } from "./cijfers";
import { useRonde } from "./ronde";

// Cijferleggen: kies een plek in het rooster en tik dan op het getal dat er past.

const UITLEG = {
  nl: "Leg alle getallen op de goede plek. Tik op een rij vakjes en dan op een getal. Waar rijen elkaar kruisen, moet het cijfer kloppen.",
  en: "Put all the numbers in the right place. Tap a row of squares and then a number. Where rows cross, the digit must match.",
  es: "Coloca todos los números en su sitio. Toca una fila de casillas y luego un número. Donde se cruzan, la cifra debe coincidir.",
};

export default function Cijferleggen({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => maakCijfers(cijferConfig(band, l)), onRound);
  return (
    <Kader lang={lang} id="cijferleggen" titel={tx(lang, { nl: "Cijferleggen", en: "Number fit", es: "Encaja los números" })} lvl={ronde.lvl}
      uitleg={tx(lang, UITLEG)} voorlezen={band === "3-5" || band === "6-7"}
      klaar={ronde.result !== null} result={ronde.result} onNieuw={ronde.nieuw}>
      <Bord key={ronde.id} lang={lang} p={ronde.p} voorlezen={band === "3-5"} onBegin={ronde.begin} onKlaar={ronde.klaar} />
    </Kader>
  );
}

function Bord({ lang, p, voorlezen, onBegin, onKlaar }: {
  lang: string; p: Cijfers; voorlezen: boolean; onBegin: () => void; onKlaar: (r: RoundResult) => void;
}) {
  const { k } = p;
  // Per slot: welk getal (index in de lijst) er ligt.
  const [ligt, setLigt] = useState<Map<number, number>>(new Map());
  const [sel, setSel] = useState<{ cel: number; slot: number } | null>(null);
  const [fouten, setFouten] = useState(0);
  const [tips, setTips] = useState(0);
  const [schud, setSchud] = useState<number | null>(null);
  const [klaar, setKlaar] = useState(false);

  const cijferOp = useMemo(() => {
    // Wat ligt er per vakje (kan botsen: dan meerdere).
    const m = new Map<number, Set<string>>();
    const leg = (cells: number[], t: string) => cells.forEach((c, i) => { if (!m.has(c)) m.set(c, new Set()); m.get(c)!.add(t[i]); });
    leg(k.slots[p.gegeven].cells, k.slots[p.gegeven].tekst);
    ligt.forEach((li, s) => leg(k.slots[s].cells, p.lijst[li]));
    return m;
  }, [ligt, k, p]);

  function kiesCel(c: number) {
    if (k.letters[c] === null || klaar) return;
    const hier = k.slots.filter((s) => s.cells.includes(c) && s.id !== p.gegeven);
    if (!hier.length) return;
    const huidig = sel && sel.cel === c ? hier.findIndex((s) => s.id === sel.slot) : -1;
    setSel({ cel: c, slot: (hier[(huidig + 1) % hier.length] ?? hier[0]).id });
  }

  function leg(li: number, slotId: number, extraTip = 0) {
    if (klaar) return;
    onBegin();
    const s = k.slots[slotId];
    if (p.lijst[li].length !== s.cells.length) { setSchud(li); setTimeout(() => setSchud(null), 500); return; }
    if (voorlezen) speak(p.lijst[li], lang);
    const nieuw = new Map(ligt);
    for (const [sl, x] of nieuw) if (x === li) nieuw.delete(sl); // getal verhuist
    nieuw.set(slotId, li);
    // Botst het met wat er al ligt?
    const bots = s.cells.some((c, i) => {
      const andere = k.slots.filter((o) => o.id !== slotId && o.cells.includes(c));
      return andere.some((o) => {
        const t = o.id === p.gegeven ? o.tekst : nieuw.has(o.id) ? p.lijst[nieuw.get(o.id)!] : null;
        return t !== null && t[o.cells.indexOf(c)] !== p.lijst[li][i];
      });
    });
    let f = fouten;
    if (bots) { f++; setFouten(f); }
    setLigt(nieuw);
    setSel(null);
    const allesGelegd = nieuw.size === p.lijst.length;
    if (allesGelegd && klopt(nieuw)) { setKlaar(true); onKlaar(uitslag(Math.max(0, f - 1), tips + extraTip)); }
  }
  function klopt(m: Map<number, number>) {
    const vak = new Map<number, string>();
    const alle: [number[], string][] = [[k.slots[p.gegeven].cells, k.slots[p.gegeven].tekst]];
    m.forEach((li, s) => alle.push([k.slots[s].cells, p.lijst[li]]));
    for (const [cells, t] of alle) for (let i = 0; i < cells.length; i++) {
      if (vak.has(cells[i]) && vak.get(cells[i]) !== t[i]) return false;
      vak.set(cells[i], t[i]);
    }
    return true;
  }
  function tip() {
    // Leg een getal op de plek van de oorspronkelijke oplossing (en haal wat daar fout ligt weg).
    const s = k.slots.find((x) => x.id !== p.gegeven && (!ligt.has(x.id) || p.lijst[ligt.get(x.id)!] !== x.tekst));
    if (!s) return;
    setTips((t) => t + 1);
    const li = p.lijst.findIndex((t, i) => t === s.tekst && ![...ligt.entries()].some(([sl, x]) => x === i && k.slots[sl].tekst === t));
    if (li >= 0) leg(li, s.id, 1);
  }

  const gelegd = new Set(ligt.values());
  const slot = sel ? k.slots[sel.slot] : null;
  const n = k.w;
  return (
    <>
      <div className="kw-board cl-board" style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, fontSize: `calc(min(92vw, 520px) / ${n} * .5)` }}>
        {k.letters.map((l, c) => {
          if (l === null) return <div key={c} className="kw-leeg" />;
          const op = cijferOp.get(c);
          const vast = k.slots[p.gegeven].cells.includes(c);
          return (
            <button key={c} onClick={() => kiesCel(c)}
              className={`kw-cel ${vast ? "vast" : ""} ${slot?.cells.includes(c) ? "woord" : ""} ${op && op.size > 1 ? "bad" : ""}`}>
              {op ? [...op][op.size - 1] : ""}
            </button>
          );
        })}
      </div>
      <div className="cl-lijst">
        {p.lijst.map((t, i) => (
          <button key={i} className={`cl-getal ${gelegd.has(i) ? "weg" : ""} ${schud === i ? "fout" : ""} ${slot && slot.cells.length === t.length ? "past" : ""}`}
            onClick={() => (slot ? leg(i, slot.id) : voorlezen && speak(t, lang))}>{t}</button>
        ))}
      </div>
      {!klaar && (
        <div className="row pz-tools">
          <button className="secondary" onClick={tip}>{tx(lang, TIP)}</button>
          {slot && ligt.has(slot.id) && <button className="secondary" onClick={() => { const m = new Map(ligt); m.delete(slot.id); setLigt(m); setSel(null); }}>⌫</button>}
        </div>
      )}
    </>
  );
}
