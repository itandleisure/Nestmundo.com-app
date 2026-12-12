import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { fotoLinks, REDENEN } from "../../components/plekfoto/PlekFotos";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { ui, uiv, datumTaal } from "../../lib/taalpakket";

interface MijnFoto {
  id: string; plek_ref: string; bestand: string; status: "zichtbaar" | "verborgen" | "controle"; created_at: string;
  gezichten_vervaagd: number; redenen: string[]; mag_terugzetten: boolean;
}

const redenTekst = (id: string) => REDENEN.find((r) => r.id === id)?.tekst ?? id;

// Overzicht van de foto's die dit gezin op de kaart zette, met gemelde foto's bovenaan.
export default function MijnPlekFotos() {
  const { family } = useSession();
  const [fotos, setFotos] = useState<MijnFoto[]>([]);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");

  const laad = useCallback(async () => {
    if (!family) return;
    const { data, error } = await supabase.rpc("mijn_plek_fotos", { p_family_id: family.id });
    if (error) return setErr(errText(error));
    const lijst = ((data as MijnFoto[]) ?? []).sort((a, b) => (a.status === b.status ? 0 : a.status === "verborgen" ? -1 : 1));
    setFotos(lijst);
    setLinks(await fotoLinks(lijst.map((f) => f.bestand)));
  }, [family]);

  useEffect(() => { laad(); }, [laad]);

  async function terugzetten(f: MijnFoto) {
    if (!confirm(ui("ui.ouder.mijnplekfotos.weet_je_zeker_dat_er"))) return;
    const { error } = await supabase.rpc("zet_plek_foto_terug", { p_foto_id: f.id });
    if (error) setErr(errText(error));
    laad();
  }
  async function verwijder(f: MijnFoto) {
    if (!confirm(ui("ui.ouder.mijnplekfotos.deze_foto_verwijderen"))) return;
    const { data, error } = await supabase.rpc("verwijder_plek_foto", { p_foto_id: f.id });
    if (error) return setErr(errText(error));
    if (data) await supabase.storage.from("plek-fotos").remove([data as string]);
    laad();
  }

  return (
    <>
      <TopBar />
      <div className="wrap">
        <p><Link to="/">{ui("ui.ouder.mijnplekfotos.terug")}</Link></p>
        <h1>{ui("ui.ouder.mijnplekfotos.onze_foto_s_op_de")}</h1>
        {err && <div className="error">{err}</div>}
        {fotos.length === 0 && <p className="muted">{ui("ui.ouder.mijnplekfotos.je_hebt_nog_geen_foto")}</p>}
        {fotos.map((f) => (
          <div key={f.id} className="card plekfoto-mijn">
            {links[f.bestand] && <img src={links[f.bestand]} alt="" />}
            <div>
              {f.status === "verborgen" ? (
                <>
                  <p><strong>{ui("ui.ouder.mijnplekfotos.verborgen_na_een_melding")}</strong></p>
                  {f.redenen.length > 0 && <p className="muted">{uiv("ui.ouder.mijnplekfotos.reden_a", { a: f.redenen.map(redenTekst).join("; ") })}</p>}
                  <p className="muted">
                    {f.mag_terugzetten
                      ? ui("ui.ouder.mijnplekfotos.staat_er_toch_iemand_herkenbaar")
                      : ui("ui.ouder.mijnplekfotos.deze_foto_is_opnieuw_gemeld")}
                  </p>
                  <div className="row">
                    <button className="secondary" onClick={() => verwijder(f)}>{ui("ui.ouder.mijnplekfotos.verwijderen")}</button>
                    {f.mag_terugzetten && <button className="secondary" onClick={() => terugzetten(f)}>{ui("ui.ouder.mijnplekfotos.terugzetten")}</button>}
                  </div>
                </>
              ) : f.status === "controle" ? (
                <>
                  <p><strong>{ui("ui.ouder.mijnplekfotos.wacht_op_controle_door_nestmundo")}</strong></p>
                  <p className="muted">{ui("ui.ouder.mijnplekfotos.misschien_staat_er_nog_een")}</p>
                  <button className="secondary" onClick={() => verwijder(f)}>{ui("ui.ouder.mijnplekfotos.verwijderen")}</button>
                </>
              ) : (
                <>
                  <p>{ui("ui.ouder.mijnplekfotos.zichtbaar_voor_andere_gezinnen")}</p>
                  <p className="muted">{uiv("ui.ouder.mijnplekfotos.geplaatst_op_a", { a: new Date(f.created_at).toLocaleDateString(datumTaal()) })}{f.gezichten_vervaagd > 0 && ` · ${f.gezichten_vervaagd} smiley(s)`}</p>
                  <button className="secondary" onClick={() => verwijder(f)}>{ui("ui.ouder.mijnplekfotos.verwijderen")}</button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

// Melding op het startscherm als een eigen foto na een melding verborgen is.
export function GemeldeFotosMelding() {
  const { family, member } = useSession();
  const [aantal, setAantal] = useState(0);
  useEffect(() => {
    if (!family || !member || member.role === "child") return;
    supabase.rpc("mijn_plek_fotos", { p_family_id: family.id }).then(({ data }) =>
      setAantal(((data as MijnFoto[]) ?? []).filter((f) => f.status === "verborgen").length));
  }, [family, member]);
  if (!aantal) return null;
  return (
    <div className="plekfoto-let-op">
      <strong>{aantal === 1 ? ui("ui.ouder.mijnplekfotos.een_foto_van_jullie_is") : uiv("ui.ouder.mijnplekfotos.n_fotos_gemeld", { n: aantal })}</strong>
      <p>{ui("ui.ouder.mijnplekfotos.hij_staat_niet_meer_op")}{" "}<Link to="/plekfotos">{ui("ui.ouder.mijnplekfotos.bekijk_wat_er_aan_de")}</Link></p>
    </div>
  );
}
