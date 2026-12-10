import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase, type Member } from "../../lib/supabase";
import { euro, groepLabel, LAND, lesduur, lesprijs, serverFunctie, TALEN, tijdTekst } from "../../lib/coaches";
import { BedenktijdVinkje } from "./Bedenktijd";
import TaalcoachesBinnenkort from "./TaalcoachesBinnenkort";

type Coach = {
  id: string; voornaam: string; avatar: string; over_mij: string; talen: string[]; groepen: string[]; land: string;
  uurprijs_cent: number; mag_kinderen: boolean; lessen_gegeven: number; eerste_vrije_tijd: string | null;
  kennismaking_gehad: boolean; tegoed: number; kan_betalen: boolean;
};
type Tijd = { id: string; start_at: string; duur_min: number };

const groepVan = (m: Member) => (m.role === "child" ? m.age_band ?? "6-7" : "ouders");

// Taalcoaches voor ouders (mobile first): coach kiezen, kennismaken, les boeken en betalen.
export default function Taalcoaches() {
  const { family } = useSession();
  const [params, setParams] = useSearchParams();
  const [coaches, setCoaches] = useState<Coach[] | null>(null);
  const [leden, setLeden] = useState<Member[]>([]);
  const [fout, setFout] = useState("");
  const gekozen = coaches?.find((c) => c.id === params.get("coach")) ?? null;

  const laad = async () => {
    if (!family) return;
    const { data, error } = await supabase.rpc("coaches_voor_gezin", { p_family_id: family.id });
    if (error) setFout(errText(error)); else setCoaches(data as Coach[]);
  };
  useEffect(() => {
    if (!family) return;
    laad();
    supabase.from("family_members").select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at")
      .eq("family_id", family.id).in("role", ["owner", "parent", "child"]).order("created_at")
      .then(({ data }) => setLeden((data as Member[]) ?? []));
  }, [family]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <TopBar />
      <div className="wrap">
        <p><Link to={gekozen ? "/taalcoaches" : "/"}>← {gekozen ? "Alle coaches" : "Terug"}</Link></p>
        {params.get("betaald") && <div className="ok">Bedankt! Je lessen staan klaar. Boek hieronder een tijd.</div>}
        {fout && <div className="error">{fout}</div>}
        {coaches?.length === 0 && !gekozen
          ? <TaalcoachesBinnenkort />
          : gekozen
          ? <CoachDetail coach={gekozen} leden={leden} herlaad={laad} />
          : <>
            <h1>🗣️ Taalcoaches</h1>
            <p className="muted">Echte leraren die via video les geven, in de app. Alle coaches zijn door ons gescreend,
              met een bewijs van goed gedrag. Begin met een gratis kennismaking van 15 minuten.</p>
            <p><Link className="btn secondary" to="/taalcoaches/lessen">📅 Onze lessen</Link></p>
            {coaches === null && <p className="muted">Even laden…</p>}
            {coaches?.map((c) => (
              <button key={c.id} className="card coach-kaart" onClick={() => setParams({ coach: c.id })}>
                <span className="coach-avatar">{c.avatar}</span>
                <span style={{ flex: 1, textAlign: "left" }}>
                  <b>{c.voornaam}</b> <span className="muted">· {LAND[c.land]}</span><br />
                  <span className="muted">{c.talen.map((t) => TALEN[t]).join(" · ")}</span><br />
                  <span className="muted">Voor: {c.groepen.map(groepLabel).join(", ")}</span><br />
                  <span>{euro(c.uurprijs_cent)} per uur</span>
                  {c.tegoed > 0 && <span className="muted"> · nog {c.tegoed} lessen tegoed</span>}
                  {c.lessen_gegeven > 0 && <span className="muted"> · {c.lessen_gegeven} lessen gegeven</span>}<br />
                  <span className="muted">{c.eerste_vrije_tijd ? `Eerst vrij: ${tijdTekst(c.eerste_vrije_tijd)}` : "Nu geen vrije tijden"}</span>
                </span>
              </button>
            ))}
            <p className="muted">Zo houden we het veilig: lessen gaan alleen via de app, de coach ziet alleen de voornaam
              en leeftijdsgroep van je kind, en je kunt altijd meekijken op je eigen scherm. Dat kan overal,
              je hoeft niet in de buurt te zijn. Je ziet en hoort alles, maar je kind en de coach horen jou niet.</p>
          </>}
      </div>
    </>
  );
}

function CoachDetail({ coach, leden, herlaad }: { coach: Coach; leden: Member[]; herlaad: () => Promise<void> }) {
  const { family } = useSession();
  const [tijden, setTijden] = useState<Tijd[] | null>(null);
  const geschikt = useMemo(() => leden.filter((m) => coach.groepen.includes(groepVan(m))), [leden, coach]);
  const [leerling, setLeerling] = useState("");
  const [soort, setSoort] = useState<"kennismaking" | "les">(coach.kennismaking_gehad ? "les" : "kennismaking");
  const [tijd, setTijd] = useState("");
  const [doel, setDoel] = useState("");
  const [bezig, setBezig] = useState(false);
  const [akkoordLes, setAkkoordLes] = useState(false);
  const [akkoordPakket, setAkkoordPakket] = useState(false);
  const [fout, setFout] = useState("");
  const [klaar, setKlaar] = useState("");

  useEffect(() => {
    supabase.rpc("coach_vrije_tijden", { p_coach_id: coach.id }).then(({ data }) => setTijden((data as Tijd[]) ?? []));
  }, [coach.id]);
  useEffect(() => { if (!leerling && geschikt[0]) setLeerling(geschikt[0].id); }, [geschikt, leerling]);

  const lid = geschikt.find((m) => m.id === leerling);
  const duur = soort === "kennismaking" ? 15 : lesduur(lid ? groepVan(lid) : "ouders");
  const prijs = soort === "kennismaking" ? 0 : lesprijs(coach.uurprijs_cent, duur);
  const pastIn = (tijden ?? []).filter((t) => t.duur_min >= duur);

  const betalen = soort === "les" && coach.tegoed === 0;

  async function boek() {
    if (!family || !lid || !tijd) return;
    setBezig(true); setFout(""); setKlaar("");
    try {
      const { data, error } = await supabase.rpc("boek_coachles", {
        p_family_id: family.id, p_coach_id: coach.id, p_tijd_id: tijd, p_leerling_id: lid.id, p_soort: soort, p_doel: doel,
      });
      if (error) throw error;
      const r = (data as { les_id: string; status: string }[])[0];
      if (r.status === "wacht_op_betaling") {
        const { url } = await serverFunctie<{ url: string }>("coach-stripe", { actie: "betaal_les", les_id: r.les_id, akkoord: true });
        location.href = url;
        return;
      }
      setKlaar("Geboekt! Je vindt de les bij Onze lessen.");
      setTijd(""); setDoel("");
      await herlaad();
      const { data: t } = await supabase.rpc("coach_vrije_tijden", { p_coach_id: coach.id });
      setTijden((t as Tijd[]) ?? []);
    } catch (e) {
      setFout(errText(e));
    } finally { setBezig(false); }
  }

  async function koopPakket() {
    if (!family || !lid) return;
    setBezig(true); setFout("");
    try {
      const { url } = await serverFunctie<{ url: string }>("coach-stripe", {
        actie: "koop_pakket", family_id: family.id, coach_id: coach.id, leerling_id: lid.id, akkoord: true,
      });
      location.href = url;
    } catch (e) { setFout(errText(e)); setBezig(false); }
  }

  return (
    <>
      <div className="row"><span className="coach-avatar">{coach.avatar}</span><h1 style={{ margin: 0 }}>{coach.voornaam}</h1></div>
      <p className="muted">{coach.talen.map((t) => TALEN[t]).join(" · ")} · {LAND[coach.land]}</p>
      {coach.over_mij && <p style={{ whiteSpace: "pre-wrap" }}>{coach.over_mij}</p>}
      <p className="muted">Geeft les aan: {coach.groepen.map(groepLabel).join(", ")}.
        {coach.mag_kinderen ? " ✅ Bewijs van goed gedrag gecontroleerd." : ""}</p>

      <div className="card">
        <h2>Les boeken</h2>
        {geschikt.length === 0
          ? <p>Deze coach geeft geen les aan de leeftijdsgroepen in jullie gezin.</p>
          : <>
            <label>Voor wie?</label>
            <div className="row">
              {geschikt.map((m) => (
                <button key={m.id} className={`chip ${leerling === m.id ? "on" : ""}`} onClick={() => setLeerling(m.id)}>
                  {m.avatar} {m.display_name}
                </button>
              ))}
            </div>
            <label>Wat?</label>
            <div className="row">
              {!coach.kennismaking_gehad &&
                <button className={`chip ${soort === "kennismaking" ? "on" : ""}`} onClick={() => setSoort("kennismaking")}>👋 Kennismaken (15 min, gratis)</button>}
              <button className={`chip ${soort === "les" ? "on" : ""}`} onClick={() => setSoort("les")}>
                📘 Les (60 min)
              </button>
            </div>
            {soort === "les" && <p className="muted">
              {coach.tegoed > 0 ? `Gaat van jullie tegoed af (nog ${coach.tegoed} lessen).` : `Prijs: ${euro(prijs)}. Je betaalt na het kiezen van een tijd.`}
              {" "}Annuleren kan kosteloos tot 24 uur van tevoren.
            </p>}
            <label>Kies een tijd</label>
            {tijden === null ? <p className="muted">Even laden…</p>
              : pastIn.length === 0 ? <p className="muted">Geen vrije tijden. Kijk later nog eens.</p>
              : <div className="row">{pastIn.slice(0, 30).map((t) => (
                <button key={t.id} className={`chip ${tijd === t.id ? "on" : ""}`} onClick={() => setTijd(t.id)}>{tijdTekst(t.start_at)}</button>
              ))}</div>}
            <label htmlFor="doel">Waar wil je aan werken? (optioneel)</label>
            <input id="doel" type="text" maxLength={300} value={doel} onChange={(e) => setDoel(e.target.value)}
              placeholder="Bijvoorbeeld: Spaans voor de nieuwe school" />
            <p className="muted">De coach ziet alleen de voornaam, de leeftijdsgroep en dit doel. Zet er geen achternaam of school in.</p>
            {fout && <div className="error">{fout}</div>}
            {klaar && <div className="ok">{klaar} <Link to="/taalcoaches/lessen">Bekijk</Link></div>}
            {betalen && <BedenktijdVinkje akkoord={akkoordLes} zet={setAkkoordLes} />}
            <button className="terra" disabled={!tijd || !lid || bezig || (betalen && !akkoordLes)} onClick={boek}>
              {bezig ? "Even geduld…" : betalen ? `Boeken en betalen (${euro(prijs)})` : "Boeken"}
            </button>
          </>}
      </div>

      {geschikt.length > 0 && lid && coach.kan_betalen && <div className="card">
        <h2>10 lessen voordeliger</h2>
        <p>Koop 10 lessen voor {lid.display_name} en betaal {euro(Math.max(lesprijs(coach.uurprijs_cent, lesduur(groepVan(lid))) - 200, 500))} per les
          in plaats van {euro(lesprijs(coach.uurprijs_cent, lesduur(groepVan(lid))))}. Je plant de lessen daarna één voor één. Het pakket is 6 maanden geldig: plan de lessen binnen die tijd.</p>
        <BedenktijdVinkje akkoord={akkoordPakket} zet={setAkkoordPakket} />
        <button className="secondary" disabled={bezig || !akkoordPakket} onClick={koopPakket}>
          Koop 10 lessen ({euro(10 * Math.max(lesprijs(coach.uurprijs_cent, lesduur(groepVan(lid))) - 200, 500))})
        </button>
      </div>}
    </>
  );
}
