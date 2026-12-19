// Bij opa en oma (telefoon of computer): kijkt bij het begin van het gesprek of de microfoon (en camera) mag.
// Lukt dat niet, dan uitleg en een knop om dezelfde pagina in Safari of Chrome te openen (vaak is de
// ingebouwde browser van WhatsApp de oorzaak).
import { useEffect, useState } from "react";
import { inAppBrowser, inBrowserLink, isIos, testMicrofoon } from "../lib/browserOpenen";
import { ui } from "../lib/taalpakket";

export function OpenInBrowserKnop() {
  const link = inBrowserLink();
  if (!link) return null;
  return <a className="btn mic-open" href={link}>{isIos() ? ui("ui.comp.microfoon.open_in_safari") : ui("ui.comp.microfoon.open_in_chrome")}</a>;
}

export function MicrofoonHulp({ video }: { video: boolean }) {
  const [stand, setStand] = useState<"bezig" | "ok" | "geweigerd" | "geen">("bezig");
  const [weg, setWeg] = useState(false);
  const probeer = () => { setStand("bezig"); testMicrofoon(video).then(setStand); };
  useEffect(probeer, [video]); // eslint-disable-line react-hooks/exhaustive-deps

  if (stand !== "geweigerd" || weg) return null;
  return <div className="mic-hulp" role="alert">
    <strong>{ui("ui.comp.microfoon.doet_niet_mee")}</strong>
    <p>{inAppBrowser() ? ui("ui.comp.microfoon.uitleg_app") : isIos() ? ui("ui.comp.microfoon.uitleg_safari") : ui("ui.comp.microfoon.uitleg_chrome")}</p>
    <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
      {inAppBrowser() && <OpenInBrowserKnop />}
      <button className="secondary" onClick={probeer}>{ui("ui.comp.microfoon.opnieuw")}</button>
      <button className="secondary" onClick={() => setWeg(true)}>{ui("ui.comp.microfoon.sluiten")}</button>
    </div>
  </div>;
}

// Bovenaan de pagina van opa en oma: geopend in WhatsApp (of een andere app)? Dan een tip om de browser te gebruiken.
export function InAppTip() {
  if (!inAppBrowser() || !inBrowserLink()) return null;
  return <div className="card mic-tip">
    <p style={{ marginTop: 0 }}>{isIos() ? ui("ui.comp.microfoon.tip_safari") : ui("ui.comp.microfoon.tip_chrome")}</p>
    <OpenInBrowserKnop />
  </div>;
}
