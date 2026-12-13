import { useEffect, useState } from "react";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import AanbrengCode from "./AanbrengCode";
import { bewaardeRefKoppelen, mijnKoppeling, type Koppeling } from "../../lib/aanbrengen";
import { BEHEER_URL, aanbrengOptie, androidApp, herstel, koop, kopenMogelijk, pakketten, standServer, standWinkel, webAfrekenen, webBeheren, webPrijzen,
  type Pakket, type Stand, type WebPlan, type WebPrijzen } from "../../lib/abonnement";
import { huidigeLeesTaal, ui, uiv } from "../../lib/taalpakket";

// Abonnement van het gezin (Beheer → Abonnement). Mobile first: één kolom, grote knoppen.
// In de Android-app betaal je via Google Play; in de browser (app.nestmundo.com) via Stripe. Eén abonnement geldt overal.
// De website (www.nestmundo.com) linkt hierheen met ?plan=jaar|maand|founder; dat plan staat dan bovenaan.
export default function Abonnement({ embedded = false }: { embedded?: boolean }) {
  const { family } = useSession();
  const app = kopenMogelijk();
  const [stand, setStand] = useState<Stand | null>(null);
  const [lijst, setLijst] = useState<Pakket[]>([]);
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState("");
  const [fout, setFout] = useState("");
  const [web, setWeb] = useState<WebPrijzen | null>(null);
  const [kp, setKp] = useState<Koppeling | null>(null);
  const kortingActief = !!kp?.gekoppeld && !!kp.korting && kp.korting_centen > 0;
  const playOptie = (p: Pakket) => (kortingActief ? aanbrengOptie(p, kp!.korting_centen, kp!.standaard_korting_centen) : null);
  const zoek = new URLSearchParams(window.location.search);
  const betaald = zoek.get("betaald") === "1";
  // Het plan dat op de website gekozen is, onthouden we ook als de ouder eerst nog een gezin moet aanmaken.
  const gekozen = (zoek.get("plan") ?? localStorage.getItem("nestmundo_plan")) as WebPlan | null;
  if (zoek.get("plan")) localStorage.setItem("nestmundo_plan", zoek.get("plan")!);

  useEffect(() => {
    if (!family) return;
    if (betaald) localStorage.removeItem("nestmundo_plan");
    (async () => {
      // Aanbrengen: een meegebrachte code eerst koppelen, dan zien we meteen of er korting is.
      await bewaardeRefKoppelen(family.id);
      mijnKoppeling(family.id).then(setKp).catch(() => {});
      let server = await standServer(family.id);
      // Net terug van Stripe: het bericht van RevenueCat kan een paar seconden duren.
      for (let i = 0; betaald && !server.actief && i < 10; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        server = await standServer(family.id);
      }
      setStand(server);
      if (betaald && server.actief) setMelding(ui("ui.ouder.abonnement.gelukt"));
      if (!app) {
        if (!androidApp() && !server.actief) {
          try { setWeb(await webPrijzen()); } catch { setFout(ui("ui.ouder.abonnement.web_niet_klaar")); }
        }
        return;
      }
      try {
        const winkel = await standWinkel(family.id);
        if (winkel.actief || !server.actief) setStand(winkel);
        if (!winkel.actief && !server.actief) setLijst(await pakketten(family.id));
      } catch { setFout(ui("ui.ouder.abonnement.niet_klaar")); }
    })();
  }, [family?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const datum = (d: string | null) => (d ? new Date(d).toLocaleDateString(huidigeLeesTaal(), { day: "numeric", month: "long", year: "numeric" }) : "");
  const naam = (p: Pakket) =>
    p.packageType === "ANNUAL" ? ui("ui.ouder.abonnement.per_jaar")
      : p.packageType === "MONTHLY" ? ui("ui.ouder.abonnement.per_maand")
        : p.product.title;

  async function kies(p: Pakket) {
    setFout(""); setMelding(""); setBezig(true);
    try {
      const s = await koop(family!.id, p, kortingActief ? { centen: kp!.korting_centen, standaard: kp!.standaard_korting_centen } : undefined);
      if (s) { setStand(s); if (s.actief) { setLijst([]); setMelding(ui("ui.ouder.abonnement.gelukt")); } }
    } catch (e) { setFout(uiv("ui.ouder.abonnement.fout", { fout: (e as Error).message ?? "" })); }
    setBezig(false);
  }

  async function herstellen() {
    setFout(""); setMelding(""); setBezig(true);
    try {
      const s = await herstel(family!.id);
      setStand(s);
      if (s.actief) { setLijst([]); setMelding(ui("ui.ouder.abonnement.gelukt")); } else setMelding(ui("ui.ouder.abonnement.niets_gevonden"));
    } catch (e) { setFout(uiv("ui.ouder.abonnement.fout", { fout: (e as Error).message ?? "" })); }
    setBezig(false);
  }

  const bedrag = (c: number) => (c / 100).toLocaleString(huidigeLeesTaal(), { style: "currency", currency: "EUR", minimumFractionDigits: c % 100 ? 2 : 0 });
  async function webKies(plan: WebPlan) {
    setFout(""); setBezig(true);
    try { await webAfrekenen(family!.id, plan, huidigeLeesTaal().slice(0, 2)); }
    catch (e) { setFout(uiv("ui.ouder.abonnement.fout", { fout: (e as Error).message ?? "" })); setBezig(false); }
  }
  async function webBeheer() {
    setFout(""); setBezig(true);
    try { await webBeheren(family!.id); }
    catch (e) { setFout(uiv("ui.ouder.abonnement.fout", { fout: (e as Error).message ?? "" })); setBezig(false); }
  }
  const webPlannen = web ? ([
    web.founder && web.founder_vrij > 0 ? { plan: "founder" as const, naam: ui("ui.ouder.abonnement.founder"), prijs: uiv("ui.ouder.abonnement.prijs_jaar", { bedrag: bedrag(web.founder.bedrag) }), uitleg: ui("ui.ouder.abonnement.founder_uitleg") } : null,
    web.jaar ? { plan: "jaar" as const, naam: ui("ui.ouder.abonnement.per_jaar"),
      prijs: uiv("ui.ouder.abonnement.prijs_jaar", { bedrag: bedrag(kortingActief ? web.jaar.bedrag - kp!.korting_centen : web.jaar.bedrag) }),
      uitleg: kortingActief ? uiv("ui.ouder.aanbrengen.prijs_eerste_jaar", { bedrag: bedrag(web.jaar.bedrag) }) : "" } : null,
    web.maand ? { plan: "maand" as const, naam: ui("ui.ouder.abonnement.per_maand"), prijs: uiv("ui.ouder.abonnement.prijs_maand", { bedrag: bedrag(web.maand.bedrag) }), uitleg: "" } : null,
  ].filter(Boolean) as { plan: WebPlan; naam: string; prijs: string; uitleg: string }[])
    .sort((a, b) => Number(b.plan === gekozen) - Number(a.plan === gekozen)) : [];

  const winkelNaam = (w: string | null) =>
    w === "PLAY_STORE" ? ui("ui.ouder.abonnement.via_play")
      : w === "STRIPE" || w === "RC_BILLING" ? ui("ui.ouder.abonnement.via_website")
        : w === "APP_STORE" ? ui("ui.ouder.abonnement.via_app_store") : "";

  return (
    <>
      {!embedded && <TopBar />}
      <div className={embedded ? "" : "wrap"} style={{ maxWidth: 620 }}>
        <div className="card">
          <h1>{ui("ui.ouder.abonnement.titel")}</h1>
          <p>{ui("ui.ouder.abonnement.uitleg")}</p>
          {!stand ? <p className="muted">{ui("ui.ouder.abonnement.bezig")}</p> : stand.actief ? <>
            <p className="ok">{ui("ui.ouder.abonnement.actief")}</p>
            {stand.verlooptOp && <p>{uiv(stand.verlengt === false ? "ui.ouder.abonnement.opgezegd" : "ui.ouder.abonnement.verlengt", { datum: datum(stand.verlooptOp) })}</p>}
            {winkelNaam(stand.winkel) && <p className="muted">{winkelNaam(stand.winkel)}</p>}
            {stand.winkel === "PLAY_STORE" && <a className="btn secondary" href={BEHEER_URL} target="_blank" rel="noreferrer">{ui("ui.ouder.abonnement.beheren")}</a>}
            {stand.winkel === "STRIPE" && !androidApp() && <button className="secondary" disabled={bezig} onClick={webBeheer}>{ui("ui.ouder.abonnement.beheren")}</button>}
            {stand.winkel === "STRIPE" && androidApp() && <p className="muted">{ui("ui.ouder.abonnement.beheren_op_website")}</p>}
          </> : <p>{ui("ui.ouder.abonnement.geen")}</p>}
          {stand && !stand.actief && kp && <AanbrengCode koppeling={kp} onChange={setKp}
            kortingHier={!androidApp() || lijst.some((p) => !!playOptie(p))} />}

          {stand && !stand.actief && app && <>
            {lijst.length > 0 && <h2>{ui("ui.ouder.abonnement.kies")}</h2>}
            {lijst.map((p) => (
              <button key={p.identifier} disabled={bezig} onClick={() => kies(p)}
                style={{ display: "flex", justifyContent: "space-between", width: "100%", marginTop: ".6rem" }}>
                <span>{naam(p)}{playOptie(p) && <small style={{ display: "block", fontWeight: 400 }}>{ui("ui.ouder.aanbrengen.korting_eerste_jaar")}</small>}</span>
                <b>{(playOptie(p)?.pricingPhases.find((f) => f.price.amountMicros > 0)?.price.formatted) || p.product.priceString}</b>
              </button>
            ))}
            <p className="muted" style={{ marginTop: "1rem" }}>{ui("ui.ouder.abonnement.betalen_via_play")}</p>
            <p><button className="link" disabled={bezig} onClick={herstellen}>{ui("ui.ouder.abonnement.herstellen")}</button></p>
          </>}
          {stand && !stand.actief && !app && androidApp() && <p className="muted">{ui("ui.ouder.abonnement.niet_klaar")}</p>}
          {stand && !stand.actief && !androidApp() && betaald && <p className="muted">{ui("ui.ouder.abonnement.betaling_verwerken")}</p>}
          {stand && !stand.actief && !androidApp() && webPlannen.length > 0 && <>
            <h2>{ui("ui.ouder.abonnement.kies")}</h2>
            {web && web.proefdagen > 0 && <p>{uiv("ui.ouder.abonnement.proef", { dagen: String(web.proefdagen) })}</p>}
            {webPlannen.map((p) => (
              <button key={p.plan} disabled={bezig} onClick={() => webKies(p.plan)} className={p.plan === gekozen ? "" : "secondary"}
                style={{ display: "block", width: "100%", marginTop: ".6rem", textAlign: "left" }}>
                <span style={{ display: "flex", justifyContent: "space-between" }}><span>{p.naam}</span><b>{p.prijs}</b></span>
                {p.uitleg && <small style={{ display: "block", fontWeight: 400 }}>{p.uitleg}</small>}
              </button>
            ))}
            <p className="muted" style={{ marginTop: "1rem" }}>{ui("ui.ouder.abonnement.betalen_via_stripe")}</p>
          </>}
          {bezig && <p className="muted">{ui("ui.ouder.abonnement.bezig")}</p>}
          {melding && <p className="ok">{melding}</p>}
          {fout && <div className="error">{fout}</div>}
        </div>
      </div>
    </>
  );
}
