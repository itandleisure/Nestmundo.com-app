import { learnLang } from "../../lib/lang";
import { useEffect, useState } from "react";
import { errText, supabase, type Member } from "../../lib/supabase";
import { useSession } from "../../lib/session";
import AgeBandPicker from "../../components/AgeBandPicker";
import { bandInfo, MAX_LEVEL, type AgeBand } from "../../lib/ageBands";
import { memberAgeLevel } from "../../lib/ageLevel";
import { LANG_NAME } from "../../lib/words";
import Vinkjes from "../../components/Vinkjes";
import SpelVinkjes from "../../components/SpelVinkjes";
import { SPELLEN } from "../../lib/games";
import { PersoonTalen } from "../../components/Talen";
import { LEARN_SUBJECTS } from "../../lib/sections";
import { VAKKEN, vakSubject } from "../kind/vakken/vakken";
import { ui, uiv } from "../../lib/taalpakket";

const GAMES: Record<string, string> = {
  "spel-poetsen": "🪥 Tandenpoetsen", "spel-sudoku": "🔢 Sudoku", "spel-woordzoeker": "🔎 Woordzoeker",
  "spel-kamers": "🧱 Cijferkamers", "spel-zonmaan": ui("ui.ouder.leerstof.zon_en_maan"), "spel-tentjes": "⛺ Tentjes",
  "spel-bruggen": "🌉 Eilandbruggen", "spel-doolhof": "🌀 Doolhof",
};

// Naam van een spel in de taal van de ouder; oudere spellen staan nog in GAMES.
const spelNaam = (s: string) => { const x = SPELLEN.find((p) => p.id === s.slice(5)); return x ? `${x.emoji} ${x.naam}` : GAMES[s] ?? s; };

// Leerstof per kind: leeftijdsgroep, en per vak of spel het niveau (1-5). Het niveau gaat vanzelf
// omhoog of omlaag, maar een ouder kan het hier ook zelf zetten.
// In Beheer > Profielen toont `deel` alleen het leren (vakken, talen, niveau per vak) of alleen de spelletjes.
export default function Leerstof({ kid, deel, onChanged }: { kid: Member; deel?: "leren" | "spellen"; onChanged: () => void }) {
  const { family } = useSession();
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const band = memberAgeLevel(kid);
  const lang = learnLang(kid, family);

  useEffect(() => {
    supabase.from("learn_levels").select("subject, level").eq("member_id", kid.id).then(({ data }) =>
      setLevels(Object.fromEntries(((data ?? []) as { subject: string; level: number }[]).map((r) => [r.subject, r.level]))));
  }, [kid.id, kid.age_band]);

  const alle: [string, string][] = [
    ["sommen", band === "3-5" ? "🧮 Tellen" : "🧮 Sommen"],
    [`woordjes-${lang}`, `🗣️ ${LANG_NAME[lang] ?? lang} woordjes`],
    [`klok-${band}`, "🕐 Klokkijken"],
    [`kassa-${band}`, ui("ui.ouder.leerstof.winkeltje_spelen")],
    ...VAKKEN.map((v) => [vakSubject(v.id, band), `${LEARN_SUBJECTS.find((x) => x.id === v.id)?.label ?? v.naam} (${v.leerlijn[band].groep})`] as [string, string]),
    ...Object.keys(levels).filter((s) => s.startsWith("spel-")).map((s) => [s, spelNaam(s)] as [string, string]),
  ];
  const subjects = alle.filter(([s]) => !deel || (deel === "spellen") === s.startsWith("spel-"));

  async function setLevel(subject: string, level: number) {
    setErr(""); setMsg("");
    const { error } = await supabase.rpc("set_learn_level", { p_member_id: kid.id, p_subject: subject, p_level: level });
    if (error) return setErr(errText(error));
    setLevels((l) => ({ ...l, [subject]: level }));
  }

  async function setBand(b: AgeBand) {
    setErr(""); setMsg("");
    const { error } = await supabase.from("family_members").update({ age_band: b }).eq("id", kid.id);
    if (error) return setErr(errText(error));
    setMsg(uiv("ui.ouder.leerstof.leeftijdsgroep_is_nu_label", { label: bandInfo(b).label }));
    onChanged();
  }

  return (
    <>
      {deel !== "spellen" && <>
      <Vinkjes key={`l-${kid.id}`} member={kid} column="learn_subjects" items={LEARN_SUBJECTS} onSaved={onChanged}
        title={ui("ui.ouder.leerstof.vakken_aan_of_uit")} uitleg={uiv("ui.ouder.leerstof.welke_vakken_ziet_display_name", { display_name: kid.display_name, display_name2: kid.display_name })} />
      <PersoonTalen key={`t-${kid.id}`} member={kid} family={family} title={uiv("ui.ouder.leerstof.talen_van_display_name", { display_name: kid.display_name })} onSaved={onChanged} />
      </>}
      {deel !== "leren" && <SpelVinkjes key={`s-${kid.id}-${kid.age_band}`} kid={kid} onSaved={onChanged} />}
      {subjects.length > 0 && <div className="card">
        <h2>{ui(deel === "spellen" ? "ui.ouder.leerstof.niveau_per_spel" : "ui.ouder.leerstof.niveau_per_vak")}</h2>
        <p className="muted">{uiv("ui.ouder.leerstof.het_niveau_gaat_vanzelf_omhoog", { display_name: kid.display_name })}</p>
        <table><tbody>
          {subjects.map(([s, label]) => {
            const lv = levels[s] ?? 1;
            return (
              <tr key={s}>
                <td>{label}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {Array.from({ length: MAX_LEVEL }, (_, i) => (
                    <button key={i} className="link" style={{ textDecoration: "none", fontSize: "1.3rem" }}
                      aria-label={uiv("ui.ouder.leerstof.niveau_a", { a: i + 1 })} onClick={() => setLevel(s, i + 1)}>{i < lv ? "⭐" : "☆"}</button>
                  ))}
                </td>
              </tr>
            );
          })}
        </tbody></table>
        {err && <div className="error">{err}</div>}
        {msg && <div className="ok">{msg}</div>}
      </div>}
      {deel !== "spellen" && <details className="card">
        <summary><h2 style={{ display: "inline" }}>{uiv("ui.ouder.leerstof.wat_leert_display_name_bij", { display_name: kid.display_name })}</h2></summary>
        <p className="muted">{uiv("ui.ouder.leerstof.elk_vak_volgt_een_leerlijn", { display_name: kid.display_name, groep: VAKKEN[0].leerlijn[band].groep })}</p>
        {VAKKEN.map((v) => (
          <div key={v.id} style={{ marginTop: ".6rem" }}>
            <strong>{LEARN_SUBJECTS.find((x) => x.id === v.id)?.label ?? v.naam}</strong>
            <ul style={{ margin: ".2rem 0 0", paddingLeft: "1.2rem" }}>
              {Object.values(v.leerlijn).map((l) => <li key={l.groep}><b>{l.groep}</b>: {l.themas}</li>)}
            </ul>
          </div>
        ))}
      </details>}
      {!deel && <div className="card">
        <h2>{ui("ui.ouder.leerstof.leeftijdsgroep")}</h2>
        <p className="muted">{uiv("ui.ouder.leerstof.bepaalt_welke_oefeningen_en_spelletjes", { display_name: kid.display_name })}</p>
        <AgeBandPicker value={band as AgeBand} onChange={setBand} />
      </div>}
    </>
  );
}
