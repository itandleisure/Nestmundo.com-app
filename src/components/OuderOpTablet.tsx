// Ouder op de klaargezette kindertablet: tik op je naam en vul de ouderpincode in (geen e-mail en wachtwoord).
// TabletOuderWacht logt zo'n ouder vanzelf uit na 10 minuten niets doen en gaat terug naar het kinderscherm.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { functionsUrl, publishableKey, supabase } from "../lib/supabase";
import { getDevice } from "../lib/device";
import { useSession } from "../lib/session";
import { pinGeldig } from "../lib/kindermodus";
import { isTabletOuder, markeerTabletOuder, tabletOuderActief, tabletOuderVerlopen, wisTabletOuder } from "../lib/tabletOuder";
import { PinVeld } from "./Kindermodus";
import { ui, uiv } from "../lib/taalpakket";

interface Ouder { id: string; display_name: string; avatar: string }

export function OuderPincodeInloggen({ onTerug }: { onTerug: () => void }) {
  const device = getDevice();
  const nav = useNavigate();
  const { session } = useSession();
  const [ouders, setOuders] = useState<Ouder[] | null>(null);
  const [ouder, setOuder] = useState<Ouder | null>(null);
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);

  useEffect(() => {
    if (!device) return;
    supabase.rpc("device_parents", { p_device_token: device.token }).then(({ data }) => {
      const l = (data as Ouder[]) ?? [];
      setOuders(l);
      if (l.length === 1) setOuder(l[0]);
    });
  }, [device?.token]); // eslint-disable-line react-hooks/exhaustive-deps

  async function inloggen() {
    if (!device || !ouder) return;
    setErr(""); setBezig(true);
    try {
      const res = await fetch(`${functionsUrl}/ouder-pincode`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: publishableKey },
        body: JSON.stringify({ device_token: device.token, member_id: ouder.id, pin }),
      });
      const body = await res.json().catch(() => ({}));
      setPin("");
      if (!res.ok) {
        if (body.error === "locked") return setErr(ui("ui.lib.kindermodus.te_vaak_geprobeerd"));
        if (body.error === "nopin") return setErr(ui("ui.lib.kindermodus.geen_ouderpincode"));
        if (body.error === "pin") return setErr(ui("ui.lib.kindermodus.pincode_klopt_niet")
          + (body.attempts_left != null ? uiv("ui.lib.kindermodus.nog_n_keer", { n: body.attempts_left }) : ""));
        return setErr(ui("ui.comp.ouderoptablet.inloggen_lukt_niet"));
      }
      if (session) await supabase.auth.signOut();
      const { error } = await supabase.auth.verifyOtp({ token_hash: body.token_hash, type: "magiclink" });
      if (error) throw error;
      markeerTabletOuder();
      nav("/", { replace: true });
    } catch {
      setErr(ui("ui.comp.ouderoptablet.inloggen_lukt_niet"));
    } finally {
      setBezig(false);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 480, margin: "1.5rem auto", textAlign: "left" }}>
      <h2>🔒 {ui("ui.comp.ouderoptablet.kop")}</h2>
      {!ouder ? <>
        <p>{ui("ui.comp.ouderoptablet.wie_ben_jij")}</p>
        <div className="tiles">
          {(ouders ?? []).map((o) => (
            <button key={o.id} className="tile" onClick={() => { setOuder(o); setErr(""); }}>
              <span className="big-emoji">{o.avatar}</span>{o.display_name}
            </button>
          ))}
        </div>
      </> : <>
        <p><span className="big-emoji" style={{ fontSize: "2rem" }}>{ouder.avatar}</span> {ouder.display_name}</p>
        <PinVeld id="otpin" label={ui("ui.comp.kindermodus.ouderpincode")} waarde={pin} zet={setPin} />
        {err && <div className="error">{err}</div>}
        <p className="muted" style={{ marginTop: ".5rem" }}>{uiv("ui.comp.ouderoptablet.vanzelf_uitloggen", { n: 10 })}</p>
        <div className="row" style={{ gap: ".6rem", marginTop: ".8rem", flexWrap: "wrap" }}>
          <button disabled={bezig || !pinGeldig(pin)} onClick={inloggen}>{ui("ui.comp.kindermodus.verder")}</button>
          {ouders && ouders.length > 1 && <button className="link" onClick={() => { setOuder(null); setPin(""); setErr(""); }}>{ui("ui.comp.ouderoptablet.andere_ouder")}</button>}
        </div>
      </>}
      <p style={{ marginTop: "1rem" }}>
        <Link to="/inloggen">{ui("ui.comp.ouderoptablet.met_wachtwoord")}</Link>
        {" · "}
        <button className="link" onClick={onTerug}>{ui("ui.comp.kindermodus.terug")}</button>
      </p>
    </div>
  );
}

/** Logt een ouder die met de pincode op de kindertablet zit vanzelf uit na 10 minuten niets doen. */
export function TabletOuderWacht() {
  const { session } = useSession();
  const nav = useNavigate();
  useEffect(() => {
    if (!session) return;
    if (!isTabletOuder()) return;
    const actief = () => tabletOuderActief();
    const kijk = async () => {
      if (!tabletOuderVerlopen()) return;
      wisTabletOuder();
      await supabase.auth.signOut();
      nav("/kinderen", { replace: true });
    };
    kijk();
    window.addEventListener("pointerdown", actief);
    window.addEventListener("keydown", actief);
    document.addEventListener("visibilitychange", kijk);
    const t = window.setInterval(kijk, 30_000);
    return () => {
      window.removeEventListener("pointerdown", actief);
      window.removeEventListener("keydown", actief);
      document.removeEventListener("visibilitychange", kijk);
      window.clearInterval(t);
    };
  }, [session?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
