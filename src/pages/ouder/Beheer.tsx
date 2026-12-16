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
import Channels from "./Channels";
import Invite from "./Invite";
import Device from "./Device";
import Support from "./Support";
import Abonnement from "./Abonnement";
import VriendenUitnodigen from "./VriendenUitnodigen";
import GezinOpheffen from "../../components/GezinOpheffen";
import { ui } from "../../lib/taalpakket";
import { FamilieGroet } from "../../huisstijl/Maatje";

const TABS = [
  { id: "speeltijd", icoon: "🎮", label: ui("ui.ouder.beheer.speeltijd"), kleur: "#dde6f2" },
  { id: "leerstof", icoon: "📚", label: ui("ui.ouder.beheer.leerstof"), kleur: "#f7ebc8" },
  { id: "filmpjes", icoon: "📺", label: ui("ui.ouder.beheer.filmpjes"), kleur: "#e8e0f0" },
  { id: "gezin", icoon: "👨‍👩‍👧", label: ui("ui.ouder.beheer.gezin"), kleur: "#e3ebdc" },
  { id: "tablet", icoon: "📱", label: ui("ui.ouder.beheer.tablet"), kleur: "#dcefe6" },
  { id: "abonnement", icoon: "⭐", label: ui("ui.ouder.beheer.abonnement"), kleur: "#fbe7a8" },
  { id: "vrienden", icoon: "🎁", label: ui("ui.ouder.beheer.vrienden"), kleur: "#f6dbe6" },
  { id: "hulp", icoon: "💬", label: ui("ui.ouder.beheer.hulp"), kleur: "#fde2cf" },
] as const;
type Tab = (typeof TABS)[number]["id"];
const TAB_KEY = "nestmundo.beheer.tab";
const ROLE = { owner: "hoofdouder", parent: "ouder", grandparent: "familie", child: "kind" } as Record<string, string>;

// Beheer voor ouders: knoppen bovenaan, één onderdeel tegelijk. De laatst gekozen knop wordt onthouden.
// ?tab=... en ?kind=... openen meteen een onderdeel (gebruikt door snelkoppelingen op het startscherm).
export default function Beheer() {
  const { family, member: me, reload } = useSession();
  const [params, setParams] = useSearchParams();
  const [members, setMembers] = useState<Member[]>([]);
  const [tab, setTab] = useState<Tab>(() => {
    const gevraagd = params.get("tab");
    if (TABS.some((x) => x.id === gevraagd)) return gevraagd as Tab;
    if (params.get("kind")) return "speeltijd";
    const t = localStorage.getItem(TAB_KEY);
    return (TABS.some((x) => x.id === t) ? t : "speeltijd") as Tab;
  });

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
  // Personen in de keuzelijst: jijzelf en de kinderen.
  const people = [...(meRow ? [meRow] : []), ...kids];
  const kidId = params.get("kind") && people.some((k) => k.id === params.get("kind")) ? params.get("kind")! : (kids[0]?.id ?? meRow?.id);
  const kid = kids.find((k) => k.id === kidId);
  const isMe = !!meRow && kidId === meRow.id;
  const saved = () => { load(); reload(); };
  const choose = (t: Tab) => { setTab(t); localStorage.setItem(TAB_KEY, t); };
  const pickKid = (id: string) => setParams({ kind: id }, { replace: true });

  const kidPicker = (
    <div className="people">
      {people.map((k) => (
        <button key={k.id} className={`chip ${k.id === kidId ? "on" : ""}`} onClick={() => pickKid(k.id)}>
          {k.avatar} {k.display_name}{k.id === meRow?.id ? " (ik)" : ""}</button>
      ))}
    </div>
  );
  const mijnProfiel = meRow && <>
    <ProfielEdit key={`p-${meRow.id}`} member={meRow} title={ui("ui.ouder.beheer.mijn_profiel")} onSaved={saved} />
    <Vinkjes key={`h-${meRow.id}`} member={meRow} column="home_sections" items={HOME_SECTIONS} onSaved={saved}
      title={ui("ui.ouder.beheer.mijn_startscherm")} uitleg={ui("ui.ouder.beheer.welke_tegels_wil_je_zelf")} />
    <Vinkjes key={`l-${meRow.id}`} member={meRow} column="learn_subjects" items={LEARN_SUBJECTS} onSaved={saved}
      title={ui("ui.ouder.beheer.mijn_vakken_in_leren")} uitleg={ui("ui.ouder.beheer.welke_vakken_wil_je_zelf")} />
    <PersoonTalen key={`t-${meRow.id}`} member={meRow} family={family} title={ui("ui.ouder.beheer.mijn_talen")} onSaved={saved} />
  </>;
  const noKids = <div className="card"><p>{ui("ui.ouder.beheer.je_hebt_nog_geen_kinderen")}</p><Link className="btn" to="/kind-toevoegen">{ui("ui.ouder.beheer.kind_toevoegen")}</Link></div>;

  return (
    <>
      <TopBar />
      <div className="wrap">
        <p><Link to="/">{ui("ui.ouder.beheer.terug")}</Link></p>
        <h1>{ui("ui.ouder.beheer.beheer")}</h1>
        <FamilieGroet naam="opa" tekst={ui("ui.ouder.beheer.familie_groet")} />
        <nav className="beheer-tegels" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => choose(t.id)} style={{ background: t.kleur }}>
              <span className="icon">{t.icoon}</span>{t.label}
            </button>
          ))}
        </nav>

        {(tab === "speeltijd" || tab === "leerstof") && kidPicker}
        {(tab === "speeltijd" || tab === "leerstof") && isMe && mijnProfiel}
        {tab === "speeltijd" && !isMe && (kid ? <ChildSettings key={kid.id} memberId={kid.id} embedded onChanged={load} /> : noKids)}
        {tab === "leerstof" && !isMe && (kid ? <Leerstof key={kid.id} kid={kid} onChanged={load} /> : noKids)}
        {tab === "filmpjes" && <Channels embedded />}
        {tab === "gezin" && <>
          {family && <GezinLand key={`land-${family.id}`} family={family} onSaved={saved} />}
          {family && <GezinTalen key={family.id} family={family} onSaved={saved} />}
          {mijnProfiel}
          <div className="card">
            <h2>{ui("ui.ouder.beheer.gezinsleden")}</h2>
            {members.map((m) => (
              <p key={m.id}>{m.avatar} {m.display_name} <span className="muted">({ROLE[m.role] ?? m.role})</span></p>
            ))}
            <Link className="btn secondary" to="/kind-toevoegen">{ui("ui.ouder.beheer.kind_toevoegen")}</Link>
          </div>
          <Invite embedded />
          {me?.role === "owner" && family && <GezinOpheffen gezinsnaam={family.name} />}
        </>}
        {tab === "tablet" && <Device embedded />}
        {tab === "abonnement" && <Abonnement embedded />}
        {tab === "vrienden" && <VriendenUitnodigen />}
        {tab === "hulp" && <Support embedded />}
        <Versie />
      </div>
    </>
  );
}
