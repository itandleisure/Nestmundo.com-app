import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { VastzetStappen } from "../../components/Vastzetten";
import { KindermodusVraag, OudersKnop } from "../../components/Kindermodus";
import { OuderPincodeInloggen } from "../../components/OuderOpTablet";
import { instellenBezig, kindermodusMogelijk } from "../../lib/kindermodus";
import { updateKlaar, zetUpdateErop } from "../../lib/appUpdate";
import PictureCodeInput from "../../components/PictureCodeInput";
import { functionsUrl, publishableKey, supabase } from "../../lib/supabase";
import { getDevice } from "../../lib/device";
import { useSession } from "../../lib/session";
import Welkom from "../../huisstijl/Welkom";
import { dagMaatje } from "../../huisstijl/Maatje";
import Nesto from "../../huisstijl/Nesto";
import { ui, uiv } from "../../lib/taalpakket";

interface Kid { id: string; display_name: string; avatar: string; family_name: string }

export default function KidPicker() {
  const device = getDevice();
  const nav = useNavigate();
  const { session, member } = useSession();
  const [kids, setKids] = useState<Kid[]>([]);
  const [kid, setKid] = useState<Kid | null>(null);
  const [code, setCode] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  // Net klaargezet door een ouder die de tablet wil vastzetten: eerst het stappenplan tonen.
  const [params, setParams] = useSearchParams();
  const vastzetten = params.get("vastzetten") === "1";
  // Net klaargezet in de Android-app: eerst de vraag of Nestmundo het startscherm (kindermodus) wordt.
  // Ook als Android Nestmundo tijdens het instellen herstartte: dan gaat het instellen gewoon verder.
  const kindermodus = params.get("kindermodus") === "1" || (instellenBezig() && kindermodusMogelijk());
  // Ouder op deze tablet: inloggen met de ouderpincode.
  const [ouder, setOuder] = useState(false);

  useEffect(() => {
    if (session && member?.role === "child") nav("/kind", { replace: true });
  }, [session, member, nav]);

  // Rustig moment op de kindertablet ("Wie ben jij?", niemand bezig): een opgehaalde update nu aanzetten.
  const rustig = !kid && !ouder && !kindermodus && !vastzetten;
  useEffect(() => {
    if (!rustig) return;
    const kijk = () => { if (updateKlaar()) void zetUpdateErop(); };
    kijk();
    const t = window.setInterval(kijk, 30_000);
    return () => window.clearInterval(t);
  }, [rustig]);

  useEffect(() => {
    if (!device) return;
    supabase.rpc("device_children", { p_device_token: device.token }).then(({ data }) => setKids((data as Kid[]) ?? []));
  }, [device?.token]); // eslint-disable-line react-hooks/exhaustive-deps

  async function login() {
    if (!device || !kid) return;
    setErr(""); setBusy(true);
    try {
      const res = await fetch(`${functionsUrl}/child-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: publishableKey },
        body: JSON.stringify({ device_token: device.token, member_id: kid.id, code: code.join("-") }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCode([]);
        if (body.error === "locked") return setErr(ui("ui.kind.kidpicker.te_vaak_geprobeerd"));
        if (body.error === "code") return setErr(ui("ui.kind.kidpicker.code_klopt_niet"));
        return setErr(ui("ui.kind.kidpicker.inloggen_lukt_nu_niet"));
      }
      if (session) await supabase.auth.signOut();
      const { error } = await supabase.auth.verifyOtp({ token_hash: body.token_hash, type: "magiclink" });
      if (error) throw error;
      nav("/kind", { replace: true });
    } catch {
      setErr(ui("ui.kind.kidpicker.inloggen_lukt_nu_niet"));
    } finally {
      setBusy(false);
    }
  }

  if (!device) return (
    <div className="wrap" style={{ maxWidth: 520, textAlign: "center" }}>
      <div className="card" style={{ marginTop: "2rem" }}>
        <div className="big-emoji">📱</div>
        <h2>{ui("ui.kind.kidpicker.apparaat_nog_niet_klaargezet")}</h2>
        <p>{uiv("ui.kind.kidpicker.vraag_papa_of_mama_klaarzetten", { menu: ui("ui.ouder.device.tablet_voor_de_kinderen") })}</p>
        <Link className="btn" to="/inloggen">{ui("ui.kind.kidpicker.inloggen_als_ouder")}</Link>
      </div>
    </div>
  );

  if (kindermodus) return (
    <div className="wrap" style={{ maxWidth: 620 }}>
      <KindermodusVraag onKlaar={() => { setParams({}, { replace: true }); nav("/kinderen", { replace: true }); }} />
    </div>
  );

  if (vastzetten) return (
    <div className="wrap" style={{ maxWidth: 620 }}>
      <div className="card" style={{ marginTop: "1rem" }}>
        <h2>{ui("ui.kind.kidpicker.nu_de_tablet_vastzetten")}</h2>
        <p>{ui("ui.kind.kidpicker.tablet_is_klaar")}</p>
        <VastzetStappen />
        <button style={{ marginTop: ".5rem" }} onClick={() => setParams({}, { replace: true })}>{ui("ui.kind.kidpicker.klaar_naar_de_kinderen")}</button>
      </div>
    </div>
  );

  if (ouder) return (
    <div className="wrap" style={{ textAlign: "center" }}>
      <OuderPincodeInloggen onTerug={() => setOuder(false)} />
    </div>
  );

  return (
    <div className="wrap" style={{ textAlign: "center" }}>
      {!kid ? <>
        <div style={{ textAlign: "left", marginTop: "1rem" }}><Welkom maatje={dagMaatje(2)} tekst={ui("ui.kind.kidpicker.wie_ben_jij")} sub={ui("ui.kind.kidpicker.tik_op_je_naam")} /></div>
        <div className="tiles" style={{ marginTop: "1rem" }}>
          {kids.map((k) => (
            <button key={k.id} className="tile" onClick={() => { setKid(k); setCode([]); setErr(""); }}>
              <span className="big-emoji">{k.avatar}</span>{k.display_name}
            </button>
          ))}
        </div>
        <p style={{ marginTop: "2rem" }}><button className="link" onClick={() => setOuder(true)}>{ui("ui.kind.kidpicker.ouder_hier_inloggen")}</button></p>
        <OudersKnop />
      </> : <>
        <div style={{ marginTop: "1rem" }}><Nesto size={110} /><span className="big-emoji" style={{ fontSize: "4rem" }}>{kid.avatar}</span></div>
        <h1>{uiv("ui.kind.kidpicker.hoi_naam_wat_is_jouw_code", { naam: kid.display_name })}</h1>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <PictureCodeInput value={code} onChange={setCode} />
        </div>
        {err && <div className="error" style={{ maxWidth: 420, margin: ".75rem auto" }}>{err}</div>}
        <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
          <button className="secondary" onClick={() => setKid(null)}>{ui("ui.kind.kidpicker.terug")}</button>
          <button className="terra" onClick={login} disabled={busy || code.length < 3}>{ui("ui.kind.kidpicker.klaar")}</button>
        </div>
      </>}
    </div>
  );
}
