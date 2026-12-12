// Uitnodiging als gratis speelvriendje (/speelvriend/<link>).
// Een gezin stuurt deze link naar de ouders van een vriendje. Die maken een gratis account en een kind aan; hun kind kan
// daarna Samen spelen: onbeperkt met kinderen van gezinnen met een abonnement, 3 potjes per dag met andere gratis kinderen.
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useSession } from "../lib/session";
import { errText, isParent, supabase, type Member } from "../lib/supabase";
import ChildForm from "../components/ChildForm";
import { bijnaamIcoon, bijnaamTekst, SAMEN_INFO, type Bijnaam } from "../lib/samen";
import { ui, uiv } from "../lib/taalpakket";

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

  if (loading || info === undefined) return <div className="wrap"><p className="muted">{ui("ui.speelvriend.even_laden")}</p></div>;

  const kop = <div style={{ textAlign: "center", margin: "1.5rem 0 1rem" }}>
    <img src="/logo.svg" alt="Nestmundo" className="login-logo" />
  </div>;

  if (klaar) return <div className="wrap" style={{ maxWidth: 520 }}>{kop}
    <div className="card">
      <h1>{ui("ui.speelvriend.gelukt")}</h1>
      <p>{uiv("ui.speelvriend.jullie_kind_en_het_kind", { a: info?.gezin ?? ui("ui.speelvriend.het_andere_gezin") })}</p>
      <p><b>{ui("ui.speelvriend.nog_een_ding")}</b>{" "}{ui("ui.speelvriend.zet_de_tablet_of_telefoon")}{" "}<b>{ui("ui.speelvriend.samen_spelen")}</b>.</p>
      <div className="row">
        <Link className="btn" to="/tablet">{ui("ui.speelvriend.tablet_klaarzetten")}</Link>
        <Link className="btn secondary" to="/">{ui("ui.speelvriend.naar_de_app")}</Link>
      </div>
    </div>
  </div>;

  if (!info) return <div className="wrap" style={{ maxWidth: 520 }}>{kop}
    <div className="card"><h1>{ui("ui.speelvriend.deze_link_werkt_niet_meer")}</h1>
      <p>{ui("ui.speelvriend.de_uitnodiging_is_al_gebruikt")}</p>
      <Link to="/">{ui("ui.speelvriend.naar_de_app")}</Link></div>
  </div>;

  const uitleg = <div className="card">
    <h1>{uiv("ui.speelvriend.a_samen_spelen_met_gezin", { a: bijnaamIcoon(info), gezin: info.gezin })}</h1>
    <p>{ui("ui.speelvriend.het_kind_van")}{" "}<b>{info.gezin}</b>{" "}{ui("ui.speelvriend.speelnaam")}{" "}<b>{bijnaamTekst(info)}</b>{uiv("ui.speelvriend.wil_online_spelletjes_met_jullie", { a: Object.values(SAMEN_INFO).map((s) => s.naam).join(", ") })}</p>
    <ul>
      {info.betaalt === false
        ? <li><b>{ui("ui.speelvriend.gratis")}</b>{ui("ui.speelvriend.de_kinderen_kunnen_elke_dag")}</li>
        : <li><b>{ui("ui.speelvriend.gratis")}</b>{" "}{uiv("ui.speelvriend.voor_jullie_gezin_heeft_een", { gezin: info.gezin })}</li>}
      <li><b>{ui("ui.speelvriend.veilig")}</b>{ui("ui.speelvriend.geen_chat_alleen_vaste_plaatjes")}</li>
      <li>{ui("ui.speelvriend.jullie_kind_kan_alleen_spelen")}</li>
    </ul>
  </div>;

  // Nog niet ingelogd: eerst een account (alleen e-mail en wachtwoord; nodig zodat een ouder toestemming geeft).
  if (!session) return <div className="wrap" style={{ maxWidth: 520 }}>{kop}{uitleg}
    <div className="card">
      <p>{ui("ui.speelvriend.om_je_kind_te_laten")}</p>
      <div className="row">
        <Link className="btn terra" to="/inloggen" state={{ from: `/speelvriend/${token}`, mode: "nieuw" }}>{ui("ui.speelvriend.gratis_account_maken")}</Link>
        <Link className="btn secondary" to="/inloggen" state={{ from: `/speelvriend/${token}` }}>{ui("ui.speelvriend.ik_heb_al_een_account")}</Link>
      </div>
    </div>
  </div>;

  if (member && !isParent(member.role)) return <div className="wrap" style={{ maxWidth: 520 }}>{kop}{uitleg}
    <div className="card"><p>{ui("ui.speelvriend.alleen_een_ouder_kan_deze")}</p></div>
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
    if (error) return setErr(/eigen_gezin/.test(error.message) ? ui("ui.speelvriend.dit_is_een_uitnodiging_van") : errText(error));
    setKlaar(true);
  }

  return <div className="wrap" style={{ maxWidth: 520 }}>{kop}{uitleg}
    {!member && <div className="card">
      <h2>{ui("ui.speelvriend.stap_1_jullie_gezin")}</h2>
      <label htmlFor="gn">{ui("ui.speelvriend.naam_van_jullie_gezin")}</label>
      <input id="gn" placeholder={ui("ui.speelvriend.bijv_familie_jansen")} value={gezinNaam} maxLength={80} onChange={(e) => setGezinNaam(e.target.value)} />
      <label htmlFor="on">{ui("ui.speelvriend.jouw_naam")}</label>
      <input id="on" placeholder={ui("ui.speelvriend.bijv_eva")} value={ouderNaam} maxLength={40} onChange={(e) => setOuderNaam(e.target.value)} />
      <p className="muted">{uiv("ui.speelvriend.gezin_ziet_jullie_gezinsnaam_zodat", { gezin: info.gezin })}</p>
      <button onClick={maakGezin} disabled={!gezinNaam.trim()}>{ui("ui.speelvriend.verder")}</button>
    </div>}
    {member && family && <div className="card">
      <h2>{kinderen && kinderen.length > 0 && !nieuwKind ? ui("ui.speelvriend.welk_kind_speelt_mee") : ui("ui.speelvriend.stap_2_je_kind")}</h2>
      {kinderen && kinderen.length > 0 && !nieuwKind && <>
        <div className="grid">
          {kinderen.map((k) => <button key={k.id} className="secondary" onClick={() => aannemen(k.id)}>{k.avatar} {k.display_name}</button>)}
        </div>
        <button className="link" style={{ marginTop: ".8rem" }} onClick={() => setNieuwKind(true)}>{ui("ui.speelvriend.ander_kind_toevoegen")}</button>
      </>}
      {nieuwKind && <>
        <p className="muted">{ui("ui.speelvriend.je_kind_logt_straks_op")}</p>
        <ChildForm familyId={family.id} onDone={async () => {
          await laadKinderen();
          setNieuwKind(false);
        }} />
      </>}
    </div>}
    {err && <div className="error">{err}</div>}
    <p className="muted" style={{ textAlign: "center" }}><button className="link" onClick={() => nav("/")}>{ui("ui.speelvriend.niet_nu")}</button></p>
  </div>;
}
