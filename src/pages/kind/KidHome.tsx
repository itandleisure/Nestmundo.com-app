import { Link, useNavigate } from "react-router-dom";
import { stopPreview, useSession } from "../../lib/session";
import { supabase } from "../../lib/supabase";
import { useEffect } from "react";
import { fmtMin, usePlaytimeStatus } from "../../lib/playtime";
import { flushPending } from "../../lib/leerWachtrij";
import CoachlesBanner from "./CoachlesBanner";

export default function KidHome() {
  const { member, preview } = useSession();
  const nav = useNavigate();
  const { status, refresh } = usePlaytimeStatus(member?.id);
  // Sterren die zonder internet verdiend zijn doorsturen (die geven ook extra speeltijd).
  useEffect(() => {
    if (!member || preview) return;
    const go = () => { flushPending(member.id).then(() => refresh()); };
    go();
    window.addEventListener("online", go);
    return () => window.removeEventListener("online", go);
  }, [member, preview, refresh]);
  const sec = status?.sections;
  const off = (s: "learn" | "games" | "videos") => sec && (!sec[s]?.enabled || (s !== "learn" && (sec[s]?.remaining_seconds ?? 0) <= 0));

  return (
    <div className="wrap">
      <div className="row" style={{ justifyContent: "space-between", margin: "1rem 0" }}>
        <h1 style={{ margin: 0 }}>{member?.avatar} Hoi {member?.display_name}!</h1>
        <span className="clock" title="Speeltijd over vandaag">⏰ {fmtMin(status?.remaining_seconds)}</span>
      </div>
      {status && status.earned_minutes < status.max_earn_minutes &&
        <p>Leer iets en verdien extra speeltijd! Nog {status.max_earn_minutes - status.earned_minutes} minuten te verdienen vandaag.</p>}
      {!preview && <CoachlesBanner />}
      <div className="tiles">
        <Link to="/kind/leren" className={`tile ${off("learn") ? "off" : ""}`}><span className="big-emoji">📚</span>Leren</Link>
        <Link to="/kind/spelletjes" className={`tile ${off("games") ? "off" : ""}`}><span className="big-emoji">🎮</span>Spelletjes</Link>
        <Link to="/kind/filmpjes" className={`tile ${off("videos") ? "off" : ""}`}><span className="big-emoji">📺</span>Filmpjes</Link>
        <Link to="/kind/stickers" className="tile"><span className="big-emoji">⭐</span>Stickerboek</Link>
      </div>
      <p style={{ textAlign: "center", marginTop: "2rem" }}>
        <button className="secondary" onClick={async () => { if (preview) { stopPreview(); nav("/"); return; } await supabase.auth.signOut(); nav("/kinderen"); }}>👋 Stoppen</button>
      </p>
    </div>
  );
}
