import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { startPreview, useSession } from "../../lib/session";
import { supabase, type Member, type PlaytimeStatus } from "../../lib/supabase";
import { getDevice } from "../../lib/device";
import { GemeldeFotosMelding } from "./MijnPlekFotos";

export default function ParentHome() {
  const { family } = useSession();
  const nav = useNavigate();
  const [members, setMembers] = useState<Member[]>([]);
  const [status, setStatus] = useState<Record<string, PlaytimeStatus>>({});

  useEffect(() => {
    if (!family) return;
    (async () => {
      const { data } = await supabase.from("family_members")
        .select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at")
        .eq("family_id", family.id).order("created_at");
      const list = (data as Member[]) ?? [];
      setMembers(list);
      const entries = await Promise.all(list.filter((m) => m.role === "child").map(async (k) => {
        const { data: st } = await supabase.rpc("playtime_status", { p_member_id: k.id });
        return [k.id, st as PlaytimeStatus] as const;
      }));
      setStatus(Object.fromEntries(entries));
    })();
  }, [family]);

  const kids = members.filter((m) => m.role === "child");
  const others = members.filter((m) => m.role !== "child");
  const device = getDevice();

  return (
    <>
      <TopBar />
      <div className="wrap">
        <h1>Vandaag</h1>
        <GemeldeFotosMelding />
        <div className="grid" style={{ marginBottom: "1rem" }}>
          {kids.map((k) => {
            const st = status[k.id];
            return (
              <div key={k.id} className="card" style={{ margin: 0 }}>
                <Link to={`/kinderen/${k.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                  <div className="big-emoji">{k.avatar}</div>
                  <h3>{k.display_name}</h3>
                  {st ? <p className="muted">
                    Speeltijd: {Math.round(st.used_seconds / 60)} van {st.total_minutes} min<br />
                    Verdiend met leren: {st.earned_minutes} min
                  </p> : <p className="muted">…</p>}
                </Link>
                <button className="secondary" style={{ marginTop: ".25rem" }}
                  onClick={() => { startPreview(k.id); nav("/kind"); }}>👀 Bekijk als kind</button>
              </div>
            );
          })}
          <Link to="/kind-toevoegen" className="card" style={{ textDecoration: "none", margin: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span>➕ Kind toevoegen</span>
          </Link>
        </div>

        <div className="card">
          <h2>Instellen</h2>
          <div className="row">
            <Link className="btn secondary" to="/kanalen">📺 YouTube-kanalen</Link>
            <Link className="btn secondary" to="/tablet">📱 Tablet voor de kinderen</Link>
            <Link className="btn secondary" to="/uitnodigen">✉️ Ouder of opa/oma uitnodigen</Link>
            <Link className="btn secondary" to="/hulp">💬 Hulp en vragen</Link>
          </div>
          {device && <p className="muted" style={{ marginTop: ".75rem" }}>
            Dit apparaat is ingesteld voor de kinderen. <Link to="/kinderen">Naar het kinderscherm</Link></p>}
        </div>

        <div className="card">
          <h2>Gezinsleden</h2>
          {others.map((m) => (
            <p key={m.id}>{m.avatar} {m.display_name} <span className="muted">
              ({m.role === "owner" ? "hoofdouder" : m.role === "parent" ? "ouder" : "opa/oma"})</span></p>
          ))}
        </div>
      </div>
    </>
  );
}
