import { useEffect, useState } from "react";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { euro, tijdTekst, verwerkGeld } from "../../lib/coaches";

// Wettelijke bedenktijd van 14 dagen bij lessen die online worden gekocht.
export const AKKOORD_TEKST = "Ik wil dat de lessen binnen de bedenktijd van 14 dagen mogen beginnen. Herroep ik daarna, "
  + "dan krijg ik het geld terug voor lessen die nog niet gegeven zijn.";

export function BedenktijdVinkje({ akkoord, zet }: { akkoord: boolean; zet: (v: boolean) => void }) {
  return (
    <label className="vinkje">
      <input type="checkbox" checked={akkoord} onChange={(e) => zet(e.target.checked)} />
      <span>{AKKOORD_TEKST}</span>
    </label>
  );
}

type Aankoop = {
  soort: "les" | "pakket"; id: string; omschrijving: string; coach_voornaam: string; betaald_at: string; bedrag_cent: number;
  herroepbaar_tot: string; herroepbaar: boolean; terug_cent: number; herroepen: boolean; terugbetaald: boolean;
};

// Herroepingsknop: aankopen van de afgelopen 14 dagen, met één knop om te herroepen.
export function Herroepen({ opnieuw }: { opnieuw: () => Promise<void> }) {
  const { family } = useSession();
  const [lijst, setLijst] = useState<Aankoop[]>([]);
  const [open, setOpen] = useState(false);
  const [bezig, setBezig] = useState("");
  const [fout, setFout] = useState("");
  const [klaar, setKlaar] = useState("");

  const laad = async () => {
    if (!family) return;
    const { data } = await supabase.rpc("mijn_coachaankopen", { p_family_id: family.id });
    setLijst((data as Aankoop[]) ?? []);
  };
  useEffect(() => { laad(); }, [family]); // eslint-disable-line react-hooks/exhaustive-deps

  if (lijst.length === 0) return null;

  async function herroep(a: Aankoop) {
    const vraag = a.soort === "pakket"
      ? `Pakket van ${a.coach_voornaam} herroepen? Geplande lessen uit dit pakket vervallen en je krijgt ${euro(a.terug_cent)} terug.`
      : `Les met ${a.coach_voornaam} herroepen? De les vervalt en je krijgt ${euro(a.terug_cent)} terug.`;
    if (!confirm(vraag)) return;
    setBezig(a.id); setFout(""); setKlaar("");
    try {
      const { data, error } = await supabase.rpc("herroep_coachaankoop", { p_soort: a.soort, p_id: a.id });
      if (error) throw error;
      if (data) await verwerkGeld();
      setKlaar(`Herroepen. Je krijgt ${euro(a.terug_cent)} terug op de rekening of kaart waarmee je betaalde (meestal binnen 5 tot 10 werkdagen).`);
      await laad(); await opnieuw();
    } catch (e) { setFout(errText(e)); } finally { setBezig(""); }
  }

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <b>↩️ Bedenktijd</b>
        <button className="link" onClick={() => setOpen(!open)}>{open ? "Sluiten" : "Aankoop herroepen"}</button>
      </div>
      {!open && <p className="muted" style={{ margin: ".25rem 0" }}>Spijt van een aankoop? Je hebt 14 dagen bedenktijd.</p>}
      {open && <>
        <p className="muted">Binnen 14 dagen na betalen kun je herroepen. Je krijgt het geld terug voor lessen die nog niet gegeven zijn.</p>
        {lijst.map((a) => (
          <div key={a.id} className="row" style={{ justifyContent: "space-between", margin: ".5rem 0" }}>
            <span>{a.omschrijving} met {a.coach_voornaam} · {euro(a.bedrag_cent)}<br />
              <span className="muted">{a.herroepen
                ? `Herroepen · ${euro(a.terug_cent)} ${a.terugbetaald ? "teruggestort" : "wordt teruggestort"}`
                : `Herroepen kan tot ${tijdTekst(a.herroepbaar_tot)}`}</span></span>
            {a.herroepbaar && <button className="secondary" disabled={!!bezig} onClick={() => herroep(a)}>
              {bezig === a.id ? "Even geduld…" : "Herroepen"}</button>}
          </div>
        ))}
        {fout && <div className="error">{fout}</div>}
      </>}
      {klaar && <div className="ok">{klaar}</div>}
    </div>
  );
}
