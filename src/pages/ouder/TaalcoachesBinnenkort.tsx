import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { TALEN } from "../../lib/coaches";

type Aanmelding = { talen: string[]; voor: string[]; created_at: string };

// Zolang er nog geen coaches te boeken zijn: uitleg (pijnpunt, hoe het werkt, meekijken) en een wachtlijst.
export default function TaalcoachesBinnenkort() {
  const { family } = useSession();
  const formRef = useRef<HTMLDivElement>(null);
  const [aanmelding, setAanmelding] = useState<Aanmelding | null | undefined>(undefined);
  const [talen, setTalen] = useState<string[]>(["es"]);
  const [voor, setVoor] = useState<string[]>(["kinderen"]);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const [heeftLessen, setHeeftLessen] = useState(false);

  useEffect(() => {
    if (!family) return;
    supabase.rpc("mijn_coach_wachtlijst", { p_family_id: family.id }).then(({ data }) => {
      const a = (data as Aanmelding[] | null)?.[0] ?? null;
      setAanmelding(a);
      if (a) { setTalen(a.talen); setVoor(a.voor); }
    });
    // Een testles (door de beheerder ingepland) kan er al zijn, ook al zijn er nog geen coaches te boeken.
    supabase.rpc("mijn_coachlessen", { p_family_id: family.id }).then(({ data }) => setHeeftLessen(((data as unknown[]) ?? []).length > 0));
  }, [family]);

  const wissel = (lijst: string[], zet: (l: string[]) => void, w: string) =>
    zet(lijst.includes(w) ? lijst.filter((x) => x !== w) : [...lijst, w]);

  async function bewaar(aan: boolean) {
    if (!family) return;
    setBezig(true); setFout("");
    const { error } = await supabase.rpc("zet_op_coach_wachtlijst", { p_family_id: family.id, p_talen: talen, p_voor: voor, p_aan: aan });
    setBezig(false);
    if (error) { setFout(errText(error)); return; }
    setAanmelding(aan ? { talen, voor, created_at: new Date().toISOString() } : null);
  }

  const naarFormulier = () => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="tc-landing">
      {heeftLessen && <p><Link className="btn terra" to="/taalcoaches/lessen">📅 Onze lessen</Link></p>}
      <div className="tc-hero">
        <span className="tc-label">Binnenkort</span>
        <h1>Je kind leert de nieuwe taal van een echte leraar. En jij kijkt gewoon mee.</h1>
        <p>Live videolessen in de app met gescreende taalcoaches. Spaans, Nederlands en Engels, voor kinderen én voor jezelf.</p>
        {aanmelding
          ? <p className="tc-staat">✅ Jullie staan op de wachtlijst</p>
          : <button className="terra" onClick={naarFormulier}>Zet ons op de wachtlijst</button>}
      </div>

      <div className="card">
        <h2>Herken je dit?</h2>
        <p>Je kind moet straks meekomen op een Spaanse school, of juist zijn Nederlands bijhouden. Een bijlesleraar via een
          advertentie of een groepsapp? Dan zit je kind een uur met een vreemde achter een scherm. Jij staat erbuiten en hebt
          geen idee wat er gezegd wordt, of het klikt en of het wel iets oplevert.</p>
        <p><b>Bij NestMundo hoef je je kind niet los te laten.</b></p>
      </div>

      <div className="card tc-meekijken">
        <div className="tc-icoon">👀</div>
        <h2>Jij kijkt mee, wanneer je wilt</h2>
        <p>Open de les op je eigen telefoon, waar je ook bent: in de keuken, op je werk of in de trein. Je ziet en hoort alles
          wat de coach en je kind zeggen en laten zien.</p>
        <p>Jouw microfoon en camera staan uit, dus je kind en de coach worden niet afgeleid. De coach ziet wel dat er een
          ouder meekijkt. Meekijken is niet verplicht: je kiest het zelf, elke les opnieuw.</p>
      </div>

      <div className="card">
        <h2>Zo werkt het</h2>
        <ol className="tc-stappen">
          <li><b>Kies een coach</b><span>Op taal, leeftijdsgroep en prijs. Alle coaches zijn door ons gesproken en gescreend.</span></li>
          <li><b>Gratis kennismaken</b><span>Een kwartiertje om te kijken of het klikt, zonder kosten.</span></li>
          <li><b>Lessen van een uur</b><span>Gewoon in de app, op een tijd die jullie past. Los of voordelig met een pakket van 10.</span></li>
          <li><b>Verslag en huiswerk</b><span>Na elke les lees je wat er gedaan is. Het huiswerk oefent je kind in NestMundo.</span></li>
        </ol>
      </div>

      <div className="card">
        <h2>Veilig, zonder gedoe</h2>
        <ul className="tc-veilig">
          <li>🛡️ Coaches voor kinderen hebben een geldig bewijs van goed gedrag (VOG of Spaans certificaat).</li>
          <li>🔒 De coach ziet alleen de voornaam en leeftijdsgroep. Geen telefoonnummers, geen contact buiten de app.</li>
          <li>🎥 Lessen worden niet opgenomen.</li>
          <li>🚩 Je kind kan met één tik melden als iets niet goed voelt. De coach gaat dan meteen op pauze.</li>
          <li>↩️ Annuleren kan kosteloos tot 24 uur van tevoren.</li>
        </ul>
      </div>

      <div className="card tc-form" ref={formRef}>
        <h2>{aanmelding ? "Jullie staan op de wachtlijst 🎉" : "Zet ons op de wachtlijst"}</h2>
        <p className="muted">{aanmelding
          ? "Zodra de eerste coaches er zijn, laten we het jullie weten. Je kunt je keuze hieronder nog aanpassen."
          : "We laten het je één keer weten zodra de eerste coaches er zijn. Zo helpen jullie ons ook de juiste coaches te zoeken."}</p>
        <label>Welke taal?</label>
        <div className="row">
          {Object.entries(TALEN).map(([code, naam]) => (
            <button key={code} className={`chip ${talen.includes(code) ? "on" : ""}`} onClick={() => wissel(talen, setTalen, code)}>{naam}</button>
          ))}
        </div>
        <label>Voor wie?</label>
        <div className="row">
          <button className={`chip ${voor.includes("kinderen") ? "on" : ""}`} onClick={() => wissel(voor, setVoor, "kinderen")}>👧 Mijn kinderen</button>
          <button className={`chip ${voor.includes("ouders") ? "on" : ""}`} onClick={() => wissel(voor, setVoor, "ouders")}>🙋 Mijzelf</button>
        </div>
        {fout && <div className="error">{fout}</div>}
        <div className="row" style={{ marginTop: "1rem" }}>
          <button className="terra" disabled={bezig || talen.length === 0 || voor.length === 0} onClick={() => bewaar(true)}>
            {bezig ? "Even geduld…" : aanmelding ? "Keuze bewaren" : "Zet ons op de wachtlijst"}
          </button>
          {aanmelding && <button className="link" disabled={bezig} onClick={() => bewaar(false)}>Afmelden</button>}
        </div>
      </div>

      <p className="muted" style={{ textAlign: "center" }}>Geef je zelf taalles? <Link to="/coach">Meld je aan als taalcoach →</Link></p>
    </div>
  );
}

// Klein label op de tegel van het startscherm zolang er nog geen coaches zijn.
export function TaalcoachesTegelTekst() {
  const [live, setLive] = useState<boolean | null>(null);
  useEffect(() => { supabase.rpc("taalcoaches_live").then(({ data }) => setLive(data === true)); }, []);
  return live === false ? <span className="tile-sub">Binnenkort</span> : null;
}
