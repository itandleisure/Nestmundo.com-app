import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { LEARN_SUBJECTS } from "../../lib/sections";
import { euro, REDENEN, serverFunctie, tijdTekst, verwerkGeld } from "../../lib/coaches";

type Les = {
  id: string; coach_id: string; coach_voornaam: string; coach_avatar: string; leerling_id: string; leerling_naam: string;
  start_at: string; duur_min: number; soort: string; status: string; prijs_cent: number; betaalwijze: string; doel: string;
  verslag: string | null; huiswerk: string[]; ouder_in_buurt: boolean; mag_annuleren: boolean; geannuleerd_door: string | null;
  terugbetaald: boolean; gemeld: boolean;
};

const vak = (id: string) => LEARN_SUBJECTS.find((s) => s.id === id)?.label ?? id;

// Lessen van het gezin (mobile first): in de buurt bevestigen, meekijken, verslag lezen, annuleren en melden.
export default function CoachLessen() {
  const { family } = useSession();
  const [params] = useSearchParams();
  const [lessen, setLessen] = useState<Les[] | null>(null);
  const [fout, setFout] = useState("");
  const [nu, setNu] = useState(Date.now());

  const laad = async () => {
    if (!family) return;
    const { data, error } = await supabase.rpc("mijn_coachlessen", { p_family_id: family.id });
    if (error) setFout(errText(error)); else setLessen(data as Les[]);
  };
  useEffect(() => { laad(); }, [family]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => setNu(Date.now()), 30_000); return () => clearInterval(t); }, []);

  const komend = (lessen ?? []).filter((l) => ["geboekt", "wacht_op_betaling"].includes(l.status) && new Date(l.start_at).getTime() + (l.duur_min + 15) * 60_000 > nu)
    .sort((a, b) => a.start_at.localeCompare(b.start_at));
  const rest = (lessen ?? []).filter((l) => !komend.includes(l));

  return (
    <>
      <TopBar />
      <div className="wrap">
        <p><Link to="/taalcoaches">← Taalcoaches</Link></p>
        <h1>📅 Onze lessen</h1>
        {params.get("betaald") && <div className="ok">Betaald, dank je wel! De les staat gepland.</div>}
        {fout && <div className="error">{fout}</div>}
        {lessen === null && <p className="muted">Even laden…</p>}
        {lessen?.length === 0 && <p>Nog geen lessen. <Link to="/taalcoaches">Kies een coach</Link></p>}
        {komend.length > 0 && <h2>Gepland</h2>}
        {komend.map((l) => <LesKaart key={l.id} les={l} nu={nu} herlaad={laad} />)}
        {rest.length > 0 && <h2>Eerder</h2>}
        {rest.map((l) => <LesKaart key={l.id} les={l} nu={nu} herlaad={laad} />)}
      </div>
    </>
  );
}

function LesKaart({ les: l, nu, herlaad }: { les: Les; nu: number; herlaad: () => Promise<void> }) {
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const [melden, setMelden] = useState(false);
  const start = new Date(l.start_at).getTime();
  const lokaalOpen = l.status === "geboekt" && nu > start - 10 * 60_000 && nu < start + (l.duur_min + 15) * 60_000;
  const buurtKan = l.status === "geboekt" && nu > start - 60 * 60_000 && nu < start + l.duur_min * 60_000;

  const doe = async (f: () => Promise<unknown>) => {
    setBezig(true); setFout("");
    try { await f(); await herlaad(); } catch (e) { setFout(errText(e)); } finally { setBezig(false); }
  };

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <b>{l.coach_avatar} {l.coach_voornaam} · {l.leerling_naam}</b>
        <span className="muted">{tijdTekst(l.start_at)} · {l.duur_min} min</span>
      </div>
      <p className="muted" style={{ margin: ".25rem 0" }}>
        {l.soort === "kennismaking" ? "Kennismaking (gratis)" : l.betaalwijze === "pakket" ? "Les van het tegoed" : `Les · ${euro(l.prijs_cent)}`}
        {l.status === "wacht_op_betaling" && " · nog niet betaald"}
        {l.status === "geannuleerd" && ` · geannuleerd${l.geannuleerd_door === "coach" ? " door de coach" : ""}${l.terugbetaald ? ", geld teruggestort" : ""}`}
        {l.doel && ` · ${l.doel}`}
      </p>

      {l.status === "wacht_op_betaling" && <button className="terra" disabled={bezig} onClick={() => doe(async () => {
        const { url } = await serverFunctie<{ url: string }>("coach-stripe", { actie: "betaal_les", les_id: l.id });
        location.href = url;
      })}>Nu betalen</button>}

      {buurtKan && !l.ouder_in_buurt && <button className="terra" disabled={bezig} onClick={() => doe(async () => {
        const { error } = await supabase.rpc("ouder_in_de_buurt", { p_les_id: l.id });
        if (error) throw error;
      })}>👋 Ik ben in de buurt</button>}
      {buurtKan && l.ouder_in_buurt && <p className="ok">Je hebt bevestigd dat je in de buurt bent. {l.leerling_naam} kan de les in.</p>}
      {lokaalOpen && <div className="row" style={{ marginTop: ".5rem" }}>
        <Link className="btn secondary" to={`/les/${l.id}?kijken=1`}>👀 Meekijken (stil)</Link>
        <Link className="btn secondary" to={`/les/${l.id}`}>Naar het leslokaal</Link>
      </div>}
      {lokaalOpen && <p className="muted">Bij meekijken zie en hoor je alles, maar je microfoon en camera staan uit. De coach ziet dat er een ouder meekijkt.</p>}

      {l.verslag && <div style={{ marginTop: ".5rem" }}>
        <b>Verslag van {l.coach_voornaam}</b>
        <p style={{ whiteSpace: "pre-wrap", margin: ".25rem 0" }}>{l.verslag}</p>
        {l.huiswerk.length > 0 && <p className="muted">Huiswerk in de app: {l.huiswerk.map(vak).join(", ")}</p>}
      </div>}

      <div className="row" style={{ marginTop: ".5rem" }}>
        {l.mag_annuleren && <button className="link" disabled={bezig} onClick={() => doe(async () => {
          if (!confirm("Deze les annuleren?")) return;
          const { data, error } = await supabase.rpc("annuleer_coachles", { p_les_id: l.id });
          if (error) throw error;
          if (data) await verwerkGeld();
        })}>Annuleren</button>}
        {["geboekt", "gegeven"].includes(l.status) && !l.gemeld && <button className="link" onClick={() => setMelden(!melden)}>🚩 Melden</button>}
        {l.gemeld && <span className="muted">🚩 Gemeld, we kijken ernaar.</span>}
      </div>
      {melden && <Melden lesId={l.id} klaar={() => { setMelden(false); herlaad(); }} />}
      {fout && <div className="error">{fout}</div>}
    </div>
  );
}

export function Melden({ lesId, klaar }: { lesId: string; klaar: () => void }) {
  const [reden, setReden] = useState("");
  const [tekst, setTekst] = useState("");
  const [fout, setFout] = useState("");
  const [bezig, setBezig] = useState(false);
  return (
    <div className="card" style={{ background: "var(--sand)" }}>
      <p>Wat is er gebeurd? De coach wordt meteen gepauzeerd en wij nemen contact met je op.</p>
      <div className="row">{REDENEN.map((r) => (
        <button key={r.id} className={`chip ${reden === r.id ? "on" : ""}`} onClick={() => setReden(r.id)}>{r.label}</button>
      ))}</div>
      <label htmlFor={`m-${lesId}`}>Toelichting (optioneel)</label>
      <textarea id={`m-${lesId}`} maxLength={1000} value={tekst} onChange={(e) => setTekst(e.target.value)} />
      {fout && <div className="error">{fout}</div>}
      <button className="terra" disabled={!reden || bezig} onClick={async () => {
        setBezig(true);
        const { error } = await supabase.rpc("meld_coach", { p_les_id: lesId, p_reden: reden, p_toelichting: tekst });
        setBezig(false);
        if (error) setFout(errText(error)); else klaar();
      }}>Melding versturen</button>
    </div>
  );
}
