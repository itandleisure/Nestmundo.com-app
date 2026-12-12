import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { gastApi, type GastInfo } from "../lib/voorlezen";
import InspreekStudio from "./ouder/InspreekStudio";
import { ui, uiv } from "../lib/taalpakket";

// Inspreekpagina voor opa en oma met een link (zonder account). Ze zien alleen de boekjes en hun eigen opnames.
export default function GastInspreken() {
  const { token = "" } = useParams();
  const api = useMemo(() => gastApi(token), [token]);
  const [info, setInfo] = useState<GastInfo | null>(null);
  const [fout, setFout] = useState("");

  useEffect(() => {
    api.info().then(setInfo).catch((e) => setFout(e instanceof Error && e.message === "link"
      ? ui("ui.gastinspreken.deze_link_werkt_niet_meer")
      : ui("ui.gastinspreken.het_laden_lukte_niet_is")));
  }, [api]);

  return (
    <>
      <header className="top"><span className="brand"><img src="/logo-donker.svg" alt="Nestmundo" className="brand-logo" /></span></header>
      {fout ? <div className="wrap"><div className="card"><p style={{ margin: 0 }}>{fout}</p></div></div>
        : !info ? <div className="wrap"><p className="muted">{ui("ui.gastinspreken.even_laden")}</p></div>
        : <InspreekStudio api={api} ik={{ member_id: info.member_id, naam: info.naam, avatar: info.avatar }}
          boven={<>
            <p style={{ margin: 0 }}><Link to={`/opa/${token}`}>{ui("ui.gastinspreken.naar_de_kinderen")}</Link></p>
            <h1>{uiv("ui.gastinspreken.avatar_hoi_naam", { avatar: info.avatar, naam: info.naam })}</h1>
            <div className="card">
              <p style={{ marginTop: 0 }}><strong>{ui("ui.gastinspreken.lees_een_verhaaltje_voor_de")}</strong>{" "}{ui("ui.gastinspreken.zo_gaat_het")}</p>
              <ol style={{ paddingLeft: "1.2rem", lineHeight: 1.6 }}>
                <li>{ui("ui.gastinspreken.kies_hieronder_een_boekje")}</li>
                <li>{ui("ui.gastinspreken.druk_op")}{" "}<strong>{ui("ui.gastinspreken.opnemen")}</strong>{" "}{ui("ui.gastinspreken.en_lees_de_tekst_voor")}{" "}<strong>{ui("ui.gastinspreken.stop")}</strong>.</li>
                <li>{ui("ui.gastinspreken.luister_even_terug_als_je")}{" "}<strong>{ui("ui.gastinspreken.bewaren")}</strong>{ui("ui.gastinspreken.dan_ga_je_vanzelf_naar")}</li>
                <li>{ui("ui.gastinspreken.liever_op_je_eigen_manier")}{" "}<strong>{ui("ui.gastinspreken.op_mijn_eigen_manier")}</strong>{" "}{ui("ui.gastinspreken.en_pas_de_tekst_aan")}</li>
              </ol>
              <p className="muted" style={{ marginBottom: 0 }}>{ui("ui.gastinspreken.de_eerste_keer_vraagt_je")}{" "}<strong>{ui("ui.gastinspreken.toestaan")}</strong>{ui("ui.gastinspreken.je_hoeft_niet_alles_in")}</p>
            </div>
          </>} />}
    </>
  );
}
