import { learnLang } from "../../lib/lang";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { isSelfPlay, useSession } from "../../lib/session";
import { isOn } from "../../lib/sections";
import { supabase } from "../../lib/supabase";
import StarReward, { type Reward } from "../../components/StarReward";
import { LANG_NAME, speak } from "../../lib/words";
import { bandInfo, MAX_LEVEL } from "../../lib/ageBands";
import { passMark, sumQuestions, wordQuestions } from "../../lib/questions";

type Subject = "woordjes" | "sommen";
type Result = Reward & { level: number; level_before: number };

export default function Learn() {
  const { member, family } = useSession();
  const lang = learnLang(member, family);
  const band = bandInfo(member?.age_band).key;
  const [subject, setSubject] = useState<Subject | null>(null);
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [round, setRound] = useState(0);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [err, setErr] = useState("");

  const key = (s: Subject) => (s === "woordjes" ? `woordjes-${lang}` : "sommen");
  const level = subject ? levels[key(subject)] ?? 1 : 1;

  useEffect(() => {
    if (!member) return;
    supabase.from("learn_levels").select("subject, level").eq("member_id", member.id).then(({ data }) => {
      const m: Record<string, number> = {};
      (data ?? []).forEach((r: { subject: string; level: number }) => { m[r.subject] = r.level; });
      setLevels(m);
    });
  }, [member]);

  const questions = useMemo(
    () => (subject === "woordjes" ? wordQuestions(band, level, lang) : subject === "sommen" ? sumQuestions(band, level) : []),
    [subject, band, level, lang, round], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    const q = questions[i];
    if (q?.say) speak(q.say, subject === "woordjes" ? lang : "nl");
  }, [questions, i, subject, lang]);

  function start(s: Subject) {
    setSubject(s); setRound((r) => r + 1); setI(0); setScore(0); setPicked(null); setResult(null); setErr("");
  }

  function choose(a: string) {
    if (picked) return;
    setPicked(a);
    const ok = a === questions[i].correct;
    const newScore = score + (ok ? 1 : 0);
    setScore(newScore);
    setTimeout(async () => {
      setPicked(null);
      if (i + 1 < questions.length) { setI(i + 1); return; }
      if (isSelfPlay()) { // zelf spelen: niveau alleen op het scherm, niets opslaan
        const before = level;
        const pct = newScore / questions.length;
        const after = Math.min(MAX_LEVEL, Math.max(1, before + (pct >= 0.9 ? 1 : pct < 0.5 ? -1 : 0)));
        setResult({ sticker: null, minutes_earned: 0, level: after, level_before: before });
        setLevels((l) => ({ ...l, [key(subject!)]: after }));
        setI(questions.length);
        return;
      }
      const { data, error } = await supabase.rpc("record_learning", {
        p_member_id: member!.id, p_subject: key(subject!), p_correct: newScore, p_total: questions.length,
      });
      if (error) setErr("Opslaan lukte niet. Probeer het later nog eens.");
      else {
        const r = data as Result;
        setResult(r);
        setLevels((l) => ({ ...l, [key(subject!)]: r.level }));
      }
      setI(questions.length);
    }, ok ? 600 : 1200);
  }

  const on = (id: string) => isOn(member?.learn_subjects, id);

  if (!subject) return (
    <div className="wrap">
      <p><Link to="/kind">← Terug</Link></p>
      <h1>📚 Wat wil je leren?</h1>
      <div className="tiles">
        {on("woordjes") && <button className="tile" onClick={() => start("woordjes")}><span className="big-emoji">🗣️</span>{LANG_NAME[lang]} woordjes
          <span className="muted">{"⭐".repeat(levels[key("woordjes")] ?? 1)}</span></button>}
        {on("sommen") && <button className="tile" onClick={() => start("sommen")}><span className="big-emoji">🧮</span>{band === "3-5" ? "Tellen" : "Sommen"}
          <span className="muted">{"⭐".repeat(levels[key("sommen")] ?? 1)}</span></button>}
        {on("klok") && <Link className="tile" to="/kind/leren/klok"><span className="big-emoji">🕐</span>Klokkijken
          <span className="muted">{"⭐".repeat(levels[`klok-${band}`] ?? 1)}</span></Link>}
        {on("kassa") && <Link className="tile" to="/kind/leren/kassa"><span className="big-emoji">🛒</span>Winkeltje spelen</Link>}
      </div>
      <p className="muted" style={{ marginTop: "1rem" }}>Elk goed antwoord is een ⭐. Verzamel sterren voor stickers en extra speeltijd!</p>
    </div>
  );

  if (i >= questions.length) {
    const up = result && result.level > result.level_before;
    const down = result && result.level < result.level_before;
    return (
      <div className="wrap" style={{ textAlign: "center" }}>
        <h1 style={{ marginTop: "1.5rem" }}>{score} van de {questions.length} goed!</h1>
        {result && <StarReward r={result} correct={score} />}
        {up && <p className="ok" style={{ display: "inline-block" }}>🚀 Knap! Volgende keer wordt het iets moeilijker.</p>}
        {down && <p className="muted">Volgende keer wordt het iets makkelijker.</p>}
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
          <button className="terra" onClick={() => start(subject)}>Nog een keer</button>
          <Link className="btn secondary" to="/kind">Klaar</Link>
        </div>
      </div>
    );
  }

  const q = questions[i];
  const reverse = !q.say && subject === "woordjes";
  return (
    <div className="wrap">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button className="link" onClick={() => setSubject(null)}>← Stoppen</button>
        <span className="muted" title="Niveau">{"⭐".repeat(level)}{"☆".repeat(MAX_LEVEL - level)}</span>
      </div>
      <div className="steps" style={{ marginTop: ".5rem" }}>{questions.map((_, j) => <span key={j} className={j < i ? "on" : ""} />)}</div>
      <div style={{ textAlign: "center" }}>
        {subject === "woordjes" && q.say ? <>
          <p>Welk plaatje hoort bij dit woord?</p>
          <button className="secondary" style={{ fontSize: "2rem", padding: "1rem 2rem" }} onClick={() => speak(q.say!, lang)}>
            🔊 {bandInfo(band).canRead || band === "6-7" ? q.prompt : ""}</button>
        </> : reverse ? <>
          <p>Hoe zeg je dit in het {LANG_NAME[lang]}?</p>
          <div style={{ fontSize: "5rem" }}>{q.prompt}</div>
        </> : <>
          {q.say && <button className="link" onClick={() => speak(q.say!, "nl")}>🔊 {q.say}</button>}
          <h1 style={{ fontSize: q.big ? "3.2rem" : "3rem", letterSpacing: q.big ? ".1em" : undefined }}>{q.prompt}</h1>
        </>}
        <div className="answer-grid" style={{ margin: "1.5rem auto" }}>
          {q.answers.map((a) => (
            <button key={a} onClick={() => { choose(a); if (reverse) speak(a, lang); }}
              style={{ background: picked ? (a === q.correct ? "var(--groen)" : a === picked ? "var(--rood)" : "#fff") : "#fff",
                color: picked && (a === q.correct || a === picked) ? "#fff" : "var(--ink)", border: "2px solid var(--lijn)",
                fontSize: reverse ? "1.3rem" : undefined }}>
              {a}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
