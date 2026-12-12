import { webOrigin } from "../../lib/webadres";
import { ROBOT_WACHT, useRobotcheck } from "../../components/Robotcheck";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSession } from "../../lib/session";
import Weekrooster from "./Weekrooster";
import { errText, supabase, wachtwoordFout } from "../../lib/supabase";
import { LEARN_SUBJECTS } from "../../lib/sections";
import { euro, GROEPEN, groepLabel, LAND, lesduur, lesprijs, serverFunctie, TALEN, tijdTekst, verwerkGeld } from "../../lib/coaches";
import { ui, uiv, datumTaal } from "../../lib/taalpakket";

type Profiel = {
  id: string; voornaam: string; avatar: string; over_mij: string; talen: string[]; groepen: string[]; land: string;
  uurprijs_cent: number; status: string; zichtbaar: boolean; mag_kinderen: boolean; bewijs_geldig_tot: string | null;
  pauze_reden: string | null; uitbetaling_klaar: boolean; stripe_gekoppeld: boolean; commissie_pct: number;
};
type Tijd = { id: string; start_at: string; duur_min: number; geboekt: boolean };
type Les = {
  id: string; start_at: string; duur_min: number; soort: string; status: string; leerling_voornaam: string; leerling_groep: string;
  doel: string; ouder_in_buurt: boolean; ouder_kijkt_mee: boolean; verslag: string | null; huiswerk: string[];
  prijs_cent: number; commissie_cent: number; betaald: boolean; uitbetaald: boolean;
};

function Kop() {
  const { session } = useSession();
  return (
    <header className="top">
      <Link to="/coach" className="brand"><img src="/logo-donker.svg" alt="Nestmundo" className="brand-logo" /><span className="brand-family">{ui("ui.coach.coachhome.coach")}</span></Link>
      {session && <button className="link top-out" onClick={() => supabase.auth.signOut()}>{ui("ui.coach.coachhome.uitloggen")}</button>}
    </header>
  );
}

// Startpagina voor taalcoaches: aanmelden, profiel, tijden, lessen en verslagen. Werkt op telefoon en computer.
export default function CoachHome() {
  const { session, member, loading } = useSession();
  const [profiel, setProfiel] = useState<Profiel | null | undefined>(undefined);

  const laad = useCallback(async () => {
    const { data } = await supabase.rpc("mijn_coachprofiel");
    setProfiel(((data as Profiel[]) ?? [])[0] ?? null);
  }, []);
  useEffect(() => { if (session) laad(); }, [session, laad]);

  return (
    <>
      <Kop />
      <div className="wrap">
        {loading ? <p className="muted">{ui("ui.coach.coachhome.even_laden")}</p>
          : !session ? <Account />
          : member ? <div className="card"><p>{ui("ui.coach.coachhome.je_bent_ingelogd_met_een")}</p>
            <Link to="/">{ui("ui.coach.coachhome.naar_je_gezin")}</Link></div>
          : profiel === undefined ? <p className="muted">{ui("ui.coach.coachhome.even_laden")}</p>
          : profiel === null || profiel.status === "aangemeld" && !profiel.over_mij ? <ProfielForm profiel={profiel} klaar={laad} />
          : <Dashboard profiel={profiel} herlaad={laad} />}
      </div>
    </>
  );
}

function Account() {
  const [nieuw, setNieuw] = useState(true);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [fout, setFout] = useState("");
  const [msg, setMsg] = useState("");
  const rc = useRobotcheck();
  return (
    <>
      <h1>{ui("ui.coach.coachhome.taalcoach_bij_nestmundo")}</h1>
      <p>{ui("ui.coach.coachhome.geef_online_taalles_aan_nederlandse")}</p>
      <ul>
        <li>{ui("ui.coach.coachhome.je_kiest_zelf_je_uurprijs")}</li>
        <li>{ui("ui.coach.coachhome.nestmundo_houdt_20_commissie_in")}</li>
        <li>{ui("ui.coach.coachhome.voor_lessen_aan_kinderen_vragen")}</li>
      </ul>
      <form className="card" onSubmit={async (e) => {
        e.preventDefault(); setFout(""); setMsg("");
        try {
          if (!rc.token) throw new Error(ROBOT_WACHT);
          const captchaToken = rc.token;
          if (nieuw) {
            { const f = wachtwoordFout(pw); if (f) throw new Error(f); }
            const { data, error } = await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: `${webOrigin}/coach`, captchaToken } });
            if (error) throw error;
            if (!data.session) setMsg(ui("ui.coach.coachhome.kijk_in_je_mail_en"));
          } else {
            const { error } = await supabase.auth.signInWithPassword({ email, password: pw, options: { captchaToken } });
            if (error) throw error;
          }
        } catch (er) { setFout(errText(er)); }
        rc.reset();
      }}>
        <h2>{nieuw ? ui("ui.coach.coachhome.aanmelden_als_coach") : ui("ui.coach.coachhome.inloggen_als_coach")}</h2>
        <label htmlFor="ce">{ui("ui.coach.coachhome.e_mailadres")}</label>
        <input id="ce" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="cp">{ui("ui.coach.coachhome.wachtwoord")}</label>
        <input id="cp" type="password" required value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={nieuw ? "new-password" : "current-password"} />
        {rc.element}
        {fout && <div className="error">{fout}</div>}
        {msg && <div className="ok">{msg}</div>}
        <button type="submit">{nieuw ? ui("ui.coach.coachhome.account_maken") : ui("ui.coach.coachhome.inloggen")}</button>
        <p><button type="button" className="link" onClick={() => setNieuw(!nieuw)}>{nieuw ? ui("ui.coach.coachhome.ik_heb_al_een_account") : ui("ui.coach.coachhome.nieuw_account_maken")}</button></p>
      </form>
    </>
  );
}

function ProfielForm({ profiel, klaar }: { profiel: Profiel | null; klaar: () => void }) {
  const [voornaam, setVoornaam] = useState(profiel?.voornaam ?? "");
  const [avatar, setAvatar] = useState(profiel?.avatar ?? "🧑‍🏫");
  const [over, setOver] = useState(profiel?.over_mij ?? "");
  const [talen, setTalen] = useState<string[]>(profiel?.talen ?? ["es"]);
  const [groepen, setGroepen] = useState<string[]>(profiel?.groepen ?? []);
  const [land, setLand] = useState(profiel?.land ?? "ES");
  const [uur, setUur] = useState(String((profiel?.uurprijs_cent ?? 4000) / 100));
  const [fout, setFout] = useState("");
  const wissel = (lijst: string[], x: string) => (lijst.includes(x) ? lijst.filter((y) => y !== x) : [...lijst, x]);
  const uurCent = Math.round(Number(uur.replace(",", ".")) * 100) || 0;

  return (
    <form className="card" onSubmit={async (e) => {
      e.preventDefault(); setFout("");
      const { error } = await supabase.rpc("coach_aanmelden", {
        p_voornaam: voornaam, p_over_mij: over, p_talen: talen, p_groepen: groepen, p_land: land, p_uurprijs_cent: uurCent, p_avatar: avatar,
      });
      if (error) setFout(/uurprijs_cent/.test(error.message) ? ui("ui.coach.coachhome.kies_een_uurprijs_tussen_20") : errText(error)); else klaar();
    }}>
      <h2>{profiel ? ui("ui.coach.coachhome.je_profiel") : ui("ui.coach.coachhome.vertel_iets_over_jezelf")}</h2>
      <p className="muted">{ui("ui.coach.coachhome.gezinnen_zien_alleen_je_voornaam")}</p>
      <label htmlFor="vn">{ui("ui.coach.coachhome.voornaam")}</label>
      <input id="vn" type="text" maxLength={40} required value={voornaam} onChange={(e) => setVoornaam(e.target.value)} />
      <label>{ui("ui.coach.coachhome.plaatje")}</label>
      <div className="row">{["🧑‍🏫", "👩‍🏫", "👨‍🏫", "🦉", "🌻", "☀️", "🐢", "🎨"].map((a) => (
        <button type="button" key={a} className={`chip ${avatar === a ? "on" : ""}`} onClick={() => setAvatar(a)}>{a}</button>
      ))}</div>
      <label htmlFor="om">{ui("ui.coach.coachhome.over_mij_ervaring_diploma_s")}</label>
      <textarea id="om" maxLength={1500} required value={over} onChange={(e) => setOver(e.target.value)} />
      <label>{ui("ui.coach.coachhome.ik_geef_les_in")}</label>
      <div className="row">{Object.entries(TALEN).map(([id, l]) => (
        <button type="button" key={id} className={`chip ${talen.includes(id) ? "on" : ""}`} onClick={() => setTalen(wissel(talen, id))}>{l}</button>
      ))}</div>
      <label>{ui("ui.coach.coachhome.aan")}</label>
      <div className="row">{GROEPEN.map((g) => (
        <button type="button" key={g.id} className={`chip ${groepen.includes(g.id) ? "on" : ""}`} onClick={() => setGroepen(wissel(groepen, g.id))}>{g.label}</button>
      ))}</div>
      <label htmlFor="land">{ui("ui.coach.coachhome.ik_woon")}</label>
      <select id="land" value={land} onChange={(e) => setLand(e.target.value)}>
        <option value="ES">{ui("ui.coach.coachhome.in_spanje")}</option><option value="NL">{ui("ui.coach.coachhome.in_nederland")}</option><option value="anders">{ui("ui.coach.coachhome.ergens_anders")}</option>
      </select>
      <label htmlFor="uur">{ui("ui.coach.coachhome.uurprijs_in_euro_tussen_20")}</label>
      <input id="uur" type="number" min={20} max={120} step={1} value={uur} onChange={(e) => setUur(e.target.value)} />
      {uurCent > 0 && <p className="muted">{uiv("ui.coach.coachhome.een_les_duurt_a_minuten", { a: lesduur(), b: euro(lesprijs(uurCent, lesduur())), c: euro(Math.round(lesprijs(uurCent, lesduur()) * 0.8)) })}</p>}
      {fout && <div className="error">{fout}</div>}
      <button type="submit">{ui("ui.coach.coachhome.opslaan")}</button>
    </form>
  );
}

function Dashboard({ profiel: p, herlaad }: { profiel: Profiel; herlaad: () => Promise<void> }) {
  const [params, setParams] = useSearchParams();
  const [bewerken, setBewerken] = useState(false);
  const [tijden, setTijden] = useState<Tijd[]>([]);
  const [lessen, setLessen] = useState<Les[]>([]);
  const [fout, setFout] = useState("");
  const [bezig, setBezig] = useState(false);

  const laad = useCallback(async () => {
    const [t, l] = await Promise.all([supabase.rpc("mijn_coachtijden"), supabase.rpc("coach_mijn_lessen")]);
    setTijden((t.data as Tijd[]) ?? []); setLessen((l.data as Les[]) ?? []);
  }, []);
  useEffect(() => { laad(); }, [laad]);
  useEffect(() => {
    if (!params.get("stripe")) return;
    serverFunctie("coach-stripe", { actie: "status" }).catch(() => {}).finally(() => { herlaad(); setParams({}); });
  }, [params, herlaad, setParams]);

  const koppel = async () => {
    setBezig(true); setFout("");
    try { const { url } = await serverFunctie<{ url: string }>("coach-stripe", { actie: "koppel" }); location.href = url; }
    catch (e) { setFout(errText(e)); setBezig(false); }
  };

  const nu = Date.now();
  const komend = lessen.filter((l) => l.status === "geboekt" && new Date(l.start_at).getTime() + l.duur_min * 60_000 > nu);
  const teSchrijven = lessen.filter((l) => l.status === "geboekt" && new Date(l.start_at).getTime() <= nu);
  const gegeven = lessen.filter((l) => l.status === "gegeven").reverse();

  if (bewerken) return <ProfielForm profiel={p} klaar={() => { setBewerken(false); herlaad(); }} />;

  return (
    <>
      <h1>{uiv("ui.coach.coachhome.avatar_hoi_voornaam", { avatar: p.avatar, voornaam: p.voornaam })}</h1>
      {p.status === "aangemeld" && <div className="card">
        <b>{ui("ui.coach.coachhome.je_aanmelding_is_binnen")}</b>
        <p>{ui("ui.coach.coachhome.we_nemen_contact_met_je")}</p>
      </div>}
      {p.status === "gepauzeerd" && <div className="error">{ui("ui.coach.coachhome.je_profiel_staat_op_pauze")}{" "}{p.pauze_reden}</div>}
      {p.status === "afgewezen" && <div className="error">{ui("ui.coach.coachhome.je_aanmelding_is_helaas_niet")}</div>}
      {p.zichtbaar && <div className="ok">{uiv("ui.coach.coachhome.je_profiel_is_zichtbaar_voor", { a: p.mag_kinderen ? "" : ui("ui.coach.coachhome.alleen_lessen_aan_ouders") })}{p.bewijs_geldig_tot && uiv("ui.coach.coachhome.bewijs_geldig_tot", { a: new Date(p.bewijs_geldig_tot).toLocaleDateString(datumTaal()) })}</div>}

      {!p.uitbetaling_klaar && <div className="card">
        <b>{ui("ui.coach.coachhome.uitbetalen_instellen")}</b>
        <p>{ui("ui.coach.coachhome.gezinnen_kunnen_pas_betaalde_lessen")}</p>
        <button disabled={bezig} onClick={koppel}>{p.stripe_gekoppeld ? ui("ui.coach.coachhome.verder_met_instellen") : ui("ui.coach.coachhome.rekening_koppelen")}</button>
      </div>}
      {fout && <div className="error">{fout}</div>}

      {teSchrijven.length > 0 && <>
        <h2>{ui("ui.coach.coachhome.verslag_schrijven")}</h2>
        <p className="muted">{ui("ui.coach.coachhome.pas_na_je_verslag_telt")}</p>
        {teSchrijven.map((l) => <Verslag key={l.id} les={l} klaar={laad} />)}
      </>}

      <h2>{ui("ui.coach.coachhome.komende_lessen")}</h2>
      {komend.length === 0 && <p className="muted">{ui("ui.coach.coachhome.nog_geen_lessen_gepland")}</p>}
      {komend.map((l) => <LesRegel key={l.id} les={l} herlaad={laad} />)}

      <Weekrooster tijden={tijden} herlaad={laad} />

      {gegeven.length > 0 && <>
        <h2>{ui("ui.coach.coachhome.gegeven_lessen")}</h2>
        {gegeven.slice(0, 20).map((l) => (
          <div key={l.id} className="card">
            <b>{l.leerling_voornaam}</b> <span className="muted">({groepLabel(l.leerling_groep)}) · {tijdTekst(l.start_at)}</span>
            <p className="muted" style={{ margin: ".25rem 0" }}>
              {l.prijs_cent > 0 ? uiv("ui.coach.coachhome.jouw_deel_a_b", { a: euro(l.prijs_cent - l.commissie_cent), b: l.uitbetaald ? "uitbetaald" : ui("ui.coach.coachhome.wordt_uitbetaald") }) : ui("ui.coach.coachhome.gratis_kennismaking")}
            </p>
          </div>
        ))}
      </>}

      <div className="card">
        <b>{ui("ui.coach.coachhome.je_profiel")}</b>
        <p className="muted">{uiv("ui.coach.coachhome.ab_c_d_per_uur", { a: TALEN[p.talen[0]], b: p.talen.length > 1 ? " en meer" : "", c: p.groepen.map(groepLabel).join(", "), d: euro(p.uurprijs_cent), e: LAND[p.land] })}</p>
        <button className="secondary" onClick={() => setBewerken(true)}>{ui("ui.coach.coachhome.profiel_aanpassen")}</button>
      </div>
      <p className="muted">{ui("ui.coach.coachhome.spelregels_lessen_alleen_via_het")}</p>
    </>
  );
}

function LesRegel({ les: l, herlaad }: { les: Les; herlaad: () => Promise<void> }) {
  const start = new Date(l.start_at).getTime();
  const open = Date.now() > start - 10 * 60_000;
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <b>{l.leerling_voornaam} <span className="muted">({groepLabel(l.leerling_groep)})</span></b>
        <span className="muted">{uiv("ui.coach.coachhome.a_duur_min_minc", { a: tijdTekst(l.start_at), duur_min: l.duur_min, c: l.soort === "kennismaking" ? " · kennismaking" : "" })}</span>
      </div>
      {l.doel && <p className="muted" style={{ margin: ".25rem 0" }}>{uiv("ui.coach.coachhome.doel_doel", { doel: l.doel })}</p>}
      {l.leerling_groep !== "ouders" && <p className="muted" style={{ margin: ".25rem 0" }}>
        {l.ouder_kijkt_mee ? ui("ui.coach.coachhome.een_ouder_kijkt_mee") : ui("ui.coach.coachhome.ouders_kunnen_altijd_stil_meekijken")}</p>}
      <div className="row">
        <Link className={`btn ${open ? "" : "secondary"}`} to={`/les/${l.id}`}>{ui("ui.coach.coachhome.naar_het_leslokaal")}</Link>
        {!open && <button className="link" onClick={async () => {
          if (!confirm(ui("ui.coach.coachhome.deze_les_annuleren_het_gezin"))) return;
          const { data, error } = await supabase.rpc("coach_annuleer_les", { p_les_id: l.id });
          if (error) { alert(errText(error)); return; }
          if (data) await verwerkGeld();
          herlaad();
        }}>{ui("ui.coach.coachhome.annuleren")}</button>}
      </div>
    </div>
  );
}

function Verslag({ les: l, klaar }: { les: Les; klaar: () => Promise<void> }) {
  const [tekst, setTekst] = useState("");
  const [huiswerk, setHuiswerk] = useState<string[]>([]);
  const [fout, setFout] = useState("");
  return (
    <div className="card">
      <b>{l.leerling_voornaam}</b> <span className="muted">({groepLabel(l.leerling_groep)}) · {tijdTekst(l.start_at)}</span>
      <label htmlFor={`v-${l.id}`}>{uiv("ui.coach.coachhome.wat_hebben_jullie_gedaan_wat", { a: l.leerling_voornaam })}</label>
      <textarea id={`v-${l.id}`} maxLength={2000} value={tekst} onChange={(e) => setTekst(e.target.value)} />
      {l.leerling_groep !== "ouders" && <>
        <label>{ui("ui.coach.coachhome.huiswerk_in_de_app_optioneel")}</label>
        <div className="row">{LEARN_SUBJECTS.map((s) => (
          <button key={s.id} className={`chip ${huiswerk.includes(s.id) ? "on" : ""}`}
            onClick={() => setHuiswerk(huiswerk.includes(s.id) ? huiswerk.filter((x) => x !== s.id) : [...huiswerk, s.id])}>{s.label}</button>
        ))}</div>
      </>}
      {fout && <div className="error">{fout}</div>}
      <button disabled={!tekst.trim()} onClick={async () => {
        const { error } = await supabase.rpc("coach_verslag", { p_les_id: l.id, p_verslag: tekst, p_huiswerk: huiswerk });
        if (error) { setFout(errText(error)); return; }
        await verwerkGeld();
        await klaar();
      }}>{ui("ui.coach.coachhome.verslag_versturen")}</button>
    </div>
  );
}
