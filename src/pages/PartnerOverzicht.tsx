import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { bedrag, deelAdres, partnerOverzicht, type PartnerOverzicht as Overzicht } from "../lib/aanbrengen";
import { huidigeLeesTaal, ui, uiv } from "../lib/taalpakket";

// Overzicht voor partners (bloggers, scholen, makelaars) zonder account: app.nestmundo.com/partner/<geheime link>.
// De link maakt beheer bij het goedkeuren; in de database staat alleen een hash. Mobile first.
// Privacy: de partner ziet alleen aantallen en bedragen, nooit welk gezin.
export default function PartnerOverzicht() {
  const { token = "" } = useParams();
  const [o, setO] = useState<Overzicht | null | undefined>(undefined);
  const [gekopieerd, setGekopieerd] = useState(false);
  const taal = huidigeLeesTaal();

  useEffect(() => { partnerOverzicht(token).then(setO).catch(() => setO(null)); }, [token]);

  if (o === undefined) return <div className="wrap" style={{ maxWidth: 620 }}><div className="card"><p className="muted">{ui("ui.ouder.abonnement.bezig")}</p></div></div>;
  if (o === null) return <div className="wrap" style={{ maxWidth: 620 }}><div className="card"><h1>{ui("ui.partner.titel")}</h1><div className="error">{ui("ui.partner.link_ongeldig")}</div></div></div>;

  const link = deelAdres(o.code, taal);
  const geld = (c: number | null, munt: string) => bedrag(c ?? 0, taal, munt);
  const maand = (m: string) => new Date(`${m}-01T12:00:00`).toLocaleDateString(taal, { month: "long", year: "numeric" });

  return (
    <div className="wrap" style={{ maxWidth: 620 }}>
      <div className="card">
        <h1>{o.naam ? uiv("ui.partner.hallo", { naam: o.naam }) : ui("ui.partner.titel")}</h1>
        {!o.actief && <div className="error">{ui("ui.partner.code_uit")}</div>}
        <p className="muted" style={{ marginBottom: ".2rem" }}>{ui("ui.partner.jouw_code")}</p>
        <p style={{ fontSize: "1.8rem", fontWeight: 800, letterSpacing: ".08em", margin: "0 0 .4rem" }}>{o.code}</p>
        <p style={{ wordBreak: "break-all" }}>{link}</p>
        <button className="secondary" style={{ width: "100%" }}
          onClick={() => navigator.clipboard.writeText(link).then(() => setGekopieerd(true)).catch(() => {})}>
          {gekopieerd ? ui("ui.ouder.aanbrengen.gekopieerd") : ui("ui.ouder.aanbrengen.kopieer_link")}
        </button>
        <p className="muted" style={{ marginTop: ".8rem" }}>{uiv("ui.partner.korting_voor_gezin", { korting: bedrag(o.korting_centen, taal) })}</p>
      </div>

      <div className="card">
        <h2>{ui("ui.partner.resultaat")}</h2>
        <p>{uiv("ui.partner.aangemeld", { aantal: String(o.aangemeld) })}</p>
        <p>{uiv("ui.partner.betaald", { aantal: String(o.betaald) })}</p>
        {o.per_munt.length === 0 && <p className="muted">{ui("ui.partner.nog_geen_commissie")}</p>}
        {o.per_munt.map((m) => (
          <div key={m.munt} style={{ marginTop: ".6rem" }}>
            <p>{uiv("ui.partner.wacht", { bedrag: geld(m.wacht, m.munt) })}</p>
            <p><b>{uiv("ui.partner.vrij", { bedrag: geld(m.vrij, m.munt) })}</b></p>
            <p>{uiv("ui.partner.uitbetaald", { bedrag: geld(m.uitbetaald, m.munt) })}</p>
          </div>
        ))}
        {o.per_munt.some((m) => (m.vrij ?? 0) >= o.min_uitbetaling_centen) &&
          <p className="ok">{ui("ui.partner.factuur_sturen")}</p>}
      </div>

      {o.maanden.length > 0 && <div className="card">
        <h2>{ui("ui.partner.per_maand")}</h2>
        {o.maanden.map((m) => (
          <p key={m.maand} style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{maand(m.maand)} · {uiv("ui.partner.betalingen", { aantal: String(m.betalingen) })}</span>
            <b>{geld(m.commissie, "EUR")}</b>
          </p>
        ))}
      </div>}

      {o.uitbetalingen.length > 0 && <div className="card">
        <h2>{ui("ui.partner.uitbetalingen")}</h2>
        {o.uitbetalingen.map((u, i) => (
          <p key={i} style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{new Date(u.op).toLocaleDateString(taal)}{u.kenmerk ? ` · ${u.kenmerk}` : ""}</span><b>{geld(u.bedrag, u.munt)}</b>
          </p>
        ))}
      </div>}

      <div className="card">
        <h2>{ui("ui.ouder.aanbrengen.zo_werkt_het")}</h2>
        <ul>
          <li>{uiv("ui.partner.regel_commissie", { pct: String(Number(o.commissie_pct)), maanden: String(o.commissie_maanden) })}</li>
          <li>{uiv("ui.partner.regel_wachttijd", { dagen: String(o.wachtdagen) })}</li>
          <li>{uiv("ui.partner.regel_uitbetalen", { min: bedrag(o.min_uitbetaling_centen, taal) })}</li>
          <li>{ui("ui.partner.regel_niet")}</li>
          <li>{ui("ui.partner.regel_privacy")}</li>
        </ul>
        <p className="muted">{ui("ui.partner.link_geheim")}</p>
      </div>
    </div>
  );
}
