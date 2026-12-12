import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useSession } from "../lib/session";
import { errText, supabase } from "../lib/supabase";
import { serverFunctie, uurTekst } from "../lib/coaches";
import { Melden } from "./ouder/CoachLessen";
import { verversInBeeld } from "../lib/verversen";
import { ui, uiv } from "../lib/taalpakket";

type Lokaal = {
  les_id: string; rol: "coach" | "leerling" | "kijker"; naam: string; andere_naam: string; start_at: string; eind_at: string;
  open: boolean; wacht_op_ouder: boolean; ouder_kijkt_mee: boolean; kamer_bestaat: boolean; url: string | null; error?: string;
};

// Leslokaal voor coach, leerling en meekijkende ouder. De video draait bij Whereby (Europees, geen opnames).
// Een ouder kan altijd meekijken (niet verplicht); een meekijkende ouder heeft geen microfoon of camera.
export default function Les() {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const kijken = params.get("kijken") === "1";
  const { member } = useSession();
  const kind = member?.role === "child";
  const [l, setL] = useState<Lokaal | null>(null);
  const [fout, setFout] = useState("");
  const [melden, setMelden] = useState(false);
  const [gemeld, setGemeld] = useState(false);

  const laad = useCallback(async () => {
    try {
      const r = await serverFunctie<Lokaal>("coach-leslokaal", { les_id: id, meekijken: kijken });
      setL(r); setFout(r.error ?? "");
    } catch (e) { setFout((e as Error).message); }
  }, [id, kijken]);

  useEffect(() => { laad(); }, [laad]);
  // Zolang we nog niet binnen zijn: elke 15 seconden kijken (de coach ziet ook of er een ouder meekijkt).
  useEffect(() => {
    if (l?.url && l.rol !== "coach") return;
    return verversInBeeld(laad, 15_000);
  }, [l?.url, l?.rol, laad]);

  const terug = l?.rol === "coach" ? "/coach" : kind ? "/kind" : "/taalcoaches/lessen";
  const src = l?.url ? `${l.url}${l.url.includes("?") ? "&" : "?"}minimal&displayName=${encodeURIComponent(l.naam)}${kind ? "&chat=off" : ""}` : null;

  return (
    <div className={`wrap leslokaal ${kind ? "kid" : ""}`} style={{ maxWidth: src ? 1100 : undefined }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <Link to={terug}>{ui("ui.les.terug")}</Link>
        {l && <span className="muted">{uiv("ui.les.les_met_andere_naam_b", { andere_naam: l.andere_naam, b: uurTekst(l.start_at), c: uurTekst(l.eind_at) })}</span>}
      </div>
      {fout && <div className="error">{fout}</div>}
      {!l && !fout && <p className="muted">{ui("ui.les.even_laden")}</p>}
      {l?.rol === "coach" && l.ouder_kijkt_mee && <div className="ok">{ui("ui.les.een_ouder_kijkt_mee")}</div>}
      {l?.rol === "kijker" && kijken && <div className="ok">{ui("ui.les.je_kijkt_mee_je_microfoon")}</div>}
      {l && !l.open && <div className="card" style={{ textAlign: "center" }}>
        <div className="big-emoji">⏰</div>
        <p>{new Date(l.start_at).getTime() > Date.now()
          ? uiv("ui.les.het_leslokaal_gaat_10_minuten", { a: uurTekst(new Date(new Date(l.start_at).getTime() - 600_000).toISOString()) })
          : ui("ui.les.deze_les_is_voorbij")}</p>
      </div>}
      {l?.open && l.wacht_op_ouder && <div className="card" style={{ textAlign: "center" }}>
        <div className="big-emoji">👨‍👩‍👧</div>
        <p style={{ fontSize: "1.3rem" }}>{ui("ui.les.vraag_papa_of_mama_om")}{" "}<b>{ui("ui.les.mee_te_kijken")}</b>.</p>
        <p className="muted">{ui("ui.les.zodra_papa_of_mama_meekijkt")}</p>
      </div>}
      {l?.open && l.rol === "kijker" && !kijken && <div className="card">
        <p>{ui("ui.les.je_bent_ouder_van_de")}</p>
        <Link className="btn terra" to={`/les/${id}?kijken=1`}>{ui("ui.les.meekijken")}</Link>
      </div>}
      {src && <iframe className="les-video" src={src} title={ui("ui.les.leslokaal")}
        allow={l?.rol === "kijker" ? "autoplay; fullscreen; speaker" : "camera; microphone; fullscreen; speaker; display-capture; autoplay"} />}
      {l && l.rol !== "coach" && !gemeld && <p style={{ textAlign: "center" }}>
        <button className="secondary" onClick={async () => {
          if (!kind) { setMelden(!melden); return; }
          // Kinderen: één tik, geen tekst nodig.
          const { error } = await supabase.rpc("meld_coach", { p_les_id: id, p_reden: "voelde_niet_goed", p_toelichting: null });
          if (error) setFout(errText(error)); else setGemeld(true);
        }}>{kind ? ui("ui.les.dit_voelt_niet_goed") : "🚩 Melden"}</button>
      </p>}
      {melden && <Melden lesId={id} klaar={() => { setMelden(false); setGemeld(true); }} />}
      {gemeld && <div className="ok">{kind ? ui("ui.les.goed_dat_je_het_zegt") : ui("ui.les.gemeld_de_coach_is_gepauzeerd")}</div>}
    </div>
  );
}
