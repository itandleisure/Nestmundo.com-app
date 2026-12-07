import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { startPreview } from "../../lib/session";
import PictureCodeInput from "../../components/PictureCodeInput";
import { errText, supabase, type Member, type PlaytimeStatus } from "../../lib/supabase";
import { STICKERS } from "../../lib/pictures";
import AgeBandPicker from "../../components/AgeBandPicker";
import ProfielEdit from "../../components/ProfielEdit";
import { bandInfo, type AgeBand } from "../../lib/ageBands";

interface Settings {
  daily_base_minutes: number; max_earn_minutes: number; minutes_per_sticker: number; youtube_kids_mode: boolean;
  stars_per_sticker: number; stickers_per_book: number; book_bonus_minutes: number;
  stars: number; stickers_in_book: number; books_full: number;
}
const STAR_CHOICES = [3, 5, 8, 10, 15, 20, 25, 30];
const BOOK_CHOICES = [2, 4, 6, 8, 9, 10, 12, 14, 16];
const BONUS_CHOICES = [0, 5, 10, 15, 20, 25, 30, 45, 60];
interface Section { section: "games" | "videos" | "learn"; enabled: boolean; daily_limit_minutes: number | null }
const SECTION_LABEL = { learn: "📚 Leren", games: "🎮 Spelletjes", videos: "📺 Filmpjes" };

export default function ChildSettings({ memberId, embedded = false, onChanged }: { memberId?: string; embedded?: boolean; onChanged?: () => void }) {
  const params = useParams();
  const id = memberId ?? params.id ?? "";
  const nav = useNavigate();
  const [kid, setKid] = useState<Member | null>(null);
  const [s, setS] = useState<Settings | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [status, setStatus] = useState<PlaytimeStatus | null>(null);
  const [stickers, setStickers] = useState<{ sticker_key: string }[]>([]);
  const [code, setCode] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    const [{ data: m }, { data: cs }, { data: ss }, { data: st }, { data: stk }] = await Promise.all([
      supabase.from("family_members").select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at, home_sections, learn_subjects, games, language, learn_language").eq("id", id).single(),
      supabase.from("child_settings").select("*").eq("member_id", id).single(),
      supabase.from("section_settings").select("*").eq("member_id", id),
      supabase.rpc("playtime_status", { p_member_id: id }),
      supabase.from("stickers").select("sticker_key").eq("member_id", id).order("earned_at", { ascending: false }).limit(50),
    ]);
    setKid(m as Member); setS(cs as Settings);
    const order = ["learn", "games", "videos"];
    setSections(((ss as Section[]) ?? []).sort((a, b) => order.indexOf(a.section) - order.indexOf(b.section)));
    setStatus(st as PlaytimeStatus); setStickers((stk as { sticker_key: string }[]) ?? []);
  }
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    setErr(""); setMsg("");
    if (!s) return;
    const { error } = await supabase.from("child_settings").update({
      daily_base_minutes: s.daily_base_minutes, max_earn_minutes: s.max_earn_minutes,
      minutes_per_sticker: s.minutes_per_sticker, youtube_kids_mode: s.youtube_kids_mode,
      stars_per_sticker: s.stars_per_sticker, stickers_per_book: s.stickers_per_book, book_bonus_minutes: s.book_bonus_minutes,
    }).eq("member_id", id);
    if (error) return setErr(errText(error));
    for (const sec of sections) {
      const { error: e2 } = await supabase.from("section_settings")
        .update({ enabled: sec.enabled, daily_limit_minutes: sec.daily_limit_minutes })
        .eq("member_id", id).eq("section", sec.section);
      if (e2) return setErr(errText(e2));
    }
    setMsg("Opgeslagen.");
    load();
  }

  async function bonus(min: number) {
    const { data, error } = await supabase.rpc("grant_bonus", { p_member_id: id, p_minutes: min, p_reason: null });
    if (error) return setErr(errText(error));
    setStatus(data as PlaytimeStatus);
  }

  async function saveCode() {
    if (code.length < 3) return setErr("Kies minstens 3 plaatjes.");
    const { error } = await supabase.rpc("set_child_picture_code", { p_member_id: id, p_picture_code: code.join("-") });
    if (error) return setErr(errText(error));
    setCode([]); setMsg("Nieuwe plaatjescode opgeslagen.");
  }

  async function setBand(b: AgeBand) {
    setErr(""); setMsg("");
    const { error } = await supabase.from("family_members").update({ age_band: b }).eq("id", id);
    if (error) return setErr(errText(error));
    setMsg(`Leeftijdsgroep is nu ${bandInfo(b).label}.`);
    load();
  }

  async function remove() {
    if (!kid || !confirm(`${kid.display_name} en alle gegevens verwijderen? Dit kan niet ongedaan worden.`)) return;
    const { error } = await supabase.from("family_members").delete().eq("id", id);
    if (error) return setErr(errText(error));
    nav("/");
  }

  if (!kid || !s) return <>{!embedded && <TopBar />}<div className={embedded ? "" : "wrap"}><p className="muted">Even laden…</p></div></>;
  const num = (v: string) => Math.max(0, Math.min(600, Number(v) || 0));

  return (
    <>
      {!embedded && <TopBar />}
      <div className={embedded ? "" : "wrap"}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h1>{kid.avatar} {kid.display_name}</h1>
          <button className="secondary" onClick={() => { startPreview(kid.id); nav("/kind"); }}>👀 Bekijk als kind</button>
        </div>
        {status && <div className="card">
          <h2>Speeltijd vandaag</h2>
          <p>{Math.round(status.used_seconds / 60)} van {status.total_minutes} minuten gebruikt.
            Basis {status.base_minutes} min + verdiend {status.earned_minutes} min{status.bonus_minutes ? ` + extra ${status.bonus_minutes} min` : ""}.</p>
          <div className="row">
            <button className="secondary" onClick={() => bonus(10)}>+10 min extra</button>
            <button className="secondary" onClick={() => bonus(-10)}>−10 min</button>
          </div>
        </div>}

        <div className="card">
          <h2>Speeltijd en stickerboek instellen</h2>
          <label htmlFor="base">Speeltijd per dag zonder leren (minuten)</label>
          <input id="base" type="number" value={s.daily_base_minutes} onChange={(e) => setS({ ...s, daily_base_minutes: num(e.target.value) })} />
          <label htmlFor="earn">Maximaal te verdienen met leren per dag (minuten)</label>
          <input id="earn" type="number" value={s.max_earn_minutes} onChange={(e) => setS({ ...s, max_earn_minutes: num(e.target.value) })} />

          <h3 style={{ marginTop: "1.25rem" }}>⭐ Stickerboek</h3>
          <p className="muted">Elk goed antwoord in Leren is een ster. Met genoeg sterren krijgt {kid.display_name} een sticker,
            en een vol stickerboek geeft extra speeltijd. Alles samen nooit meer dan het maximum hierboven.</p>
          <label htmlFor="stars">Een sticker na</label>
          <select id="stars" value={s.stars_per_sticker} onChange={(e) => setS({ ...s, stars_per_sticker: Number(e.target.value) })}>
            {STAR_CHOICES.map((n) => <option key={n} value={n}>{n} goede antwoorden</option>)}
          </select>
          <label htmlFor="book">Stickerboek vol na</label>
          <select id="book" value={s.stickers_per_book} onChange={(e) => setS({ ...s, stickers_per_book: Number(e.target.value) })}>
            {BOOK_CHOICES.map((n) => <option key={n} value={n}>{n} stickers</option>)}
          </select>
          <label htmlFor="bonus">Extra speeltijd voor een vol stickerboek</label>
          <select id="bonus" value={s.book_bonus_minutes} onChange={(e) => setS({ ...s, book_bonus_minutes: Number(e.target.value) })}>
            {BONUS_CHOICES.map((n) => <option key={n} value={n}>{n} minuten</option>)}
          </select>
          <label htmlFor="per">Extra speeltijd per sticker (minuten)</label>
          <input id="per" type="number" value={s.minutes_per_sticker} onChange={(e) => setS({ ...s, minutes_per_sticker: Math.min(60, num(e.target.value)) })} />
          <p className="muted">Dus {s.stars_per_sticker * s.stickers_per_book} goede antwoorden voor een vol boek.</p>

          <h3 style={{ marginTop: "1.25rem" }}>Per onderdeel</h3>
          <table><thead><tr><th>Onderdeel</th><th>Aan</th><th>Maximum per dag</th></tr></thead><tbody>
            {sections.map((sec, i) => (
              <tr key={sec.section}>
                <td>{SECTION_LABEL[sec.section]}</td>
                <td><input type="checkbox" checked={sec.enabled} onChange={(e) => setSections(sections.map((x, j) => j === i ? { ...x, enabled: e.target.checked } : x))} /></td>
                <td>{sec.section === "learn" ? <span className="muted">onbeperkt</span> :
                  <input type="number" placeholder="geen" style={{ maxWidth: 110 }} value={sec.daily_limit_minutes ?? ""}
                    onChange={(e) => setSections(sections.map((x, j) => j === i ? { ...x, daily_limit_minutes: e.target.value === "" ? null : num(e.target.value) } : x))} />}</td>
              </tr>
            ))}
          </tbody></table>

          <label style={{ display: "flex", gap: ".5rem", alignItems: "center" }}>
            <input type="checkbox" checked={s.youtube_kids_mode} onChange={(e) => setS({ ...s, youtube_kids_mode: e.target.checked })} />
            YouTube Kids-stand: alleen filmpjes van de kanalen die jij kiest, zonder zoeken
          </label>
          {err && <div className="error">{err}</div>}
          {msg && <div className="ok">{msg}</div>}
          <button style={{ marginTop: "1rem" }} onClick={save}>Opslaan</button>
        </div>

        {!embedded && <div className="card">
          <h2>Leeftijdsgroep</h2>
          <p className="muted">Bepaalt welke oefeningen en spelletjes {kid.display_name} krijgt. Binnen de groep gaat het niveau
            vanzelf omhoog of omlaag. Als je de groep wijzigt, begint het niveau opnieuw.</p>
          <AgeBandPicker value={(kid.age_band ?? "6-7") as AgeBand} onChange={setBand} />
        </div>}

        <div className="card">
          <h2>Stickerboek</h2>
          <p>Nu: {s.stickers_in_book} van {s.stickers_per_book} stickers in dit boek, {s.stars} van {s.stars_per_sticker} sterren
            naar de volgende sticker{s.books_full ? `, al ${s.books_full} ${s.books_full === 1 ? "boek" : "boeken"} vol` : ""}.</p>
          {stickers.length === 0 ? <p className="muted">Nog geen stickers verdiend.</p> :
            <div className="stickers">{stickers.map((x, i) => <div key={i} className="sticker got">{STICKERS[x.sticker_key] ?? "⭐"}</div>)}</div>}
        </div>

        <ProfielEdit key={kid.id} member={kid} title="Naam en plaatje" onSaved={() => { load(); onChanged?.(); }} />

        <div className="card">
          <h2>Plaatjescode wijzigen</h2>
          <PictureCodeInput value={code} onChange={setCode} />
          <button style={{ marginTop: ".75rem" }} onClick={saveCode} disabled={code.length < 3}>Nieuwe code opslaan</button>
        </div>

        <div className="card">
          <h2>Verwijderen</h2>
          <p className="muted">Verwijdert dit kind met alle stickers en speeltijdgegevens.</p>
          <button className="terra" onClick={remove}>{kid.display_name} verwijderen</button>
        </div>
      </div>
    </>
  );
}
