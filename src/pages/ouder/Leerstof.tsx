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
import { PersoonTalen } from "../../components/Talen";
import { LEARN_SUBJECTS } from "../../lib/sections";

const GAMES: Record<string, string> = {
  "spel-poetsen": "🪥 Tandenpoetsen", "spel-sudoku": "🔢 Sudoku", "spel-woordzoeker": "🔎 Woordzoeker",
  "spel-kamers": "🧱 Cijferkamers", "spel-zonmaan": "🌗 Zon en Maan", "spel-tentjes": "⛺ Tentjes",
  "spel-bruggen": "🌉 Eilandbruggen", "spel-doolhof": "🌀 Doolhof",
};

// Leerstof per kind: leeftijdsgroep, en per vak of spel het niveau (1-5). Het niveau gaat vanzelf
// omhoog of omlaag, maar een ouder kan het hier ook zelf zetten.
export default function Leerstof({ kid, onChanged }: { kid: Member; onChanged: () => void }) {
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

  const subjects: [string, string][] = [
    ["sommen", band === "3-5" ? "🧮 Tellen" : "🧮 Sommen"],
    [`woordjes-${lang}`, `🗣️ ${LANG_NAME[lang] ?? lang} woordjes`],
    [`klok-${band}`, "🕐 Klokkijken"],
    [`kassa-${band}`, "🛒 Winkeltje spelen"],
    ...Object.keys(levels).filter((s) => s.startsWith("spel-")).map((s) => [s, GAMES[s] ?? s] as [string, string]),
  ];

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
    setMsg(`Leeftijdsgroep is nu ${bandInfo(b).label}.`);
    onChanged();
  }

  return (
    <>
      <Vinkjes key={`l-${kid.id}`} member={kid} column="learn_subjects" items={LEARN_SUBJECTS} onSaved={onChanged}
        title="Vakken aan of uit" uitleg={`Welke vakken ziet ${kid.display_name} in Leren? Zet bijvoorbeeld alleen Taal aan als je wilt dat ${kid.display_name} nu alleen woordjes oefent.`} />
      <SpelVinkjes key={`s-${kid.id}-${kid.age_band}`} kid={kid} onSaved={onChanged} />
      <PersoonTalen key={`t-${kid.id}`} member={kid} family={family} title={`🌍 Talen van ${kid.display_name}`} onSaved={onChanged} />
      <div className="card">
        <h2>Niveau per vak</h2>
        <p className="muted">Het niveau gaat vanzelf omhoog als {kid.display_name} bijna alles goed heeft, en omlaag als het te moeilijk is.
          Tik op een ster om het zelf te zetten.</p>
        <table><tbody>
          {subjects.map(([s, label]) => {
            const lv = levels[s] ?? 1;
            return (
              <tr key={s}>
                <td>{label}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {Array.from({ length: MAX_LEVEL }, (_, i) => (
                    <button key={i} className="link" style={{ textDecoration: "none", fontSize: "1.3rem" }}
                      aria-label={`Niveau ${i + 1}`} onClick={() => setLevel(s, i + 1)}>{i < lv ? "⭐" : "☆"}</button>
                  ))}
                </td>
              </tr>
            );
          })}
        </tbody></table>
        {err && <div className="error">{err}</div>}
        {msg && <div className="ok">{msg}</div>}
      </div>
      <div className="card">
        <h2>Leeftijdsgroep</h2>
        <p className="muted">Bepaalt welke oefeningen en spelletjes {kid.display_name} krijgt. Als je de groep wijzigt, begint het niveau opnieuw.</p>
        <AgeBandPicker value={band as AgeBand} onChange={setBand} />
      </div>
    </>
  );
}
