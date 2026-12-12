import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase, type Member } from "../../lib/supabase";
import { euro, groepLabel, LAND, lesduur, lesprijs, serverFunctie, TALEN, tijdTekst } from "../../lib/coaches";
import { BedenktijdVinkje } from "./Bedenktijd";
import TaalcoachesBinnenkort from "./TaalcoachesBinnenkort";
import { ui, uiv } from "../../lib/taalpakket";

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
        <p><Link to={gekozen ? "/taalcoaches" : "/"}>← {gekozen ? ui("ui.ouder.taalcoaches.alle_coaches") : ui("ui.ouder.taalcoaches.terug")}</Link></p>
        {params.get("betaald") && <div className="ok">{ui("ui.ouder.taalcoaches.bedankt_je_lessen_staan_klaar")}</div>}
        {fout && <div className="error">{fout}</div>}
        {coaches?.length === 0 && !gekozen
          ? <TaalcoachesBinnenkort />
          : gekozen
          ? <CoachDetail coach={gekozen} leden={leden} herlaad={laad} />
          : <>
            <h1>{ui("ui.ouder.taalcoaches.taalcoaches")}</h1>
            <p className="muted">{ui("ui.ouder.taalcoaches.echte_leraren_die_via_video")}</p>
            <p><Link className="btn secondary" to="/taalcoaches/lessen">{ui("ui.ouder.taalcoaches.onze_lessen")}</Link></p>
            {coaches === null && <p className="muted">{ui("ui.ouder.taalcoaches.even_laden")}</p>}
            {coaches?.map((c) => (
              <button key={c.id} className="card coach-kaart" onClick={() => setParams({ coach: c.id })}>
                <span className="coach-avatar">{c.avatar}</span>
                <span style={{ flex: 1, textAlign: "left" }}>
                  <b>{c.voornaam}</b> <span className="muted">· {LAND[c.land]}</span><br />
                  <span className="muted">{c.talen.map((t) => TALEN[t]).join(" · ")}</span><br />
                  <span className="muted">{uiv("ui.ouder.taalcoaches.voor_a", { a: c.groepen.map(groepLabel).join(", ") })}</span><br />
                  <span>{uiv("ui.ouder.taalcoaches.a_per_uur", { a: euro(c.uurprijs_cent) })}</span>
                  {c.tegoed > 0 && <span className="muted">{" "}{uiv("ui.ouder.taalcoaches.nog_tegoed_lessen_tegoed", { tegoed: c.tegoed })}</span>}
                  {c.lessen_gegeven > 0 && <span className="muted">{" "}{uiv("ui.ouder.taalcoaches.lessen_gegeven_lessen_gegeven", { lessen_gegeven: c.lessen_gegeven })}</span>}<br />
                  <span className="muted">{c.eerste_vrije_tijd ? uiv("ui.ouder.taalcoaches.eerst_vrij_a", { a: tijdTekst(c.eerste_vrije_tijd) }) : ui("ui.ouder.taalcoaches.nu_geen_vrije_tijden")}</span>
                </span>
              </button>
            ))}
            <p className="muted">{ui("ui.ouder.taalcoaches.zo_houden_we_het_veilig")}</p>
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
      setKlaar(ui("ui.ouder.taalcoaches.geboekt_je_vindt_de_les"));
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
      <p className="muted">{uiv("ui.ouder.taalcoaches.geeft_les_aan_a_b", { a: coach.groepen.map(groepLabel).join(", "), b: coach.mag_kinderen ? " ✅ Bewijs van goed gedrag gecontroleerd." : "" })}</p>

      <div className="card">
        <h2>{ui("ui.ouder.taalcoaches.les_boeken")}</h2>
        {geschikt.length === 0
          ? <p>{ui("ui.ouder.taalcoaches.deze_coach_geeft_geen_les")}</p>
          : <>
            <label>{ui("ui.ouder.taalcoaches.voor_wie")}</label>
            <div className="row">
              {geschikt.map((m) => (
                <button key={m.id} className={`chip ${leerling === m.id ? "on" : ""}`} onClick={() => setLeerling(m.id)}>
                  {m.avatar} {m.display_name}
                </button>
              ))}
            </div>
            <label>{ui("ui.ouder.taalcoaches.wat")}</label>
            <div className="row">
              {!coach.kennismaking_gehad &&
                <button className={`chip ${soort === "kennismaking" ? "on" : ""}`} onClick={() => setSoort("kennismaking")}>{ui("ui.ouder.taalcoaches.kennismaken_15_min_gratis")}</button>}
              <button className={`chip ${soort === "les" ? "on" : ""}`} onClick={() => setSoort("les")}>{ui("ui.ouder.taalcoaches.les_60_min")}</button>
            </div>
            {soort === "les" && <p className="muted">{uiv("ui.ouder.taalcoaches.a_annuleren_kan_kosteloos_tot", { a: coach.tegoed > 0 ? uiv("ui.ouder.taalcoaches.gaat_van_jullie_tegoed_af", { tegoed: coach.tegoed }) : uiv("ui.ouder.taalcoaches.prijs_a_je_betaalt_na", { a: euro(prijs) }) })}</p>}
            <label>{ui("ui.ouder.taalcoaches.kies_een_tijd")}</label>
            {tijden === null ? <p className="muted">{ui("ui.ouder.taalcoaches.even_laden")}</p>
              : pastIn.length === 0 ? <p className="muted">{ui("ui.ouder.taalcoaches.geen_vrije_tijden_kijk_later")}</p>
              : <div className="row">{pastIn.slice(0, 30).map((t) => (
                <button key={t.id} className={`chip ${tijd === t.id ? "on" : ""}`} onClick={() => setTijd(t.id)}>{tijdTekst(t.start_at)}</button>
              ))}</div>}
            <label htmlFor="doel">{ui("ui.ouder.taalcoaches.waar_wil_je_aan_werken")}</label>
            <input id="doel" type="text" maxLength={300} value={doel} onChange={(e) => setDoel(e.target.value)}
              placeholder={ui("ui.ouder.taalcoaches.bijvoorbeeld_spaans_voor_de_nieuwe")} />
            <p className="muted">{ui("ui.ouder.taalcoaches.de_coach_ziet_alleen_de")}</p>
            {fout && <div className="error">{fout}</div>}
            {klaar && <div className="ok">{klaar} <Link to="/taalcoaches/lessen">{ui("ui.ouder.taalcoaches.bekijk")}</Link></div>}
            {betalen && <BedenktijdVinkje akkoord={akkoordLes} zet={setAkkoordLes} />}
            <button className="terra" disabled={!tijd || !lid || bezig || (betalen && !akkoordLes)} onClick={boek}>
              {bezig ? ui("ui.ouder.taalcoaches.even_geduld") : betalen ? uiv("ui.ouder.taalcoaches.boeken_en_betalen_a", { a: euro(prijs) }) : ui("ui.ouder.taalcoaches.boeken")}
            </button>
          </>}
      </div>

      {geschikt.length > 0 && lid && coach.kan_betalen && <div className="card">
        <h2>{ui("ui.ouder.taalcoaches.10_lessen_voordeliger")}</h2>
        <p>{uiv("ui.ouder.taalcoaches.koop_10_lessen_voor_display", { display_name: lid.display_name, b: euro(Math.max(lesprijs(coach.uurprijs_cent, lesduur(groepVan(lid))) - 200, 500)), c: euro(lesprijs(coach.uurprijs_cent, lesduur(groepVan(lid)))) })}</p>
        <BedenktijdVinkje akkoord={akkoordPakket} zet={setAkkoordPakket} />
        <button className="secondary" disabled={bezig || !akkoordPakket} onClick={koopPakket}>{uiv("ui.ouder.taalcoaches.koop_10_lessen_a", { a: euro(10 * Math.max(lesprijs(coach.uurprijs_cent, lesduur(groepVan(lid))) - 200, 500)) })}</button>
      </div>}
    </>
  );
}
