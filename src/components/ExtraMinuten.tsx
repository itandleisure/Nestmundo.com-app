// "Extra minuten" op de tablet van het kind: een ouder tikt de ouderpincode in en kiest hoeveel minuten erbij komen.
// Werkt ook zonder internet (bijvoorbeeld in het vliegtuig); de minuten gaan later vanzelf naar de server.
import { useState } from "react";
import { getDevice } from "../lib/device";
import { geefExtraMetPincode, pinGeldig } from "../lib/kindermodus";
import { bewaarExtraOffline, meldSpeeltijdGewijzigd } from "../lib/playtime";
import { getPreviewId, isSelfPlay } from "../lib/session";
import { ui, uiv } from "../lib/taalpakket";
import { PinVeld } from "./Kindermodus";

const KEUZES = [10, 20, 30, 60];

export default function ExtraMinuten({ memberId }: { memberId?: string }) {
  const device = getDevice();
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [minuten, setMinuten] = useState(20);
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);
  // Alleen op een klaargezette tablet, met een kind ingelogd (niet als ouder die meekijkt of zelf speelt).
  if (!device || !memberId || getPreviewId() || isSelfPlay()) return null;

  async function geef() {
    setErr(""); setBezig(true);
    const r = await geefExtraMetPincode(device!.token, memberId!, minuten, pin, (id) => bewaarExtraOffline(memberId!, id, minuten));
    setBezig(false); setPin("");
    if (!r.ok) return setErr(r.fout);
    setOpen(false);
    meldSpeeltijdGewijzigd();
  }

  if (!open) return (
    <p style={{ marginTop: "1rem" }}>
      <button className="link" onClick={() => setOpen(true)}>🔒 {ui("ui.comp.extraminuten.knop")}</button>
    </p>
  );

  return (
    <div style={{ marginTop: "1rem", textAlign: "left" }}>
      <p className="muted">{ui("ui.comp.extraminuten.uitleg")}</p>
      <div className="row" style={{ gap: ".4rem", flexWrap: "wrap", marginBottom: ".6rem" }}>
        {KEUZES.map((m) => (
          <button key={m} className={m === minuten ? "" : "secondary"} aria-pressed={m === minuten} onClick={() => setMinuten(m)}>
            {uiv("ui.comp.extraminuten.n_min", { n: m })}
          </button>
        ))}
      </div>
      <PinVeld id="extra-pin" label={ui("ui.comp.kindermodus.ouderpincode")} waarde={pin} zet={setPin} />
      {err && <div className="error">{err}</div>}
      <div className="row" style={{ gap: ".6rem", marginTop: ".8rem", flexWrap: "wrap" }}>
        <button disabled={!pinGeldig(pin) || bezig} onClick={geef}>{uiv("ui.comp.extraminuten.geven", { n: minuten })}</button>
        <button className="link" onClick={() => { setOpen(false); setPin(""); setErr(""); }}>{ui("ui.comp.kindermodus.terug")}</button>
      </div>
    </div>
  );
}
