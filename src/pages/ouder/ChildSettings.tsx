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
import { ui, uiv } from "../../lib/taalpakket";

interface Settings {
  daily_base_minutes: number; max_earn_minutes: number; minutes_per_sticker: number; youtube_kids_mode: boolean; ranglijst_openbaar: boolean;
  stars_per_sticker: number; stickers_per_book: number; book_bonus_minutes: number;
  stars: number; stickers_in_book: number; books_full: number;
}
const STAR_CHOICES = [3, 5, 8, 10, 15, 20, 25, 30];
const BOOK_CHOICES = [2, 4, 6, 8, 9, 10, 12, 14, 16];
const BONUS_CHOICES = [0, 5, 10, 15, 20, 25, 30, 45, 60];
interface Section { section: "games" | "videos" | "learn"; enabled: boolean; daily_limit_minutes: number | null }
const SECTION_LABEL = { learn: ui("ui.lib.sections.leren"), games: ui("ui.lib.sections.spelletjes"), videos: ui("ui.lib.sections.filmpjes") };

// Zonder `deel` staat alles op één pagina. In Beheer > Profielen toont `deel` alleen de speeltijd of alleen het profiel.
export default function ChildSettings({ memberId, embedded = false, deel, onChanged }: { memberId?: string; embedded?: boolean; deel?: "speeltijd" | "profiel"; onChanged?: () => void }) {
  const toon = (d: "speeltijd" | "profiel") => !deel || deel === d;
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
  const [bij, setBij] = useState<"band" | "code">("band"); // waar de melding hoort in het profiel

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
      minutes_per_sticker: s.minutes_per_sticker, youtube_kids_mode: s.youtube_kids_mode, ranglijst_openbaar: s.ranglijst_openbaar,
      stars_per_sticker: s.stars_per_sticker, stickers_per_book: s.stickers_per_book, book_bonus_minutes: s.book_bonus_minutes,
    }).eq("member_id", id);
    if (error) return setErr(errText(error));
    for (const sec of sections) {
      const { error: e2 } = await supabase.from("section_settings")
        .update({ enabled: sec.enabled, daily_limit_minutes: sec.daily_limit_minutes })
        .eq("member_id", id).eq("section", sec.section);
      if (e2) return setErr(errText(e2));
    }
    setMsg(ui("ui.comp.opgeslagen"));
    load();
  }

  async function bonus(min: number) {
    const { data, error } = await supabase.rpc("grant_bonus", { p_member_id: id, p_minutes: min, p_reason: null });
    if (error) return setErr(errText(error));
    setStatus(data as PlaytimeStatus);
  }

  async function saveCode() {
    setBij("code"); setErr(""); setMsg("");
    if (code.length < 3) return setErr(ui("ui.ouder.childsettings.kies_minstens_3_plaatjes"));
    const { error } = await supabase.rpc("set_child_picture_code", { p_member_id: id, p_picture_code: code.join("-") });
    if (error) return setErr(errText(error));
    setCode([]); setMsg(ui("ui.ouder.childsettings.nieuwe_plaatjescode_opgeslagen"));
  }

  async function setBand(b: AgeBand) {
    setBij("band"); setErr(""); setMsg("");
    const { error } = await supabase.from("family_members").update({ age_band: b }).eq("id", id);
    if (error) return setErr(errText(error));
    setMsg(uiv("ui.ouder.childsettings.leeftijdsgroep_is_nu_label", { label: bandInfo(b).label }));
    load();
    onChanged?.();
  }

  async function remove() {
    if (!kid || !confirm(uiv("ui.ouder.childsettings.naam_en_alle_gegevens_verwijderen", { naam: kid.display_name }))) return;
    const { error } = await supabase.from("family_members").delete().eq("id", id);
    if (error) return setErr(errText(error));
    nav("/");
  }

  if (!kid || !s) return <>{!embedded && <TopBar />}<div className={embedded ? "" : "wrap"}><p className="muted">{ui("ui.ouder.childsettings.even_laden")}</p></div></>;
  const num = (v: string) => Math.max(0, Math.min(600, Number(v) || 0));

  return (
    <>
      {!embedded && <TopBar />}
      <div className={embedded ? "" : "wrap"}>
        {!deel && <div className="row" style={{ justifyContent: "space-between" }}>
          <h1>{kid.avatar} {kid.display_name}</h1>
          <button className="secondary" onClick={() => { startPreview(kid.id); nav("/kind"); }}>{ui("ui.ouder.childsettings.bekijk_als_kind")}</button>
        </div>}
        {deel === "profiel" && <p><button className="secondary" onClick={() => { startPreview(kid.id); nav("/kind"); }}>{ui("ui.ouder.childsettings.bekijk_als_kind")}</button></p>}
        {toon("speeltijd") && status && <div className="card">
          <h2>{ui("ui.ouder.childsettings.speeltijd_vandaag")}</h2>
          <p>{uiv("ui.ouder.childsettings.a_van_total_minutes_minuten", { a: Math.round(status.used_seconds / 60), total_minutes: status.total_minutes, base_minutes: status.base_minutes, earned_minutes: status.earned_minutes, e: status.bonus_minutes ? ` + extra ${status.bonus_minutes} min` : "" })}</p>
          <div className="row">
            <button className="secondary" onClick={() => bonus(10)}>{ui("ui.ouder.childsettings.10_min_extra")}</button>
            <button className="secondary" onClick={() => bonus(-10)}>{ui("ui.ouder.childsettings.10_min")}</button>
          </div>
        </div>}

        {toon("speeltijd") && <div className="card">
          <h2>{ui("ui.ouder.childsettings.speeltijd_en_stickerboek_instellen")}</h2>
          <label htmlFor="base">{ui("ui.ouder.childsettings.speeltijd_per_dag_zonder_leren")}</label>
          <input id="base" type="number" value={s.daily_base_minutes} onChange={(e) => setS({ ...s, daily_base_minutes: num(e.target.value) })} />
          <label htmlFor="earn">{ui("ui.ouder.childsettings.maximaal_te_verdienen_met_leren")}</label>
          <input id="earn" type="number" value={s.max_earn_minutes} onChange={(e) => setS({ ...s, max_earn_minutes: num(e.target.value) })} />

          <h3 style={{ marginTop: "1.25rem" }}>{ui("ui.ouder.childsettings.stickerboek")}</h3>
          <p className="muted">{uiv("ui.ouder.childsettings.elk_goed_antwoord_in_leren", { display_name: kid.display_name, display_name2: kid.display_name })}</p>
          <label htmlFor="stars">{ui("ui.ouder.childsettings.een_sticker_na")}</label>
          <select id="stars" value={s.stars_per_sticker} onChange={(e) => setS({ ...s, stars_per_sticker: Number(e.target.value) })}>
            {STAR_CHOICES.map((n) => <option key={n} value={n}>{uiv("ui.ouder.childsettings.n_goede_antwoorden", { n })}</option>)}
          </select>
          <label htmlFor="book">{ui("ui.ouder.childsettings.stickerboek_vol_na")}</label>
          <select id="book" value={s.stickers_per_book} onChange={(e) => setS({ ...s, stickers_per_book: Number(e.target.value) })}>
            {BOOK_CHOICES.map((n) => <option key={n} value={n}>{uiv("ui.ouder.childsettings.n_stickers", { n })}</option>)}
          </select>
          <label htmlFor="bonus">{ui("ui.ouder.childsettings.extra_speeltijd_voor_een_vol")}</label>
          <select id="bonus" value={s.book_bonus_minutes} onChange={(e) => setS({ ...s, book_bonus_minutes: Number(e.target.value) })}>
            {BONUS_CHOICES.map((n) => <option key={n} value={n}>{uiv("ui.ouder.childsettings.n_minuten", { n })}</option>)}
          </select>
          <p className="muted">{uiv("ui.ouder.childsettings.dus_a_goede_antwoorden_voor", { a: s.stars_per_sticker * s.stickers_per_book, b: s.book_bonus_minutes })}</p>

          <h3 style={{ marginTop: "1.25rem" }}>{ui("ui.ouder.childsettings.per_onderdeel")}</h3>
          <table><thead><tr><th>{ui("ui.ouder.childsettings.onderdeel")}</th><th>{ui("ui.ouder.childsettings.aan")}</th><th>{ui("ui.ouder.childsettings.maximum_per_dag")}</th></tr></thead><tbody>
            {sections.map((sec, i) => (
              <tr key={sec.section}>
                <td>{SECTION_LABEL[sec.section]}</td>
                <td><input type="checkbox" checked={sec.enabled} onChange={(e) => setSections(sections.map((x, j) => j === i ? { ...x, enabled: e.target.checked } : x))} /></td>
                <td>{sec.section === "learn" ? <span className="muted">{ui("ui.ouder.childsettings.onbeperkt")}</span> :
                  <input type="number" placeholder={ui("ui.ouder.childsettings.geen")} style={{ maxWidth: 110 }} value={sec.daily_limit_minutes ?? ""}
                    onChange={(e) => setSections(sections.map((x, j) => j === i ? { ...x, daily_limit_minutes: e.target.value === "" ? null : num(e.target.value) } : x))} />}</td>
              </tr>
            ))}
          </tbody></table>

          <label style={{ display: "flex", gap: ".5rem", alignItems: "center" }}>
            <input type="checkbox" checked={s.youtube_kids_mode} onChange={(e) => setS({ ...s, youtube_kids_mode: e.target.checked })} />{ui("ui.ouder.childsettings.youtube_kids_stand_alleen_filmpjes")}</label>
          <label style={{ display: "flex", gap: ".5rem", alignItems: "center" }}>
            <input type="checkbox" checked={s.ranglijst_openbaar !== false} onChange={(e) => setS({ ...s, ranglijst_openbaar: e.target.checked })} />{ui("ui.ouder.childsettings.ranglijst_openbaar")}</label>
          {err && <div className="error">{err}</div>}
          {msg && <div className="ok">{msg}</div>}
          <button style={{ marginTop: "1rem" }} onClick={save}>{ui("ui.ouder.childsettings.opslaan")}</button>
        </div>}

        {toon("profiel") && (!embedded || deel) && <div className="card">
          <h2>{ui("ui.ouder.childsettings.leeftijdsgroep")}</h2>
          <p className="muted">{uiv("ui.ouder.childsettings.bepaalt_welke_oefeningen_en_spelletjes", { display_name: kid.display_name })}</p>
          <AgeBandPicker value={(kid.age_band ?? "6-7") as AgeBand} onChange={setBand} />
          {deel === "profiel" && bij === "band" && err && <div className="error">{err}</div>}
          {deel === "profiel" && bij === "band" && msg && <div className="ok">{msg}</div>}
        </div>}

        {toon("speeltijd") && <div className="card">
          <h2>{ui("ui.ouder.childsettings.stickerboek_2")}</h2>
          <p>{uiv("ui.ouder.childsettings.nu_a_van_b_stickers", { a: s.stickers_in_book, b: s.stickers_per_book, stars: s.stars, d: s.stars_per_sticker, e: s.books_full ? uiv("ui.ouder.childsettings.al_books_full_b_vol", { books_full: s.books_full, b: s.books_full === 1 ? "boek" : "boeken" }) : "" })}</p>
          {stickers.length === 0 ? <p className="muted">{ui("ui.ouder.childsettings.nog_geen_stickers_verdiend")}</p> :
            <div className="stickers">{stickers.map((x, i) => <div key={i} className="sticker got">{STICKERS[x.sticker_key] ?? "⭐"}</div>)}</div>}
        </div>}

        {toon("profiel") && <>
        <ProfielEdit key={kid.id} member={kid} title={ui("ui.ouder.childsettings.naam_en_plaatje")} onSaved={() => { load(); onChanged?.(); }} />

        <div className="card">
          <h2>{ui("ui.ouder.childsettings.plaatjescode_wijzigen")}</h2>
          <PictureCodeInput value={code} onChange={setCode} />
          <button style={{ marginTop: ".75rem" }} onClick={saveCode} disabled={code.length < 3}>{ui("ui.ouder.childsettings.nieuwe_code_opslaan")}</button>
          {deel === "profiel" && bij === "code" && err && <div className="error">{err}</div>}
          {deel === "profiel" && bij === "code" && msg && <div className="ok">{msg}</div>}
        </div>

        <div className="card">
          <h2>{ui("ui.ouder.childsettings.verwijderen")}</h2>
          <p className="muted">{ui("ui.ouder.childsettings.verwijdert_dit_kind_met_alle")}</p>
          <button className="terra" onClick={remove}>{uiv("ui.ouder.childsettings.display_name_verwijderen", { display_name: kid.display_name })}</button>
        </div>
        </>}
      </div>
    </>
  );
}
