import { learnLang } from "../../../lib/lang";
import StarReward from "../../../components/StarReward";
import { Feedback, GameHeader } from "../../../components/GameUi";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../../lib/session";
import { VOICE } from "../../../lib/words";
import { euro } from "./products";
import { AGE_LEVELS } from "../../../lib/ageLevel";
import { LEVELS, levelForMember, boostForLevel, makeCustomer, productName, splitMoney, type Customer, type Level } from "./game";
import { supabase } from "../../../lib/supabase";
import { flushPending, recordShift, type RecordResult } from "../../../lib/leerWachtrij";
import "./kassa.css";
import Welkom from "../../../huisstijl/Welkom";
import Nesto from "../../../huisstijl/Nesto";
import { VakIcoon } from "../../../huisstijl/Iconen";
import { Confetti } from "../../../huisstijl/Feest";
import { passMark } from "../../../lib/questions";

const CUSTOMERS = 8;

// Uitspreken zonder de vorige zin af te breken, zodat "De klant vraagt:" en het Spaanse woord achter elkaar komen.
function say(text: string, lang: string, cancel = false) {
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text.replace(/\p{Extended_Pictographic}/gu, "").replace(/[«»]/g, ""));
  u.lang = VOICE[lang] ?? "nl-NL";
  u.rate = 0.9;
  // iOS Safari slaat een zin soms over als die direct na cancel() komt: dan even wachten.
  // Zinnen die daarna komen wachten mee, zodat de volgorde klopt.
  if (cancel && (speechSynthesis.speaking || speechSynthesis.pending)) {
    speechSynthesis.cancel();
    resumeAt = Date.now() + 120;
  }
  const wait = resumeAt - Date.now();
  if (wait > 0) setTimeout(() => speechSynthesis.speak(u), wait);
  else speechSynthesis.speak(u);
}
let resumeAt = 0;

// Kleine geluidjes, in de app zelf gemaakt (geen bestanden of internet nodig).
let audio: AudioContext | null = null;
function tone(freqs: number[], dur = 0.09) {
  try {
    audio ??= new AudioContext();
    let t = audio.currentTime;
    for (const f of freqs) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = f; o.type = "square";
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
      t += dur;
    }
  } catch { /* geen geluid mogelijk */ }
}
const beep = () => tone([1760], 0.08);
const kaching = () => tone([1320, 1760, 2640], 0.08);
const oops = () => tone([330, 220], 0.12);

function Money({ cents }: { cents: number }) {
  const note = cents >= 500;
  const label = cents >= 100 ? `€${cents / 100}` : `${cents}c`;
  return <span className={`geld ${note ? "briefje" : cents >= 100 ? "munt goud" : "munt koper"} m${cents}`}>{label}</span>;
}

function MoneyPad({ denoms, showSum, icons, onDone }: { denoms: number[]; showSum: boolean; icons: boolean; onDone: (total: number, pieces: number[]) => void }) {
  const [tray, setTray] = useState<number[]>([]);
  const total = tray.reduce((s, x) => s + x, 0);
  return (
    <div>
      <div className="kassa-la" aria-label="Kassalade">
        {tray.length === 0 && <span className="muted">{icons ? "👇 🪙" : "Tik op het geld hieronder"}</span>}
        {tray.map((c, i) => (
          <button key={i} className="geld-knop" aria-label={`haal ${euro(c)} weg`} onClick={() => { setTray(tray.filter((_, j) => j !== i)); tone([440], 0.05); }}>
            <Money cents={c} />
          </button>
        ))}
      </div>
      {showSum && <p className="kassa-som">In de la: <strong>{euro(total)}</strong></p>}
      <div className="geld-rij">
        {denoms.map((d) => (
          <button key={d} className="geld-knop" aria-label={`leg ${euro(d)} neer`} onClick={() => { setTray([...tray, d]); tone([880], 0.04); }}>
            <Money cents={d} />
          </button>
        ))}
      </div>
      <div className="row" style={{ justifyContent: "center", marginTop: ".8rem" }}>
        <button className={`secondary ${icons ? "kassa-icoon-knop" : ""}`} aria-label="Opnieuw" onClick={() => setTray([])} disabled={!tray.length}>{icons ? "↩️" : "Opnieuw"}</button>
        <button className={`terra ${icons ? "kassa-icoon-knop" : ""}`} aria-label="Klaar" onClick={() => onDone(total, tray)} disabled={!tray.length}>{icons ? "✔️" : "Klaar ✓"}</button>
      </div>
    </div>
  );
}

type Phase = "scan" | "task" | "feedback";

export default function Kassa() {
  const { member, family } = useSession();
  const lang = learnLang(member, family);
  const [level, setLevel] = useState<Level>(levelForMember(member));
  const [playing, setPlaying] = useState(false);
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const [cust, setCust] = useState<Customer | null>(null);
  const [scanned, setScanned] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>("scan");
  const [right, setRight] = useState(false);
  const [result, setResult] = useState<RecordResult | null>(null);
  const [synced, setSynced] = useState(0);
  const adapt = useRef({ boost: 0, streak: 0 });
  // Niveau 1-5 per leeftijdsgroep, bewaard op de server (learn_levels), subject kassa-<groep>.
  const [stars, setStars] = useState<Record<string, number>>({});
  const subject = (l: Level) => `kassa-${AGE_LEVELS[l]}`;

  useEffect(() => {
    if (!member) return;
    supabase.from("learn_levels").select("subject, level").eq("member_id", member.id).like("subject", "kassa-%")
      .then(({ data }) => {
        const m: Record<string, number> = {};
        (data ?? []).forEach((r: { subject: string; level: number }) => { m[r.subject] = r.level; });
        setStars(m);
      });
  }, [member, result]);

  // Bewaarde offline-uitslagen doorsturen zodra dat kan.
  useEffect(() => {
    if (!member) return;
    const go = () => flushPending(member.id).then((s) => s && setSynced((x) => x + s));
    go();
    window.addEventListener("online", go);
    return () => window.removeEventListener("online", go);
  }, [member]);

  function nextCustomer() {
    const c = makeCustomer(level, lang, adapt.current.boost);
    setCust(c); setScanned([]); setPhase("scan");
    say(level === 0 ? "Een nieuwe klant! Tik op de boodschappen om ze te scannen." : "Volgende klant!", "nl", true);
  }

  function start() {
    adapt.current = { boost: boostForLevel(stars[subject(level)] ?? 1), streak: 0 };
    setPlaying(true); setN(0); setScore(0); setResult(null);
    nextCustomer();
  }

  function scan(i: number) {
    if (!cust || scanned.includes(i)) return;
    beep();
    const next = [...scanned, i];
    setScanned(next);
    say(productName(cust.lines[i].product, lang), lang, true);
    if (next.length === cust.lines.length) {
      setTimeout(() => {
        setPhase("task");
        say(cust.task.say, "nl", false);
        if (cust.task.sayLearn) say(cust.task.sayLearn, lang, false);
      }, 900);
    }
  }

  function answer(ok: boolean) {
    if (!cust) return;
    const t = cust.task;
    setRight(ok);
    setPhase("feedback");
    if (ok) {
      kaching(); setScore((s) => s + 1);
      const a = adapt.current; a.streak++; if (a.streak >= 2) a.boost = 1;
      say(["Goed zo!", "Super!", "Top!", "Knap gedaan!"][Math.floor(Math.random() * 4)], "nl", true);
    } else {
      oops();
      const a = adapt.current; a.streak = 0; a.boost = a.boost > 0 ? 0 : -1;
      say("Bijna!", "nl", true);
    }
    // De uitleg wordt altijd voorgelezen, want de jongste kinderen kunnen nog niet lezen.
    say(t.sayExplain ?? t.explain, "nl");
    if (t.kind === "word" && t.sayLearn) say(t.sayLearn, lang);
  }

  async function next() {
    if (n + 1 < CUSTOMERS) { setN(n + 1); nextCustomer(); return; }
    setN(CUSTOMERS);
    say(`De winkel is dicht! Je hebt ${score} van de ${CUSTOMERS} klanten goed geholpen.`, "nl", true);
    setResult(await recordShift({ member_id: member!.id, subject: subject(level), correct: score, total: CUSTOMERS }));
  }

  if (!playing) return (
    <div className="wrap">
      <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind/leren">← Terug</Link></p>
      <Welkom tekst="Jij staat achter de kassa!" sub="Scan de boodschappen op de lopende band en help de klanten."
        rechts={<VakIcoon naam="kassa" size={64} />} voorlezen={() => say("Jij staat achter de kassa! Kies je niveau.", "nl", true)} />
      {synced > 0 && <div className="ok">Je spelletjes van zonet zijn bewaard. {synced === 1 ? "Je hebt een nieuwe sticker!" : `Je hebt ${synced} nieuwe stickers!`}</div>}
      <h2 style={{ marginTop: "1rem" }}>Kies je niveau</h2>
      <div className="kassa-niveaus">
        {LEVELS.map((l, i) => (
          <button key={i} className={`tile ${i === level ? "kassa-gekozen" : ""}`} onClick={() => setLevel(i as Level)} aria-pressed={i === level}>
            <span className="big-emoji">{l.emoji}</span>{l.label}<span className="muted">{l.ages} {"⭐".repeat(stars[subject(i as Level)] ?? 1)}</span>
          </button>
        ))}
      </div>
      <p style={{ textAlign: "center", marginTop: "1.2rem" }}>
        <button className="opnieuw" style={{ fontSize: "1.3rem", padding: "1rem 2rem" }} onClick={start}>Kassa open! 🛒</button>
      </p>
      <p className="muted" style={{ textAlign: "center" }}>Elke goed geholpen klant is een ⭐. Verzamel sterren voor stickers en extra speeltijd!</p>
    </div>
  );

  if (n >= CUSTOMERS) return (
    <div className="wrap nest-feest">
      {score >= passMark(CUSTOMERS) && <Confetti />}
      <Nesto size={130} stemming={score >= passMark(CUSTOMERS) ? "blij" : "rustig"} />
      <h1>Winkel dicht! {score} van de {CUSTOMERS} klanten goed geholpen.</h1>
      {result == null && <p>Even opslaan…</p>}
      {result === "offline" && <p style={{ fontSize: "1.2rem" }}>Je speelt zonder internet. {"Je sterren komen in je stickerboek zodra er weer internet is."}</p>}
      {result === "error" && <div className="error">Opslaan lukte niet. Probeer het later nog eens.</div>}
      {result && typeof result === "object" && <StarReward r={result} correct={score} />}
      <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
        <button className="opnieuw" onClick={start} aria-label="Nog een dienst">{level === 0 ? "🔁" : "Nog een dienst"}</button>
        <button className="secondary" onClick={() => setPlaying(false)}>Ander niveau</button>
        <Link className="btn secondary" to="/kind" aria-label="Klaar">{level === 0 ? "🏠" : "Klaar"}</Link>
      </div>
    </div>
  );

  if (!cust) return null;
  const info = LEVELS[level];
  const t = cust.task;
  const price = (c: number) => info.prices === "none" ? "" : euro(c, info.prices === "whole");

  return (
    <div className="wrap kassa">
      <GameHeader onStop={() => setPlaying(false)} step={n} total={CUSTOMERS} right={<span aria-hidden>🛒 {n + 1}/{CUSTOMERS}</span>} />

      <div className="kassa-toonbank">
        <div className="kassa-klant" aria-hidden>{cust.face}</div>
        <div className="kassa-scherm" aria-live="polite">
          {scanned.length === 0 && <span>Welkom!</span>}
          {scanned.map((i) => {
            const l = cust.lines[i];
            return <div key={i} className="kassa-regel"><span>{l.product.emoji} {t.kind === "word" ? "" : productName(l.product, lang)}</span>
              <span>{l.note && <em>{l.note} </em>}{price(l.price)}</span></div>;
          })}
        </div>
      </div>

      <div className="kassa-band-wrap">
        <div className={`kassa-band ${phase === "scan" ? "loopt" : ""}`}>
          {cust.lines.map((l, i) => (
            <button key={`${n}-${i}`} className={`kassa-product ${scanned.includes(i) ? "gescand" : ""}`}
              style={{ animationDelay: `${i * 0.35}s` }} onClick={() => scan(i)} disabled={scanned.includes(i) || phase !== "scan"}
              aria-label={`scan ${l.product.nl}`}>
              {l.product.emoji}
              {info.prices !== "none" && <span className="kassa-prijs">{price(l.price)}</span>}
            </button>
          ))}
        </div>
        <div className="kassa-scanner" aria-hidden><span /></div>
      </div>
      <div className="kassa-tas" aria-label="Tas van de klant">
        <span className="kassa-tas-icoon">🛍️</span>
        {scanned.map((i) => <span key={i} className="kassa-in-tas">{cust.lines[i].product.emoji}</span>)}
      </div>

      {phase === "scan" && <p className="kassa-uitleg">👆 Tik op de boodschappen om ze te scannen.</p>}

      {phase !== "scan" && (
        <div className="kassa-taak">
          <p className="kassa-vraag">
            <button className="kassa-luister" aria-label="Nog een keer horen" onClick={() => { say(t.say, "nl", true); if (t.sayLearn) say(t.sayLearn, lang); }}>🔊</button>
            {t.text}
          </p>
          {phase === "task" && t.options && (
            <div className="answer-grid" style={{ margin: "0 auto" }}>
              {t.options.map((o) => <button key={o} className="kassa-optie" onClick={() => answer(o === t.correct)}>{o}</button>)}
            </div>
          )}
          {phase === "task" && t.target != null && (
            <MoneyPad key={n} denoms={info.money} showSum={info.showSum} icons={level === 0} onDone={(total) => answer(total === t.target)} />
          )}
          {phase === "feedback" && (
            <div style={{ textAlign: "center" }}>
              {level === 0
                ? <Feedback good={right}>{t.correct && <span className="kassa-feedback-groot">{t.correct}</span>}</Feedback>
                : <Feedback good={right} title={right ? "Goed zo!" : "Bijna!"}>
                    {t.explain}{t.correct && !right && <> Het goede antwoord is <strong>{t.correct}</strong>.</>}
                  </Feedback>}
              {!right && t.target != null && (
                <div className="geld-rij" style={{ justifyContent: "center" }}>
                  {splitMoney(t.target, info.money).map((c, i) => <Money key={i} cents={c} />)}
                </div>
              )}
              {level === 0
                ? <button className="opnieuw kassa-volgende" onClick={next} aria-label={n + 1 < CUSTOMERS ? "Volgende klant" : "Winkel sluiten"}>
                    {n + 1 < CUSTOMERS ? "▶" : "🔒"}
                  </button>
                : <button className="opnieuw" style={{ marginTop: ".8rem", fontSize: "1.2rem" }} onClick={next}>
                    {n + 1 < CUSTOMERS ? "Volgende klant ▶" : "Winkel sluiten 🔒"}
                  </button>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
