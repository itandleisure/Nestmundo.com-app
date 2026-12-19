import Versie from "../../components/Versie";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { supabase, type Member } from "../../lib/supabase";
import ChildSettings from "./ChildSettings";
import ProfielEdit from "../../components/ProfielEdit";
import Vinkjes from "../../components/Vinkjes";
import { GezinTalen, PersoonTalen } from "../../components/Talen";
import { GezinLand } from "../../components/LandKeuze";
import { HOME_SECTIONS, LEARN_SUBJECTS } from "../../lib/sections";
import Leerstof from "./Leerstof";
import ProfielFilmpjes from "../../components/ProfielFilmpjes";
import OnderdeelAan from "../../components/OnderdeelAan";
import Invite from "./Invite";
import Device from "./Device";
import Support from "./Support";
import Abonnement from "./Abonnement";
import VriendenUitnodigen from "./VriendenUitnodigen";
import GezinOpheffen from "../../components/GezinOpheffen";
import { ui } from "../../lib/taalpakket";
import { FamilieGroet } from "../../huisstijl/Maatje";
import { PushInstelling } from "../../components/OuderPush";
import { bandInfo, type AgeBand } from "../../lib/ageBands";

const TABS = [
  { id: "profielen", icoon: "👤", label: ui("ui.ouder.beheer.profielen"), kleur: "#f7ebc8" },
  { id: "gezin", icoon: "👨‍👩‍👧", label: ui("ui.ouder.beheer.gezin"), kleur: "#e3ebdc" },
  { id: "tablet", icoon: "📱", label: ui("ui.ouder.beheer.tablet"), kleur: "#dcefe6" },
  { id: "meldingen", icoon: "🔔", label: ui("ui.ouder.beheer.meldingen"), kleur: "#e4e2f5" },
  { id: "abonnement", icoon: "⭐", label: ui("ui.ouder.beheer.abonnement"), kleur: "#fbe7a8" },
  { id: "vrienden", icoon: "🎁", label: ui("ui.ouder.beheer.vrienden"), kleur: "#f6dbe6" },
  { id: "hulp", icoon: "💬", label: ui("ui.ouder.beheer.hulp"), kleur: "#fde2cf" },
] as const;
type Tab = (typeof TABS)[number]["id"];
const TAB_KEY = "nestmundo.beheer.tab";
// Vroegere knoppen Speeltijd en Leerstof zitten nu in het profiel van elk kind.
// Filmpjes ook: kanalen zet je nu per persoon aan in diens profiel.
const OUD: Record<string, Deel> = { speeltijd: "speeltijd", leerstof: "leren", filmpjes: "filmpjes" };
const rol = (r: string) => ui(`ui.ouder.beheer.rol_${r}`);

// Onderdelen binnen een profiel. Kinderen: speeltijd, leren, spelletjes en profiel. Jijzelf: profiel, startscherm en leren.
type Deel = "speeltijd" | "leren" | "spellen" | "filmpjes" | "profiel" | "startscherm";
const KIND_DELEN: { id: Deel; icoon: string; label: string }[] = [
  { id: "speeltijd", icoon: "⏱️", label: ui("ui.ouder.beheer.speeltijd") },
  { id: "leren", icoon: "📚", label: ui("ui.ouder.beheer.deel_leren") },
  { id: "spellen", icoon: "🎮", label: ui("ui.ouder.beheer.deel_spellen") },
  { id: "filmpjes", icoon: "📺", label: ui("ui.ouder.beheer.filmpjes") },
  { id: "profiel", icoon: "🙂", label: ui("ui.ouder.beheer.deel_profiel") },
];
const MIJN_DELEN: { id: Deel; icoon: string; label: string }[] = [
  { id: "profiel", icoon: "🙂", label: ui("ui.ouder.beheer.deel_profiel") },
  { id: "startscherm", icoon: "🏠", label: ui("ui.ouder.beheer.deel_startscherm") },
  { id: "leren", icoon: "📚", label: ui("ui.ouder.beheer.deel_leren") },
  { id: "filmpjes", icoon: "📺", label: ui("ui.ouder.beheer.filmpjes") },
];

// Beheer voor ouders: knoppen bovenaan, één onderdeel tegelijk. De laatst gekozen knop wordt onthouden.
// Onder Profielen staat elk gezinslid; tik je erop, dan staan alle instellingen voor die persoon bij elkaar.
// ?tab=...&kind=...&deel=... opent meteen een onderdeel (gebruikt door snelkoppelingen op het startscherm).
export default function Beheer() {
  const { family, member: me, reload } = useSession();
  const [params, setParams] = useSearchParams();
  const [members, setMembers] = useState<Member[]>([]);
  const gevraagd = params.get("tab") ?? "";
  const tab: Tab = TABS.some((x) => x.id === gevraagd) ? gevraagd as Tab
    : OUD[gevraagd] || params.get("kind") ? "profielen"
    : (() => { const t = localStorage.getItem(TAB_KEY) ?? ""; return TABS.some((x) => x.id === t) ? t as Tab : "profielen"; })();

  const load = useCallback(async () => {
    if (!family) return;
    const { data } = await supabase.from("family_members")
      .select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at, home_sections, learn_subjects, games, language, learn_language")
      .eq("family_id", family.id).order("created_at");
    setMembers((data as Member[]) ?? []);
  }, [family]);
  useEffect(() => { load(); }, [load]);

  const kids = members.filter((m) => m.role === "child");
  const meRow = members.find((m) => m.id === me?.id);
  // Profielen die je hier kunt instellen: jijzelf en de kinderen.
  const people = [...(meRow ? [meRow] : []), ...kids];
  const gekozen = people.find((p) => p.id === params.get("kind"));
  const isMe = !!gekozen && gekozen.id === meRow?.id;
  const delen = isMe ? MIJN_DELEN : KIND_DELEN;
  const deelGevraagd = (params.get("deel") ?? OUD[gevraagd] ?? "") as Deel;
  const deel: Deel = delen.some((d) => d.id === deelGevraagd) ? deelGevraagd : delen[0].id;
  const saved = () => { load(); reload(); };
  const choose = (t: Tab) => { localStorage.setItem(TAB_KEY, t); setParams({ tab: t }, { replace: true }); };
  const openProfiel = (id: string) => setParams({ tab: "profielen", kind: id });
  const kiesDeel = (d: Deel) => gekozen && setParams({ tab: "profielen", kind: gekozen.id, deel: d }, { replace: true });
  const naarProfielen = () => setParams({ tab: "profielen" });

  const profielLijst = (
    <>
      <p className="muted">{ui("ui.ouder.beheer.kies_een_profiel")}</p>
      <div className="profiel-tegels">
        {people.map((p) => (
          <button key={p.id} onClick={() => openProfiel(p.id)}>
            <span className="avatar">{p.avatar}</span>
            <strong>{p.display_name}</strong>
            <span className="muted">{p.id === meRow?.id ? ui("ui.ouder.beheer.jij") : p.age_band ? bandInfo(p.age_band as AgeBand).label : rol(p.role)}</span>
          </button>
        ))}
        <Link to="/kind-toevoegen" className="nieuw">
          <span className="avatar">➕</span>
          <strong>{ui("ui.ouder.beheer.kind_toevoegen").replace(/^➕\s*/, "")}</strong>
        </Link>
      </div>
      {kids.length === 0 && <p className="muted">{ui("ui.ouder.beheer.je_hebt_nog_geen_kinderen")}</p>}
    </>
  );

  const profiel = gekozen && (
    <>
      <p><button className="link" onClick={naarProfielen}>{ui("ui.ouder.beheer.alle_profielen")}</button></p>
      <div className="profiel-kop">
        <span className="avatar">{gekozen.avatar}</span>
        <div><h2>{gekozen.display_name}</h2>
          <span className="muted">{isMe ? ui("ui.ouder.beheer.jij") : gekozen.age_band ? bandInfo(gekozen.age_band as AgeBand).label : rol(gekozen.role)}</span></div>
      </div>
      <nav className="profiel-delen" role="tablist">
        {delen.map((d) => (
          <button key={d.id} role="tab" aria-selected={deel === d.id} className={deel === d.id ? "on" : ""} onClick={() => kiesDeel(d.id)}>
            <span className="icon" aria-hidden>{d.icoon}</span>{d.label}</button>
        ))}
      </nav>
      {isMe ? <>
        {deel === "profiel" && <>
          <ProfielEdit key={`p-${gekozen.id}`} member={gekozen} title={ui("ui.ouder.beheer.mijn_profiel")} onSaved={saved} />
          <PersoonTalen key={`t-${gekozen.id}`} member={gekozen} family={family} title={ui("ui.ouder.beheer.mijn_talen")} onSaved={saved} />
        </>}
        {deel === "startscherm" && <Vinkjes key={`h-${gekozen.id}`} member={gekozen} column="home_sections" items={HOME_SECTIONS} onSaved={saved}
          title={ui("ui.ouder.beheer.mijn_startscherm")} uitleg={ui("ui.ouder.beheer.welke_tegels_wil_je_zelf")} />}
        {deel === "filmpjes" && <ProfielFilmpjes key={`f-${gekozen.id}`} member={gekozen} />}
        {deel === "leren" && <Vinkjes key={`l-${gekozen.id}`} member={gekozen} column="learn_subjects" items={LEARN_SUBJECTS} onSaved={saved}
          title={ui("ui.ouder.beheer.mijn_vakken_in_leren")} uitleg={ui("ui.ouder.beheer.welke_vakken_wil_je_zelf")} />}
      </> : <>
        {(deel === "speeltijd" || deel === "profiel") && <ChildSettings key={`${gekozen.id}-${deel}`} memberId={gekozen.id} embedded deel={deel} onChanged={saved} />}
        {deel === "filmpjes" && <OnderdeelAan key={`fa-${gekozen.id}`} kid={gekozen} onderdeel="videos" />}
        {deel === "filmpjes" && <ProfielFilmpjes key={`f-${gekozen.id}`} member={gekozen} />}
        {deel === "leren" && <OnderdeelAan key={`la-${gekozen.id}`} kid={gekozen} onderdeel="learn" />}
        {deel === "spellen" && <OnderdeelAan key={`sa-${gekozen.id}`} kid={gekozen} onderdeel="games" />}
        {(deel === "leren" || deel === "spellen") && <Leerstof key={`${gekozen.id}-${deel}`} kid={gekozen} deel={deel} onChanged={saved} />}
      </>}
    </>
  );

  return (
    <>
      <TopBar />
      <div className="wrap">
        <p><Link to="/">{ui("ui.ouder.beheer.terug")}</Link></p>
        <h1>{ui("ui.ouder.beheer.beheer")}</h1>
        {/* In een geopend profiel staat alleen dat profiel in beeld; terug via Alle profielen. */}
        {!(tab === "profielen" && gekozen) && <FamilieGroet naam="opa" tekst={ui("ui.ouder.beheer.familie_groet")} />}
        {!(tab === "profielen" && gekozen) && <nav className="beheer-tegels" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => choose(t.id)} style={{ background: t.kleur }}>
              <span className="icon">{t.icoon}</span>{t.label}
            </button>
          ))}
        </nav>}

        {tab === "profielen" && (gekozen ? profiel : profielLijst)}
        {tab === "gezin" && <>
          {family && <GezinLand key={`land-${family.id}`} family={family} onSaved={saved} />}
          {family && <GezinTalen key={family.id} family={family} onSaved={saved} />}
          <div className="card">
            <h2>{ui("ui.ouder.beheer.gezinsleden")}</h2>
            {members.map((m) => people.some((p) => p.id === m.id)
              ? <p key={m.id}><button className="link" onClick={() => openProfiel(m.id)}>{m.avatar} {m.display_name}</button> <span className="muted">({rol(m.role)})</span></p>
              : <p key={m.id}>{m.avatar} {m.display_name} <span className="muted">({rol(m.role)})</span></p>)}
            <Link className="btn secondary" to="/kind-toevoegen">{ui("ui.ouder.beheer.kind_toevoegen")}</Link>
          </div>
          <Invite embedded />
          {me?.role === "owner" && family && <GezinOpheffen gezinsnaam={family.name} />}
        </>}
        {tab === "tablet" && <Device embedded />}
        {tab === "meldingen" && <PushInstelling />}
        {tab === "abonnement" && <Abonnement embedded />}
        {tab === "vrienden" && <VriendenUitnodigen />}
        {tab === "hulp" && <Support embedded />}
        <Versie />
      </div>
    </>
  );
}
