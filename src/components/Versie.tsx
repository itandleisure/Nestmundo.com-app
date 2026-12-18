import { useState } from "react";
import { APP_VERSIE, ONDERDELEN } from "../version";
import { Capacitor } from "@capacitor/core";
import { zoekUpdate } from "../lib/updates";
import { zoekEnZetErop } from "../lib/appUpdate";
import { ui, uiv } from "../lib/taalpakket";

// Onderaan: "Nestmundo · versie N · Zoek naar updates" en het nummer per onderdeel.
export default function Versie() {
  const [melding, setMelding] = useState("");
  const [bezig, setBezig] = useState(false);
  async function zoek() {
    setBezig(true); setMelding("");
    sessionStorage.removeItem("nestmundo.herladen");
    // In de app staat de webapp op het toestel zelf: daar via de app-updates (zie lib/appUpdate.ts).
    if (Capacitor.isNativePlatform()) {
      const a = await zoekEnZetErop();
      setBezig(false);
      if (a === "klaar") setMelding(ui("ui.comp.versie.update_gevonden"));
      if (a === "winkel") setMelding(ui("ui.comp.versie.nieuwe_app_nodig"));
      if (a === "actueel") setMelding(ui("ui.comp.versie.je_hebt_de_nieuwste_versie"));
      if (a === "offline") setMelding(ui("ui.comp.versie.geen_verbinding_probeer_het_straks"));
      return;
    }
    const r = await zoekUpdate();
    setBezig(false);
    if (r === "actueel") setMelding(ui("ui.comp.versie.je_hebt_de_nieuwste_versie"));
    if (r === "offline") setMelding(ui("ui.comp.versie.geen_verbinding_probeer_het_straks"));
  }
  return (
    <p className="muted" style={{ textAlign: "center", fontSize: ".85rem", marginTop: "2rem" }}>{uiv("ui.comp.versie.nestmundo_versie_app_versie", { APP_VERSIE })}{" "}<button className="link" onClick={zoek} disabled={bezig}>{bezig ? ui("ui.comp.versie.even_kijken") : ui("ui.comp.versie.zoek_naar_updates")}</button>
      {melding && <><br />{melding}</>}
      <br />{Object.entries(ONDERDELEN).map(([k, v]) => `${k} ${v}`).join(" · ")}
    </p>
  );
}
