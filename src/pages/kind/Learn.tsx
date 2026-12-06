import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../lib/session";
import { supabase } from "../../lib/supabase";
import { STICKERS } from "../../lib/pictures";
import { LANG_NAME, WORDS, speak } from "../../lib/words";

type Subject = "woordjes" | "sommen";
interface Q { prompt: string; say?: string; answers: string[]; correct: string }
const N = 8;

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);
const rnd = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

function wordQuestions(lang: string): Q[] {
  return shuffle(WORDS).slice(0, N).map((w) => {
    const word = w[lang as "es" | "en" | "nl"] ?? w.es;
    const others = shuffle(WORDS.filter((x) => x !== w)).slice(0, 3).map((x) => x.emoji);
    return { prompt: word, say: word, answers: shuffle([w.emoji, ...others]), correct: w.emoji };
  });
}

function sumQuestions(age: number | null): Q[] {
  const max = age == null || age >= 7 ? 20 : 10;
  return Array.from({ length: N }, () => {
    const plus = Math.random() < 0.6;
    let a = rnd(1, max), b = rnd(1, max);
    if (plus) { while (a + b > max) { a = rnd(1, max); b = rnd(0, max - a); } }
    else if (b > a) [a, b] = [b, a];
    const ans = plus ? a + b : a - b;
    const opts = new Set([ans]);
    while (opts.size < 4) opts.add(Math.max(0, ans + rnd(-3, 3)));
    return { prompt: `${a} ${plus ? "+" : "−"} ${b} = ?`, answers: shuffle([...opts].map(String)), correct: String(ans) };
  });
}

export default function Learn() {
  const { member, family } = useSession();
  const lang = family?.learn_language ?? "es";
  const age = member?.birth_year ? new Date().getFullYear() - member.birth_year : null;
  const [subject, setSubject] = useState<Subject | null>(null);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [result, setResult] = useState<{ sticker: string | null; minutes_earned: number } | null>(null);
  const [err, setErr] = useState("");
  const questions = useMemo(() => subject === "woordjes" ? wordQuestions(lang) : subject === "sommen" ? sumQuestions(age) : [],
    [subject, lang, age]);

  function start(s: Subject) {
    setSubject(s); setI(0); setScore(0); setPicked(null); setResult(null); setErr("");
  }

  async function choose(a: string) {
    if (picked) return;
    setPicked(a);
    const ok = a === questions[i].correct;
    const newScore = score + (ok ? 1 : 0);
    setScore(newScore);
    setTimeout(async () => {
      setPicked(null);
      if (i + 1 < questions.length) {
        setI(i + 1);
        const next = questions[i + 1];
        if (next.say) speak(next.say, lang);
      } else {
        const { data, error } = await supabase.rpc("record_learning", {
          p_member_id: member!.id, p_subject: subject === "woordjes" ? `woordjes-${lang}` : "sommen",
          p_correct: newScore, p_total: questions.length,
        });
        if (error) setErr("Opslaan lukte niet. Probeer het later nog eens.");
        else setResult(data as { sticker: string | null; minutes_earned: number });
        setI(questions.length);
      }
    }, ok ? 600 : 1200);
  }

  if (!subject) return (
    <div className="wrap">
      <p><Link to="/kind">← Terug</Link></p>
      <h1>📚 Wat wil je leren?</h1>
      <div className="tiles">
        <button className="tile" onClick={() => start("woordjes")}><span className="big-emoji">🗣️</span>{LANG_NAME[lang]} woordjes</button>
        <button className="tile" onClick={() => start("sommen")}><span className="big-emoji">🧮</span>Sommen</button>
      </div>
      <p className="muted" style={{ marginTop: "1rem" }}>Haal 6 van de 8 goed en je krijgt een sticker en extra speeltijd!</p>
    </div>
  );

  if (i >= questions.length) return (
    <div className="wrap" style={{ textAlign: "center" }}>
      <h1 style={{ marginTop: "1.5rem" }}>{score} van de {questions.length} goed!</h1>
      {result?.sticker ? <>
        <div style={{ fontSize: "6rem" }}>{STICKERS[result.sticker] ?? "⭐"}</div>
        <p style={{ fontSize: "1.3rem" }}>Je hebt een nieuwe sticker!{result.minutes_earned > 0 ? ` En ${result.minutes_earned} minuten extra speeltijd.` : " (Je hebt vandaag al het maximum aan speeltijd verdiend.)"}</p>
      </> : !err && <p style={{ fontSize: "1.2rem" }}>Bijna! Probeer het nog een keer voor een sticker.</p>}
      {err && <div className="error">{err}</div>}
      <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
        <button className="terra" onClick={() => start(subject)}>Nog een keer</button>
        <Link className="btn secondary" to="/kind">Klaar</Link>
      </div>
    </div>
  );

  const q = questions[i];
  return (
    <div className="wrap">
      <p><button className="link" onClick={() => setSubject(null)}>← Stoppen</button></p>
      <div className="steps">{questions.map((_, j) => <span key={j} className={j < i ? "on" : ""} />)}</div>
      <div style={{ textAlign: "center" }}>
        {q.say ? <>
          <p>Welk plaatje hoort bij dit woord?</p>
          <button className="secondary" style={{ fontSize: "2rem", padding: "1rem 2rem" }} onClick={() => speak(q.say!, lang)}>🔊 {q.prompt}</button>
        </> : <h1 style={{ fontSize: "3rem" }}>{q.prompt}</h1>}
        <div className="answer-grid" style={{ margin: "1.5rem auto" }}>
          {q.answers.map((a) => (
            <button key={a} onClick={() => choose(a)}
              style={{ background: picked ? (a === q.correct ? "var(--groen)" : a === picked ? "var(--rood)" : "#fff") : "#fff",
                color: picked && (a === q.correct || a === picked) ? "#fff" : "var(--ink)", border: "2px solid var(--lijn)" }}>
              {a}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
