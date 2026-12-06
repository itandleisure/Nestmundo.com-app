import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../../lib/session";
import { supabase } from "../../../lib/supabase";
import { STICKERS } from "../../../lib/pictures";
import { VOICE } from "../../../lib/words";
import { AGE_LEVELS, memberAgeLevel, type AgeLevel } from "../../../lib/ageLevel";
import { MAX_LEVEL } from "../../../lib/ageBands";
import { flushPending, recordShift, type RecordResult } from "../kassa/sync";
import { GROEPEN, ronde, toonMinuten, VRAGEN_PER_RONDE, type Optie, type Vraag } from "./vragen";
import { isTaal, TALEN, tx, VLAG, type Taal } from "./tijd";
import Wijzerklok, { Digitaal } from "./Wijzerklok";
import "./klok.css";

const TAAL_KEY = "nm-klok-taal";
const subject = (g: AgeLevel) => `klok-${g}`;

function say(text: string, taal: Taal, cancel = true) {
  if (!("speechSynthesis" in window)) return;
  if (cancel) speechSynthesis.cancel();
  // Plaatjes en pijltjes niet voorlezen.
  const u = new SpeechSynthesisUtterance(text.replace(/\p{Extended_Pictographic}/gu, "").replace(/→/g, ",").trim());
  u.lang = VOICE[taal] ?? "nl-NL";
  u.rate = 0.88;
  speechSynthesis.speak(u);
}

// Tik-geluidjes, in de app gemaakt (geen bestanden of internet nodig).
let audio: AudioContext | null = null;
function tone(freqs: number[], dur = 0.09) {
  try {
    audio ??= new AudioContext();
    let t = audio.currentTime;
    for (const f of freqs) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = f; o.type = "triangle";
      g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
      t += dur;
    }
  } catch { /* geen geluid mogelijk */ }
}
const tik = () => tone([1500], 0.03);
const ping = () => tone([880, 1320, 1760], 0.09);
const oeps = () => tone([330, 247], 0.13);

const GOED: Record<Taal, string[]> = {
  nl: ["Goed zo!", "Super!", "Knap gedaan!", "Helemaal goed!"],
  es: ["¡Muy bien!", "¡Genial!", "¡Perfecto!", "¡Estupendo!"],
  en: ["Well done!", "Great!", "Perfect!", "Brilliant!"],
};
const BIJNA: Record<Taal, string> = { nl: "Bijna! Kijk maar.", es: "¡Casi! Mira.", en: "Almost! Look." };

export default function Klok() {
  const { member } = useSession();
  const [groep, setGroep] = useState<AgeLevel>(memberAgeLevel(member));
  const [taal, setTaalState] = useState<Taal>(() => { const t = localStorage.getItem(TAAL_KEY); return isTaal(t) ? t : "nl"; });
  const [stars, setStars] = useState<Record<string, number>>({});
  const [vragen, setVragen] = useState<Vraag[] | null>(null);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [gekozen, setGekozen] = useState<string | null>(null);
  const [goed, setGoed] = useState<boolean | null>(null);
  const [stand, setStand] = useState(0);
  const [result, setResult] = useState<RecordResult | null>(null);
  const [synced, setSynced] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  const niveau = stars[subject(groep)] ?? 1;
  const setTaal = (t: Taal) => { setTaalState(t); localStorage.setItem(TAAL_KEY, t); };

  useEffect(() => {
    if (!member) return;
    supabase.from("learn_levels").select("subject, level").eq("member_id", member.id).like("subject", "klok-%")
      .then(({ data }) => {
        const m: Record<string, number> = {};
        (data ?? []).forEach((r: { subject: string; level: number }) => { m[r.subject] = r.level; });
        setStars(m);
      });
  }, [member, result]);

  // Offline gespeelde rondes doorsturen zodra er weer internet is.
  useEffect(() => {
    if (!member) return;
    const go = () => flushPending(member.id).then((s) => s && setSynced((x) => x + s));
    go();
    window.addEventListener("online", go);
    return () => window.removeEventListener("online", go);
  }, [member]);

  useEffect(() => () => { window.clearTimeout(timer.current); speechSynthesis?.cancel(); }, []);

  const v = vragen?.[i];
  useEffect(() => {
    if (!v) return;
    setStand(v.start ?? 0); setGekozen(null); setGoed(null);
    say(v.zeg, taal);
  }, [v, taal]);

  function start() {
    setVragen(ronde(groep, niveau, taal)); setI(0); setScore(0); setResult(null);
  }

  function antwoord(ok: boolean) {
    setGoed(ok);
    if (ok) { ping(); setScore((s) => s + 1); say(GOED[taal][Math.floor(Math.random() * 4)], taal); timer.current = window.setTimeout(volgende, 1100); }
    else { oeps(); say(BIJNA[taal], taal); say(v!.uitleg, taal, false); if (v!.soort === "zet") setStand(v!.doel!); }
  }

  function kies(o: Optie) {
    if (gekozen || !v) return;
    setGekozen(o.key);
    antwoord(o.key === v.goed);
  }

  function zetKlaar() {
    if (goed !== null || !v) return;
    antwoord(((stand - v.doel!) % 720 + 720) % 720 === 0);
  }

  async function volgende() {
    window.clearTimeout(timer.current);
    if (!vragen) return;
    if (i + 1 < vragen.length) { setI(i + 1); return; }
    setI(vragen.length);
    setResult(await recordShift({ member_id: member!.id, subject: subject(groep), correct: scoreRef.current, total: vragen.length }));
  }
  // score via ref, zodat de automatische 'volgende' na een goed antwoord de nieuwste score gebruikt.
  const scoreRef = useRef(0);
  scoreRef.current = score;

  const kleuter = groep === "3-5";
  const ring = useMemo(() => toonMinuten(groep, niveau), [groep, niveau]);

  if (!vragen) return (
    <div className="wrap klok">
      <p><Link to="/kind/leren">← Terug</Link></p>
      <h1>🕐 Klokkijken</h1>
      <p>Hoe laat is het? Lees de klok, zet de wijzers goed en reken met tijd.</p>
      {synced > 0 && <div className="ok">Je rondes van zonet zijn bewaard. {synced === 1 ? "Je hebt een nieuwe sticker!" : `Je hebt ${synced} nieuwe stickers!`}</div>}
      <div className="klok-talen" role="group" aria-label="Taal">
        {TALEN.map((t) => (
          <button key={t} className={`klok-vlag ${t === taal ? "aan" : ""}`} aria-pressed={t === taal} onClick={() => { setTaal(t); say({ nl: "Nederlands", es: "Español", en: "English" }[t], t); }}>
            {VLAG[t]}
          </button>
        ))}
      </div>
      <h2 style={{ marginTop: "1rem" }}>Kies je klok</h2>
      <div className="klok-groepen">
        {AGE_LEVELS.map((g) => (
          <button key={g} className={`tile ${g === groep ? "klok-gekozen" : ""}`} aria-pressed={g === groep} onClick={() => setGroep(g)}>
            <span className="big-emoji">{GROEPEN[g].emoji}</span>{GROEPEN[g].label}
            <span className="muted">{GROEPEN[g].ages} {"⭐".repeat(stars[subject(g)] ?? 1)}</span>
          </button>
        ))}
      </div>
      <p className="muted" style={{ textAlign: "center" }}>{GROEPEN[groep].uitleg}</p>
      <p style={{ textAlign: "center", marginTop: "1rem" }}>
        <button className="terra" style={{ fontSize: "1.3rem", padding: "1rem 2rem" }} onClick={start}>Start! ⏰</button>
      </p>
      <p className="muted" style={{ textAlign: "center" }}>Haal er 6 van de {VRAGEN_PER_RONDE} goed en je krijgt een sticker en extra speeltijd.</p>
    </div>
  );

  if (i >= vragen.length) {
    const r = result && typeof result === "object" ? result as { sticker: string | null; minutes_earned: number; level?: number; level_before?: number } : null;
    const up = r && r.level != null && r.level_before != null && r.level > r.level_before;
    const down = r && r.level != null && r.level_before != null && r.level < r.level_before;
    return (
      <div className="wrap" style={{ textAlign: "center" }}>
        <h1 style={{ marginTop: "1.5rem" }}>{score} van de {vragen.length} goed!</h1>
        {result == null && <p>Even opslaan…</p>}
        {result === "offline" && <p style={{ fontSize: "1.2rem" }}>Je speelt zonder internet. {score >= 6 ? "Je sticker komt in je stickerboek zodra er weer internet is." : "Probeer het nog een keer voor een sticker!"}</p>}
        {result === "error" && <div className="error">Opslaan lukte niet. Probeer het later nog eens.</div>}
        {r && (r.sticker ? <>
          <div style={{ fontSize: "6rem" }}>{STICKERS[r.sticker] ?? "⭐"}</div>
          <p style={{ fontSize: "1.3rem" }}>Je hebt een nieuwe sticker!{r.minutes_earned > 0 ? ` En ${r.minutes_earned} minuten extra speeltijd.` : " (Je hebt vandaag al het maximum aan speeltijd verdiend.)"}</p>
        </> : <p style={{ fontSize: "1.2rem" }}>Bijna! Haal er 6 goed voor een sticker.</p>)}
        {up && <p className="ok" style={{ display: "inline-block" }}>🚀 Knap! Volgende keer wordt het iets moeilijker.</p>}
        {down && <p className="muted">Volgende keer wordt het iets makkelijker.</p>}
        <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
          <button className="terra" onClick={start}>Nog een keer</button>
          <button className="secondary" onClick={() => setVragen(null)}>Andere klok</button>
          <Link className="btn secondary" to="/kind">Klaar</Link>
        </div>
      </div>
    );
  }

  if (!v) return null;
  const klaar = goed !== null;
  const optieKlok = v.opties?.some((o) => o.tijd != null);
  const optieEmoji = v.opties?.some((o) => o.emoji);

  return (
    <div className="wrap klok">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button className="link" onClick={() => { window.clearTimeout(timer.current); setVragen(null); }}>← Stoppen</button>
        <span className="muted" title="Niveau">{"⭐".repeat(niveau)}{"☆".repeat(MAX_LEVEL - niveau)}</span>
      </div>
      <div className="steps">{vragen.map((_, j) => <span key={j} className={j < i ? "on" : ""} />)}</div>

      <p className="klok-vraag">
        <button className="klok-luister" aria-label="Nog een keer horen" onClick={() => say(v.zeg, taal)}>🔊</button>
        <span className={kleuter ? "klok-vraag-klein" : ""}>{v.vraag}</span>
      </p>

      {v.klok != null && <div className="klok-midden"><Wijzerklok key={i} tijd={v.klok} minuten={ring} label={v.vraag} /></div>}
      {v.scherm && <div className="klok-midden"><Digitaal tekst={v.scherm} /></div>}

      {v.soort === "zet" && <>
        <div className="klok-midden">
          <Wijzerklok key={i} tijd={stand} minuten={ring} stap={v.stap} alleenUur={v.alleenUur} grootte={290} label={v.vraag}
            onChange={klaar ? undefined : (t) => { tik(); setStand(t); }} />
        </div>
        <p className="muted klok-hint">{v.alleenUur
          ? tx(taal, { nl: "Sleep de kleine wijzer.", es: "Arrastra la aguja pequeña.", en: "Drag the small hand." })
          : tx(taal, { nl: "Kleine wijzer = uren, grote wijzer = minuten. Sleep de wijzers.", es: "Aguja pequeña = horas, aguja grande = minutos. Arrastra las agujas.", en: "Small hand = hours, big hand = minutes. Drag the hands." })}</p>
        {!klaar && <div className="row" style={{ justifyContent: "center" }}>
          <button className="secondary klok-stap" aria-label="Terug" onClick={() => { tik(); setStand((s) => (s - (v.stap ?? 5) + 720) % 720); }}>◀</button>
          <button className="terra klok-stap" onClick={zetKlaar}>Klaar ✓</button>
          <button className="secondary klok-stap" aria-label="Verder" onClick={() => { tik(); setStand((s) => (s + (v.stap ?? 5)) % 720); }}>▶</button>
        </div>}
      </>}

      {v.soort === "kies" && v.opties && (
        <div className={`klok-opties ${optieKlok ? "klokjes" : ""} ${optieEmoji ? "plaatjes" : ""}`}>
          {v.opties.map((o) => {
            const st = !gekozen ? "" : o.key === v.goed ? "goed" : o.key === gekozen ? "fout" : "uit";
            return (
              <button key={`${i}-${o.key}`} className={`klok-optie ${st}`} onClick={() => { if (o.zeg && kleuter) say(o.zeg, taal); kies(o); }}
                aria-label={o.zeg ?? o.tekst}>
                {o.tijd != null ? <Wijzerklok tijd={o.tijd} grootte={optieKlok && v.opties!.length > 3 ? 120 : 140} />
                  : o.emoji ? <><span className="klok-emoji">{o.emoji}</span>{!kleuter && <span>{o.tekst}</span>}</>
                  : o.tekst}
              </button>
            );
          })}
        </div>
      )}

      {klaar && (
        <div style={{ textAlign: "center" }}>
          <div className={goed ? "ok" : "error"} style={{ fontSize: "1.2rem" }}>
            {goed ? `${GOED[taal][0]} 🎉 ` : `${BIJNA[taal]} `}<strong>{v.uitleg}</strong>
          </div>
          {!goed && <button className="terra" style={{ marginTop: ".6rem", fontSize: "1.2rem" }} onClick={volgende}>
            {i + 1 < vragen.length ? "Volgende ▶" : "Klaar 🏁"}</button>}
        </div>
      )}
    </div>
  );
}
