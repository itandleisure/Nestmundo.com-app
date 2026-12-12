import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { VastzetStappen } from "../../components/Vastzetten";
import { KindermodusVraag, OudersKnop } from "../../components/Kindermodus";
import PictureCodeInput from "../../components/PictureCodeInput";
import { functionsUrl, publishableKey, supabase } from "../../lib/supabase";
import { getDevice } from "../../lib/device";
import { useSession } from "../../lib/session";
import Welkom from "../../huisstijl/Welkom";
import Nesto from "../../huisstijl/Nesto";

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
  const kindermodus = params.get("kindermodus") === "1";

  useEffect(() => {
    if (session && member?.role === "child") nav("/kind", { replace: true });
  }, [session, member, nav]);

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
        if (body.error === "locked") return setErr("Te vaak geprobeerd. Vraag papa of mama om hulp, of probeer het over een kwartier opnieuw.");
        if (body.error === "code") return setErr("Oeps, die code klopt niet. Probeer het nog eens!");
        return setErr("Inloggen lukt nu niet. Vraag papa of mama om hulp.");
      }
      if (session) await supabase.auth.signOut();
      const { error } = await supabase.auth.verifyOtp({ token_hash: body.token_hash, type: "magiclink" });
      if (error) throw error;
      nav("/kind", { replace: true });
    } catch {
      setErr("Inloggen lukt nu niet. Vraag papa of mama om hulp.");
    } finally {
      setBusy(false);
    }
  }

  if (!device) return (
    <div className="wrap" style={{ maxWidth: 520, textAlign: "center" }}>
      <div className="card" style={{ marginTop: "2rem" }}>
        <div className="big-emoji">📱</div>
        <h2>Dit apparaat is nog niet klaargezet</h2>
        <p>Vraag papa of mama om in te loggen en het apparaat klaar te zetten bij "Tablet voor de kinderen".</p>
        <Link className="btn" to="/inloggen">Inloggen als ouder</Link>
      </div>
    </div>
  );

  if (kindermodus) return (
    <div className="wrap" style={{ maxWidth: 620 }}>
      <KindermodusVraag onKlaar={() => setParams({}, { replace: true })} />
    </div>
  );

  if (vastzetten) return (
    <div className="wrap" style={{ maxWidth: 620 }}>
      <div className="card" style={{ marginTop: "1rem" }}>
        <h2>🔒 Nu de tablet vastzetten</h2>
        <p>De tablet is klaar voor de kinderen. Je hebt gekozen om hem vast te zetten op Nestmundo; zo doe je dat.</p>
        <VastzetStappen />
        <button style={{ marginTop: ".5rem" }} onClick={() => setParams({}, { replace: true })}>Klaar, naar de kinderen</button>
      </div>
    </div>
  );

  return (
    <div className="wrap" style={{ textAlign: "center" }}>
      {!kid ? <>
        <div style={{ textAlign: "left", marginTop: "1rem" }}><Welkom tekst="Wie ben jij?" sub="Tik op je naam." /></div>
        <div className="tiles" style={{ marginTop: "1rem" }}>
          {kids.map((k) => (
            <button key={k.id} className="tile" onClick={() => { setKid(k); setCode([]); setErr(""); }}>
              <span className="big-emoji">{k.avatar}</span>{k.display_name}
            </button>
          ))}
        </div>
        <p style={{ marginTop: "2rem" }}><Link to="/inloggen">Ouder? Hier inloggen</Link></p>
        <OudersKnop />
      </> : <>
        <div style={{ marginTop: "1rem" }}><Nesto size={110} /><span className="big-emoji" style={{ fontSize: "4rem" }}>{kid.avatar}</span></div>
        <h1>Hoi {kid.display_name}! Wat is jouw code?</h1>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <PictureCodeInput value={code} onChange={setCode} />
        </div>
        {err && <div className="error" style={{ maxWidth: 420, margin: ".75rem auto" }}>{err}</div>}
        <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
          <button className="secondary" onClick={() => setKid(null)}>Terug</button>
          <button className="terra" onClick={login} disabled={busy || code.length < 3}>Klaar! ✅</button>
        </div>
      </>}
    </div>
  );
}
