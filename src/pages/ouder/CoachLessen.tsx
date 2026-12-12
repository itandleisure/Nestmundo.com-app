import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { LEARN_SUBJECTS } from "../../lib/sections";
import { euro, REDENEN, serverFunctie, tijdTekst, verwerkGeld } from "../../lib/coaches";
import { BedenktijdVinkje, Herroepen } from "./Bedenktijd";
import { ui, uiv } from "../../lib/taalpakket";

type Les = {
  id: string; coach_id: string; coach_voornaam: string; coach_avatar: string; leerling_id: string; leerling_naam: string;
  start_at: string; duur_min: number; soort: string; status: string; prijs_cent: number; betaalwijze: string; doel: string;
  verslag: string | null; huiswerk: string[]; ouder_in_buurt: boolean; mag_annuleren: boolean; geannuleerd_door: string | null;
  terugbetaald: boolean; gemeld: boolean;
};

const vak = (id: string) => LEARN_SUBJECTS.find((s) => s.id === id)?.label ?? id;

// Lessen van het gezin (mobile first): meekijken (mag altijd, hoeft niet), verslag lezen, annuleren en melden.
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
        <p><Link to="/taalcoaches">{ui("ui.ouder.coachlessen.taalcoaches")}</Link></p>
        <h1>{ui("ui.ouder.coachlessen.onze_lessen")}</h1>
        {params.get("betaald") && <div className="ok">{ui("ui.ouder.coachlessen.betaald_dank_je_wel_de")}</div>}
        {fout && <div className="error">{fout}</div>}
        {lessen === null && <p className="muted">{ui("ui.ouder.coachlessen.even_laden")}</p>}
        {lessen && lessen.length > 0 && <Herroepen opnieuw={laad} />}
        {lessen?.length === 0 && <p>{ui("ui.ouder.coachlessen.nog_geen_lessen")}{" "}<Link to="/taalcoaches">{ui("ui.ouder.coachlessen.kies_een_coach")}</Link></p>}
        {komend.length > 0 && <h2>{ui("ui.ouder.coachlessen.gepland")}</h2>}
        {komend.map((l) => <LesKaart key={l.id} les={l} nu={nu} herlaad={laad} />)}
        {rest.length > 0 && <h2>{ui("ui.ouder.coachlessen.eerder")}</h2>}
        {rest.map((l) => <LesKaart key={l.id} les={l} nu={nu} herlaad={laad} />)}
      </div>
    </>
  );
}

function LesKaart({ les: l, nu, herlaad }: { les: Les; nu: number; herlaad: () => Promise<void> }) {
  const { member } = useSession();
  const zelf = l.leerling_id === member?.id; // de ouder doet zelf de les
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const [melden, setMelden] = useState(false);
  const [akkoord, setAkkoord] = useState(false);
  const start = new Date(l.start_at).getTime();
  const lokaalOpen = l.status === "geboekt" && nu > start - 10 * 60_000 && nu < start + (l.duur_min + 15) * 60_000;

  const doe = async (f: () => Promise<unknown>) => {
    setBezig(true); setFout("");
    try { await f(); await herlaad(); } catch (e) { setFout(errText(e)); } finally { setBezig(false); }
  };

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <b>{l.coach_avatar} {l.coach_voornaam} · {l.leerling_naam}</b>
        <span className="muted">{uiv("ui.ouder.coachlessen.a_duur_min_min", { a: tijdTekst(l.start_at), duur_min: l.duur_min })}</span>
      </div>
      <p className="muted" style={{ margin: ".25rem 0" }}>
        {l.soort === "kennismaking" ? ui("ui.ouder.coachlessen.kennismaking_gratis") : l.betaalwijze === "pakket" ? ui("ui.ouder.coachlessen.les_van_het_tegoed") : uiv("ui.ouder.coachlessen.les_a", { a: euro(l.prijs_cent) })}
        {l.status === "wacht_op_betaling" && ui("ui.ouder.coachlessen.nog_niet_betaald")}
        {l.status === "geannuleerd" && ` · geannuleerd${l.geannuleerd_door === "coach" ? " door de coach" : ""}${l.terugbetaald ? ui("ui.ouder.coachlessen.geld_teruggestort") : ""}`}
        {l.doel && ` · ${l.doel}`}
      </p>

      {l.status === "wacht_op_betaling" && <>
        <BedenktijdVinkje akkoord={akkoord} zet={setAkkoord} />
        <button className="terra" disabled={bezig || !akkoord} onClick={() => doe(async () => {
          const { url } = await serverFunctie<{ url: string }>("coach-stripe", { actie: "betaal_les", les_id: l.id, akkoord: true });
          location.href = url;
        })}>{ui("ui.ouder.coachlessen.nu_betalen")}</button>
      </>}

      {lokaalOpen && <div className="row" style={{ marginTop: ".5rem" }}>
        {zelf ? <Link className="btn terra" to={`/les/${l.id}`}>{ui("ui.ouder.coachlessen.naar_de_les")}</Link>
          : <Link className="btn terra" to={`/les/${l.id}?kijken=1`}>{ui("ui.ouder.coachlessen.meekijken")}</Link>}
      </div>}
      {lokaalOpen && !zelf && <p className="muted">{ui("ui.ouder.coachlessen.je_kunt_meekijken_als_je")}</p>}
      {l.status === "geboekt" && !lokaalOpen && !zelf && start > nu && <p className="muted">{ui("ui.ouder.coachlessen.wil_je_meekijken_dat_kan")}</p>}

      {l.verslag && <div style={{ marginTop: ".5rem" }}>
        <b>{uiv("ui.ouder.coachlessen.verslag_van_coach_voornaam", { coach_voornaam: l.coach_voornaam })}</b>
        <p style={{ whiteSpace: "pre-wrap", margin: ".25rem 0" }}>{l.verslag}</p>
        {l.huiswerk.length > 0 && <p className="muted">{uiv("ui.ouder.coachlessen.huiswerk_in_de_app_a", { a: l.huiswerk.map(vak).join(", ") })}</p>}
      </div>}

      <div className="row" style={{ marginTop: ".5rem" }}>
        {l.mag_annuleren && <button className="link" disabled={bezig} onClick={() => doe(async () => {
          if (!confirm(ui("ui.ouder.coachlessen.deze_les_annuleren"))) return;
          const { data, error } = await supabase.rpc("annuleer_coachles", { p_les_id: l.id });
          if (error) throw error;
          if (data) await verwerkGeld();
        })}>{ui("ui.ouder.coachlessen.annuleren")}</button>}
        {["geboekt", "gegeven"].includes(l.status) && !l.gemeld && <button className="link" onClick={() => setMelden(!melden)}>{ui("ui.ouder.coachlessen.melden")}</button>}
        {l.gemeld && <span className="muted">{ui("ui.ouder.coachlessen.gemeld_we_kijken_ernaar")}</span>}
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
      <p>{ui("ui.ouder.coachlessen.wat_is_er_gebeurd_de")}</p>
      <div className="row">{REDENEN.map((r) => (
        <button key={r.id} className={`chip ${reden === r.id ? "on" : ""}`} onClick={() => setReden(r.id)}>{r.label}</button>
      ))}</div>
      <label htmlFor={`m-${lesId}`}>{ui("ui.ouder.coachlessen.toelichting_optioneel")}</label>
      <textarea id={`m-${lesId}`} maxLength={1000} value={tekst} onChange={(e) => setTekst(e.target.value)} />
      {fout && <div className="error">{fout}</div>}
      <button className="terra" disabled={!reden || bezig} onClick={async () => {
        setBezig(true);
        const { error } = await supabase.rpc("meld_coach", { p_les_id: lesId, p_reden: reden, p_toelichting: tekst });
        setBezig(false);
        if (error) setFout(errText(error)); else klaar();
      }}>{ui("ui.ouder.coachlessen.melding_versturen")}</button>
    </div>
  );
}
