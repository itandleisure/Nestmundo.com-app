// Kindermodus op de Android-tablet (alleen in de Nestmundo-app). Zie src/lib/kindermodus.ts.
// - OuderpincodeKaart: ouder stelt de pincode van het gezin in of wijzigt hem (Beheer → Tablet).
// - KindermodusVraag: de vraag na het klaarzetten van de tablet ("Wil je dat Nestmundo het startscherm wordt?").
// - OudersKnop: op het kinderscherm van de tablet; met de ouderpincode de kindermodus aan- of uitzetten.
import { useEffect, useState } from "react";
import { getDevice } from "../lib/device";
import { useSession } from "../lib/session";
import {
  Kindermodus, KindermodusStatus, allesKlaar, controleerOuderpincode, heeftOuderpincode, kindermodusMogelijk,
  pinGeldig, zetOuderpincode,
} from "../lib/kindermodus";

function PinVeld({ id, label, waarde, zet }: { id: string; label: string; waarde: string; zet: (v: string) => void }) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={waarde}
        onChange={(e) => zet(e.target.value.replace(/\D/g, ""))} style={{ maxWidth: 160, letterSpacing: ".3em" }} />
    </>
  );
}

/** Ouderpincode kiezen of wijzigen. Geeft true terug via onKlaar als de pincode is opgeslagen. */
export function OuderpincodeKiezen({ familyId, onKlaar, knop = "Pincode opslaan" }: { familyId: string; onKlaar?: () => void; knop?: string }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);
  async function opslaan() {
    setErr("");
    if (!pinGeldig(a)) return setErr("Kies 4 tot 6 cijfers.");
    if (a !== b) return setErr("De twee pincodes zijn niet hetzelfde.");
    setBezig(true);
    const fout = await zetOuderpincode(familyId, a);
    setBezig(false);
    if (fout) return setErr(fout);
    setA(""); setB("");
    onKlaar?.();
  }
  return (
    <div>
      <PinVeld id="pin1" label="Ouderpincode (4 tot 6 cijfers)" waarde={a} zet={setA} />
      <PinVeld id="pin2" label="Nog een keer" waarde={b} zet={setB} />
      {err && <div className="error">{err}</div>}
      <button style={{ marginTop: ".8rem" }} disabled={bezig} onClick={opslaan}>{knop}</button>
    </div>
  );
}

/** Kaart in Beheer → Tablet. */
export function OuderpincodeKaart() {
  const { family, member } = useSession();
  const [heeft, setHeeft] = useState<boolean | null>(null);
  const [wijzigen, setWijzigen] = useState(false);
  const [klaar, setKlaar] = useState(false);
  const mag = member?.role === "owner" || member?.role === "parent";
  useEffect(() => { if (family && mag) heeftOuderpincode(family.id).then(setHeeft); }, [family?.id, mag]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!family || !mag) return null;
  return (
    <div className="card">
      <h2>🔑 Ouderpincode</h2>
      <p>Met de ouderpincode zet je de kindermodus op een tablet uit of weer aan. Eén pincode voor het hele gezin: hij
        werkt op alle tablets. Vertel hem niet aan de kinderen.</p>
      {klaar && <p className="ok">Opgeslagen. De tablets gebruiken de nieuwe pincode zodra ze internet hebben.</p>}
      {heeft === false || wijzigen
        ? <OuderpincodeKiezen familyId={family.id} onKlaar={() => { setHeeft(true); setWijzigen(false); setKlaar(true); }} />
        : heeft && <button className="link" onClick={() => { setWijzigen(true); setKlaar(false); }}>Ouderpincode wijzigen</button>}
    </div>
  );
}

/** De drie stappen om de kindermodus aan te zetten, met een vinkje per stap. */
export function KindermodusInstellen({ onKlaar, onLater }: { onKlaar: () => void; onLater: () => void }) {
  const [s, setS] = useState<KindermodusStatus | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let weg = false;
    const lees = () => Kindermodus.status().then((x) => { if (!weg) setS(x); }).catch(() => undefined);
    lees();
    // Na elke stap komt de ouder terug uit de instellingen van Android: vaak opnieuw kijken.
    const t = window.setInterval(lees, 1200);
    return () => { weg = true; window.clearInterval(t); };
  }, []);

  async function aanzetten() {
    setErr("");
    try { await Kindermodus.zetAan(); onKlaar(); } catch { setErr("Aanzetten lukte niet. Probeer het nog eens."); }
  }

  const stap = (klaar: boolean | undefined, titel: string, uitleg: string, actie: () => Promise<void>) => (
    <li style={{ marginBottom: ".9rem" }}>
      <b>{titel}</b>{" "}
      {klaar
        ? <span className="ok" style={{ display: "inline-block", padding: ".1rem .5rem", margin: 0 }}>✓ Klaar</span>
        : <><br /><span className="muted">{uitleg}</span><br /><button style={{ marginTop: ".4rem" }} onClick={() => actie()}>Toestaan</button></>}
    </li>
  );

  return (
    <div>
      <ol style={{ paddingLeft: "1.3rem", lineHeight: 1.45 }}>
        {stap(s?.startscherm, "Nestmundo als startscherm",
          "Android vraagt welke app het startscherm wordt. Kies Nestmundo, en daarna \"Altijd\" als dat gevraagd wordt.",
          () => Kindermodus.kiesStartscherm())}
        {stap(s?.gebruikstoegang, "Gebruikstoegang",
          "Zet in het lijstje Nestmundo aan. Zo ziet Nestmundo of er een andere app wordt geopend. Er wordt niets bewaard of verstuurd.",
          () => Kindermodus.vraagGebruikstoegang())}
        {stap(s?.overAndereApps, "Weergeven over andere apps",
          "Zet Nestmundo aan. Zo kan Nestmundo zichzelf terughalen als je kind toch een andere app opent.",
          () => Kindermodus.vraagOverAndereApps())}
      </ol>
      {err && <div className="error">{err}</div>}
      <div className="row" style={{ gap: ".6rem", flexWrap: "wrap" }}>
        <button disabled={!allesKlaar(s)} onClick={aanzetten}>Kindermodus aanzetten</button>
        <button className="link" onClick={onLater}>Later</button>
      </div>
    </div>
  );
}

/** De vraag direct na het klaarzetten van de tablet. */
export function KindermodusVraag({ onKlaar }: { onKlaar: () => void }) {
  const [instellen, setInstellen] = useState(false);
  return (
    <div className="card" style={{ marginTop: "1rem" }}>
      <h2>🔒 Nestmundo als startscherm van deze tablet?</h2>
      {!instellen ? <>
        <p>Dan blijven je kinderen in Nestmundo, ook na een herstart of als de batterij leeg was. Andere apps, de Play Store
          en de instellingen kunnen ze niet openen.</p>
        <p>Alleen jij komt eruit, met je ouderpincode. Je kunt het altijd weer uitzetten, en later alsnog aanzetten via
          "Voor ouders" onderaan het kinderscherm.</p>
        <div className="row" style={{ gap: ".6rem", flexWrap: "wrap" }}>
          <button onClick={() => setInstellen(true)}>Ja, instellen</button>
          <button className="link" onClick={onKlaar}>Nu niet</button>
        </div>
      </> : <KindermodusInstellen onKlaar={onKlaar} onLater={onKlaar} />}
    </div>
  );
}

/** Knop "Voor ouders" op het kinderscherm van de tablet: ouderpincode, dan kindermodus aan of uit. */
export function OudersKnop() {
  const device = getDevice();
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState("");
  const [s, setS] = useState<KindermodusStatus | null>(null);
  const [instellen, setInstellen] = useState(false);
  const [melding, setMelding] = useState("");

  const lees = () => Kindermodus.status().then(setS).catch(() => undefined);
  useEffect(() => { if (open && ok) lees(); }, [open, ok]);
  if (!kindermodusMogelijk() || !device) return null;

  function sluit() { setOpen(false); setPin(""); setOk(false); setErr(""); setInstellen(false); setMelding(""); }

  async function controleer() {
    setErr("");
    const r = await controleerOuderpincode(device!.token, pin);
    setPin("");
    if (r.ok) setOk(true); else setErr(r.fout);
  }

  async function uitzetten() {
    await Kindermodus.zetUit();
    setMelding("De kindermodus staat uit op deze tablet. Je kunt hem hier altijd weer aanzetten.");
    lees();
  }

  if (!open) return (
    <p style={{ textAlign: "center", marginTop: "2rem" }}>
      <button className="link" onClick={() => setOpen(true)}>🔒 Voor ouders</button>
    </p>
  );

  return (
    <div className="card" style={{ marginTop: "1.5rem" }}>
      <h2>🔒 Voor ouders</h2>
      {!ok ? <>
        <PinVeld id="opin" label="Ouderpincode" waarde={pin} zet={setPin} />
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ gap: ".6rem", marginTop: ".8rem", flexWrap: "wrap" }}>
          <button disabled={!pinGeldig(pin)} onClick={controleer}>Verder</button>
          <button className="link" onClick={sluit}>Terug</button>
        </div>
        <p className="muted" style={{ marginTop: ".8rem" }}>Pincode vergeten? Log op je telefoon in bij Nestmundo (lukt dat niet: kies
          "Wachtwoord vergeten") en kies een nieuwe pincode bij Beheer, Tablet. Deze tablet gebruikt hem zodra hij internet heeft.</p>
      </> : instellen ? (
        <KindermodusInstellen onKlaar={() => { setInstellen(false); setMelding("De kindermodus staat aan."); lees(); }}
          onLater={() => setInstellen(false)} />
      ) : <>
        {melding && <p className="ok">{melding}</p>}
        <p>Kindermodus op deze tablet: <b>{s?.aan ? "aan" : "uit"}</b></p>
        {s?.aan
          ? <button onClick={uitzetten}>Kindermodus uitzetten</button>
          : <button onClick={() => setInstellen(true)}>Kindermodus aanzetten</button>}
        <p style={{ marginTop: ".8rem" }}><button className="link" onClick={sluit}>Klaar</button></p>
      </>}
    </div>
  );
}
