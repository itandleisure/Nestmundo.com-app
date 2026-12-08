import { learnLang } from "../../lib/lang";
import { GameHeader } from "../../components/GameUi";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../lib/session";
import { isOn } from "../../lib/sections";
import { supabase } from "../../lib/supabase";
import { flushPending, recordShift } from "../../lib/leerWachtrij";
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
  const [offline, setOffline] = useState(false);
  const [synced, setSynced] = useState(0);

  const key = (s: Subject) => (s === "woordjes" ? `woordjes-${lang}` : "sommen");
  const level = subject ? levels[key(subject)] ?? 1 : 1;

  // Niveaus van de server; zonder internet die van de vorige keer (op dit toestel bewaard).
  useEffect(() => {
    if (!member) return;
    const k = `nm.leerniveaus.${member.id}`;
    try { setLevels(JSON.parse(localStorage.getItem(k) || "{}")); } catch { /* niets */ }
    supabase.from("learn_levels").select("subject, level").eq("member_id", member.id).then(({ data }) => {
      if (!data) return;
      const m: Record<string, number> = {};
      data.forEach((r: { subject: string; level: number }) => { m[r.subject] = r.level; });
      setLevels(m);
      try { localStorage.setItem(k, JSON.stringify(m)); } catch { /* vol */ }
    });
  }, [member, synced]);

  // Sterren die zonder internet verdiend zijn doorsturen zodra dat kan.
  useEffect(() => {
    if (!member) return;
    const go = () => flushPending(member.id).then((s) => s && setSynced((x) => x + s));
    go();
    window.addEventListener("online", go);
    return () => window.removeEventListener("online", go);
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
    setSubject(s); setRound((r) => r + 1); setI(0); setScore(0); setPicked(null); setResult(null); setErr(""); setOffline(false);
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
      const uit = await recordShift({ member_id: member!.id, subject: key(subject!), correct: newScore, total: questions.length });
      if (uit === "offline") setOffline(true);
      else if (uit === "error") setErr("Opslaan lukte niet. Probeer het later nog eens.");
      else {
        const r = uit as Result;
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
        {on("tekenen") && <Link className="tile" to="/kind/leren/tekenen"><span className="big-emoji">🎨</span>Tekenen</Link>}
        {on("voorlezen") && <Link className="tile" to="/kind/leren/voorlezen"><span className="big-emoji">📖</span>Voorlezen</Link>}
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
        {offline && <p style={{ fontSize: "1.2rem" }}>{"⭐".repeat(score)}<br />Je speelt zonder internet. Je sterren komen in je stickerboek zodra er weer internet is.</p>}
        {up && <p className="ok" style={{ display: "inline-block" }}>🚀 Knap! Volgende keer wordt het iets moeilijker.</p>}
        {down && <p className="muted">Volgende keer wordt het iets makkelijker.</p>}
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
          <button className="opnieuw" onClick={() => start(subject)}>Nog een keer</button>
          <Link className="btn secondary" to="/kind">Klaar</Link>
        </div>
      </div>
    );
  }

  const q = questions[i];
  const reverse = !q.say && subject === "woordjes";
  return (
    <div className="wrap">
      <GameHeader onStop={() => setSubject(null)} step={i} total={questions.length}
        right={<span title="Niveau">{"⭐".repeat(level)}{"☆".repeat(MAX_LEVEL - level)}</span>} />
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
