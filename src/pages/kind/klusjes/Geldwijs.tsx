import { useMemo, useState } from "react";
import { spreek } from "../../../lib/stem";
import { euro } from "../../../lib/klusjes";
import { ui, uiv, huidigeLeesTaal } from "../../../lib/taalpakket";

// Geldwijs worden (8-12 jaar): rente op rente en een oefenspel beleggen. Alles wordt op het toestel uitgerekend,
// er gaat niets naar de server en er is geen echt geld mee gemoeid (behalve de rente van de ouderbank in de spaarpot).

const KLEUR = { sparen: "#3d8fd1", rente: "#efc56b", inleg: "#c8643b", beleggen: "#3aa66a", lijn: "#e4ded6", tekst: "#5f6672" };

// Een eenvoudige lijngrafiek met code getekend. Lijnen: [kleur, waarden per jaar].
function Grafiek({ lijnen, vlak, jaren, hoogte = 180 }: { lijnen: [string, number[]][]; vlak?: [number[], number[], string]; jaren: number; hoogte?: number }) {
  const B = 320, L = 44, R = 18, T = 8, O = 22;
  // Mooie bovengrens (1, 2 of 5 maal een macht van 10), zodat de getallen langs de as rond zijn.
  const ruw = Math.max(100, ...lijnen.flatMap(([, w]) => w));
  const macht = 10 ** Math.floor(Math.log10(ruw));
  const max = [1, 2, 5, 10].map((f) => f * macht).find((v) => v >= ruw) ?? ruw;
  const x = (i: number) => L + (i / jaren) * (B - L - R);
  const y = (v: number) => T + (1 - v / max) * (hoogte - T - O);
  const pad = (w: number[]) => w.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const stappen = [0, 0.5, 1].map((f) => Math.round(max * f));
  return <svg viewBox={`0 0 ${B} ${hoogte}`} className="gw-grafiek" role="img" aria-label={ui("ui.kind.klusjes.geldwijs.grafiek_van_je_geld_over")}>
    {stappen.map((s) => <g key={s}>
      <line x1={L} x2={B - R} y1={y(s)} y2={y(s)} stroke={KLEUR.lijn} />
      <text x={L - 4} y={y(s) + 4} textAnchor="end" fontSize="10" fill={KLEUR.tekst}>{s >= 100000 ? `€${Math.round(s / 100000)}k` : `€${Math.round(s / 100)}`}</text>
    </g>)}
    {[0, Math.round(jaren / 2), jaren].map((j) => <text key={j} x={x(j)} y={hoogte - 6} textAnchor="middle" fontSize="10" fill={KLEUR.tekst}>{j === 0 ? "nu" : `${j} jr`}</text>)}
    {vlak && <path d={`${pad(vlak[0])} ${vlak[1].map((v, i) => `L${x(vlak[1].length - 1 - i).toFixed(1)} ${y(vlak[1][vlak[1].length - 1 - i]).toFixed(1)}`).join(" ")} Z`} fill={vlak[2]} opacity=".35" />}
    {lijnen.map(([k, w], i) => <path key={i} d={pad(w)} stroke={k} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
  </svg>;
}

// Rente op rente: elk jaar rente over je spaargeld én over de rente van vorig jaar.
export function Wereldwonder({ perWeekStart, groot }: { perWeekStart: number; groot: boolean }) {
  const [perWeek, setPerWeek] = useState(Math.max(50, Math.min(perWeekStart || 100, 1000)));
  const [pct, setPct] = useState(5);
  const [jaren, setJaren] = useState(10);
  const { zonder, met } = useMemo(() => {
    const zonder = [0], met = [0];
    let s = 0;
    for (let j = 1; j <= jaren; j++) {
      s = s * (1 + pct / 100) + perWeek * 52 * (1 + pct / 200); // inleg komt verspreid over het jaar binnen
      met.push(Math.round(s));
      zonder.push(perWeek * 52 * j);
    }
    return { zonder, met };
  }, [perWeek, pct, jaren]);
  const ingelegd = zonder[jaren], eind = met[jaren], rente = eind - ingelegd;
  const zin = `Als je ${jaren} jaar lang elke week ${euro(perWeek)} spaart met ${pct} procent rente, heb je ${euro(eind)}. `
    + uiv("ui.kind.klusjes.geldwijs.daarvan_heb_je_zelf_a", { a: euro(ingelegd), b: euro(rente) });
  return <div className="card gw">
    <h3>{ui("ui.kind.klusjes.geldwijs.het_8e_wereldwonder_rente_op")}</h3>
    <p className="muted" style={{ marginTop: 0 }}>{ui("ui.kind.klusjes.geldwijs.rente_is_geld_dat_je")}</p>
    <label>{ui("ui.kind.klusjes.geldwijs.ik_spaar_per_week")}{" "}<b>{euro(perWeek)}</b></label>
    <input type="range" className="sp-bereik" min={50} max={1000} step={50} value={perWeek} onChange={(e) => setPerWeek(+e.target.value)} />
    <label>{ui("ui.kind.klusjes.geldwijs.rente_per_jaar")}{" "}<b>{pct}%</b></label>
    <div className="ko-rij">{[0, 2, 5, 8].map((p) => <button key={p} className={`chip${pct === p ? " on" : ""}`} onClick={() => setPct(p)}>{p}%</button>)}</div>
    <label>{ui("ui.kind.klusjes.geldwijs.hoe_lang")}{" "}<b>{uiv("ui.kind.klusjes.geldwijs.jaren_jaar", { jaren })}</b></label>
    <input type="range" className="sp-bereik" min={1} max={groot ? 40 : 20} value={jaren} onChange={(e) => setJaren(+e.target.value)} />
    <Grafiek jaren={jaren} lijnen={[[KLEUR.inleg, zonder], [KLEUR.sparen, met]]} vlak={[met, zonder, KLEUR.rente]} />
    <div className="gw-legenda">
      <span><i style={{ background: KLEUR.inleg }} />{" "}{ui("ui.kind.klusjes.geldwijs.wat_je_zelf_inlegt")}</span>
      <span><i style={{ background: KLEUR.sparen }} />{" "}{ui("ui.kind.klusjes.geldwijs.met_rente_op_rente")}</span>
      <span><i style={{ background: KLEUR.rente }} />{" "}{ui("ui.kind.klusjes.geldwijs.gratis_groei")}</span>
    </div>
    <button className="gw-uitkomst" onClick={() => spreek(zin, huidigeLeesTaal())}>{uiv("ui.kind.klusjes.geldwijs.na_jaren_jaar", { jaren })}{" "}<b>{euro(eind)}</b><br />
      <span>{uiv("ui.kind.klusjes.geldwijs.zelf_ingelegd_a_rente", { a: euro(ingelegd) })}{" "}<b>{euro(rente)}</b> 🔊</span>
    </button>
    {groot && pct > 0 && <p className="muted">{uiv("ui.kind.klusjes.geldwijs.weetje_met_pct_rente_is", { pct, b: Math.round(72 / pct) })}</p>}
  </div>;
}

// Oefenspel (10-12): sparen op de bank of beleggen in een mandje bedrijven. Beleggen gaat op en neer.
// Gemiddeld 7% per jaar met flinke schommelingen, sparen 2% vast. Elke keer een ander verloop; geen echt geld.
function trek(): number {
  // Normaal verdeeld getal (Box-Muller).
  const u = 1 - Math.random(), v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
export function Beleggen() {
  const [jaren, setJaren] = useState(10);
  const [ronde, setRonde] = useState(0);
  const start = 10000;
  const { spaar, beleg, slechtste, beste } = useMemo(() => {
    const spaar = [start], beleg = [start];
    let slechtste = 0, beste = 0;
    for (let j = 1; j <= jaren; j++) {
      spaar.push(Math.round(spaar[j - 1] * 1.02));
      const r = Math.max(-0.45, 0.07 + 0.16 * trek());
      slechtste = Math.min(slechtste, r); beste = Math.max(beste, r);
      beleg.push(Math.round(beleg[j - 1] * (1 + r)));
    }
    return { spaar, beleg, slechtste, beste };
  }, [jaren, ronde]);
  const s = spaar[jaren], b = beleg[jaren];
  return <div className="card gw">
    <h3>{ui("ui.kind.klusjes.geldwijs.oefenen_sparen_of_beleggen")}</h3>
    <p className="muted" style={{ marginTop: 0 }}>{uiv("ui.kind.klusjes.geldwijs.je_hebt_a_op_de", { a: euro(start) })}{" "}<b>{ui("ui.kind.klusjes.geldwijs.spaarrekening")}</b>{" "}{ui("ui.kind.klusjes.geldwijs.krijg_je_elk_jaar_een")}{" "}<b>{ui("ui.kind.klusjes.geldwijs.beleggen")}</b>{" "}{ui("ui.kind.klusjes.geldwijs.koop_je_kleine_stukjes_van")}</p>
    <label>{ui("ui.kind.klusjes.geldwijs.hoe_lang")}{" "}<b>{uiv("ui.kind.klusjes.geldwijs.jaren_jaar", { jaren })}</b></label>
    <div className="ko-rij">{[1, 3, 10, 30].map((j) => <button key={j} className={`chip${jaren === j ? " on" : ""}`} onClick={() => setJaren(j)}>{uiv("ui.kind.klusjes.geldwijs.j_jaar", { j })}</button>)}</div>
    <Grafiek jaren={jaren} lijnen={[[KLEUR.sparen, spaar], [KLEUR.beleggen, beleg]]} />
    <div className="gw-legenda">
      <span><i style={{ background: KLEUR.sparen }} />{" "}{uiv("ui.kind.klusjes.geldwijs.spaarrekening_a", { a: euro(s) })}</span>
      <span><i style={{ background: KLEUR.beleggen }} />{" "}{uiv("ui.kind.klusjes.geldwijs.beleggen_a", { a: euro(b) })}</span>
    </div>
    <p>{uiv("ui.kind.klusjes.geldwijs.a_slechtste_jaar", { a: b > s ? ui("ui.kind.klusjes.geldwijs.deze_keer_won_beleggen") : ui("ui.kind.klusjes.geldwijs.deze_keer_was_sparen_beter") })}{" "}<b>{Math.round(slechtste * 100)}%</b>{ui("ui.kind.klusjes.geldwijs.beste_jaar")}{" "}<b>+{Math.round(beste * 100)}%</b>.</p>
    <button onClick={() => setRonde(ronde + 1)}>{ui("ui.kind.klusjes.geldwijs.speel_nog_een_keer")}</button>
    <p className="muted" style={{ marginBottom: 0 }}>{ui("ui.kind.klusjes.geldwijs.wat_leer_je_op_korte")}</p>
  </div>;
}
