import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { errText, supabase, type Member } from "../../lib/supabase";
import { useSession } from "../../lib/session";
import ChildForm from "../../components/ChildForm";
import TopBar from "../../components/TopBar";
import { LandKeuze } from "../../components/LandKeuze";
import { raadLand, tijdzoneVoor } from "../../lib/tijdzones";

const LANGS = [
  { key: "nl", label: "Nederlands", flag: "🇳🇱" },
  { key: "es", label: "Español", flag: "🇪🇸" },
  { key: "en", label: "English", flag: "🇬🇧" },
];
const GOALS = [
  { key: "taal", label: "Kinderen leren een nieuwe taal", emoji: "🗣️" },
  { key: "schermtijd", label: "Schermtijd in balans", emoji: "⏱️" },
  { key: "leren", label: "Rekenen en lezen oefenen", emoji: "🧮" },
  { key: "opaoma", label: "Contact met opa en oma", emoji: "👵" },
  { key: "verhuizing", label: "Hulp bij de verhuizing naar Spanje", emoji: "🧳" },
  { key: "veilig", label: "Veilige filmpjes en spelletjes", emoji: "🛡️" },
];

export default function Onboarding() {
  const { member, family, reload } = useSession();
  const nav = useNavigate();
  const [step, setStep] = useState(member ? 3 : 0);
  const [language, setLanguage] = useState("nl");
  const [learn, setLearn] = useState("es");
  const [goals, setGoals] = useState<string[]>(["taal", "schermtijd"]);
  const [familyName, setFamilyName] = useState("");
  const [parentName, setParentName] = useState("");
  const [land, setLand] = useState<string | null>(() => raadLand());
  const [tijdzone, setTijdzone] = useState(() => { const l = raadLand(); return l ? tijdzoneVoor(l) : "Europe/Madrid"; });
  const [kids, setKids] = useState<Member[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => { if (member && step < 3) setStep(3); }, [member, step]);

  async function loadKids() {
    if (!family) return;
    const { data } = await supabase.from("family_members")
      .select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at, home_sections, learn_subjects, games, language, learn_language")
      .eq("family_id", family.id).eq("role", "child").order("created_at");
    setKids((data as Member[]) ?? []);
  }
  useEffect(() => { loadKids(); }, [family?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function createFamily() {
    setErr("");
    if (!familyName.trim()) return setErr("Vul een naam voor je gezin in.");
    if (!land) return setErr("Kies in welk land jullie wonen.");
    const { data: fid, error } = await supabase.rpc("create_family", {
      p_name: familyName.trim(), p_language: language, p_learn_language: learn,
      p_goals: goals, p_parent_name: parentName.trim() || null,
    });
    if (error) return setErr(errText(error));
    // Land en tijdzone apart opslaan; mislukt dat, dan kan de ouder het later in Beheer → Gezin zetten.
    if (fid) await supabase.from("families").update({ land, timezone: tijdzone }).eq("id", fid as string);
    await reload();
    setStep(3);
  }

  async function finish() {
    if (!family) return;
    await supabase.rpc("finish_onboarding", { p_family_id: family.id });
    await reload();
    nav("/");
  }

  const total = 5;
  return (
    <>
      <TopBar />
      <div className="wrap" style={{ maxWidth: 620 }}>
        <div className="steps">{Array.from({ length: total }, (_, i) => <span key={i} className={i <= step ? "on" : ""} />)}</div>

        {step === 0 && <div className="card">
          <h1>Welkom bij Nestmundo 👋</h1>
          <p>We stellen je gezin in een paar stappen in. Dat duurt ongeveer drie minuten.</p>
          <label>In welke taal wil je de app gebruiken?</label>
          <div className="row">{LANGS.map((l) => (
            <button type="button" key={l.key} className={`chip ${language === l.key ? "on" : ""}`} onClick={() => setLanguage(l.key)}>{l.flag} {l.label}</button>
          ))}</div>
          <label>Welke taal leren de kinderen?</label>
          <div className="row">{LANGS.map((l) => (
            <button type="button" key={l.key} className={`chip ${learn === l.key ? "on" : ""}`} onClick={() => setLearn(l.key)}>{l.flag} {l.label}</button>
          ))}</div>
          <p className="muted" style={{ marginTop: ".75rem" }}>De app is in deze eerste versie alleen in het Nederlands. Je keuze bewaren we al.</p>
          <button style={{ marginTop: "1rem" }} onClick={() => setStep(1)}>Volgende</button>
        </div>}

        {step === 1 && <div className="card">
          <h1>Wat wil je bereiken?</h1>
          <p className="muted">Kies wat bij jullie past. Je kunt dit later aanpassen.</p>
          <div className="row">{GOALS.map((g) => (
            <button type="button" key={g.key} className={`chip ${goals.includes(g.key) ? "on" : ""}`}
              onClick={() => setGoals((s) => s.includes(g.key) ? s.filter((x) => x !== g.key) : [...s, g.key])}>
              {g.emoji} {g.label}</button>
          ))}</div>
          <div className="row" style={{ marginTop: "1rem" }}>
            <button className="secondary" onClick={() => setStep(0)}>Terug</button>
            <button onClick={() => setStep(2)}>Volgende</button>
          </div>
        </div>}

        {step === 2 && <div className="card">
          <h1>Jullie gezin</h1>
          <label htmlFor="fname">Naam van het gezin</label>
          <input id="fname" type="text" maxLength={80} placeholder="Bijvoorbeeld: Familie Jansen" value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
          <label htmlFor="pname">Hoe noemen de kinderen jou?</label>
          <input id="pname" type="text" maxLength={40} placeholder="Bijvoorbeeld: Mama of Papa" value={parentName} onChange={(e) => setParentName(e.target.value)} />
          <label htmlFor="land">In welk land wonen jullie?</label>
          <LandKeuze land={land} tijdzone={tijdzone} onChange={(l, t) => { setLand(l); setTijdzone(t); }} />
          <p className="muted" style={{ marginTop: ".25rem" }}>Zo begint de speeltijd elke nacht om 00:00 in jullie eigen tijd opnieuw.</p>
          <p className="muted" style={{ marginTop: ".75rem" }}>Jij wordt de hoofdouder: je beheert het gezin en later ook het abonnement.</p>
          {err && <div className="error">{err}</div>}
          <div className="row" style={{ marginTop: "1rem" }}>
            <button className="secondary" onClick={() => setStep(1)}>Terug</button>
            <button onClick={createFamily}>Gezin aanmaken</button>
          </div>
        </div>}

        {step === 3 && family && <div className="card">
          <h1>Kinderen toevoegen</h1>
          {kids.length > 0 && <div className="row" style={{ marginBottom: ".5rem" }}>
            {kids.map((k) => <span key={k.id} className="chip on">{k.avatar} {k.display_name}</span>)}
          </div>}
          <ChildForm familyId={family.id} onDone={loadKids} />
          <hr style={{ margin: "1.5rem 0", border: 0, borderTop: "1px solid var(--lijn)" }} />
          <button onClick={() => setStep(4)} disabled={kids.length === 0}>
            {kids.length ? "Klaar met kinderen toevoegen" : "Voeg eerst een kind toe"}</button>
          {kids.length === 0 && <p><button className="link" onClick={() => setStep(4)}>Later doen</button></p>}
        </div>}

        {step === 4 && <div className="card">
          <h1>Alles staat klaar 🎉</h1>
          <p>Standaard krijgt elk kind 30 minuten speeltijd per dag. Elke 10 goede antwoorden is een sticker, en een vol
            stickerboek (8 stickers) geeft 30 minuten extra speeltijd, tot 45 minuten per dag. Filmpjes mogen maximaal 20 minuten per dag. Je kunt dit per kind aanpassen.</p>
          <p>Volgende stappen: kies YouTube-kanalen voor de kinderen en zet de tablet klaar voor inloggen met de plaatjescode.</p>
          <button onClick={finish}>Naar mijn gezin</button>
        </div>}
      </div>
    </>
  );
}
