import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { clearDevice, getDevice, setDevice } from "../../lib/device";
import TabletVastzetten from "../../components/Vastzetten";
import { OuderpincodeKaart, OuderpincodeKiezen } from "../../components/Kindermodus";
import { heeftOuderpincode, kindermodusMogelijk, verversOuderpincodeKopie } from "../../lib/kindermodus";
import { ui, uiv, datumTaal } from "../../lib/taalpakket";

interface Dev { id: string; name: string; last_used_at: string | null; revoked_at: string | null; created_at: string }

export default function Device({ embedded = false }: { embedded?: boolean }) {
  const { family } = useSession();
  const nav = useNavigate();
  const [name, setName] = useState("Tablet");
  const [list, setList] = useState<Dev[]>([]);
  const [err, setErr] = useState("");
  const current = getDevice();
  // Eerst een ouderpincode (één keer per gezin): daarmee geeft een ouder op de tablet extra minuten, ook zonder internet,
  // en in de Android-app zet je er de kindermodus mee aan of uit (een keuze, geen moet).
  const app = kindermodusMogelijk();
  const [pinNodig, setPinNodig] = useState(false);
  useEffect(() => { if (family) heeftOuderpincode(family.id).then((h) => setPinNodig(!h)); }, [family?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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
    // Meteen de versleutelde ouderpincode op de tablet zetten: dan werken extra minuten ook zonder internet.
    await verversOuderpincodeKopie(data as string);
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
          <h1>{ui("ui.ouder.device.tablet_voor_de_kinderen")}</h1>
          <p>{ui("ui.ouder.device.zet_dit_apparaat_klaar_zodat")}</p>
          {current ? <p className="ok">{uiv("ui.ouder.device.dit_apparaat_is_al_ingesteld", { name: current.name })}</p> : <>
            <label htmlFor="dn">{ui("ui.ouder.device.naam_van_dit_apparaat")}</label>
            <input id="dn" type="text" value={name} onChange={(e) => setName(e.target.value)} />
            {err && <div className="error">{err}</div>}
            {pinNodig ? <>
              <p style={{ marginTop: "1rem" }}>{ui("ui.ouder.device.kies_eerst_een")} <b>{ui("ui.ouder.device.ouderpincode")}</b>{ui("ui.ouder.device.daarmee_zet_je_de_kindermodus")}</p>
              <OuderpincodeKiezen familyId={family!.id} knop={ui("ui.ouder.device.pincode_opslaan_en_verder")} onKlaar={() => setPinNodig(false)} />
            </> : <button style={{ marginTop: "1rem" }} onClick={register}>{ui("ui.ouder.device.dit_apparaat_instellen_voor_de")}</button>}
          </>}
          {current && <p><button className="link" onClick={() => { clearDevice(); nav(0); }}>{ui("ui.ouder.device.instelling_op_dit_apparaat_weghalen")}</button></p>}
        </div>
        <OuderpincodeKaart />
        {!app && <TabletVastzetten />}
        {list.length > 0 && <div className="card">
          <h2>{ui("ui.ouder.device.toegestane_apparaten")}</h2>
          {list.map((d) => (
            <div className="row" key={d.id} style={{ justifyContent: "space-between" }}>
              <span>📱 {d.name} <span className="muted">{d.last_used_at ? uiv("ui.ouder.device.laatst_gebruikt_a", { a: new Date(d.last_used_at).toLocaleDateString(datumTaal()) }) : ui("ui.ouder.device.nog_niet_gebruikt")}</span></span>
              <button className="link" onClick={() => revoke(d.id)}>{ui("ui.ouder.device.intrekken")}</button>
            </div>
          ))}
        </div>}
      </div>
    </>
  );
}
