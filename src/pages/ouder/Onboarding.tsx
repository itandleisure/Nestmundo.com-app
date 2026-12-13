import { talen } from "../../lib/lang";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { errText, supabase, type Member } from "../../lib/supabase";
import { useSession } from "../../lib/session";
import ChildForm from "../../components/ChildForm";
import TopBar from "../../components/TopBar";
import { LandKeuze } from "../../components/LandKeuze";
import { raadLand, tijdzoneVoor } from "../../lib/tijdzones";
import { heeftSchermteksten, huidigeLeesTaal, ui, zetLeesTaal } from "../../lib/taalpakket";
import { bewaardeRef, codeControleren, koppelen, vergeetRef } from "../../lib/aanbrengen";

const GOALS = [
  { key: "taal", label: ui("ui.ouder.onboarding.kinderen_leren_een_nieuwe_taal"), emoji: "🗣️" },
  { key: "schermtijd", label: ui("ui.ouder.onboarding.schermtijd_in_balans"), emoji: "⏱️" },
  { key: "leren", label: ui("ui.ouder.onboarding.rekenen_en_lezen_oefenen"), emoji: "🧮" },
  { key: "opaoma", label: ui("ui.ouder.onboarding.contact_met_opa_en_oma"), emoji: "👵" },
  { key: "verhuizing", label: ui("ui.ouder.onboarding.hulp_bij_de_verhuizing_naar"), emoji: "🧳" },
  { key: "veilig", label: ui("ui.ouder.onboarding.veilige_filmpjes_en_spelletjes"), emoji: "🛡️" },
];

// De gekozen taal, zodat hij na de herstart (zie kiesTaal) nog gekozen staat.
const GEKOZEN_TAAL = "nestmundo.onboarding.taal";

export default function Onboarding() {
  const { member, family, reload } = useSession();
  const nav = useNavigate();
  const [step, setStep] = useState(member ? 3 : 0);
  const [language, setLanguage] = useState(() => {
    try { return sessionStorage.getItem(GEKOZEN_TAAL) ?? huidigeLeesTaal(); } catch { return huidigeLeesTaal(); }
  });
  const [learn, setLearn] = useState("es");
  const [goals, setGoals] = useState<string[]>(["taal", "schermtijd"]);
  const [familyName, setFamilyName] = useState("");
  const [parentName, setParentName] = useState("");
  const [land, setLand] = useState<string | null>(() => raadLand());
  const [tijdzone, setTijdzone] = useState(() => { const l = raadLand(); return l ? tijdzoneVoor(l) : "Europe/Madrid"; });
  const [kids, setKids] = useState<Member[]>([]);
  const [err, setErr] = useState("");
  // Aanbrengen: kortingscode van een ander gezin of partner (uit de link, Google Play of zelf ingetypt).
  const [code, setCode] = useState(() => bewaardeRef() ?? "");

  useEffect(() => { if (member && step < 3) setStep(3); }, [member, step]);

  // Meteen in de gekozen taal verder (als die taal alle schermen heeft); de app start daarvoor even opnieuw.
  function kiesTaal(taal: string) {
    setLanguage(taal);
    try { sessionStorage.setItem(GEKOZEN_TAAL, taal); } catch { /* dan na de herstart de taal van de schermen */ }
    if (zetLeesTaal(taal)) window.location.reload();
  }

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
    if (!familyName.trim()) return setErr(ui("ui.ouder.onboarding.vul_een_naam_voor_je"));
    if (!land) return setErr(ui("ui.ouder.onboarding.kies_in_welk_land_jullie"));
    if (code.trim()) {
      const c = await codeControleren(code).catch(() => ({ geldig: true }));
      if (!c.geldig) return setErr(ui("ui.ouder.aanbrengen.fout_onbekend"));
    }
    const { data: fid, error } = await supabase.rpc("create_family", {
      p_name: familyName.trim(), p_language: language, p_learn_language: learn,
      p_goals: goals, p_parent_name: parentName.trim() || null,
    });
    if (error) return setErr(errText(error));
    // Land en tijdzone apart opslaan; mislukt dat, dan kan de ouder het later in Beheer → Gezin zetten.
    if (fid) await supabase.from("families").update({ land, timezone: tijdzone }).eq("id", fid as string);
    // Kortingscode koppelen; mislukt het, dan kan de ouder hem later bij Abonnement invullen.
    if (fid && code.trim()) { await koppelen(fid as string, code).catch(() => null); vergeetRef(); }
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
          <h1>{ui("ui.ouder.onboarding.welkom_bij_nestmundo")}</h1>
          <p>{ui("ui.ouder.onboarding.we_stellen_je_gezin_in")}</p>
          <label>{ui("ui.ouder.onboarding.in_welke_taal_wil_je")}</label>
          <div className="row">{talen().map((l) => (
            <button type="button" key={l.key} className={`chip ${language === l.key ? "on" : ""}`} onClick={() => kiesTaal(l.key)}>{l.flag} {l.label}</button>
          ))}</div>
          <label>{ui("ui.ouder.onboarding.welke_taal_leren_de_kinderen")}</label>
          <div className="row">{talen().map((l) => (
            <button type="button" key={l.key} className={`chip ${learn === l.key ? "on" : ""}`} onClick={() => setLearn(l.key)}>{l.flag} {l.label}</button>
          ))}</div>
          {!heeftSchermteksten(language) && <p className="muted" style={{ marginTop: ".75rem" }}>{ui("ui.ouder.onboarding.de_app_is_in_deze")}</p>}
          <button style={{ marginTop: "1rem" }} onClick={() => setStep(1)}>{ui("ui.ouder.onboarding.volgende")}</button>
        </div>}

        {step === 1 && <div className="card">
          <h1>{ui("ui.ouder.onboarding.wat_wil_je_bereiken")}</h1>
          <p className="muted">{ui("ui.ouder.onboarding.kies_wat_bij_jullie_past")}</p>
          <div className="row">{GOALS.map((g) => (
            <button type="button" key={g.key} className={`chip ${goals.includes(g.key) ? "on" : ""}`}
              onClick={() => setGoals((s) => s.includes(g.key) ? s.filter((x) => x !== g.key) : [...s, g.key])}>
              {g.emoji} {g.label}</button>
          ))}</div>
          <div className="row" style={{ marginTop: "1rem" }}>
            <button className="secondary" onClick={() => setStep(0)}>{ui("ui.ouder.onboarding.terug")}</button>
            <button onClick={() => setStep(2)}>{ui("ui.ouder.onboarding.volgende")}</button>
          </div>
        </div>}

        {step === 2 && <div className="card">
          <h1>{ui("ui.ouder.onboarding.jullie_gezin")}</h1>
          <label htmlFor="fname">{ui("ui.ouder.onboarding.naam_van_het_gezin")}</label>
          <input id="fname" type="text" maxLength={80} placeholder={ui("ui.ouder.onboarding.bijvoorbeeld_familie_jansen")} value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
          <label htmlFor="pname">{ui("ui.ouder.onboarding.hoe_noemen_de_kinderen_jou")}</label>
          <input id="pname" type="text" maxLength={40} placeholder={ui("ui.ouder.onboarding.bijvoorbeeld_mama_of_papa")} value={parentName} onChange={(e) => setParentName(e.target.value)} />
          <label htmlFor="land">{ui("ui.ouder.onboarding.in_welk_land_wonen_jullie")}</label>
          <LandKeuze land={land} tijdzone={tijdzone} onChange={(l, t) => { setLand(l); setTijdzone(t); }} />
          <p className="muted" style={{ marginTop: ".25rem" }}>{ui("ui.ouder.onboarding.zo_begint_de_speeltijd_elke")}</p>
          <label htmlFor="kortingscode">{ui("ui.ouder.onboarding.kortingscode")}</label>
          <input id="kortingscode" type="text" autoCapitalize="characters" autoComplete="off" maxLength={24}
            placeholder="ABC1234" value={code} onChange={(e) => setCode(e.target.value)} />
          <p className="muted" style={{ marginTop: ".25rem" }}>{ui("ui.ouder.onboarding.kortingscode_uitleg")}</p>
          <p className="muted" style={{ marginTop: ".75rem" }}>{ui("ui.ouder.onboarding.jij_wordt_de_hoofdouder_je")}</p>
          {err && <div className="error">{err}</div>}
          <div className="row" style={{ marginTop: "1rem" }}>
            <button className="secondary" onClick={() => setStep(1)}>{ui("ui.ouder.onboarding.terug")}</button>
            <button onClick={createFamily}>{ui("ui.ouder.onboarding.gezin_aanmaken")}</button>
          </div>
        </div>}

        {step === 3 && family && <div className="card">
          <h1>{ui("ui.ouder.onboarding.kinderen_toevoegen")}</h1>
          {kids.length > 0 && <div className="row" style={{ marginBottom: ".5rem" }}>
            {kids.map((k) => <span key={k.id} className="chip on">{k.avatar} {k.display_name}</span>)}
          </div>}
          <ChildForm familyId={family.id} onDone={loadKids} />
          <hr style={{ margin: "1.5rem 0", border: 0, borderTop: "1px solid var(--lijn)" }} />
          <button onClick={() => setStep(4)} disabled={kids.length === 0}>
            {kids.length ? ui("ui.ouder.onboarding.klaar_met_kinderen_toevoegen") : ui("ui.ouder.onboarding.voeg_eerst_een_kind_toe")}</button>
          {kids.length === 0 && <p><button className="link" onClick={() => setStep(4)}>{ui("ui.ouder.onboarding.later_doen")}</button></p>}
        </div>}

        {step === 4 && <div className="card">
          <h1>{ui("ui.ouder.onboarding.alles_staat_klaar")}</h1>
          <p>{ui("ui.ouder.onboarding.standaard_krijgt_elk_kind_30")}</p>
          <p>{ui("ui.ouder.onboarding.volgende_stappen_kies_youtube_kanalen")}</p>
          <button onClick={finish}>{ui("ui.ouder.onboarding.naar_mijn_gezin")}</button>
        </div>}
      </div>
    </>
  );
}
