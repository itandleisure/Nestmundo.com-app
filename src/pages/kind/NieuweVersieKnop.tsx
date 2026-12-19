import { useState } from "react";
import { Capacitor } from "@capacitor/core";
import Nesto from "../../huisstijl/Nesto";
import { zoekEnZetErop } from "../../lib/appUpdate";
import { laadVersie, nieuwsteVersie } from "../../lib/updates";
import { APP_VERSIE } from "../../version";
import { spreek } from "../../lib/stem";
import { huidigeLeesTaal, ui } from "../../lib/taalpakket";

// Onderaan het beginscherm van het kind: "Nieuwe versie?". Nesto kijkt of er nieuwe software is en zegt wat hij vindt
// (hardop, voor kinderen die nog niet lezen). Is er iets nieuws, dan zegt Nesto dat eerst en start Nestmundo daarna opnieuw.
// Zonder deze knop komt een update ook vanzelf (zie lib/appUpdate.ts en lib/updates.ts); dit is voor wie niet wil wachten.
const ZEG = (sleutel: string) => {
  const t = ui(sleutel);
  return { t, hardop: () => spreek(t, huidigeLeesTaal(), { karakter: "nesto" }) };
};

export default function NieuweVersieKnop() {
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState("");
  const [blij, setBlij] = useState(false);

  function zeg(sleutel: string) {
    const z = ZEG(sleutel);
    setMelding(z.t);
    return z.hardop();
  }
  // Nesto zegt het, en na het zeggen (of hooguit 6 seconden) gaat de nieuwe versie erop.
  async function nieuwGevonden() {
    setBlij(true);
    await Promise.race([zeg("ui.kind.nieuweversie.nieuw"), new Promise((r) => setTimeout(r, 6000))]);
  }

  async function kijk() {
    if (bezig) return;
    setBezig(true); setBlij(false);
    void zeg("ui.kind.nieuweversie.kijken");
    sessionStorage.removeItem("nestmundo.herladen");
    try {
      if (Capacitor.isNativePlatform()) {
        const r = await zoekEnZetErop(nieuwGevonden);
        if (r === "actueel") { setBlij(true); void zeg("ui.kind.nieuweversie.actueel"); }
        if (r === "offline") void zeg("ui.kind.nieuweversie.offline");
        if (r === "winkel") void zeg("ui.kind.nieuweversie.winkel");
        return;
      }
      const v = await nieuwsteVersie();
      if (v == null) { void zeg("ui.kind.nieuweversie.offline"); return; }
      if (v <= APP_VERSIE) { setBlij(true); void zeg("ui.kind.nieuweversie.actueel"); return; }
      sessionStorage.setItem("nestmundo.herladen", String(v));
      await nieuwGevonden();
      laadVersie(v);
    } finally {
      setBezig(false);
    }
  }

  return (
    <div className="nieuwe-versie">
      <button type="button" className="nv-knop" onClick={kijk} disabled={bezig} aria-label={ui("ui.kind.nieuweversie.knop")}>
        <span className={bezig ? "nv-draai" : undefined} aria-hidden="true">🔄</span> {ui("ui.kind.nieuweversie.knop")}
      </button>
      {melding && <div className="nv-melding" aria-live="polite">
        <Nesto size={56} stemming={blij ? "blij" : "rustig"} />
        <p className="nv-ballon">{melding}</p>
      </div>}
    </div>
  );
}
