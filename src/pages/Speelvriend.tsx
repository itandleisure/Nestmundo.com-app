// Uitnodiging als gratis speelvriendje (/speelvriend/<link>).
// Een gezin stuurt deze link naar de ouders van een vriendje. Die maken een gratis account en een kind aan; hun kind kan
// daarna Samen spelen: onbeperkt met kinderen van gezinnen met een abonnement, 3 potjes per dag met andere gratis kinderen.
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useSession } from "../lib/session";
import { errText, isParent, supabase, type Member } from "../lib/supabase";
import ChildForm from "../components/ChildForm";
import { bijnaamIcoon, bijnaamTekst, SAMEN_INFO, type Bijnaam } from "../lib/samen";

type Info = (Bijnaam & { gezin: string; betaalt?: boolean }) | null;

export default function Speelvriend() {
  const { token = "" } = useParams();
  const { session, member, family, loading, reload } = useSession();
  const nav = useNavigate();
  const [info, setInfo] = useState<Info | undefined>(undefined);
  const [kinderen, setKinderen] = useState<Member[] | null>(null);
  const [gezinNaam, setGezinNaam] = useState("");
  const [ouderNaam, setOuderNaam] = useState("");
  const [nieuwKind, setNieuwKind] = useState(false);
  const [err, setErr] = useState("");
  const [klaar, setKlaar] = useState(false);

  useEffect(() => {
    supabase.rpc("speelvriend_info", { p_token: token }).then(({ data }) => setInfo((data as Info) ?? null));
  }, [token]);

  const laadKinderen = useCallback(async () => {
    if (!family) return;
    const { data } = await supabase.from("family_members").select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at")
      .eq("family_id", family.id).eq("role", "child").order("created_at");
    const lijst = (data as Member[]) ?? [];
    setKinderen(lijst);
    setNieuwKind(lijst.length === 0);
  }, [family]);
  useEffect(() => { laadKinderen(); }, [laadKinderen]);

  if (loading || info === undefined) return <div className="wrap"><p className="muted">Even laden…</p></div>;

  const kop = <div style={{ textAlign: "center", margin: "1.5rem 0 1rem" }}>
    <img src="/logo.svg" alt="Nestmundo" className="login-logo" />
  </div>;

  if (klaar) return <div className="wrap" style={{ maxWidth: 520 }}>{kop}
    <div className="card">
      <h1>🎉 Gelukt!</h1>
      <p>Jullie kind en het kind van {info?.gezin ?? "het andere gezin"} kunnen nu samen spelen.</p>
      <p><b>Nog één ding:</b> zet de tablet of telefoon klaar waarop je kind speelt. Daarna logt je kind in met de plaatjescode en kiest
        het <b>Samen spelen</b>.</p>
      <div className="row">
        <Link className="btn" to="/tablet">Tablet klaarzetten</Link>
        <Link className="btn secondary" to="/">Naar de app</Link>
      </div>
    </div>
  </div>;

  if (!info) return <div className="wrap" style={{ maxWidth: 520 }}>{kop}
    <div className="card"><h1>Deze link werkt niet meer</h1>
      <p>De uitnodiging is al gebruikt of verlopen (een link werkt 30 dagen). Vraag de andere ouder om een nieuwe link.</p>
      <Link to="/">Naar de app</Link></div>
  </div>;

  const uitleg = <div className="card">
    <h1>{bijnaamIcoon(info)} Samen spelen met {info.gezin}</h1>
    <p>Het kind van <b>{info.gezin}</b> (speelnaam <b>{bijnaamTekst(info)}</b>) wil online spelletjes met jullie kind spelen in Nestmundo:
      {" "}{Object.values(SAMEN_INFO).map((s) => s.naam).join(", ")} en nog veel meer. Ook als jullie ver van elkaar wonen.</p>
    <ul>
      {info.betaalt === false
        ? <li><b>Gratis</b>: de kinderen kunnen elke dag 3 potjes samen spelen. Met een abonnement onbeperkt.</li>
        : <li><b>Gratis</b> voor jullie: {info.gezin} heeft een abonnement.</li>}
      <li><b>Veilig</b>: geen chat, alleen vaste plaatjes na een potje. Andere kinderen zien alleen een speelnaam, nooit de echte naam.</li>
      <li>Jullie kind kan alleen spelen met kinderen die jullie zelf goedkeuren.</li>
    </ul>
  </div>;

  // Nog niet ingelogd: eerst een account (alleen e-mail en wachtwoord; nodig zodat een ouder toestemming geeft).
  if (!session) return <div className="wrap" style={{ maxWidth: 520 }}>{kop}{uitleg}
    <div className="card">
      <p>Om je kind te laten meespelen, maak je eerst een gratis account als ouder. Heb je al een account, log dan in.</p>
      <div className="row">
        <Link className="btn terra" to="/inloggen" state={{ from: `/speelvriend/${token}`, mode: "nieuw" }}>Gratis account maken</Link>
        <Link className="btn secondary" to="/inloggen" state={{ from: `/speelvriend/${token}` }}>Ik heb al een account</Link>
      </div>
    </div>
  </div>;

  if (member && !isParent(member.role)) return <div className="wrap" style={{ maxWidth: 520 }}>{kop}{uitleg}
    <div className="card"><p>Alleen een ouder kan deze uitnodiging aannemen. Open de link op de telefoon van papa of mama.</p></div>
  </div>;

  async function maakGezin() {
    setErr("");
    const { error } = await supabase.rpc("speelvriend_gezin", { p_token: token, p_gezin_naam: gezinNaam, p_ouder_naam: ouderNaam, p_taal: "nl" });
    if (error) return setErr(errText(error));
    await reload();
  }

  async function aannemen(kind: string) {
    setErr("");
    const { error } = await supabase.rpc("speelvriend_aannemen", { p_token: token, p_kind: kind });
    if (error) return setErr(/eigen_gezin/.test(error.message) ? "Dit is een uitnodiging van je eigen gezin." : errText(error));
    setKlaar(true);
  }

  return <div className="wrap" style={{ maxWidth: 520 }}>{kop}{uitleg}
    {!member && <div className="card">
      <h2>Stap 1: jullie gezin</h2>
      <label htmlFor="gn">Naam van jullie gezin</label>
      <input id="gn" placeholder="Bijv. Familie Jansen" value={gezinNaam} maxLength={80} onChange={(e) => setGezinNaam(e.target.value)} />
      <label htmlFor="on">Jouw naam</label>
      <input id="on" placeholder="Bijv. Eva" value={ouderNaam} maxLength={40} onChange={(e) => setOuderNaam(e.target.value)} />
      <p className="muted">{info.gezin} ziet jullie gezinsnaam, zodat ze weten wie er meespeelt. Kinderen zien hem niet.</p>
      <button onClick={maakGezin} disabled={!gezinNaam.trim()}>Verder</button>
    </div>}
    {member && family && <div className="card">
      <h2>{kinderen && kinderen.length > 0 && !nieuwKind ? "Welk kind speelt mee?" : "Stap 2: je kind"}</h2>
      {kinderen && kinderen.length > 0 && !nieuwKind && <>
        <div className="grid">
          {kinderen.map((k) => <button key={k.id} className="secondary" onClick={() => aannemen(k.id)}>{k.avatar} {k.display_name}</button>)}
        </div>
        <button className="link" style={{ marginTop: ".8rem" }} onClick={() => setNieuwKind(true)}>Ander kind toevoegen</button>
      </>}
      {nieuwKind && <>
        <p className="muted">Je kind logt straks op de tablet in met een plaatjescode in plaats van een wachtwoord.</p>
        <ChildForm familyId={family.id} onDone={async () => {
          await laadKinderen();
          setNieuwKind(false);
        }} />
      </>}
    </div>}
    {err && <div className="error">{err}</div>}
    <p className="muted" style={{ textAlign: "center" }}><button className="link" onClick={() => nav("/")}>Niet nu</button></p>
  </div>;
}
