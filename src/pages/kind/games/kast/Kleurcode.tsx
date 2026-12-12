import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Kleurcode: de vogel heeft een rijtje gekleurde eitjes verstopt. Raad het rijtje. Na elke poging zie je hints:
// een volle stip = goede kleur op de goede plek, een open rondje = goede kleur op een andere plek.
// 6-7 jaar ziet de hint per plek (makkelijker), 8-12 jaar alleen het aantal stippen, zoals bij het echte puzzelen.

const EI = ["#c8643b", "#efc56b", "#3aa66a", "#3d8fd1", "#eba07a", "#1f4e79"];
function cfg(g: number, l: number) {
  if (g <= 1) return { len: 3, kl: l <= 2 ? 4 : 5, beurten: 10, dubbel: false, perPlek: true };
  if (g === 2) return { len: 4, kl: l <= 2 ? 5 : 6, beurten: 10, dubbel: l >= 4, perPlek: false };
  return { len: 4, kl: 6, beurten: l <= 2 ? 10 : 8, dubbel: l >= 2, perPlek: false };
}
function maakCode(len: number, kl: number, dubbel: boolean) {
  const uit: number[] = [];
  while (uit.length < len) { const k = Math.floor(Math.random() * kl); if (dubbel || !uit.includes(k)) uit.push(k); }
  return uit;
}
export function hint(code: number[], gok: number[]) {
  const plek: number[] = gok.map((v, i) => (v === code[i] ? 2 : 0));
  const rest = code.filter((_, i) => plek[i] !== 2);
  gok.forEach((v, i) => { if (plek[i] !== 2) { const j = rest.indexOf(v); if (j >= 0) { plek[i] = 1; rest.splice(j, 1); } } });
  return plek; // per plek: 2 goed, 1 andere plek, 0 niet
}

const Eitje = ({ k }: { k: number | null }) => <span className={`kc-ei ${k === null ? "leeg" : ""}`} style={k === null ? undefined : { background: EI[k] }} />;

export default function Kleurcode({ lang = "nl", band = "8-9", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => { const c = cfg(g, l); return { ...c, code: maakCode(c.len, c.kl, c.dubbel) }; }, onRound);
  const c = ronde.p;
  const [pogingen, setPogingen] = useState<number[][]>([]);
  const [nu, setNu] = useState<(number | null)[]>(() => Array(c.len).fill(null));
  const [klaar, setKlaar] = useState<"goed" | "op" | null>(null);
  useEffect(() => { setPogingen([]); setNu(Array(c.len).fill(null)); setKlaar(null); }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function kies(k: number) {
    if (klaar) return; ronde.begin();
    const i = nu.indexOf(null); if (i < 0) return;
    setNu(nu.map((v, j) => (j === i ? k : v)));
  }
  function check() {
    if (nu.includes(null) || klaar) return;
    const gok = nu as number[], p = [...pogingen, gok]; setPogingen(p); setNu(Array(c.len).fill(null));
    if (gok.every((v, i) => v === c.code[i])) {
      setKlaar("goed");
      ronde.klaar(p.length <= Math.ceil(c.beurten / 2) ? "up" : p.length >= c.beurten - 1 ? "down" : "same");
    } else if (p.length >= c.beurten) { setKlaar("op"); ronde.klaar("down"); }
  }
  return (
    <Kader lang={lang} id="kleurcode" titel={tx(lang, vertaald("spel.kleurcode.kleurcode"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald("spel.kleurcode.uitleg"))} voorlezen={leest(band)} klaar={klaar !== null} result={ronde.result} onNieuw={ronde.nieuw}
      klaarTitel={tx(lang, klaar === "goed" ? vertaaldMet("spel.kleurcode.gekraakt", { n: pogingen.length }) : vertaald("spel.kleurcode.de-beurten-zijn-op"))}
      rustig={klaar === "op"}>
      <div className="kc-bord">
        {pogingen.map((gok, r) => {
          const h = hint(c.code, gok);
          return <div key={r} className="kc-rij">
            {gok.map((k, i) => <span key={i} className="kc-plek"><Eitje k={k} />{c.perPlek && <i className={`kc-pin p${h[i]}`} />}</span>)}
            {!c.perPlek && <span className="kc-pins">{[...h].sort((a, b) => b - a).map((v, i) => <i key={i} className={`kc-pin p${v}`} />)}</span>}
          </div>;
        })}
        {klaar === "op" && <div className="kc-rij kc-code">{c.code.map((k, i) => <Eitje key={i} k={k} />)}</div>}
        {!klaar && <div className="kc-rij kc-nu">
          {nu.map((k, i) => <button key={i} className="kc-plek" onClick={() => setNu(nu.map((v, j) => (j === i ? null : v)))}><Eitje k={k} /></button>)}
          <button className="kc-check" disabled={nu.includes(null)} onClick={check}>✓</button>
        </div>}
      </div>
      {!klaar && <>
        <p className="ks-beurt">{tx(lang, vertaaldMet("spel.kleurcode.nog-beurten", { n: c.beurten - pogingen.length }))}</p>
        <div className="kc-kies">{EI.slice(0, c.kl).map((_, k) => <button key={k} onClick={() => kies(k)} aria-label={`${k + 1}`}><Eitje k={k} /></button>)}</div>
      </>}
    </Kader>
  );
}
