import { tekst, vertaald } from "../../../../lib/taalpakket";
import { useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";
import { speak } from "../../../../lib/words";
import Figuurtje from "../../../../huisstijl/Figuurtje";
import { karakterNaam } from "../../../../huisstijl/karakters";
import Kader, { TIP, tx, uitslag } from "./Kader";
import { useRonde } from "./ronde";
import { DINGEN, dingZin, maakSpeurneus, tipZin, zin, type Aanwijzing, type Puzzel, type Soort } from "./speurneus";

// Speurneus: eigen logicapuzzel (soort spel: logigram), met de Nestmundo-familie. Lina geeft de aanwijzingen,
// Nesto helpt met een tip als je vastzit.
// 3-5 jaar: alles in plaatjes (wie, vinkje of kruis, wat) en elk kaartje wordt voorgelezen. Tik het goede plaatje aan.
// 6-7 jaar: plaatjes met een korte zin, ook voorgelezen. 8-12 jaar: zinnen, meer soorten, huisnummers, en kruisjes en
// vinkjes zetten zoals bij een logicapuzzel op papier.

const T = (lang: string, k: string) => tekst(lang, "spel.speurneus." + k);

// Een huisje in een kleur, of een huisje met een nummer erop.
function Huisje({ kleur, nummer }: { kleur?: string; nummer?: string }) {
  return <svg className="sn-huisje" viewBox="0 0 100 100" aria-hidden="true">
    <path d="M12 48L50 14l38 34" fill={kleur ?? "#c8643b"} />
    <rect x="20" y="44" width="60" height="46" rx="4" fill={kleur ? kleur : "#f7f3ee"} stroke={kleur ? "none" : "#1f4e79"} strokeWidth="5" />
    {nummer ? <text x="50" y="80" textAnchor="middle" fontSize="36" fontWeight="800" fill="#1f4e79">{nummer}</text>
      : <><rect x="42" y="64" width="16" height="26" rx="3" fill="#fff" opacity=".85" /><rect x="27" y="54" width="12" height="11" rx="2" fill="#fff" opacity=".7" /></>}
  </svg>;
}

export function Ding({ s, id }: { s: Soort; id: string }) {
  const d = DINGEN[s].find((x) => x.id === id)!;
  if (s === "huis") return <Huisje kleur={d.beeld} />;
  if (s === "plek") return <Huisje nummer={d.beeld} />;
  return <span className="sn-emoji" aria-hidden="true">{d.beeld}</span>;
}

const Gezicht = ({ p, i }: { p: Puzzel; i: number }) =>
  <span className="sn-gezicht"><Figuurtje naam={p.mensen[i]} size={44} /></span>;

// Een aanwijzing in plaatjes: wie, ja of nee, wat. Ook voor wie al leest, als steuntje.
function Plaatjes({ p, a }: { p: Puzzel; a: Aanwijzing }) {
  const ding = (s: number, d: number) => <Ding s={p.soorten[s]} id={DINGEN[p.soorten[s]][p.dingen[s][d]].id} />;
  switch (a.t) {
    case "is": case "niet":
      return <><Gezicht p={p} i={a.p} /><b className={`sn-teken ${a.t}`}>{a.t === "is" ? "✓" : "✗"}</b>{ding(a.s, a.d)}</>;
    case "koppel": case "nietkoppel":
      return <>{ding(a.s1, a.d1)}<b className={`sn-teken ${a.t === "koppel" ? "is" : "niet"}`}>{a.t === "koppel" ? "✓" : "✗"}</b>{ding(a.s2, a.d2)}</>;
    case "naast":
      return <><Gezicht p={p} i={a.a} /><b className="sn-teken rel">↔</b><Gezicht p={p} i={a.b} /></>;
    case "links":
      return <><Gezicht p={p} i={a.a} /><b className="sn-teken rel">…</b><Gezicht p={p} i={a.b} /></>;
  }
}

export default function Speurneus({ lang = "nl", band = "8-9", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => maakSpeurneus(band, l), onRound);
  const p = ronde.p;
  const uitleg = T(lang, band === "3-5" ? "uitleg-klein" : band === "6-7" ? "uitleg-kies" : "uitleg");
  return (
    <Kader lang={lang} id="speurneus" titel={tx(lang, vertaald("spel.speurneus.titel"))} lvl={ronde.lvl}
      uitleg={uitleg} voorlezen={band === "3-5" || band === "6-7"} klaar={ronde.result !== null} result={ronde.result}
      onNieuw={ronde.nieuw} klaarTitel={T(lang, "opgelost")}>
      <Bord key={ronde.id} lang={lang} p={p} kleuter={band === "3-5"} onBegin={ronde.begin} onKlaar={ronde.klaar} />
    </Kader>
  );
}

// Per persoon en soort: 0 = leeg, 1 = kruisje, 2 = vinkje. Kiesmodus kent alleen leeg en vinkje.
type Stand = number[][][]; // [soort][persoon][ding]
const leeg = (p: Puzzel): Stand => p.soorten.map(() => p.mensen.map(() => p.mensen.map(() => 0)));

function Bord({ lang, p, kleuter, onBegin, onKlaar }: {
  lang: string; p: Puzzel; kleuter: boolean; onBegin: () => void; onKlaar: (r: RoundResult) => void;
}) {
  const [stand, setStand] = useState<Stand>(() => leeg(p));
  const [gebruikt, setGebruikt] = useState<boolean[]>(() => p.aanwijzingen.map(() => false));
  const [rood, setRood] = useState<Set<string>>(new Set());
  const [flits, setFlits] = useState<string | null>(null);
  const [fouten, setFouten] = useState(0);
  const [tips, setTips] = useState(0);
  const [nesto, setNesto] = useState<string | null>(null);
  const [klaar, setKlaar] = useState(false);
  const n = p.mensen.length;

  const vinkje = (st: Stand, s: number, i: number) => st[s][i].indexOf(2);
  const alles = (st: Stand) => st.every((rij) => rij.every((cel) => cel.filter((v) => v === 2).length === 1))
    && st.every((rij) => new Set(rij.map((cel) => cel.indexOf(2))).size === n);

  function controleer(st: Stand, extraTip = 0) {
    const fout = new Set<string>();
    st.forEach((rij, s) => rij.forEach((cel, i) => { if (cel.indexOf(2) !== p.oplossing[s][i]) fout.add(`${s}-${i}-${cel.indexOf(2)}`); }));
    if (!fout.size) { setKlaar(true); onKlaar(uitslag(fouten, tips + extraTip)); return; }
    setFouten((f) => f + 1);
    setRood(fout);
    const z = T(lang, "bijna"); setNesto(z); speak(z, lang);
    setTimeout(() => setRood(new Set()), 2200);
  }

  function tik(s: number, i: number, d: number) {
    if (klaar) return;
    onBegin(); setNesto(null);
    const st = stand.map((rij) => rij.map((cel) => [...cel]));
    if (p.kiesModus) {
      // Eén plaatje per persoon; kiest iemand anders hetzelfde, dan gaat het daar weg.
      const aan = st[s][i][d] !== 2;
      st[s][i] = st[s][i].map(() => 0);
      if (aan) { st[s].forEach((cel) => { cel[d] = 0; }); st[s][i][d] = 2; }
      setStand(st);
      if (kleuter) speak(DINGEN_ZIN(lang, p, s, d), lang);
      if (alles(st)) controleer(st);
      return;
    }
    st[s][i][d] = (st[s][i][d] + 1) % 3;
    setStand(st);
  }

  function tip() {
    for (let s = 0; s < p.soorten.length; s++) for (let i = 0; i < n; i++) {
      if (vinkje(stand, s, i) === p.oplossing[s][i]) continue;
      const st = stand.map((rij) => rij.map((cel) => [...cel]));
      st[s].forEach((cel) => { if (cel[p.oplossing[s][i]] === 2) cel[p.oplossing[s][i]] = 0; });
      st[s][i] = st[s][i].map((v, d) => (d === p.oplossing[s][i] ? 2 : v === 2 ? 0 : v));
      setStand(st); setTips((t) => t + 1);
      const z = tipZin(lang, p, s, i);
      setNesto(z); speak(z, lang);
      setFlits(`${s}-${i}-${p.oplossing[s][i]}`); setTimeout(() => setFlits(null), 1600);
      if (alles(st)) controleer(st, 1);
      return;
    }
  }

  return (
    <div className={`sn-bord ${kleuter ? "klein" : ""} ${n * p.soorten.length > 10 ? "breed" : ""}`}>
      <div className="sn-lina">
        <Figuurtje naam="lina" size={56} />
        <b>{T(lang, "aanwijzingen")}</b>
      </div>
      <ol className="sn-aanwijzingen">
        {p.aanwijzingen.map((a, k) => {
          const z = zin(lang, p, a);
          return <li key={k}>
            <button className={`sn-kaart ${gebruikt[k] ? "gebruikt" : ""}`} aria-label={z}
              onClick={() => { speak(z, lang); if (!p.kiesModus) setGebruikt(gebruikt.map((g, j) => (j === k ? !g : g))); }}>
              <span className="sn-plaatjes"><Plaatjes p={p} a={a} /></span>
              {!kleuter && <span className="sn-zin">{z}</span>}
              <span className="sn-luister" aria-hidden="true">🔊</span>
            </button>
          </li>;
        })}
      </ol>

      <div className={`sn-tabel n${n}`} role="grid">
        {p.mensen.map((m, i) => (
          <div key={m} className="sn-rij" role="row">
            <div className="sn-wie"><Figuurtje naam={m} size={kleuter ? 64 : 52} />{!kleuter && <span>{karakterNaam(m, lang)}</span>}</div>
            {p.soorten.map((s, si) => (
              <div key={s} className="sn-soort" role="gridcell">
                {!kleuter && i === 0 && <span className="sn-kop">{T(lang, "soort." + s)}</span>}
                <div className="sn-keuzes">
                  {p.dingen[si].map((dIdx, d) => {
                    const v = stand[si][i][d], sleutel = `${si}-${i}-${d}`;
                    return <button key={d} onClick={() => tik(si, i, d)} aria-pressed={v === 2}
                      aria-label={DINGEN_ZIN(lang, p, si, d)}
                      className={`sn-keuze ${["", "kruis", "vink"][v]} ${rood.has(sleutel) ? "fout" : ""} ${flits === sleutel ? "flits" : ""}`}>
                      <Ding s={s} id={DINGEN[s][dIdx].id} />
                      {v === 1 && <i className="sn-merk kruis">✗</i>}
                      {v === 2 && <i className="sn-merk vink">✓</i>}
                    </button>;
                  })}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {nesto && !klaar && <div className="sn-nesto"><Figuurtje naam="nesto" size={52} /><span>{nesto}</span></div>}
      {!klaar && (
        <div className="row pz-tools">
          <button className="secondary" onClick={tip}>{tx(lang, TIP)}</button>
          {!p.kiesModus && <button onClick={() => controleer(stand)} disabled={!alles(stand)}>{T(lang, "controleer")}</button>}
        </div>
      )}
    </div>
  );
}

// Het ding zelf als woord, om voor te lezen bij het aantikken ("de kat", "in het rode huis").
const DINGEN_ZIN = (lang: string, p: Puzzel, s: number, d: number) => dingZin(lang, p.soorten[s], DINGEN[p.soorten[s]][p.dingen[s][d]].id);
