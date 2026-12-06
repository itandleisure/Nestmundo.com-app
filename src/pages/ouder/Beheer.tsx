import Versie from "../../components/Versie";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { supabase, type Member } from "../../lib/supabase";
import ChildSettings from "./ChildSettings";
import Leerstof from "./Leerstof";
import Channels from "./Channels";
import Invite from "./Invite";
import Device from "./Device";
import Support from "./Support";

const TABS = [
  { id: "speeltijd", label: "🎮 Speeltijd en stickerboek" },
  { id: "leerstof", label: "📚 Leerstof" },
  { id: "filmpjes", label: "📺 Filmpjes" },
  { id: "gezin", label: "👨‍👩‍👧 Gezin" },
  { id: "tablet", label: "📱 Tablet" },
  { id: "hulp", label: "💬 Hulp" },
] as const;
type Tab = (typeof TABS)[number]["id"];
const TAB_KEY = "nestmundo.beheer.tab";
const ROLE = { owner: "hoofdouder", parent: "ouder", grandparent: "opa/oma", child: "kind" } as Record<string, string>;

// Beheer voor ouders: knoppen bovenaan, één onderdeel tegelijk. De laatst gekozen knop wordt onthouden.
export default function Beheer() {
  const { family } = useSession();
  const [params, setParams] = useSearchParams();
  const [members, setMembers] = useState<Member[]>([]);
  const [tab, setTab] = useState<Tab>(() => {
    if (params.get("kind")) return "speeltijd";
    const t = localStorage.getItem(TAB_KEY);
    return (TABS.some((x) => x.id === t) ? t : "speeltijd") as Tab;
  });

  const load = useCallback(async () => {
    if (!family) return;
    const { data } = await supabase.from("family_members")
      .select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at")
      .eq("family_id", family.id).order("created_at");
    setMembers((data as Member[]) ?? []);
  }, [family]);
  useEffect(() => { load(); }, [load]);

  const kids = members.filter((m) => m.role === "child");
  const kidId = params.get("kind") && kids.some((k) => k.id === params.get("kind")) ? params.get("kind")! : kids[0]?.id;
  const kid = kids.find((k) => k.id === kidId);
  const choose = (t: Tab) => { setTab(t); localStorage.setItem(TAB_KEY, t); };
  const pickKid = (id: string) => setParams({ kind: id }, { replace: true });

  const kidPicker = kids.length > 1 && (
    <div className="row" style={{ marginBottom: ".75rem" }}>
      {kids.map((k) => (
        <button key={k.id} className={`chip ${k.id === kidId ? "on" : ""}`} onClick={() => pickKid(k.id)}>{k.avatar} {k.display_name}</button>
      ))}
    </div>
  );
  const noKids = <div className="card"><p>Je hebt nog geen kinderen toegevoegd.</p><Link className="btn" to="/kind-toevoegen">➕ Kind toevoegen</Link></div>;

  return (
    <>
      <TopBar />
      <div className="wrap">
        <p><Link to="/">← Terug</Link></p>
        <h1>⚙️ Beheer</h1>
        <nav className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => choose(t.id)}>{t.label}</button>
          ))}
        </nav>

        {tab === "speeltijd" && (kid ? <>{kidPicker}<ChildSettings key={kid.id} memberId={kid.id} embedded /></> : noKids)}
        {tab === "leerstof" && (kid ? <>{kidPicker}<Leerstof key={kid.id} kid={kid} onChanged={load} /></> : noKids)}
        {tab === "filmpjes" && <Channels embedded />}
        {tab === "gezin" && <>
          <div className="card">
            <h2>Gezinsleden</h2>
            {members.map((m) => (
              <p key={m.id}>{m.avatar} {m.display_name} <span className="muted">({ROLE[m.role] ?? m.role})</span></p>
            ))}
            <Link className="btn secondary" to="/kind-toevoegen">➕ Kind toevoegen</Link>
          </div>
          <Invite embedded />
        </>}
        {tab === "tablet" && <Device embedded />}
        {tab === "hulp" && <Support embedded />}
        <Versie />
      </div>
    </>
  );
}
