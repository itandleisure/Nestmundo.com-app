import { vertaald, ui } from "../../../../lib/taalpakket";
import { useMemo, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";
import Kader, { TIP, tx, uitslag } from "./Kader";
import { botsingen, kamersConfig, maakKamers, type Kamers as KamersPuzzel } from "./kamers";
import { useRonde } from "./ronde";

// Cijferkamers (eigen versie van de blokjespuzzel). Kleuters spelen met stippen in plaats van cijfers.

const KAMERKLEUR = ["#fdf0dc", "#e3f6ef", "#eef4fa", "#fbe6ed", "#efe6f7", "#dcf3f5", "#f7f3ee"];

const UITLEG = vertaald("spel.kamers.een-kamer-met-3-vakjes-krijgt-1-2-en-3-e");
const UITLEG_STIP = vertaald("spel.kamers.elke-kleur-is-een-kamer-een-kamer-met-2");
const CHECK = vertaald("spel.kamers.controleer");
const FOUT = vertaald("spel.kamers.vakjes-kloppen-nog-niet");
const GOED = vertaald("spel.kamers.alles-klopt-tot-nu-toe");

export function Stippen({ v }: { v: number }) {
  return <span className="pz-stippen" aria-label={String(v)}>{Array.from({ length: v }, (_, i) => <i key={i} />)}</span>;
}

export default function Kamers({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const ronde = useRonde(startLevel, (l) => ({ cfg: kamersConfig(band, l), p: maakKamers(kamersConfig(band, l)) }), onRound);
  const { cfg, p } = ronde.p;
  return (
    <Kader lang={lang} id="kamers" titel={tx(lang, vertaald("spel.kamers.cijferkamers"))}
      lvl={ronde.lvl} uitleg={tx(lang, cfg.stippen ? UITLEG_STIP : UITLEG)} voorlezen={band === "3-5" || band === "6-7"}
      klaar={ronde.result !== null} result={ronde.result} onNieuw={ronde.nieuw}>
      <Bord key={ronde.id} lang={lang} p={p} stippen={cfg.stippen} later={band === "10-12"} onBegin={ronde.begin} onKlaar={ronde.klaar} />
    </Kader>
  );
}

function Bord({ lang, p, stippen, later, onBegin, onKlaar }: {
  lang: string; p: KamersPuzzel; stippen: boolean; later: boolean; onBegin: () => void; onKlaar: (r: RoundResult) => void;
}) {
  const [g, setG] = useState<number[]>(() => [...p.gegeven]);
  const [sel, setSel] = useState<number | null>(null);
  const [fouten, setFouten] = useState(0);
  const [tips, setTips] = useState(0);
  const [gecheckt, setGecheckt] = useState<Set<number> | null>(null);
  const [klaar, setKlaar] = useState(false);
  const max = Math.max(...p.grootte);
  const rood = useMemo(() => (later ? gecheckt ?? new Set<number>() : botsingen(p, g)), [p, g, later, gecheckt]);

  function zet(i: number, v: number, extraTip = 0) {
    if (klaar || p.gegeven[i]) return;
    onBegin();
    setGecheckt(null);
    const nieuw = g.map((x, j) => (j === i ? v : x));
    if (v && !later && v !== p.oplossing[i]) setFouten((f) => f + 1);
    setG(nieuw);
    if (nieuw.every((x, j) => x === p.oplossing[j])) { setKlaar(true); onKlaar(uitslag(fouten, tips + extraTip)); }
  }
  function tip() {
    const i = sel !== null && g[sel] !== p.oplossing[sel] ? sel : g.findIndex((x, j) => x !== p.oplossing[j]);
    if (i < 0) return;
    setTips((t) => t + 1);
    setSel(i);
    zet(i, p.oplossing[i], 1);
  }
  function check() {
    const fout = new Set<number>();
    g.forEach((v, i) => { if (v && v !== p.oplossing[i]) fout.add(i); });
    setGecheckt(fout);
    setFouten((f) => f + fout.size);
  }
  const grootte = p.w >= 7 ? "1.4rem" : p.w >= 5 ? "1.8rem" : "2.4rem";

  return (
    <>
      <div className="pz-board" style={{ gridTemplateColumns: `repeat(${p.w}, 1fr)`, width: `min(92vw, ${Math.min(520, p.w * 100)}px)` }}>
        {g.map((v, i) => {
          const r = Math.floor(i / p.w), c = i % p.w, k = p.kamer[i];
          const rand = (j: number | null) => (j === null || p.kamer[j] !== k ? "3px solid var(--navy)" : "1px solid var(--lijn)");
          return (
            <button key={i} className={`pz-cell ${p.gegeven[i] ? "given" : ""} ${sel === i ? "sel" : ""} ${rood.has(i) ? "bad" : ""}`}
              style={{
                background: KAMERKLEUR[k % KAMERKLEUR.length], fontSize: grootte,
                borderTop: r === 0 ? "none" : rand(i - p.w), borderLeft: c === 0 ? "none" : rand(i - 1),
              }}
              onClick={() => setSel(i)}>
              {v ? (stippen ? <Stippen v={v} /> : v) : ""}
              <small className="pz-kamermaat">{!v && p.grootte[k] > 1 && sel === i ? `1-${p.grootte[k]}` : ""}</small>
            </button>
          );
        })}
      </div>
      {!klaar && <>
        <div className="pz-pad" style={{ gridTemplateColumns: `repeat(${max + 1}, 1fr)` }}>
          {Array.from({ length: max }, (_, k) => (
            <button key={k} onClick={() => sel !== null && zet(sel, k + 1)}>{stippen ? <Stippen v={k + 1} /> : k + 1}</button>
          ))}
          <button onClick={() => sel !== null && zet(sel, 0)} aria-label={ui("ui.kind.games.puzzels.kamers.wissen")}>⌫</button>
        </div>
        <div className="row pz-tools">
          <button className="secondary" onClick={tip}>{tx(lang, TIP)}</button>
          {later && <button onClick={check}>{tx(lang, CHECK)}</button>}
        </div>
        {gecheckt && <div className={gecheckt.size ? "error" : "ok"}>{gecheckt.size ? `${gecheckt.size} ${tx(lang, FOUT)}` : tx(lang, GOED)}</div>}
      </>}
    </>
  );
}
