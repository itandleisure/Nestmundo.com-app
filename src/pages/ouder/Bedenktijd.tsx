import { useEffect, useState } from "react";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { euro, tijdTekst, verwerkGeld } from "../../lib/coaches";
import { ui, uiv } from "../../lib/taalpakket";

// Wettelijke bedenktijd van 14 dagen bij lessen die online worden gekocht.
export const AKKOORD_TEKST = "Ik wil dat de lessen binnen de bedenktijd van 14 dagen mogen beginnen. Herroep ik daarna, "
  + ui("ui.ouder.bedenktijd.dan_krijg_ik_het_geld");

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
      ? uiv("ui.ouder.bedenktijd.pakket_van_coach_voornaam_herroepen", { coach_voornaam: a.coach_voornaam, b: euro(a.terug_cent) })
      : uiv("ui.ouder.bedenktijd.les_met_coach_voornaam_herroepen", { coach_voornaam: a.coach_voornaam, b: euro(a.terug_cent) });
    if (!confirm(vraag)) return;
    setBezig(a.id); setFout(""); setKlaar("");
    try {
      const { data, error } = await supabase.rpc("herroep_coachaankoop", { p_soort: a.soort, p_id: a.id });
      if (error) throw error;
      if (data) await verwerkGeld();
      setKlaar(uiv("ui.ouder.bedenktijd.herroepen_je_krijgt_a_terug", { a: euro(a.terug_cent) }));
      await laad(); await opnieuw();
    } catch (e) { setFout(errText(e)); } finally { setBezig(""); }
  }

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <b>{ui("ui.ouder.bedenktijd.bedenktijd")}</b>
        <button className="link" onClick={() => setOpen(!open)}>{open ? ui("ui.ouder.bedenktijd.sluiten") : ui("ui.ouder.bedenktijd.aankoop_herroepen")}</button>
      </div>
      {!open && <p className="muted" style={{ margin: ".25rem 0" }}>{ui("ui.ouder.bedenktijd.spijt_van_een_aankoop_je")}</p>}
      {open && <>
        <p className="muted">{ui("ui.ouder.bedenktijd.binnen_14_dagen_na_betalen")}</p>
        {lijst.map((a) => (
          <div key={a.id} className="row" style={{ justifyContent: "space-between", margin: ".5rem 0" }}>
            <span>{uiv("ui.ouder.bedenktijd.omschrijving_met_coach_voornaam_c", { omschrijving: a.omschrijving, coach_voornaam: a.coach_voornaam, c: euro(a.bedrag_cent) })}<br />
              <span className="muted">{a.herroepen
                ? uiv("ui.ouder.bedenktijd.herroepen_a_b", { a: euro(a.terug_cent), b: a.terugbetaald ? "teruggestort" : ui("ui.ouder.bedenktijd.wordt_teruggestort") })
                : uiv("ui.ouder.bedenktijd.herroepen_kan_tot_a", { a: tijdTekst(a.herroepbaar_tot) })}</span></span>
            {a.herroepbaar && <button className="secondary" disabled={!!bezig} onClick={() => herroep(a)}>
              {bezig === a.id ? ui("ui.ouder.bedenktijd.even_geduld") : ui("ui.ouder.bedenktijd.herroepen")}</button>}
          </div>
        ))}
        {fout && <div className="error">{fout}</div>}
      </>}
      {klaar && <div className="ok">{klaar}</div>}
    </div>
  );
}
