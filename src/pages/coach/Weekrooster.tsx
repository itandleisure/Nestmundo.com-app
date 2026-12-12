import { useCallback, useEffect, useMemo, useState } from "react";
import { errText, supabase } from "../../lib/supabase";
import { ui, uiv, datumTaal } from "../../lib/taalpakket";

// Weekrooster voor coaches: per uur een vakje om aan of uit te tikken (blok van 60 minuten).
// Daarnaast een standaardweek die je op deze week of de komende weken toepast, en een week kopiëren.
// Uren zijn in de tijdzone van het toestel van de coach.

type Tijd = { id: string; start_at: string; duur_min: number; geboekt: boolean };
const UREN = Array.from({ length: 16 }, (_, i) => i + 6); // 6:00 t/m 21:00 (laatste blok 21-22)
const DAGEN = ["ma", "di", "wo", "do", "vr", "za", "zo"];

const maandag = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const plusDagen = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const vakStart = (week: Date, dag: number, uur: number) => { const x = plusDagen(week, dag); x.setHours(uur, 0, 0, 0); return x; };
const sleutel = (d: Date) => `${(d.getDay() + 6) % 7}-${d.getHours()}`;

export default function Weekrooster({ tijden, herlaad }: { tijden: Tijd[]; herlaad: () => Promise<void> }) {
  const [week, setWeek] = useState(() => maandag(new Date()));
  const [modus, setModus] = useState<"week" | "standaard">("week");
  const [standaard, setStandaard] = useState<number[]>([]);
  const [fout, setFout] = useState("");
  const [melding, setMelding] = useState("");
  const [bezig, setBezig] = useState(false);
  const [kopieWeken, setKopieWeken] = useState(4);

  useEffect(() => { supabase.rpc("mijn_standaardweek").then(({ data }) => setStandaard((data as number[]) ?? [])); }, []);

  // Tijden in deze week, per vakje (dag-uur).
  const inWeek = useMemo(() => {
    const m = new Map<string, Tijd>();
    const eind = plusDagen(week, 7).getTime();
    for (const t of tijden) {
      const d = new Date(t.start_at);
      if (d.getTime() >= week.getTime() && d.getTime() < eind) m.set(sleutel(d), t);
    }
    return m;
  }, [tijden, week]);

  const doe = useCallback(async (f: () => Promise<string | void>) => {
    setBezig(true); setFout(""); setMelding("");
    try { const m = await f(); if (m) setMelding(m); await herlaad(); }
    catch (e) { setFout(errText(e)); }
    finally { setBezig(false); }
  }, [herlaad]);

  const tikWeek = (dag: number, uur: number) => doe(async () => {
    const { error } = await supabase.rpc("wissel_coachuur", { p_start: vakStart(week, dag, uur).toISOString() });
    if (error) throw error;
  });

  const tikStandaard = async (dag: number, uur: number) => {
    const v = (dag + 1) * 100 + uur;
    const nieuw = standaard.includes(v) ? standaard.filter((x) => x !== v) : [...standaard, v];
    setStandaard(nieuw); setFout("");
    const { error } = await supabase.rpc("bewaar_standaardweek", { p_vakjes: nieuw });
    if (error) { setFout(errText(error)); setStandaard(standaard); }
  };

  const voegToe = (starts: Date[], wat: string) => doe(async () => {
    const { data, error } = await supabase.rpc("voeg_coachuren_toe", { p_starts: starts.map((d) => d.toISOString()) });
    if (error) throw error;
    return data === 1 ? uiv("ui.coach.weekrooster.een_uur_vrijgegeven", { wat }) : uiv("ui.coach.weekrooster.n_uren_vrijgegeven", { n: data, wat });
  });

  const standaardVoorWeken = (van: Date, aantal: number) => {
    const uit: Date[] = [];
    for (let w = 0; w < aantal; w++) for (const v of standaard) uit.push(vakStart(plusDagen(van, w * 7), Math.floor(v / 100) - 1, v % 100));
    return uit;
  };

  const kopieer = () => {
    const uit: Date[] = [];
    for (let w = 1; w <= kopieWeken; w++) for (const t of inWeek.values()) uit.push(plusDagen(new Date(t.start_at), w * 7));
    return voegToe(uit, uiv("ui.coach.weekrooster.in_de_kopieweken_weken_na", { kopieWeken }));
  };

  const nu = Date.now();
  const dezeWeek = maandag(new Date()).getTime() === week.getTime();
  const weekTekst = `${week.toLocaleDateString(datumTaal(), { day: "numeric", month: "short" })} - ${plusDagen(week, 6).toLocaleDateString(datumTaal(), { day: "numeric", month: "short" })}`;

  return (
    <>
      <h2>{ui("ui.coach.weekrooster.mijn_rooster")}</h2>
      <div className="card">
        <div className="row" role="tablist">
          <button className={modus === "week" ? "" : "secondary"} onClick={() => setModus("week")}>{ui("ui.coach.weekrooster.per_week")}</button>
          <button className={modus === "standaard" ? "" : "secondary"} onClick={() => setModus("standaard")}>{ui("ui.coach.weekrooster.mijn_standaardweek")}</button>
        </div>

        {modus === "week" ? <>
          <div className="row rooster-nav">
            <button className="secondary" disabled={dezeWeek || bezig} onClick={() => setWeek(plusDagen(week, -7))} aria-label={ui("ui.coach.weekrooster.vorige_week")}>◀</button>
            <b>{dezeWeek ? ui("ui.coach.weekrooster.deze_week") : ui("ui.coach.weekrooster.week")} · {weekTekst}</b>
            <button className="secondary" disabled={bezig || week.getTime() > nu + 80 * 864e5} onClick={() => setWeek(plusDagen(week, 7))} aria-label={ui("ui.coach.weekrooster.volgende_week")}>▶</button>
          </div>
          <p className="muted">{ui("ui.coach.weekrooster.tik_op_een_uur_om")}</p>
        </> : <p className="muted">{ui("ui.coach.weekrooster.zet_hier_de_uren_die")}</p>}

        <div className="rooster" aria-busy={bezig}>
          <div />
          {DAGEN.map((d, i) => <div key={d} className="rooster-kop">{d}{modus === "week" && <><br /><span className="muted">{plusDagen(week, i).getDate()}</span></>}</div>)}
          {UREN.map((u) => <Rij key={u} uur={u}>
            {DAGEN.map((_, dag) => {
              if (modus === "standaard") {
                const aan = standaard.includes((dag + 1) * 100 + u);
                return <button key={dag} className={`rooster-vak ${aan ? "aan" : ""}`} onClick={() => tikStandaard(dag, u)}
                  aria-pressed={aan} aria-label={`${DAGEN[dag]} ${u}:00`}>{aan ? "✓" : ""}</button>;
              }
              const start = vakStart(week, dag, u);
              const t = inWeek.get(`${dag}-${u}`);
              const voorbij = start.getTime() < nu + 3600e3;
              return <button key={dag} disabled={voorbij || bezig || t?.geboekt}
                className={`rooster-vak ${t ? (t.geboekt ? "geboekt" : "aan") : ""} ${voorbij ? "voorbij" : ""}`}
                onClick={() => tikWeek(dag, u)} aria-pressed={!!t} aria-label={`${DAGEN[dag]} ${start.getDate()} ${u}:00`}
                title={t?.geboekt ? ui("ui.coach.weekrooster.geboekt") : undefined}>{t ? (t.geboekt ? "📘" : "✓") : ""}</button>;
            })}
          </Rij>)}
        </div>
        <p className="muted"><span className="rooster-vak aan klein">✓</span>{" "}{ui("ui.coach.weekrooster.vrij")}{" "}<span className="rooster-vak geboekt klein">📘</span>{" "}{ui("ui.coach.weekrooster.geboekt_2")}</p>

        {fout && <div className="error">{fout}</div>}
        {melding && <div className="ok">{melding}</div>}

        {modus === "week" ? <div className="row">
          <button className="secondary" disabled={bezig || standaard.length === 0} onClick={() => voegToe(standaardVoorWeken(week, 1), ui("ui.coach.weekrooster.in_deze_week"))}>{ui("ui.coach.weekrooster.standaardweek_invullen")}</button>
          <button className="secondary" disabled={bezig || inWeek.size === 0} onClick={kopieer}>{ui("ui.coach.weekrooster.kopieer_naar_de_volgende")}</button>
          <select value={kopieWeken} onChange={(e) => setKopieWeken(Number(e.target.value))} aria-label={ui("ui.coach.weekrooster.aantal_weken")} style={{ width: "auto" }}>
            {[1, 2, 4, 8].map((n) => <option key={n} value={n}>{n} {n === 1 ? "week" : "weken"}</option>)}
          </select>
          <button className="link" disabled={bezig} onClick={() => {
            if (!confirm(ui("ui.coach.weekrooster.alle_vrije_uren_in_deze"))) return;
            doe(async () => {
              const { data, error } = await supabase.rpc("leeg_coachuren", { p_van: week.toISOString(), p_tot: plusDagen(week, 7).toISOString() });
              if (error) throw error;
              return `${data} ${data === 1 ? "uur" : "uren"} weggehaald.`;
            });
          }}>{ui("ui.coach.weekrooster.week_leegmaken")}</button>
        </div> : <div className="row">
          <button disabled={bezig || standaard.length === 0} onClick={() => voegToe(standaardVoorWeken(maandag(new Date()), 8), ui("ui.coach.weekrooster.voor_de_komende_8_weken"))}>{ui("ui.coach.weekrooster.vrijgeven_voor_de_komende_8")}</button>
          <span className="muted">{uiv("ui.coach.weekrooster.length_uur_per_week", { length: standaard.length })}</span>
        </div>}
      </div>
    </>
  );
}

function Rij({ uur, children }: { uur: number; children: React.ReactNode }) {
  return <>
    <div className="rooster-uur">{uur}:00</div>
    {children}
  </>;
}
