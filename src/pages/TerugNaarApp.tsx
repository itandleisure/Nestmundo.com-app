// Na betalen in de browser (Stripe) vanuit de Android-app komt de ouder hier uit.
// Op een Android-telefoon of -tablet: terug naar de Nestmundo-app, op het scherm waar de ouder was.
// Elders (of als de app er niet is): gewoon verder op de website. Nesto wijst de weg.
import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { useNavigate, useSearchParams } from "react-router-dom";
import Nesto from "../huisstijl/Nesto";
import { ui } from "../lib/taalpakket";

/** Alleen een pad binnen Nestmundo, nooit een ander adres. */
function veiligPad(p: string | null): string {
  return p && p.startsWith("/") && !p.startsWith("//") && !p.includes("\\") ? p : "/";
}

export default function TerugNaarApp() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const naar = veiligPad(params.get("naar"));
  const android = /Android/i.test(navigator.userAgent);
  const inApp = Capacitor.isNativePlatform();
  const appLink = `intent://open?naar=${encodeURIComponent(naar)}#Intent;scheme=nestmundo;package=com.nestmundo.app;`
    + `S.browser_fallback_url=${encodeURIComponent(location.origin + naar)};end`;

  useEffect(() => {
    // Al in de app, of niet op Android: meteen door naar het juiste scherm.
    if (inApp || !android) { nav(naar, { replace: true }); return; }
    // Op Android: probeer de app meteen te openen. Lukt dat niet (de browser vraagt eerst een tik), dan staat de knop er.
    window.location.href = appLink;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (inApp || !android) return null;
  return (
    <div className="wrap" style={{ maxWidth: 480, textAlign: "center" }}>
      <div className="card" style={{ marginTop: "2rem" }}>
        <Nesto size={110} stemming="zwaai" />
        <h2>{ui("ui.terugnaarapp.kop")}</h2>
        <p>{ui("ui.terugnaarapp.uitleg")}</p>
        <a className="btn terra" href={appLink}>{ui("ui.terugnaarapp.open_de_app")}</a>
        <p style={{ marginTop: "1rem" }}><a href={naar}>{ui("ui.terugnaarapp.verder_op_website")}</a></p>
      </div>
    </div>
  );
}
