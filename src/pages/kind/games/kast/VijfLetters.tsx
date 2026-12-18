import { vertaald, vertaaldMet, ui } from "../../../../lib/taalpakket";
import { useEffect, useMemo, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { speak } from "../../../../lib/words";
import { THEMAS, type Taal } from "../woordzoeker/thema";
import { GROEP, kies, leest, type SpelProps } from "./gemeen";

// Vijf letters: raad het geheime woord. Na elke poging kleuren de eitjes: groen = goede letter op de goede plek,
// geel = de letter zit erin maar op een andere plek, grijs = zit er niet in.
// 6-7 jaar: woorden van 3 of 4 letters met een plaatje als hint. 8-9 jaar: 5 letters, plaatje op de lage niveaus.
// 10-12 jaar: 5 of 6 letters zonder plaatje, vanaf niveau 4 met een poging minder.

const kaal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
function maak(g: number, l: number, taal: Taal) {
  const len = g <= 1 ? (l <= 2 ? 3 : 4) : g === 2 ? 5 : l <= 2 ? 5 : 6;
  const alle = THEMAS.flatMap((t) => t.woorden).filter((w) => /^[\p{L}]+$/u.test(w[taal]));
  const pas = alle.filter((w) => kaal(w[taal]).length === len);
  const w = kies(pas.length ? pas : alle.filter((x) => kaal(x[taal]).length === 5));
  return { woord: w[taal], doel: kaal(w[taal]), emoji: w.emoji, plaatje: g <= 1 || (g === 2 && l <= 2), beurten: g === 3 && l >= 4 ? 5 : 6 };
}
export function kleuren(doel: string, gok: string) {
  const uit: number[] = [...gok].map((x, i) => (x === doel[i] ? 2 : 0));
  const rest = [...doel].filter((_, i) => uit[i] !== 2);
  [...gok].forEach((x, i) => { if (uit[i] !== 2) { const j = rest.indexOf(x); if (j >= 0) { uit[i] = 1; rest.splice(j, 1); } } });
  return uit;
}

export default function VijfLetters({ lang = "nl", band = "8-9", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const taal = (["nl", "es", "en", "de"].includes(lang) ? lang : "nl") as Taal;
  const ronde = useRonde(startLevel, (l) => maak(g, l, taal), onRound);
  const p = ronde.p;
  const [pogingen, setPogingen] = useState<string[]>([]);
  const [nu, setNu] = useState("");
  useEffect(() => { setPogingen([]); setNu(""); }, [ronde.id]);
  const geraden = pogingen.includes(p.doel), op = !geraden && pogingen.length >= p.beurten;
  const letters = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"]; // letters zonder accent: ñ telt als n, net als é als e
  const status = useMemo(() => {
    const s: Record<string, number> = {};
    for (const gok of pogingen) kleuren(p.doel, gok).forEach((k, i) => { s[gok[i]] = Math.max(s[gok[i]] ?? -1, k); });
    return s;
  }, [pogingen, p.doel]);

  function typ(x: string) { if (!geraden && !op && nu.length < p.doel.length) { ronde.begin(); setNu(nu + x); } }
  function check() {
    if (nu.length !== p.doel.length) return;
    const n = [...pogingen, nu]; setPogingen(n); setNu("");
    if (nu === p.doel) { speak(p.woord, taal); ronde.klaar(n.length <= 3 ? "up" : n.length >= p.beurten ? "down" : "same"); }
    else if (n.length >= p.beurten) ronde.klaar("down");
  }
  const rijen = Array.from({ length: p.beurten }, (_, r) => (r < pogingen.length ? pogingen[r] : r === pogingen.length ? nu : ""));
  return (
    <Kader lang={lang} id="vijfletters" titel={tx(lang, vertaald("spel.vijfletters.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaaldMet("spel.vijfletters.uitleg", { n: p.doel.length }))} voorlezen={leest(band)}
      klaar={geraden || op} result={ronde.result} onNieuw={ronde.nieuw} rustig={op}
      klaarTitel={tx(lang, op ? vertaaldMet("spel.vijfletters.het-woord-was", { w: p.woord.toUpperCase() }) : vertaaldMet("spel.vijfletters.geraden", { n: pogingen.length }))}>
      {p.plaatje && !geraden && !op && <div className="vl-hint">{p.emoji}</div>}
      <div className="vl-spel">
      <div className="vl-rooster" style={{ ["--n" as string]: p.doel.length }}>
        {rijen.map((w, r) => {
          const k = r < pogingen.length ? kleuren(p.doel, w) : null;
          return <div key={r} className="vl-rij">{Array.from({ length: p.doel.length }, (_, i) => (
            <span key={i} className={`vl-ei ${k ? ["grijs", "geel", "groen"][k[i]] : w[i] ? "getypt" : ""}`} style={{ animationDelay: `${i * 90}ms` }}>{w[i] ?? ""}</span>
          ))}</div>;
        })}
      </div>
      {!geraden && !op && <div className="vl-bedien">
        <div className="pz-toetsen vl-toetsen">
          {letters.map((x) => <button key={x} className={status[x] === 2 ? "vl-groen" : status[x] === 1 ? "vl-geel" : status[x] === 0 ? "vl-grijs" : ""} onClick={() => typ(x)}>{x}</button>)}
          <button className="wis" onClick={() => setNu(nu.slice(0, -1))} aria-label={ui("ui.kind.games.puzzels.toetsen.wissen")}>⌫</button>
        </div>
        <div className="k2-keuzes"><button className="opnieuw" disabled={nu.length !== p.doel.length} onClick={check}>{tx(lang, vertaald("spel.vijfletters.probeer"))}</button></div>
      </div>}
      </div>
    </Kader>
  );
}
