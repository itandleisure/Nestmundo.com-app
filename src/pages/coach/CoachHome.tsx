import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { LEARN_SUBJECTS } from "../../lib/sections";
import { euro, GROEPEN, groepLabel, LAND, lesduur, lesprijs, serverFunctie, TALEN, tijdTekst, verwerkGeld } from "../../lib/coaches";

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
      <Link to="/coach" className="brand"><img src="/logo-donker.svg" alt="Nestmundo" className="brand-logo" /><span className="brand-family">Coach</span></Link>
      {session && <button className="link top-out" onClick={() => supabase.auth.signOut()}>Uitloggen</button>}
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
        {loading ? <p className="muted">Even laden…</p>
          : !session ? <Account />
          : member ? <div className="card"><p>Je bent ingelogd met een gezinsaccount. Meld je als coach aan met een ander e-mailadres.</p>
            <Link to="/">Naar je gezin</Link></div>
          : profiel === undefined ? <p className="muted">Even laden…</p>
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
  return (
    <>
      <h1>🗣️ Taalcoach bij NestMundo</h1>
      <p>Geef online taalles aan Nederlandse gezinnen die naar Spanje verhuizen: kinderen van 3 tot 12 jaar en hun ouders.
        Jij geeft les, wij regelen de gezinnen, de planning, het leslokaal en de betaling.</p>
      <ul>
        <li>Je kiest zelf je uurprijs en je tijden.</li>
        <li>NestMundo houdt 20% commissie in, de rest komt na elke les op je rekening.</li>
        <li>Voor lessen aan kinderen vragen we een bewijs van goed gedrag (VOG of Certificado de Delitos de Naturaleza Sexual), elk jaar opnieuw.</li>
      </ul>
      <form className="card" onSubmit={async (e) => {
        e.preventDefault(); setFout(""); setMsg("");
        try {
          if (nieuw) {
            if (pw.length < 8) throw new Error("Kies een wachtwoord van minstens 8 tekens.");
            const { data, error } = await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: `${location.origin}/coach` } });
            if (error) throw error;
            if (!data.session) setMsg("Kijk in je mail en klik op de bevestigingslink. Daarna vul je je profiel in.");
          } else {
            const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
            if (error) throw error;
          }
        } catch (er) { setFout(errText(er)); }
      }}>
        <h2>{nieuw ? "Aanmelden als coach" : "Inloggen als coach"}</h2>
        <label htmlFor="ce">E-mailadres</label>
        <input id="ce" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="cp">Wachtwoord</label>
        <input id="cp" type="password" required value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={nieuw ? "new-password" : "current-password"} />
        {fout && <div className="error">{fout}</div>}
        {msg && <div className="ok">{msg}</div>}
        <button type="submit">{nieuw ? "Account maken" : "Inloggen"}</button>
        <p><button type="button" className="link" onClick={() => setNieuw(!nieuw)}>{nieuw ? "Ik heb al een account" : "Nieuw account maken"}</button></p>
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
      if (error) setFout(/uurprijs_cent/.test(error.message) ? "Kies een uurprijs tussen € 20 en € 120." : errText(error)); else klaar();
    }}>
      <h2>{profiel ? "Je profiel" : "Vertel iets over jezelf"}</h2>
      <p className="muted">Gezinnen zien alleen je voornaam, plaatje, wat je hier schrijft, je talen en je prijs.</p>
      <label htmlFor="vn">Voornaam</label>
      <input id="vn" type="text" maxLength={40} required value={voornaam} onChange={(e) => setVoornaam(e.target.value)} />
      <label>Plaatje</label>
      <div className="row">{["🧑‍🏫", "👩‍🏫", "👨‍🏫", "🦉", "🌻", "☀️", "🐢", "🎨"].map((a) => (
        <button type="button" key={a} className={`chip ${avatar === a ? "on" : ""}`} onClick={() => setAvatar(a)}>{a}</button>
      ))}</div>
      <label htmlFor="om">Over mij (ervaring, diploma's, hoe je lesgeeft)</label>
      <textarea id="om" maxLength={1500} required value={over} onChange={(e) => setOver(e.target.value)} />
      <label>Ik geef les in</label>
      <div className="row">{Object.entries(TALEN).map(([id, l]) => (
        <button type="button" key={id} className={`chip ${talen.includes(id) ? "on" : ""}`} onClick={() => setTalen(wissel(talen, id))}>{l}</button>
      ))}</div>
      <label>Aan</label>
      <div className="row">{GROEPEN.map((g) => (
        <button type="button" key={g.id} className={`chip ${groepen.includes(g.id) ? "on" : ""}`} onClick={() => setGroepen(wissel(groepen, g.id))}>{g.label}</button>
      ))}</div>
      <label htmlFor="land">Ik woon</label>
      <select id="land" value={land} onChange={(e) => setLand(e.target.value)}>
        <option value="ES">in Spanje</option><option value="NL">in Nederland</option><option value="anders">ergens anders</option>
      </select>
      <label htmlFor="uur">Uurprijs in euro (tussen 20 en 120)</label>
      <input id="uur" type="number" min={20} max={120} step={1} value={uur} onChange={(e) => setUur(e.target.value)} />
      {uurCent > 0 && <p className="muted">
        Een les duurt {lesduur()} minuten en kost dan {euro(lesprijs(uurCent, lesduur()))}; jij krijgt daarvan {euro(Math.round(lesprijs(uurCent, lesduur()) * 0.8))}.
        Een kennismaking is 15 minuten en gratis.
      </p>}
      {fout && <div className="error">{fout}</div>}
      <button type="submit">Opslaan</button>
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
      <h1>{p.avatar} Hoi {p.voornaam}!</h1>
      {p.status === "aangemeld" && <div className="card">
        <b>Je aanmelding is binnen.</b>
        <p>We nemen contact met je op voor een kort gesprek en een proefles. Stuur ons alvast een kopie van je identiteitsbewijs
          en je bewijs van goed gedrag: in Nederland een VOG, in Spanje het Certificado de Delitos de Naturaleza Sexual
          (aan te vragen bij het Ministerio de Justicia). Zonder dat bewijs kun je alleen les geven aan ouders.</p>
      </div>}
      {p.status === "gepauzeerd" && <div className="error">Je profiel staat op pauze. {p.pauze_reden}</div>}
      {p.status === "afgewezen" && <div className="error">Je aanmelding is helaas niet goedgekeurd.</div>}
      {p.zichtbaar && <div className="ok">Je profiel is zichtbaar voor gezinnen{p.mag_kinderen ? "" : " (alleen voor lessen aan ouders)"}.
        {p.bewijs_geldig_tot && ` Je bewijs van goed gedrag is geldig tot ${new Date(p.bewijs_geldig_tot).toLocaleDateString("nl-NL")}.`}</div>}

      {!p.uitbetaling_klaar && <div className="card">
        <b>Uitbetalen instellen</b>
        <p>Gezinnen kunnen pas betaalde lessen bij je boeken als je je rekening hebt gekoppeld. Dat gaat via Stripe, onze betaalpartij;
          zij controleren je identiteit en je IBAN. Kennismakingen werken al wel.</p>
        <button disabled={bezig} onClick={koppel}>{p.stripe_gekoppeld ? "Verder met instellen" : "Rekening koppelen"}</button>
      </div>}
      {fout && <div className="error">{fout}</div>}

      {teSchrijven.length > 0 && <>
        <h2>✍️ Verslag schrijven</h2>
        <p className="muted">Pas na je verslag telt de les als gegeven en krijg je je geld.</p>
        {teSchrijven.map((l) => <Verslag key={l.id} les={l} klaar={laad} />)}
      </>}

      <h2>Komende lessen</h2>
      {komend.length === 0 && <p className="muted">Nog geen lessen gepland.</p>}
      {komend.map((l) => <LesRegel key={l.id} les={l} herlaad={laad} />)}

      <Tijden tijden={tijden} herlaad={laad} />

      {gegeven.length > 0 && <>
        <h2>Gegeven lessen</h2>
        {gegeven.slice(0, 20).map((l) => (
          <div key={l.id} className="card">
            <b>{l.leerling_voornaam}</b> <span className="muted">({groepLabel(l.leerling_groep)}) · {tijdTekst(l.start_at)}</span>
            <p className="muted" style={{ margin: ".25rem 0" }}>
              {l.prijs_cent > 0 ? `Jouw deel: ${euro(l.prijs_cent - l.commissie_cent)} · ${l.uitbetaald ? "uitbetaald" : "wordt uitbetaald"}` : "Gratis kennismaking"}
            </p>
          </div>
        ))}
      </>}

      <div className="card">
        <b>Je profiel</b>
        <p className="muted">{TALEN[p.talen[0]]}{p.talen.length > 1 ? " en meer" : ""} · {p.groepen.map(groepLabel).join(", ")} · {euro(p.uurprijs_cent)} per uur · {LAND[p.land]}</p>
        <button className="secondary" onClick={() => setBewerken(true)}>Profiel aanpassen</button>
      </div>
      <p className="muted">Spelregels: lessen alleen via het leslokaal van NestMundo. Wissel geen telefoonnummers, e-mail of sociale media uit
        met gezinnen. Ouders kunnen altijd stil meekijken; je ziet het als dat zo is. Een melding van een gezin zet je profiel meteen op pauze.</p>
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
        <span className="muted">{tijdTekst(l.start_at)} · {l.duur_min} min{l.soort === "kennismaking" ? " · kennismaking" : ""}</span>
      </div>
      {l.doel && <p className="muted" style={{ margin: ".25rem 0" }}>Doel: {l.doel}</p>}
      {l.leerling_groep !== "ouders" && <p className="muted" style={{ margin: ".25rem 0" }}>
        {l.ouder_kijkt_mee ? "👀 Een ouder kijkt mee." : l.ouder_in_buurt ? "Ouder is in de buurt." : "Wacht nog op bevestiging van een ouder."}</p>}
      <div className="row">
        <Link className={`btn ${open ? "" : "secondary"}`} to={`/les/${l.id}`}>Naar het leslokaal</Link>
        {!open && <button className="link" onClick={async () => {
          if (!confirm("Deze les annuleren? Het gezin krijgt alles terug.")) return;
          const { data, error } = await supabase.rpc("coach_annuleer_les", { p_les_id: l.id });
          if (error) { alert(errText(error)); return; }
          if (data) await verwerkGeld();
          herlaad();
        }}>Annuleren</button>}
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
      <label htmlFor={`v-${l.id}`}>Wat hebben jullie gedaan, wat ging goed, waar kan {l.leerling_voornaam} op oefenen?</label>
      <textarea id={`v-${l.id}`} maxLength={2000} value={tekst} onChange={(e) => setTekst(e.target.value)} />
      {l.leerling_groep !== "ouders" && <>
        <label>Huiswerk in de app (optioneel)</label>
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
      }}>Verslag versturen</button>
    </div>
  );
}

function Tijden({ tijden, herlaad }: { tijden: Tijd[]; herlaad: () => Promise<void> }) {
  const [dag, setDag] = useState("");
  const [uur, setUur] = useState("16:00");
  const [duur, setDuur] = useState(60);
  const [fout, setFout] = useState("");
  const vrij = tijden.filter((t) => new Date(t.start_at).getTime() > Date.now());
  return (
    <>
      <h2>Mijn vrije tijden</h2>
      <div className="card">
        <p className="muted">Zet tijden waarop gezinnen een les kunnen boeken. Een les duurt 60 minuten; in een blok van 15 of 30 minuten past alleen een kennismaking (15 minuten).
          Tijden zijn in de tijdzone van je toestel.</p>
        <div className="row">
          <input type="date" value={dag} onChange={(e) => setDag(e.target.value)} aria-label="Dag" />
          <input type="time" value={uur} step={900} onChange={(e) => setUur(e.target.value)} aria-label="Begintijd" />
          <select value={duur} onChange={(e) => setDuur(Number(e.target.value))} aria-label="Lengte" style={{ width: "auto" }}>
            {[15, 30, 45, 60, 90].map((d) => <option key={d} value={d}>{d} min</option>)}
          </select>
          <button disabled={!dag} onClick={async () => {
            setFout("");
            const { error } = await supabase.rpc("voeg_coachtijd_toe", { p_start: new Date(`${dag}T${uur}`).toISOString(), p_duur: duur });
            if (error) setFout(errText(error)); else herlaad();
          }}>Toevoegen</button>
        </div>
        {fout && <div className="error">{fout}</div>}
        {vrij.length === 0 ? <p className="muted">Nog geen tijden.</p> : <ul style={{ paddingLeft: "1.1rem" }}>
          {vrij.map((t) => <li key={t.id}>{tijdTekst(t.start_at)} · {t.duur_min} min {t.geboekt ? <b>· geboekt</b>
            : <button className="link" onClick={async () => {
              const { error } = await supabase.rpc("verwijder_coachtijd", { p_id: t.id });
              if (error) setFout(errText(error)); else herlaad();
            }}>weghalen</button>}</li>)}
        </ul>}
      </div>
    </>
  );
}
