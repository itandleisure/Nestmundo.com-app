// Borden voor de extra spelletjes tijdens het bellen: Paartjes Samen, Dam in het Nest, Koningsjacht en Teken en Raad.
// Alles met code getekend, grote tikvlakken. Je eigen kant staat altijd onderaan.
import { useMemo, useRef, useState } from "react";
import type { DamStaat, PaarStaat, SchaakStaat, Speler, TekenStaat } from "../../supabase/functions/_shared/samen/index.ts";
import { damZetten, schaakZetten } from "../../supabase/functions/_shared/samen/index.ts";
import { SPELER_KLEUR } from "../lib/samen";
import { Eitje } from "../pages/kind/games/samen/Borden";
import { ui, uiv } from "../lib/taalpakket";

type Zet = Record<string, unknown>;

// ---------------------------------------------------------------
// Paartjes Samen
// ---------------------------------------------------------------
export function PaarBord({ s, magZetten, onZet }: { s: PaarStaat; magZetten: boolean; onZet: (z: Zet) => void }) {
  const kol = s.kaarten.length <= 12 ? 4 : s.kaarten.length <= 16 ? 4 : s.kaarten.length <= 20 ? 5 : 6;
  return <div className="bb-paar" style={{ "--kol": kol } as React.CSSProperties}>
    {s.kaarten.map((p, i) => {
      const gevonden = s.gevonden[i];
      const open = p !== "";
      return <button key={i} className={`bb-kaart ${open ? "open" : ""} ${gevonden >= 0 ? "gevonden" : ""}`}
        style={gevonden >= 0 ? { borderColor: SPELER_KLEUR[gevonden] } : undefined}
        disabled={!magZetten || gevonden >= 0 || (open && !s.mis && s.open.length < 2)}
        onClick={() => onZet({ kaart: i })} aria-label={open ? p : uiv("ui.comp.belborden.kaartje_a", { a: i + 1 })}>
        {open ? p : <span className="bb-kaart-rug">🪺</span>}
      </button>;
    })}
  </div>;
}

// ---------------------------------------------------------------
// Dam in het Nest
// ---------------------------------------------------------------
export function DamBord({ s, ik, magZetten, onZet }: { s: DamStaat; ik: Speler; magZetten: boolean; onZet: (z: Zet) => void }) {
  const [gekozen, setGekozen] = useState<number | null>(null);
  const zetten = useMemo(() => (magZetten ? damZetten(s) : []), [s, magZetten]);
  const actief = s.verder >= 0 ? s.verder : gekozen;
  const doelen = new Set(zetten.filter((z) => z.van === actief).map((z) => z.naar));
  const kanKiezen = new Set(zetten.map((z) => z.van));
  const volgorde = Array.from({ length: s.n * s.n }, (_, i) => (ik === 1 ? s.n * s.n - 1 - i : i));
  return <div className="bb-bord" style={{ "--n": s.n } as React.CSSProperties}>
    {volgorde.map((i) => {
      const r = Math.floor(i / s.n), c = i % s.n, donker = (r + c) % 2 === 1;
      const v = s.bord[i];
      const laatste = s.laatste?.includes(i);
      return <button key={i} className={`bb-vak ${donker ? "donker" : ""} ${actief === i ? "gekozen" : ""} ${doelen.has(i) ? "doel" : ""} ${laatste ? "laatste" : ""}`}
        disabled={!magZetten || !(doelen.has(i) || kanKiezen.has(i))}
        onClick={() => {
          if (doelen.has(i) && actief !== null) { onZet({ van: actief, naar: i }); setGekozen(null); }
          else if (kanKiezen.has(i)) setGekozen(i);
        }}>
        {v >= 0 && <span className="bb-stuk"><Eitje wie={(v % 2) as Speler} size={30} />{v >= 2 && <span className="bb-kroon">👑</span>}</span>}
      </button>;
    })}
  </div>;
}

// ---------------------------------------------------------------
// Koningsjacht (kinderschaak)
// ---------------------------------------------------------------
const TEKEN_STUK: Record<string, string> = { K: "♚", D: "♛", T: "♜", L: "♝", P: "♞", p: "♟" };
export const STUK_NAAM: Record<string, string> = { K: "koning", D: "koningin", T: "toren", L: "loper", P: "paard", p: "pion" };

export function SchaakBord({ s, ik, magZetten, onZet }: { s: SchaakStaat; ik: Speler; magZetten: boolean; onZet: (z: Zet) => void }) {
  const [gekozen, setGekozen] = useState<number | null>(null);
  const zetten = useMemo(() => (magZetten ? schaakZetten(s) : []), [s, magZetten]);
  const doelen = new Set(zetten.filter((z) => z.van === gekozen).map((z) => z.naar));
  const kanKiezen = new Set(zetten.map((z) => z.van));
  const volgorde = Array.from({ length: 64 }, (_, i) => (ik === 1 ? 63 - i : i));
  return <div className="bb-bord bb-schaak" style={{ "--n": 8 } as React.CSSProperties}>
    {volgorde.map((i) => {
      const r = Math.floor(i / 8), c = i % 8, donker = (r + c) % 2 === 1;
      const v = s.bord[i];
      return <button key={i} className={`bb-vak ${donker ? "donker" : ""} ${gekozen === i ? "gekozen" : ""} ${doelen.has(i) ? (v ? "doel slaan" : "doel") : ""} ${s.laatste?.includes(i) ? "laatste" : ""}`}
        disabled={!magZetten || !(doelen.has(i) || kanKiezen.has(i))}
        aria-label={v ? STUK_NAAM[v[1]] : undefined}
        onClick={() => {
          if (doelen.has(i) && gekozen !== null) { onZet({ van: gekozen, naar: i }); setGekozen(null); }
          else if (kanKiezen.has(i)) setGekozen(gekozen === i ? null : i);
        }}>
        {v && <span className="bb-schaakstuk" style={{ color: SPELER_KLEUR[Number(v[0]) as Speler] }}>{TEKEN_STUK[v[1]]}</span>}
      </button>;
    })}
  </div>;
}

// ---------------------------------------------------------------
// Teken en Raad
// ---------------------------------------------------------------
const pad = (p: number[]) => p.reduce((d, x, k) => d + (k % 2 === 0 ? `${k ? " L" : "M"}${x / 10} ` : `${x / 10}`), "");

export function TekenBord({ s, ik, naamAnder, kleuter, bezig, onZet }: {
  s: TekenStaat; ik: Speler; naamAnder: string; kleuter: boolean; bezig: boolean; onZet: (z: Zet) => void;
}) {
  const ikTeken = s.tekenaar === ik;
  const svg = useRef<SVGSVGElement>(null);
  const [lijn, setLijn] = useState<number[] | null>(null);
  const [wacht, setWacht] = useState<number[][]>([]);
  // Lijnen die al zijn verstuurd maar nog niet terug zijn van de server, alvast laten zien.
  const lijnen = [...s.lijnen, ...wacht.filter((w) => !s.lijnen.some((l) => l.length === w.length && l[0] === w[0] && l[1] === w[1]))];

  const punt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return [Math.round(Math.max(0, Math.min(1000, ((e.clientX - r.left) / r.width) * 1000))),
      Math.round(Math.max(0, Math.min(1000, ((e.clientY - r.top) / r.height) * 1000)))];
  };
  const kanTekenen = ikTeken && !s.onthuld;

  return <div className="bb-teken">
    <div className="bb-teken-kop">
      {ikTeken && !s.onthuld && s.woord && <span>{ui("ui.comp.belborden.teken")}{" "}<b className="bb-woord">{s.woord.teken} {s.woord.naam}</b></span>}
      {!ikTeken && !s.onthuld && <span>{uiv("ui.comp.belborden.naamander_tekent_wat_is_het", { naamAnder })}</span>}
      {s.onthuld && s.woord && <span>{s.goed ? ui("ui.comp.belborden.goed_geraden") : ui("ui.comp.belborden.het_was")}{" "}<b className="bb-woord">{s.woord.teken} {s.woord.naam}</b></span>}
      <span className="bb-sterren">{uiv("ui.comp.belborden.sterren_rondje_b_rondes", { sterren: s.sterren, b: s.ronde + 1, rondes: s.rondes })}</span>
    </div>
    <svg ref={svg} className={`bb-blad ${kanTekenen ? "tekent" : ""}`} viewBox="0 0 100 100" preserveAspectRatio="none"
      onPointerDown={(e) => { if (!kanTekenen) return; (e.target as Element).setPointerCapture?.(e.pointerId); setLijn(punt(e)); }}
      onPointerMove={(e) => {
        if (!lijn) return;
        const [x, y] = punt(e);
        const n = lijn.length;
        if (Math.abs(x - lijn[n - 2]) + Math.abs(y - lijn[n - 1]) > 8 && n < 598) setLijn([...lijn, x, y]);
      }}
      onPointerUp={() => {
        if (!lijn) return;
        const l = lijn.length === 2 ? [...lijn, lijn[0] + 1, lijn[1] + 1] : lijn;
        setWacht((w) => [...w, l]); setLijn(null);
        onZet({ lijn: l });
      }}>
      {lijnen.map((l, i) => <path key={i} d={pad(l)} className="bb-lijn" />)}
      {lijn && <path d={pad(lijn)} className="bb-lijn" />}
    </svg>
    {kanTekenen && <div className="bel-knoppen"><button className="secondary" onClick={() => { setWacht([]); onZet({ wis: true }); }}>{ui("ui.comp.belborden.alles_wissen")}</button></div>}
    {!ikTeken && !s.onthuld && <div className="bb-opties">
      {s.opties.map((o, i) => <button key={o.naam} disabled={bezig || s.fout.includes(i)} className={s.fout.includes(i) ? "fout" : ""}
        onClick={() => onZet({ raad: i })} aria-label={o.naam}>
        <span className="bb-optie-teken">{o.teken}</span>{!kleuter && <small>{o.naam}</small>}
      </button>)}
    </div>}
    {s.onthuld && !s.klaar && <div className="bel-knoppen"><button onClick={() => { setWacht([]); onZet({ volgende: true }); }}>
      {s.ronde + 1 < s.rondes ? uiv("ui.comp.belborden.volgende_a", { a: s.tekenaar === ik ? ui("ui.comp.belborden.jij_raadt") : ui("ui.comp.belborden.jij_tekent") }) : ui("ui.comp.belborden.klaar")}</button></div>}
  </div>;
}
