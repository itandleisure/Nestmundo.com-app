import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { DamBord, SchaakBord } from "../../../../components/BelBorden";
import { DAM, SCHAAK, damZetten, schaakZetten, type DamStaat, type Groep, type SchaakStaat, type SpelRegels, type Speler } from "../../../../../supabase/functions/_shared/samen/index.ts";
import { GROEP, leest, type SpelProps } from "./gemeen";
import { BORD, NestoBeurt, uitslagNiveau, type Uitslag } from "./bord";
import "../../../../components/belscherm.css";

// Dammen (Dam in het Nest) en Schaken (Koningsjacht) tegen een vogel van Nesto. Dezelfde spelregels als bij het
// bellen met opa en oma (supabase/functions/_shared/samen), maar nu met een vogel die vooruit denkt:
// hoe hoger de leeftijdsgroep en het niveau, hoe verder hij kijkt en hoe minder vaak hij een domme zet doet.

type Zet = { van: number; naar: number };
interface Vogel<S> { zetten: (s: S) => Zet[]; waarde: (s: S, wie: Speler) => number }

const DAMVOGEL: Vogel<DamStaat> = {
  zetten: (s) => damZetten(s).map(({ van, naar }) => ({ van, naar })),
  waarde: (s, wie) => s.bord.reduce((t, v, i) => {
    if (v < 0) return t;
    const rij = Math.floor(i / s.n), vooruit = v % 2 === 0 ? s.n - 1 - rij : rij;
    const w = v >= 2 ? 3 : 1 + vooruit * 0.04;
    return t + (v % 2 === wie ? w : -w);
  }, 0),
};
const WAARDE: Record<string, number> = { K: 100, D: 9, T: 5, L: 3, P: 3, p: 1 };
const SCHAAKVOGEL: Vogel<SchaakStaat> = {
  zetten: (s) => schaakZetten(s),
  waarde: (s, wie) => s.bord.reduce((t, v, i) => {
    if (!v) return t;
    const c = i % 8, r = Math.floor(i / 8), midden = v[1] === "K" ? 0 : (3.5 - Math.abs(3.5 - c) + 3.5 - Math.abs(3.5 - r)) * 0.03;
    const w = WAARDE[v[1]] + midden;
    return t + (Number(v[0]) === wie ? w : -w);
  }, 0),
};

function zoek<S>(r: SpelRegels<S, Zet>, v: Vogel<S>, s: S, diepte: number, a: number, b: number): number {
  const u = r.uitslag(s), wie = r.beurt(s);
  if (u.klaar) return u.winnaar === null ? 0 : u.winnaar === wie ? 1000 + diepte : -1000 - diepte;
  if (diepte === 0) return v.waarde(s, wie);
  let beste = -Infinity;
  for (const z of v.zetten(s)) {
    const n = r.zet(s, wie, z);
    const w = r.beurt(n) === wie ? zoek(r, v, n, diepte - 1, a, b) : -zoek(r, v, n, diepte - 1, -b, -a);
    if (w > beste) beste = w;
    if (beste > a) a = beste;
    if (a >= b) break;
  }
  return beste;
}
function vogelZet<S>(r: SpelRegels<S, Zet>, v: Vogel<S>, s: S, diepte: number, dom: number): Zet {
  const zetten = v.zetten(s), wie = r.beurt(s);
  if (Math.random() < dom || diepte === 0) return zetten[Math.floor(Math.random() * zetten.length)];
  let beste = -Infinity, keuze: Zet[] = [];
  for (const z of zetten) {
    const n = r.zet(s, wie, z);
    const w = r.beurt(n) === wie ? zoek(r, v, n, diepte - 1, -Infinity, Infinity) : -zoek(r, v, n, diepte - 1, -Infinity, Infinity);
    if (w > beste + 1e-9) { beste = w; keuze = [z]; } else if (Math.abs(w - beste) < 1e-9) keuze.push(z);
  }
  return keuze[Math.floor(Math.random() * keuze.length)];
}

function TegenVogel<S>({ soort, lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps & { soort: "dam" | "schaak" }) {
  const g = GROEP[band];
  const regels = (soort === "dam" ? DAM : SCHAAK) as unknown as SpelRegels<S, Zet>;
  const vogel = (soort === "dam" ? DAMVOGEL : SCHAAKVOGEL) as unknown as Vogel<S>;
  const sterkte = (l: number) => soort === "dam"
    ? { diepte: [1, 2, 3, 4][g] + (l >= 4 ? 1 : 0), dom: Math.max(0, [0.55, 0.35, 0.2, 0.1][g] - (l - 1) * 0.08) }
    : { diepte: [1, 1, 2, 2][g] + (l >= 4 && g >= 2 ? 1 : 0), dom: Math.max(0, [0.6, 0.45, 0.25, 0.12][g] - (l - 1) * 0.08) };
  const ronde = useRonde(startLevel, (l) => sterkte(l), onRound);
  const [s, setS] = useState<S>(() => regels.nieuw(band as Groep));
  const [uitslag, setUitslag] = useState<Uitslag | null>(null);
  const [denkt, setDenkt] = useState(false);
  useEffect(() => { setS(regels.nieuw(band as Groep)); setUitslag(null); setDenkt(false); }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function klaar(n: S) {
    const u = regels.uitslag(n); if (!u.klaar) return false;
    const x: Uitslag = u.winnaar === null ? "gelijk" : u.winnaar === 0 ? "win" : "verlies";
    setUitslag(x); ronde.klaar(uitslagNiveau(x)); return true;
  }
  useEffect(() => {
    if (uitslag || regels.beurt(s) !== 1) return;
    setDenkt(true);
    const t = setTimeout(() => {
      const n = regels.zet(s, 1, vogelZet(regels, vogel, s, ronde.p.diepte, ronde.p.dom));
      setS(n); setDenkt(false); klaar(n);
    }, 550);
    return () => clearTimeout(t);
  }, [s, uitslag]); // eslint-disable-line react-hooks/exhaustive-deps

  function zet(z: Record<string, unknown>) {
    if (uitslag || regels.beurt(s) !== 0) return;
    ronde.begin();
    try { const n = regels.zet(s, 0, z as Zet); setS(n); klaar(n); } catch { /* zet mag niet */ }
  }
  const id = soort === "dam" ? "dammen" : "schaken";
  const mijnBeurt = !uitslag && regels.beurt(s) === 0;
  const verder = soort === "dam" && (s as DamStaat).verder >= 0 && mijnBeurt;
  return (
    <Kader lang={lang} id={id} titel={tx(lang, vertaald(`spel.${id}.titel`))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(soort === "dam" ? (g <= 1 ? "spel.dammen.uitleg-klein" : g === 2 ? "spel.dammen.uitleg" : "spel.dammen.uitleg-groot") : "spel.schaken.uitleg"))}
      voorlezen={leest(band)} klaar={uitslag !== null} result={ronde.result} onNieuw={ronde.nieuw} rustig={uitslag === "verlies"}
      klaarTitel={tx(lang, uitslag === "win" ? BORD.gewonnen : uitslag === "gelijk" ? BORD.gelijk : BORD.verloren)}>
      <NestoBeurt denkt={denkt} tekst={denkt ? tx(lang, BORD.denkt) : verder ? tx(lang, vertaald("spel.dammen.verder-springen")) : mijnBeurt ? tx(lang, BORD.beurt) : " "} />
      {soort === "schaak" && <p className="ks-beurt bv-geslagen">
        {tx(lang, vertaaldMet("spel.schaken.gepakt", { a: (s as SchaakStaat).geslagen[0].length, b: (s as SchaakStaat).geslagen[1].length }))}</p>}
      <div className="bv-bord">
        {soort === "dam"
          ? <DamBord s={s as DamStaat} ik={0} magZetten={mijnBeurt} onZet={zet} />
          : <SchaakBord s={s as SchaakStaat} ik={0} magZetten={mijnBeurt} onZet={zet} />}
      </div>
    </Kader>
  );
}

export const Dammen = (p: SpelProps) => <TegenVogel {...p} soort="dam" />;
export const Schaken = (p: SpelProps) => <TegenVogel {...p} soort="schaak" />;
