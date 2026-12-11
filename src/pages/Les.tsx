import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useSession } from "../lib/session";
import { errText, supabase } from "../lib/supabase";
import { serverFunctie, uurTekst } from "../lib/coaches";
import { Melden } from "./ouder/CoachLessen";
import { verversInBeeld } from "../lib/verversen";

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
        <Link to={terug}>← Terug</Link>
        {l && <span className="muted">Les met {l.andere_naam} · {uurTekst(l.start_at)} - {uurTekst(l.eind_at)}</span>}
      </div>
      {fout && <div className="error">{fout}</div>}
      {!l && !fout && <p className="muted">Even laden…</p>}
      {l?.rol === "coach" && l.ouder_kijkt_mee && <div className="ok">👀 Een ouder kijkt mee.</div>}
      {l?.rol === "kijker" && kijken && <div className="ok">👀 Je kijkt mee. Je microfoon en camera staan uit; niemand hoort of ziet je.</div>}
      {l && !l.open && <div className="card" style={{ textAlign: "center" }}>
        <div className="big-emoji">⏰</div>
        <p>{new Date(l.start_at).getTime() > Date.now()
          ? `Het leslokaal gaat 10 minuten voor de les open (om ${uurTekst(new Date(new Date(l.start_at).getTime() - 600_000).toISOString())}).`
          : "Deze les is voorbij."}</p>
      </div>}
      {l?.open && l.wacht_op_ouder && <div className="card" style={{ textAlign: "center" }}>
        <div className="big-emoji">👨‍👩‍👧</div>
        <p style={{ fontSize: "1.3rem" }}>Vraag papa of mama om op hun eigen telefoon <b>mee te kijken</b>.</p>
        <p className="muted">Zodra papa of mama meekijkt, kun je de les in.</p>
      </div>}
      {l?.open && l.rol === "kijker" && !kijken && <div className="card">
        <p>Je bent ouder van de leerling. Kijk mee zonder dat je gehoord of gezien wordt.</p>
        <Link className="btn terra" to={`/les/${id}?kijken=1`}>👀 Meekijken</Link>
      </div>}
      {src && <iframe className="les-video" src={src} title="Leslokaal"
        allow={l?.rol === "kijker" ? "autoplay; fullscreen; speaker" : "camera; microphone; fullscreen; speaker; display-capture; autoplay"} />}
      {l && l.rol !== "coach" && !gemeld && <p style={{ textAlign: "center" }}>
        <button className="secondary" onClick={async () => {
          if (!kind) { setMelden(!melden); return; }
          // Kinderen: één tik, geen tekst nodig.
          const { error } = await supabase.rpc("meld_coach", { p_les_id: id, p_reden: "voelde_niet_goed", p_toelichting: null });
          if (error) setFout(errText(error)); else setGemeld(true);
        }}>{kind ? "😟 Dit voelt niet goed" : "🚩 Melden"}</button>
      </p>}
      {melden && <Melden lesId={id} klaar={() => { setMelden(false); setGemeld(true); }} />}
      {gemeld && <div className="ok">{kind ? "Goed dat je het zegt! Vertel het ook aan papa of mama." : "Gemeld. De coach is gepauzeerd en we nemen contact met je op."}</div>}
    </div>
  );
}
