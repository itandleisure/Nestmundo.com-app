import { useMemo, useState } from "react";
import { errText, supabase, type Family } from "../lib/supabase";
import { alleLanden, BOVENAAN_AANTAL, tijdzoneNaam, tijdzonesVan, tijdzoneVoor } from "../lib/tijdzones";

// Keuzelijst met alle landen, en bij landen met meer tijdzones (Verenigde Staten, Canada, Australië...) ook de tijdzone.
export function LandKeuze({ land, tijdzone, onChange, id = "land" }: {
  land: string | null; tijdzone: string; onChange: (land: string, tijdzone: string) => void; id?: string;
}) {
  const landen = useMemo(() => alleLanden(), []);
  const zones = land ? tijdzonesVan(land) : [];
  return (
    <>
      <select id={id} value={land ?? ""} onChange={(e) => onChange(e.target.value, tijdzoneVoor(e.target.value))}>
        {!land && <option value="">Kies een land</option>}
        <optgroup label="Veel gekozen">
          {landen.slice(0, BOVENAAN_AANTAL).map((l) => <option key={l.code} value={l.code}>{l.naam}</option>)}
        </optgroup>
        <optgroup label="Alle landen">
          {landen.slice(BOVENAAN_AANTAL).map((l) => <option key={l.code} value={l.code}>{l.naam}</option>)}
        </optgroup>
      </select>
      {zones.length > 1 && <>
        <label htmlFor={`${id}-tz`}>Tijdzone</label>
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
    setMsg("Opgeslagen."); onSaved();
  }
  const nu = new Intl.DateTimeFormat("nl", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(new Date());
  return (
    <div className="card">
      <h2>📍 Waar wonen jullie?</h2>
      <p className="muted">De speeltijd en de klusjes beginnen elke nacht om 00:00 opnieuw, in de tijd van jullie land.</p>
      <label htmlFor="gezin-land">Land</label>
      <LandKeuze id="gezin-land" land={land} tijdzone={tz} onChange={save} />
      <p className="muted" style={{ marginTop: ".5rem" }}>Het is daar nu {nu}.</p>
      {err && <div className="error">{err}</div>}
      {msg && <div className="ok">{msg}</div>}
    </div>
  );
}
