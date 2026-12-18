import { useEffect, useState } from "react";
import { useSession } from "../lib/session";
import { isIos, opBeginscherm, pushAanzetten, pushInApp, pushKan, pushStaatAan, pushTest, pushUitzetten, PushFout } from "../lib/ouderPush";
import { ui } from "../lib/taalpakket";
import { FamilieGroet } from "../huisstijl/Maatje";

// Pushberichten voor ouders aan- of uitzetten (mobile first). Teo en Mila helpen (tekenen en klusjes).
const WEG = "nestmundo.push.uitnodiging_weg";

function useAanzetten() {
  const { family } = useSession();
  const [aan, setAan] = useState<boolean | null>(null);
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState("");
  const [fout, setFout] = useState("");
  useEffect(() => { pushStaatAan().then(setAan); }, []);
  const doe = async (f: () => Promise<string>) => {
    setBezig(true); setFout(""); setMelding("");
    try { setMelding(await f()); }
    catch (e) { setFout(ui(e instanceof PushFout && e.soort === "niet_toegestaan" ? "ui.ouder.push.niet_toegestaan" : "ui.ouder.push.mislukt")); }
    setBezig(false);
  };
  return {
    aan, bezig, melding, fout,
    zetAan: () => doe(async () => { if (!family) throw new PushFout("mislukt"); await pushAanzetten(family.id); setAan(true); return ui("ui.ouder.push.staat_aan"); }),
    zetUit: () => doe(async () => { await pushUitzetten(); setAan(false); return ui("ui.ouder.push.staat_uit"); }),
    test: () => doe(async () => ui((await pushTest()) ? "ui.ouder.push.test_verstuurd" : "ui.ouder.push.geen_apparaat")),
  };
}

// Op het ouderscherm: één keer vragen of de ouder een berichtje wil. Alleen waar het kan en als het nog uit staat.
export function PushUitnodiging() {
  const p = useAanzetten();
  const [weg, setWeg] = useState(() => localStorage.getItem(WEG) === "1");
  if (!pushKan() || weg || p.aan !== false) {
    return p.melding ? <div className="card"><p style={{ margin: 0 }}>{p.melding}</p></div> : null;
  }
  return (
    <div className="card push-uitnodiging">
      <FamilieGroet naam="teo" tekst={ui("ui.ouder.push.uitnodiging")} />
      <div className="row">
        <button disabled={p.bezig} onClick={p.zetAan}>🔔 {ui("ui.ouder.push.zet_aan")}</button>
        <button className="secondary" onClick={() => { localStorage.setItem(WEG, "1"); setWeg(true); }}>{ui("ui.ouder.push.nee_dank")}</button>
      </div>
      {p.fout && <div className="error">{p.fout}</div>}
    </div>
  );
}

// In Beheer → Meldingen: aanzetten, uitzetten en een testbericht.
export function PushInstelling() {
  const p = useAanzetten();
  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>{ui("ui.ouder.push.titel")}</h2>
      <FamilieGroet naam="mila" tekst={ui("ui.ouder.push.uitleg")} />
      {pushInApp() ? <p className="muted">{ui("ui.ouder.push.app_nog_niet")}</p>
        : !pushKan() && isIos() && !opBeginscherm() ? <p className="muted">{ui("ui.ouder.push.ios_beginscherm")}</p>
        : !pushKan() ? <p className="muted">{ui("ui.ouder.push.geen_browser")}</p>
        : <>
          <p className="muted">{ui("ui.ouder.push.per_telefoon")}</p>
          <div className="row">
            {p.aan ? <button className="secondary" disabled={p.bezig} onClick={p.zetUit}>{ui("ui.ouder.push.zet_uit")}</button>
              : <button disabled={p.bezig || p.aan === null} onClick={p.zetAan}>🔔 {ui("ui.ouder.push.zet_aan")}</button>}
            {p.aan && <button className="secondary" disabled={p.bezig} onClick={p.test}>{ui("ui.ouder.push.test")}</button>}
          </div>
        </>}
      {p.melding && <p style={{ marginBottom: 0 }}>{p.melding}</p>}
      {p.fout && <div className="error">{p.fout}</div>}
    </div>
  );
}
