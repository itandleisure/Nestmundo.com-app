import { useEffect, useState } from "react";
import { useSession } from "../../lib/session";
import { bedrag, deelAdres, mijnCode, type MijnCode } from "../../lib/aanbrengen";
import { huidigeLeesTaal, ui, uiv } from "../../lib/taalpakket";

// Beheer → Vrienden uitnodigen. Mobile first: de code groot, één knop om te delen.
// Het andere gezin krijgt korting op het eerste jaar; dit gezin een maand gratis zodra dat gezin betaalt.
// Privacy: ouders zien alleen aantallen, nooit welk gezin hun code gebruikte.
export default function VriendenUitnodigen() {
  const { family } = useSession();
  const [c, setC] = useState<MijnCode | null>(null);
  const [fout, setFout] = useState("");
  const [gekopieerd, setGekopieerd] = useState(false);
  const taal = huidigeLeesTaal();

  useEffect(() => {
    if (!family) return;
    mijnCode(family.id).then(setC).catch(() => setFout(ui("ui.ouder.aanbrengen.fout")));
  }, [family?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (fout) return <div className="card"><div className="error">{fout}</div></div>;
  if (!c) return <div className="card"><p className="muted">{ui("ui.ouder.abonnement.bezig")}</p></div>;

  const korting = bedrag(c.korting_centen, taal);
  const link = deelAdres(c.code, taal);
  const bericht = uiv("ui.ouder.aanbrengen.deelbericht", { korting, code: c.code, link });

  async function delen() {
    if (navigator.share) {
      try { await navigator.share({ text: bericht }); return; } catch { /* geannuleerd: niets doen */ return; }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(bericht)}`, "_blank", "noopener");
  }
  async function kopieer() {
    try { await navigator.clipboard.writeText(link); setGekopieerd(true); } catch { /* niets */ }
  }

  return (
    <div className="card" style={{ maxWidth: 620 }}>
      <h1>{ui("ui.ouder.aanbrengen.titel")}</h1>
      <p>{uiv("ui.ouder.aanbrengen.uitleg", { korting })}</p>
      {!c.actief && <div className="error">{ui("ui.ouder.aanbrengen.code_uit")}</div>}

      <p className="muted" style={{ marginBottom: ".2rem" }}>{ui("ui.ouder.aanbrengen.jullie_code")}</p>
      <p style={{ fontSize: "2rem", fontWeight: 800, letterSpacing: ".12em", margin: "0 0 .8rem" }}>{c.code}</p>
      <button style={{ width: "100%" }} onClick={delen}>{ui("ui.ouder.aanbrengen.delen")}</button>
      <button className="secondary" style={{ width: "100%", marginTop: ".6rem" }} onClick={kopieer}>
        {gekopieerd ? ui("ui.ouder.aanbrengen.gekopieerd") : ui("ui.ouder.aanbrengen.kopieer_link")}
      </button>

      <h2 style={{ marginTop: "1.4rem" }}>{ui("ui.ouder.aanbrengen.tot_nu_toe")}</h2>
      <p>{uiv("ui.ouder.aanbrengen.aangemeld", { aantal: String(c.aangemeld) })}</p>
      <p>{uiv("ui.ouder.aanbrengen.betaald", { aantal: String(c.betaald) })}</p>
      <p>{uiv("ui.ouder.aanbrengen.maanden_gekregen", { aantal: String(c.maanden_gekregen) })}</p>
      {c.maanden_onderweg > 0 && <p>{uiv("ui.ouder.aanbrengen.maanden_onderweg", { aantal: String(c.maanden_onderweg) })}</p>}

      <h2 style={{ marginTop: "1.4rem" }}>{ui("ui.ouder.aanbrengen.zo_werkt_het")}</h2>
      <ul>
        <li>{uiv("ui.ouder.aanbrengen.regel_korting", { korting })}</li>
        <li>{ui("ui.ouder.aanbrengen.regel_maand")}</li>
        <li>{ui("ui.ouder.aanbrengen.regel_hoe")}</li>
        <li>{uiv("ui.ouder.aanbrengen.regel_max", { max: String(c.max_per_jaar) })}</li>
        <li>{ui("ui.ouder.aanbrengen.regel_privacy")}</li>
      </ul>
      <p className="muted">
        {ui("ui.ouder.aanbrengen.partner_vraag")}{" "}
        <a href="https://www.nestmundo.com/partners/" target="_blank" rel="noreferrer">{ui("ui.ouder.aanbrengen.partner_link")}</a>
      </p>
    </div>
  );
}
