import { useState } from "react";
import { APP_VERSIE, ONDERDELEN } from "../version";
import { zoekUpdate } from "../lib/updates";

// Onderaan: "Nestmundo · versie N · Zoek naar updates" en het nummer per onderdeel.
export default function Versie() {
  const [melding, setMelding] = useState("");
  const [bezig, setBezig] = useState(false);
  async function zoek() {
    setBezig(true); setMelding("");
    sessionStorage.removeItem("nestmundo.herladen");
    const r = await zoekUpdate();
    setBezig(false);
    if (r === "actueel") setMelding("Je hebt de nieuwste versie.");
    if (r === "offline") setMelding("Geen verbinding. Probeer het straks nog eens.");
  }
  return (
    <p className="muted" style={{ textAlign: "center", fontSize: ".85rem", marginTop: "2rem" }}>
      Nestmundo · versie {APP_VERSIE} ·{" "}
      <button className="link" onClick={zoek} disabled={bezig}>{bezig ? "Even kijken…" : "Zoek naar updates"}</button>
      {melding && <><br />{melding}</>}
      <br />{Object.entries(ONDERDELEN).map(([k, v]) => `${k} ${v}`).join(" · ")}
    </p>
  );
}
