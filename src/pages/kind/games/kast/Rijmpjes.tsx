import { tekst, vertaald } from "../../../../lib/taalpakket";
import { useEffect, useMemo, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { speak } from "../../../../lib/words";
import { GROEP, kies, leest, type SpelProps } from "./gemeen";
import { schudden, Stippen, useReeks } from "./reeks";

// Rijmpjes: welk woord rijmt? De rijmwoorden staan per taal in het taalpakket (spel.rijmpjes.groepen):
// groepjes gescheiden door ";", woorden door ",", met een plaatje ervoor als dat er is ("🐱 kat").
// Kleuters horen de woorden en kiezen een plaatje. Vanaf 8 jaar alleen woorden; 10-12 jaar zoekt ook zelf
// de twee woorden die rijmen uit een rijtje.

interface Woord { emoji?: string; w: string }
function groepen(lang: string): Woord[][] {
  return tekst(lang, "spel.rijmpjes.groepen").split(";").map((g) => g.split(",").map((x) => {
    const [a, ...b] = x.trim().split(" ");
    return b.length && !/\p{L}/u.test(a) ? { emoji: a, w: b.join(" ") } : { w: x.trim() };
  })).filter((g) => g.length >= 2);
}

function vraag(g: number, l: number, alle: Woord[][]) {
  const plaatjes = g <= 1;
  const bruikbaar = alle.map((gr) => (plaatjes ? gr.filter((x) => x.emoji) : gr)).filter((gr) => gr.length >= 2);
  const n = g === 0 ? 3 : g === 1 ? 3 + (l >= 3 ? 1 : 0) : 4;
  if (g === 3 && l >= 3) { // zoek zelf het rijmpaar
    const [eigen, ...rest] = schudden(bruikbaar);
    const paar = schudden(eigen).slice(0, 2);
    const ander = rest.slice(0, 4).map((gr) => kies(gr));
    return { soort: "paar" as const, doel: null, opties: schudden([...paar, ...ander]), goed: paar };
  }
  const [eigen, ...rest] = schudden(bruikbaar);
  const [doel, rijm] = schudden(eigen);
  const ander = rest.slice(0, n - 1).map((gr) => kies(gr));
  return { soort: "kies" as const, doel, opties: schudden([rijm, ...ander]), goed: [rijm] };
}

export default function Rijmpjes({ lang = "nl", band = "3-5", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const alle = useMemo(() => groepen(lang), [lang]);
  const ronde = useRonde(startLevel, (l) => ({ l }), onRound);
  const reeks = useReeks(ronde, 6);
  const v = useMemo(() => vraag(g, ronde.p.l, alle), [ronde.id, reeks.nr, g, alle]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mis, setMis] = useState<Woord[]>([]);
  const [goed, setGoed] = useState<Woord[]>([]);
  const zeg = () => { if (v.doel) speak(`${v.doel.w}... ${v.opties.map((o) => o.w).join(", ")}`, lang); };
  useEffect(() => { setMis([]); setGoed([]); if (g <= 1) setTimeout(zeg, reeks.nr === 0 ? 3500 : 300); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps

  function tik(o: Woord) {
    if (mis.includes(o) || goed.includes(o) || goed.length >= v.goed.length) return;
    if (g <= 1) speak(o.w, lang);
    if (!v.goed.includes(o)) { setMis([...mis, o]); reeks.fout(); return; }
    const n = [...goed, o]; setGoed(n);
    if (n.length === v.goed.length) setTimeout(() => reeks.goed(), 900);
  }
  return (
    <Kader lang={lang} id="rijmpjes" titel={tx(lang, vertaald("spel.rijmpjes.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(v.soort === "paar" ? "spel.rijmpjes.uitleg-paar" : "spel.rijmpjes.uitleg"))} voorlezen={leest(band)}
      klaar={reeks.klaar} result={ronde.result} onNieuw={ronde.nieuw} klaarTitel={tx(lang, vertaald("spel.rijmpjes.klaar"))}>
      <Stippen n={reeks.aantal} nu={reeks.nr} />
      {v.doel && <button className="rm-doel" onClick={zeg}>{v.doel.emoji && g <= 1 && <span>{v.doel.emoji}</span>}<b>{v.doel.w}</b> 🔊</button>}
      <div className={`k2-veld rm-opties ${g <= 1 ? "plaatjes" : ""}`}>
        {v.opties.map((o, i) => (
          <button key={`${reeks.nr}-${i}`} className={`rm-optie ${mis.includes(o) ? "mis" : ""} ${goed.includes(o) ? "goed" : ""}`} onClick={() => tik(o)}>
            {g <= 1 && o.emoji && <span>{o.emoji}</span>}{(g >= 1 || !o.emoji) && <b>{o.w}</b>}
          </button>
        ))}
      </div>
    </Kader>
  );
}
