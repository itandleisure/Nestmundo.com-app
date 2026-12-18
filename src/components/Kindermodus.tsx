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
import { ui, uiv } from "../lib/taalpakket";

export function PinVeld({ id, label, waarde, zet }: { id: string; label: string; waarde: string; zet: (v: string) => void }) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={waarde}
        onChange={(e) => zet(e.target.value.replace(/\D/g, ""))} style={{ maxWidth: 160, letterSpacing: ".3em" }} />
    </>
  );
}

/** Ouderpincode kiezen of wijzigen. Geeft true terug via onKlaar als de pincode is opgeslagen. */
export function OuderpincodeKiezen({ familyId, onKlaar, knop = ui("ui.comp.kindermodus.pincode_opslaan") }: { familyId: string; onKlaar?: () => void; knop?: string }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);
  async function opslaan() {
    setErr("");
    if (!pinGeldig(a)) return setErr(ui("ui.comp.kindermodus.kies_4_tot_6_cijfers"));
    if (a !== b) return setErr(ui("ui.comp.kindermodus.pincodes_niet_hetzelfde"));
    setBezig(true);
    const fout = await zetOuderpincode(familyId, a);
    setBezig(false);
    if (fout) return setErr(fout);
    setA(""); setB("");
    onKlaar?.();
  }
  return (
    <div>
      <PinVeld id="pin1" label={ui("ui.comp.kindermodus.ouderpincode_4_tot_6_cijfers")} waarde={a} zet={setA} />
      <PinVeld id="pin2" label={ui("ui.comp.kindermodus.nog_een_keer")} waarde={b} zet={setB} />
      {err && <div className="error">{err}</div>}
      <button style={{ marginTop: ".8rem" }} disabled={bezig} onClick={opslaan}>{knop}</button>
    </div>
  );
}

/** Kaart in Beheer → Tablet. */
export function OuderpincodeKaart({ onGekozen }: { onGekozen?: () => void } = {}) {
  const { family, member } = useSession();
  const [heeft, setHeeft] = useState<boolean | null>(null);
  const [wijzigen, setWijzigen] = useState(false);
  const [klaar, setKlaar] = useState(false);
  const mag = member?.role === "owner" || member?.role === "parent";
  useEffect(() => { if (family && mag) heeftOuderpincode(family.id).then(setHeeft); }, [family?.id, mag]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!family || !mag) return null;
  return (
    <div className="card">
      <h2>{ui("ui.comp.kindermodus.ouderpincode_kop")}</h2>
      <p>{ui("ui.comp.kindermodus.ouderpincode_uitleg")}</p>
      {klaar && <p className="ok">{ui("ui.comp.kindermodus.opgeslagen_nieuwe_pincode")}</p>}
      {heeft === false || wijzigen
        ? <OuderpincodeKiezen familyId={family.id} onKlaar={() => { setHeeft(true); setWijzigen(false); setKlaar(true); onGekozen?.(); }} />
        : heeft && <button className="link" onClick={() => { setWijzigen(true); setKlaar(false); }}>{ui("ui.comp.kindermodus.ouderpincode_wijzigen")}</button>}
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
    try { await Kindermodus.zetAan(); onKlaar(); } catch { setErr(ui("ui.comp.kindermodus.aanzetten_lukte_niet")); }
  }

  const stap = (klaar: boolean | undefined, titel: string, uitleg: string, actie: () => Promise<void>) => (
    <li style={{ marginBottom: ".9rem" }}>
      <b>{titel}</b>{" "}
      {klaar
        ? <span className="ok" style={{ display: "inline-block", padding: ".1rem .5rem", margin: 0 }}>{ui("ui.comp.kindermodus.stap_klaar")}</span>
        : <><br /><span className="muted">{uitleg}</span><br /><button style={{ marginTop: ".4rem" }} onClick={() => actie()}>{ui("ui.comp.kindermodus.toestaan")}</button></>}
    </li>
  );

  return (
    <div>
      <ol style={{ paddingLeft: "1.3rem", lineHeight: 1.45 }}>
        {stap(s?.startscherm, ui("ui.comp.kindermodus.stap_startscherm"),
          ui("ui.comp.kindermodus.stap_startscherm_uitleg"),
          () => Kindermodus.kiesStartscherm())}
        {stap(s?.gebruikstoegang, ui("ui.comp.kindermodus.stap_gebruikstoegang"),
          ui("ui.comp.kindermodus.stap_gebruikstoegang_uitleg"),
          () => Kindermodus.vraagGebruikstoegang())}
        {stap(s?.overAndereApps, ui("ui.comp.kindermodus.stap_over_andere_apps"),
          ui("ui.comp.kindermodus.stap_over_andere_apps_uitleg"),
          () => Kindermodus.vraagOverAndereApps())}
      </ol>
      {err && <div className="error">{err}</div>}
      <div className="row" style={{ gap: ".6rem", flexWrap: "wrap" }}>
        <button disabled={!allesKlaar(s)} onClick={aanzetten}>{ui("ui.comp.kindermodus.kindermodus_aanzetten")}</button>
        <button className="link" onClick={onLater}>{ui("ui.comp.kindermodus.later")}</button>
      </div>
    </div>
  );
}

/** De vraag direct na het klaarzetten van de tablet. */
export function KindermodusVraag({ onKlaar }: { onKlaar: () => void }) {
  const [instellen, setInstellen] = useState(false);
  return (
    <div className="card" style={{ marginTop: "1rem" }}>
      <h2>{ui("ui.comp.kindermodus.vraag_kop")}</h2>
      {!instellen ? <>
        <p>{ui("ui.comp.kindermodus.vraag_uitleg")}</p>
        <p>{uiv("ui.comp.kindermodus.vraag_alleen_jij", { knop: ui("ui.comp.kindermodus.voor_ouders") })}</p>
        <div className="row" style={{ gap: ".6rem", flexWrap: "wrap" }}>
          <button onClick={() => setInstellen(true)}>{ui("ui.comp.kindermodus.ja_instellen")}</button>
          <button className="link" onClick={onKlaar}>{ui("ui.comp.kindermodus.nu_niet")}</button>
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
    setMelding(ui("ui.comp.kindermodus.staat_uit_melding"));
    lees();
  }

  if (!open) return (
    <p style={{ textAlign: "center", marginTop: "2rem" }}>
      <button className="link" onClick={() => setOpen(true)}>🔒 {ui("ui.comp.kindermodus.voor_ouders")}</button>
    </p>
  );

  return (
    <div className="card" style={{ marginTop: "1.5rem" }}>
      <h2>🔒 {ui("ui.comp.kindermodus.voor_ouders")}</h2>
      {!ok ? <>
        <PinVeld id="opin" label={ui("ui.comp.kindermodus.ouderpincode")} waarde={pin} zet={setPin} />
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ gap: ".6rem", marginTop: ".8rem", flexWrap: "wrap" }}>
          <button disabled={!pinGeldig(pin)} onClick={controleer}>{ui("ui.comp.kindermodus.verder")}</button>
          <button className="link" onClick={sluit}>{ui("ui.comp.kindermodus.terug")}</button>
        </div>
        <p className="muted" style={{ marginTop: ".8rem" }}>{ui("ui.comp.kindermodus.pincode_vergeten")}</p>
      </> : instellen ? (
        <KindermodusInstellen onKlaar={() => { setInstellen(false); setMelding(ui("ui.comp.kindermodus.staat_aan_melding")); lees(); }}
          onLater={() => setInstellen(false)} />
      ) : <>
        {melding && <p className="ok">{melding}</p>}
        <p>{ui("ui.comp.kindermodus.op_deze_tablet")} <b>{s?.aan ? ui("ui.comp.kindermodus.aan") : ui("ui.comp.kindermodus.uit")}</b></p>
        {s?.aan
          ? <button onClick={uitzetten}>{ui("ui.comp.kindermodus.kindermodus_uitzetten")}</button>
          : <button onClick={() => setInstellen(true)}>{ui("ui.comp.kindermodus.kindermodus_aanzetten")}</button>}
        <p style={{ marginTop: ".8rem" }}><button className="link" onClick={sluit}>{ui("ui.comp.kindermodus.klaar")}</button></p>
      </>}
    </div>
  );
}
