import Versie from "../../components/Versie";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { startPreview, startSelfPlay, useSession } from "../../lib/session";
import { supabase, type Member, type PlaytimeStatus } from "../../lib/supabase";
import { getDevice } from "../../lib/device";
import { GemeldeFotosMelding } from "./MijnPlekFotos";
import { isOn } from "../../lib/sections";
import { NieuweTekeningenMelding } from "./Tekeningen";
import { VerhuisgidsTegelTekst } from "./Verhuisgids";
import { useNieuweAntwoorden } from "../../components/CommunityVragen";

// Startscherm voor ouders: de verhuisgids (emigratie-checklist), zelf spelen, leren en filmpjes kijken, de kinderen van vandaag, en Beheer.
export default function ParentHome() {
  const { family, member } = useSession();
  const nav = useNavigate();
  const [kids, setKids] = useState<Member[]>([]);
  const [status, setStatus] = useState<Record<string, PlaytimeStatus>>({});

  useEffect(() => {
    if (!family) return;
    (async () => {
      const { data } = await supabase.from("family_members")
        .select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at, home_sections, learn_subjects, games, language, learn_language")
        .eq("family_id", family.id).eq("role", "child").order("created_at");
      const list = (data as Member[]) ?? [];
      setKids(list);
      const entries = await Promise.all(list.map(async (k) => {
        const { data: st } = await supabase.rpc("playtime_status", { p_member_id: k.id });
        return [k.id, st as PlaytimeStatus] as const;
      }));
      setStatus(Object.fromEntries(entries));
    })();
  }, [family]);

  const nieuweAntwoorden = useNieuweAntwoorden();
  const aantalNieuw = nieuweAntwoorden.reduce((a, b) => a + b.aantal, 0);
  const device = getDevice();
  const self = (path: string) => () => { startSelfPlay(); nav(path); };

  return (
    <>
      <TopBar />
      <div className="wrap">
        <GemeldeFotosMelding />
        <NieuweTekeningenMelding />
        {nieuweAntwoorden.length > 0 && <Link to={`/community?onderwerp=${nieuweAntwoorden[0].onderwerp}`} className="card cm-melding">
          <strong>💬 {aantalNieuw === 1 ? "Er is een antwoord" : `Er zijn ${aantalNieuw} antwoorden`} op {nieuweAntwoorden.length === 1 ? "een vraag die je volgt" : `${nieuweAntwoorden.length} vragen die je volgt`}</strong>
          <p style={{ margin: ".25rem 0 0" }}>"{nieuweAntwoorden[0].vraag.length > 90 ? nieuweAntwoorden[0].vraag.slice(0, 90) + "…" : nieuweAntwoorden[0].vraag}" Bekijk het in de Community →</p>
        </Link>}
        <h1>Hoi {member?.display_name}!</h1>
        <div className="hometiles">
          {isOn(member?.home_sections, "games") && <button className="hometile" data-app="spel" onClick={self("/kind/spelletjes")}><span className="icon">🎮</span>Spelletjes</button>}
          {isOn(member?.home_sections, "learn") && <button className="hometile" data-app="leren" onClick={self("/kind/leren")}><span className="icon">📚</span>Leren</button>}
          {isOn(member?.home_sections, "videos") && <button className="hometile" data-app="film" onClick={self("/kind/filmpjes")}><span className="icon">📺</span>Filmpjes</button>}
          {isOn(member?.home_sections, "stickers") && <button className="hometile" data-app="sticker" onClick={self("/kind/stickers")}><span className="icon">⭐</span>Stickerboek</button>}
          {isOn(member?.home_sections, "kaart") && <Link className="hometile" data-app="kaart" to="/uitjes"><span className="icon">🎡</span>Uitjes</Link>}
          <Link className="hometile" data-app="gids" to="/verhuisgids"><span className="icon">🧳</span>Verhuisgids<VerhuisgidsTegelTekst /></Link>
          <Link className="hometile" data-app="coach" to="/taalcoaches"><span className="icon">🗣️</span>Taalcoaches</Link>
          <Link className="hometile" data-app="community" to="/community"><span className="icon">💬</span>Community
            {aantalNieuw > 0 && <span className="tile-bolletje" aria-label={`${aantalNieuw} nieuw`}>{aantalNieuw}</span>}</Link>
          <Link className="hometile" data-app="teken" to="/tekenboek"><span className="icon">📒</span>Tekenboek</Link>
          <Link className="hometile" data-app="voorlezen" to="/voorlezen"><span className="icon">🎙️</span>Voorlezen</Link>
          <Link className="hometile" data-app="kinderen" to="/kind-toevoegen"><span className="icon">➕</span>Kind toevoegen</Link>
          <Link className="hometile" data-app="beheer" to="/beheer"><span className="icon">⚙️</span>Beheer</Link>
        </div>

        {kids.length > 0 && <>
          <h2>Kinderen vandaag</h2>
          <div className="grid" style={{ marginBottom: "1rem" }}>
            {kids.map((k) => {
              const st = status[k.id];
              return (
                <div key={k.id} className="card" style={{ margin: 0 }}>
                  <Link to={`/beheer?kind=${k.id}`} style={{ textDecoration: "none", color: "inherit" }}>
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
          </div>
        </>}

        {device && <p className="muted">
          Dit apparaat is ingesteld voor de kinderen. <Link to="/kinderen">Naar het kinderscherm</Link></p>}
        <Versie />
      </div>
    </>
  );
}
