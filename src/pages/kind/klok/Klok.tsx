import { geluid } from "../../../lib/geluid";
import { Feedback, GameHeader } from "../../../components/GameUi";
import StarReward from "../../../components/StarReward";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../../lib/session";
import { supabase } from "../../../lib/supabase";
import { spreek, stilte } from "../../../lib/stem";
import { AGE_LEVELS, memberAgeLevel, type AgeLevel } from "../../../lib/ageLevel";
import { MAX_LEVEL } from "../../../lib/ageBands";
import { flushPending, recordShift, type RecordResult } from "../../../lib/leerWachtrij";
import { GROEPEN, ronde, toonMinuten, VRAGEN_PER_RONDE, type Optie, type Vraag } from "./vragen";
import { isTaal, kt, ktLijst, taalNaam, talen, VLAG, type Taal } from "./tijd";
import Wijzerklok, { Digitaal } from "./Wijzerklok";
import "./klok.css";
import Welkom from "../../../huisstijl/Welkom";
import { leerMaatje, maatjeStem, NestoMetMaatje } from "../../../huisstijl/Maatje";
import { VakIcoon } from "../../../huisstijl/Iconen";
import { Confetti, SterrenRij } from "../../../huisstijl/Feest";
import { passMark } from "../../../lib/questions";
import { ui, uiv } from "../../../lib/taalpakket";

const TAAL_KEY = "nm-klok-taal";
const subject = (g: AgeLevel) => `klok-${g}`;

function say(text: string, taal: Taal, cancel = true) {
  void spreek(text, taal, { wacht: !cancel });
}

// Tik-geluidjes, in de app gemaakt (geen bestanden of internet nodig).
let audio: AudioContext | null = null;
function tone(freqs: number[], dur = 0.09) {
  try {
    audio = geluid();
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

// Complimentjes en "bijna" staan in het taalpakket ("klok.goed" en "klok.bijna").
const goedZo = (taal: Taal, i = Math.floor(Math.random() * 4)) => { const l = ktLijst(taal, "klok.goed"); return l[i % l.length]; };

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

  useEffect(() => () => { window.clearTimeout(timer.current); stilte(); }, []);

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
    if (ok) { ping(); setScore((s) => s + 1); void spreek(goedZo(taal), taal, { karakter: maatjeStem(leerMaatje("klok")) }); timer.current = window.setTimeout(volgende, 1100); }
    else { oeps(); void spreek(kt(taal, "klok.bijna"), taal, { karakter: maatjeStem(leerMaatje("klok")) }); say(v!.uitleg, taal, false); if (v!.soort === "zet") setStand(v!.doel!); }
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
      <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind/leren">{ui("ui.kind.klok.klok.terug")}</Link></p>
      <Welkom maatje={leerMaatje("klok")} tekst={ui("ui.kind.klok.klok.hoe_laat_is_het")} sub={ui("ui.kind.klok.klok.lees_de_klok_zet_de")}
        rechts={<VakIcoon naam="klok" size={64} />} voorlezen={() => say(ui("ui.kind.klok.klok.hoe_laat_is_het_kies"), "nl")} />
      {synced > 0 && <div className="ok">{uiv("ui.kind.klok.klok.je_rondes_van_zonet_zijn", { a: synced === 1 ? ui("ui.kind.klok.klok.je_hebt_een_nieuwe_sticker") : uiv("ui.kind.klok.klok.je_hebt_synced_nieuwe_stickers", { synced }) })}</div>}
      <div className="klok-talen" role="group" aria-label={ui("ui.kind.klok.klok.taal")}>
        {talen().map((t) => (
          <button key={t} className={`klok-vlag ${t === taal ? "aan" : ""}`} aria-pressed={t === taal} onClick={() => { setTaal(t); say(taalNaam(t), t); }}>
            {VLAG[t]}
          </button>
        ))}
      </div>
      <h2 style={{ marginTop: "1rem" }}>{ui("ui.kind.klok.klok.kies_je_klok")}</h2>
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
        <button className="opnieuw" style={{ fontSize: "1.3rem", padding: "1rem 2rem" }} onClick={start}>{ui("ui.kind.klok.klok.start")}</button>
      </p>
      <p className="muted" style={{ textAlign: "center" }}>{ui("ui.kind.klok.klok.elk_goed_antwoord_is_een")}</p>
    </div>
  );

  if (i >= vragen.length) {
    const r = result && typeof result === "object" ? result : null;
    const up = r && r.level != null && r.level_before != null && r.level > r.level_before;
    const down = r && r.level != null && r.level_before != null && r.level < r.level_before;
    return (
      <div className="wrap nest-feest">
        {score >= passMark(vragen.length) && <Confetti geluid={score === vragen.length} />}
        <NestoMetMaatje maatje={leerMaatje("klok")} blij={score >= passMark(vragen.length)} />
        <h1>{uiv("ui.kind.klok.klok.score_van_de_length_goed", { score, length: vragen.length })}</h1>
        <SterrenRij aantal={score} van={vragen.length} />
        {result == null && <p>{ui("ui.kind.klok.klok.even_opslaan")}</p>}
        {result === "offline" && <p style={{ fontSize: "1.2rem" }}>{ui("ui.kind.klok.klok.je_speelt_zonder_internet_je")}</p>}
        {result === "error" && <div className="error">{ui("ui.kind.klok.klok.opslaan_lukte_niet_probeer_het")}</div>}
        {r && <StarReward r={r} correct={scoreRef.current} />}
        {up && <p className="ok" style={{ display: "inline-block" }}>{ui("ui.kind.klok.klok.knap_volgende_keer_wordt_het")}</p>}
        {down && <p className="muted">{ui("ui.kind.klok.klok.volgende_keer_wordt_het_iets")}</p>}
        <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
          <button className="opnieuw" onClick={start}>{ui("ui.kind.klok.klok.nog_een_keer")}</button>
          <button className="secondary" onClick={() => setVragen(null)}>{ui("ui.kind.klok.klok.andere_klok")}</button>
          <Link className="btn secondary" to="/kind">{ui("ui.kind.klok.klok.klaar")}</Link>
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
      <GameHeader onStop={() => { window.clearTimeout(timer.current); setVragen(null); }} step={i} total={vragen.length}
        right={<span title={ui("ui.kind.klok.klok.niveau")}>{"⭐".repeat(niveau)}{"☆".repeat(MAX_LEVEL - niveau)}</span>} />

      <p className="klok-vraag">
        <button className="klok-luister" aria-label={ui("ui.kind.klok.klok.nog_een_keer_horen")} onClick={() => say(v.zeg, taal)}>🔊</button>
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
          ? kt(taal, "klok.hint.uur")
          : kt(taal, "klok.hint.wijzers")}</p>
        {!klaar && <div className="row" style={{ justifyContent: "center" }}>
          <button className="secondary klok-stap" aria-label={ui("ui.kind.klok.klok.terug_2")} onClick={() => { tik(); setStand((s) => (s - (v.stap ?? 5) + 720) % 720); }}>◀</button>
          <button className="terra klok-stap" onClick={zetKlaar}>{ui("ui.kind.klok.klok.klaar_2")}</button>
          <button className="secondary klok-stap" aria-label={ui("ui.kind.klok.klok.verder")} onClick={() => { tik(); setStand((s) => (s + (v.stap ?? 5)) % 720); }}>▶</button>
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
          <Feedback good={goed} maatje={leerMaatje("klok")} title={goed ? goedZo(taal, 0) : kt(taal, "klok.bijna")}>{v.uitleg}</Feedback>
          {!goed && <button className="opnieuw" style={{ marginTop: ".6rem", fontSize: "1.2rem" }} onClick={volgende}>
            {i + 1 < vragen.length ? ui("ui.kind.klok.klok.volgende") : ui("ui.kind.klok.klok.klaar_3")}</button>}
        </div>
      )}
    </div>
  );
}
