import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { clearDevice, getDevice, setDevice } from "../../lib/device";
import TabletVastzetten from "../../components/Vastzetten";
import { OuderpincodeKaart, OuderpincodeKiezen } from "../../components/Kindermodus";
import { heeftOuderpincode, kindermodusMogelijk } from "../../lib/kindermodus";

interface Dev { id: string; name: string; last_used_at: string | null; revoked_at: string | null; created_at: string }

export default function Device({ embedded = false }: { embedded?: boolean }) {
  const { family } = useSession();
  const nav = useNavigate();
  const [name, setName] = useState("Tablet");
  const [list, setList] = useState<Dev[]>([]);
  const [err, setErr] = useState("");
  const current = getDevice();
  // In de Android-app kan de tablet in kindermodus; daarvoor eerst een ouderpincode (één keer per gezin).
  const app = kindermodusMogelijk();
  const [pinNodig, setPinNodig] = useState(false);
  useEffect(() => { if (app && family) heeftOuderpincode(family.id).then((h) => setPinNodig(!h)); }, [app, family?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function load() {
    if (!family) return;
    const { data } = await supabase.from("family_devices").select("id, name, last_used_at, revoked_at, created_at")
      .eq("family_id", family.id).is("revoked_at", null).order("created_at");
    setList((data as Dev[]) ?? []);
  }
  useEffect(() => { load(); }, [family?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function register() {
    setErr("");
    const { data, error } = await supabase.rpc("register_family_device", { p_family_id: family!.id, p_name: name });
    if (error) return setErr(errText(error));
    setDevice({ token: data as string, familyId: family!.id, name });
    // Wil het gezin de tablet vastzetten? Dan toont het kinderscherm eerst het stappenplan voor de ouder.
    nav(app ? "/kinderen?kindermodus=1" : family!.tablet_vastzetten ? "/kinderen?vastzetten=1" : "/kinderen", { replace: true });
    await supabase.auth.signOut();
  }

  async function revoke(id: string) {
    await supabase.from("family_devices").update({ revoked_at: new Date().toISOString() }).eq("id", id);
    load();
  }

  return (
    <>
      {!embedded && <TopBar />}
      <div className={embedded ? "" : "wrap"} style={{ maxWidth: 620 }}>
        <div className="card">
          <h1>Tablet voor de kinderen</h1>
          <p>Zet dit apparaat klaar zodat de kinderen zelf kunnen inloggen met hun plaatjescode. Jij wordt daarna
            uitgelogd op dit apparaat. Inloggen met een plaatjescode werkt alleen op apparaten die je hier toestaat.</p>
          {current ? <p className="ok">Dit apparaat is al ingesteld ({current.name}).</p> : <>
            <label htmlFor="dn">Naam van dit apparaat</label>
            <input id="dn" type="text" value={name} onChange={(e) => setName(e.target.value)} />
            {err && <div className="error">{err}</div>}
            {pinNodig ? <>
              <p style={{ marginTop: "1rem" }}>Kies eerst een <b>ouderpincode</b>. Daarmee zet je straks de kindermodus van deze tablet
                aan of uit. Eén pincode voor het hele gezin; vertel hem niet aan de kinderen.</p>
              <OuderpincodeKiezen familyId={family!.id} knop="Pincode opslaan en verder" onKlaar={() => setPinNodig(false)} />
            </> : <button style={{ marginTop: "1rem" }} onClick={register}>Dit apparaat instellen voor de kinderen</button>}
          </>}
          {current && <p><button className="link" onClick={() => { clearDevice(); nav(0); }}>Instelling op dit apparaat weghalen</button></p>}
        </div>
        <OuderpincodeKaart />
        {!app && <TabletVastzetten />}
        {list.length > 0 && <div className="card">
          <h2>Toegestane apparaten</h2>
          {list.map((d) => (
            <div className="row" key={d.id} style={{ justifyContent: "space-between" }}>
              <span>📱 {d.name} <span className="muted">{d.last_used_at ? `laatst gebruikt ${new Date(d.last_used_at).toLocaleDateString("nl-NL")}` : "nog niet gebruikt"}</span></span>
              <button className="link" onClick={() => revoke(d.id)}>Intrekken</button>
            </div>
          ))}
        </div>}
      </div>
    </>
  );
}
