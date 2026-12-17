import { useMemo, useState } from "react";
import { errText, supabase, type Family } from "../lib/supabase";
import { alleLanden, BOVENAAN_AANTAL, tijdzoneNaam, tijdzonesVan, tijdzoneVoor } from "../lib/tijdzones";
import { datumTaal, huidigeLeesTaal, ui, uiv } from "../lib/taalpakket";

// Keuzelijst met alle landen, en bij landen met meer tijdzones (Verenigde Staten, Canada, Australië...) ook de tijdzone.
export function LandKeuze({ land, tijdzone, onChange, id = "land" }: {
  land: string | null; tijdzone: string; onChange: (land: string, tijdzone: string) => void; id?: string;
}) {
  const taal = huidigeLeesTaal();
  const landen = useMemo(() => alleLanden(taal), [taal]);
  const zones = land ? tijdzonesVan(land) : [];
  return (
    <>
      <select id={id} value={land ?? ""} onChange={(e) => onChange(e.target.value, tijdzoneVoor(e.target.value))}>
        {!land && <option value="">{ui("ui.comp.landkeuze.kies_een_land")}</option>}
        <optgroup label={ui("ui.comp.landkeuze.veel_gekozen")}>
          {landen.slice(0, BOVENAAN_AANTAL).map((l) => <option key={l.code} value={l.code}>{l.naam}</option>)}
        </optgroup>
        <optgroup label={ui("ui.comp.landkeuze.alle_landen")}>
          {landen.slice(BOVENAAN_AANTAL).map((l) => <option key={l.code} value={l.code}>{l.naam}</option>)}
        </optgroup>
      </select>
      {zones.length > 1 && <>
        <label htmlFor={`${id}-tz`}>{ui("ui.comp.landkeuze.tijdzone")}</label>
        <select id={`${id}-tz`} value={tijdzone} onChange={(e) => onChange(land!, e.target.value)}>
          {zones.map((z) => <option key={z} value={z}>{tijdzoneNaam(z)}</option>)}
        </select>
      </>}
    </>
  );
}

// Kaartje in Beheer → Gezin: waar woont het gezin. Bepaalt wanneer de dag (speeltijd, klusjes) opnieuw begint.
export function GezinLand({ family, onSaved }: { family: Family; onSaved: () => void }) {
  const [land, setLand] = useState<string | null>(family.land ?? null);
  const [tz, setTz] = useState(family.timezone);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  async function save(l: string, t: string) {
    setMsg(""); setErr(""); setLand(l); setTz(t);
    const { error } = await supabase.from("families").update({ land: l, timezone: t }).eq("id", family.id);
    if (error) return setErr(errText(error));
    setMsg(ui("ui.comp.opgeslagen")); onSaved();
  }
  const nu = new Intl.DateTimeFormat(datumTaal(), { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(new Date());
  return (
    <div className="card">
      <h2>{ui("ui.comp.landkeuze.waar_wonen_jullie")}</h2>
      <p className="muted">{ui("ui.comp.landkeuze.de_speeltijd_en_de_klusjes")}</p>
      <label htmlFor="gezin-land">{ui("ui.comp.landkeuze.land")}</label>
      <LandKeuze id="gezin-land" land={land} tijdzone={tz} onChange={save} />
      <p className="muted" style={{ marginTop: ".5rem" }}>{uiv("ui.comp.landkeuze.het_is_daar_nu_nu", { nu })}</p>
      {err && <div className="error">{err}</div>}
      {msg && <div className="ok">{msg}</div>}
    </div>
  );
}
