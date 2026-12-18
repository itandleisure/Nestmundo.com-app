import { learnLang } from "../../lib/lang";
import { GameHeader } from "../../components/GameUi";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { isSelfPlay, useSession, zelfNiveauGekozen } from "../../lib/session";
import NiveauKiezer from "../../components/NiveauKiezer";
import { isOn } from "../../lib/sections";
import { supabase } from "../../lib/supabase";
import { flushPending, recordShift } from "../../lib/leerWachtrij";
import StarReward, { type Reward } from "../../components/StarReward";
import { speak } from "../../lib/words";
import { haalVooraf, spreek } from "../../lib/stem";
import { huidigeLeesTaal, taalnaam, ui, uiv } from "../../lib/taalpakket";
import { bandInfo, MAX_LEVEL } from "../../lib/ageBands";
import { passMark, sumQuestions, wordQuestions } from "../../lib/questions";
import VakTegel from "../../huisstijl/VakTegel";
import Welkom from "../../huisstijl/Welkom";
import { dagMaatje, leerMaatje, maatjeStem, maatjeZegtHardop, Meeleer, NestoMetMaatje } from "../../huisstijl/Maatje";
import { VakIcoon } from "../../huisstijl/Iconen";
import { Confetti, SterrenRij } from "../../huisstijl/Feest";
import { nestThema, vakStijl } from "../../huisstijl/kleuren";
import { VAKKEN, vakSubject } from "./vakken/vakken";
import Leerpad, { PadAfloop, RondeTitel, Tijdbalk } from "../../huisstijl/Leerpad";
import { usePassendRooster } from "../../lib/passendRooster";
import { niveauVan, padSleutel, SNEL_SECONDEN, SOORT_UITLEG, useLeerpad, type Afloop, type Stop } from "../../lib/leerpad";

type Subject = "woordjes" | "sommen";
type Result = Reward & { level: number; level_before: number };

// De naam van de leertaal in de taal van wie leest ("Spaans", "Spanish").
const taalVan = (lang: string) => taalnaam(lang) ?? lang;
const vakNaam = (s: Subject, band: string, lang: string) =>
  s === "sommen" ? ui(band === "3-5" ? "ui.kind.learn.tellen" : "ui.kind.learn.sommen") : uiv("ui.kind.learn.taal_woordjes", { taal: taalVan(lang) });

export default function Learn() {
  const { member, family } = useSession();
  const lang = learnLang(member, family);
  const band = bandInfo(member?.age_band).key;
  const [subject, setSubject] = useState<Subject | null>(null);
  const [stop, setStop] = useState<Stop | null>(null);
  const [afloop, setAfloop] = useState<Afloop | null>(null);
  const [netKlaar, setNetKlaar] = useState<number | undefined>(undefined);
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
  const pad = useLeerpad(subject ? member?.id : undefined, subject ? padSleutel(key(subject), band) : "", subject ? levels[key(subject)] ?? 1 : 1);
  const level = stop ? niveauVan(stop, pad.moeiteBij === stop.nr) : 1;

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
    [subject, stop, band, level, lang, round], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    const q = questions[i];
    if (q?.say) speak(q.say, subject === "woordjes" ? lang : huidigeLeesTaal());
  }, [questions, i, subject, lang]);

  // De opnames van deze les alvast ophalen (eerst de huidige vraag), zodat een woord meteen klinkt
  // als het kind tikt, en niet pas als het volgende plaatje er al staat.
  useEffect(() => {
    if (subject !== "woordjes" || !stop) return;
    const rest = questions.slice(i);
    const teksten = rest.flatMap((q) => (q.say ? [q.say] : q.answers));
    if (teksten.length) void haalVooraf([...new Set(teksten)], lang, "woord");
  }, [questions, subject, stop, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // De complimentjes van het maatje alvast ophalen, zodat ze meteen klinken (en daarna ook zonder internet).
  useEffect(() => {
    if (!subject || !stop) return;
    const m = leerMaatje(subject, band);
    const zinnen = [0, 1, 2].flatMap((n) => [maatjeZegtHardop(m, true, n), maatjeZegtHardop(m, false, n)]);
    void haalVooraf([...new Set(zinnen)], huidigeLeesTaal(), maatjeStem(m));
  }, [subject, stop, band]);

  // Vak kiezen: eerst het leerpad. Een stop op het pad kiezen: de les begint.
  function kiesVak(s: Subject) {
    setSubject(s); setStop(null); setNetKlaar(undefined);
    speak(vakNaam(s, band, lang), huidigeLeesTaal());
  }
  function start(st: Stop) {
    setStop(st); setRound((r) => r + 1); setI(0); setScore(0); setPicked(null); setResult(null); setErr(""); setOffline(false); setAfloop(null);
    if (st.soort !== "les") speak(SOORT_UITLEG[st.soort], huidigeLeesTaal());
  }
  function terugNaarPad() {
    setNetKlaar(afloop && afloop.klaarNa > afloop.klaarVoor ? afloop.klaarVoor : undefined);
    setStop(null);
  }

  // klank: het uitspreken van het gekozen woord. Het volgende plaatje komt pas als dat klaar is
  // (hooguit een paar seconden), zodat het kind het woord nog bij het goede plaatje hoort.
  function choose(a: string, klank?: Promise<void>) {
    if (picked) return;
    setPicked(a);
    const ok = a === questions[i].correct;
    const newScore = score + (ok ? 1 : 0);
    setScore(newScore);
    const wacht = (ms: number) => new Promise<void>((klaar) => setTimeout(klaar, ms));
    // Het maatje zegt het complimentje met zijn eigen stem, na het woord (wacht: true), zodat niets wordt afgebroken.
    const m = leerMaatje(subject!, band);
    const lof = spreek(maatjeZegtHardop(m, ok, i), huidigeLeesTaal(), { karakter: maatjeStem(m), wacht: !!klank });
    void Promise.all([wacht(ok ? 600 : 1200), Promise.race([klank ? Promise.all([klank, lof]) : lof, wacht(klank ? 6000 : 3000)])]).then(async () => {
      setPicked(null);
      if (i + 1 < questions.length) { setI(i + 1); return; }
      setAfloop(pad.afronden(stop!.nr, newScore, questions.length));
      const uit = await recordShift({ member_id: member!.id, subject: key(subject!), correct: newScore, total: questions.length });
      if (uit === "offline") setOffline(true);
      else if (uit === "error") setErr(ui("ui.kind.learn.opslaan_lukte_niet"));
      else {
        const r = uit as Result;
        setResult(r);
        setLevels((l) => ({ ...l, [key(subject!)]: r.level }));
      }
      setI(questions.length);
    });
  }

  // Plaatjes als antwoord: alle keuzes tegelijk in beeld, op telefoon en tablet, staand en liggend.
  const plaatjesVraag = subject === "woordjes" && stop !== null && i < questions.length && !!questions[i]?.say;
  const rooster = usePassendRooster(plaatjesVraag ? questions[i].answers.length : 0);

  const on = (id: string) => isOn(member?.learn_subjects, id);

  const ster = (k: string) => levels[k] ?? 1;
  const groet = uiv("ui.kind.learn.wat_wil_je_leren_naam", { naam: member?.display_name ?? "" });
  if (!subject) return (
    <div className={nestThema(band)}>
      <div className="wrap">
        <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind">{ui("ui.kind.learn.terug")}</Link></p>
        {isSelfPlay() && !zelfNiveauGekozen() ? <NiveauKiezer onGekozen={() => undefined} /> : <>
        <Welkom tekst={groet} sub={bandInfo(band).canRead ? ui("ui.kind.learn.kies_een_vak") : undefined} maatje={dagMaatje(1)}
          voorlezen={() => speak(`${groet} ${ui("ui.kind.learn.tik_op_een_plaatje")}`, huidigeLeesTaal())} />
        <div className={`vaktegels${band === "3-5" ? " groot" : ""}`}>
          {on("woordjes") && <VakTegel nr={0} {...vakStijl("woordjes")} onClick={() => kiesVak("woordjes")}
            titel={vakNaam("woordjes", band, lang)} sterren={ster(key("woordjes"))} />}
          {on("sommen") && <VakTegel nr={1} {...vakStijl("sommen")} onClick={() => kiesVak("sommen")}
            titel={vakNaam("sommen", band, lang)} sterren={ster(key("sommen"))} />}
          {on("klok") && <VakTegel nr={2} {...vakStijl("klok")} to="/kind/leren/klok" titel={ui("ui.kind.learn.klokkijken")} sterren={ster(`klok-${band}`)} />}
          {on("kassa") && <VakTegel nr={3} {...vakStijl("kassa")} to="/kind/leren/kassa" titel={ui("ui.kind.learn.winkeltje_spelen")} />}
          {on("tekenen") && <VakTegel nr={4} {...vakStijl("tekenen")} to="/kind/leren/tekenen" titel={ui("ui.kind.learn.tekenen")} />}
          {on("voorlezen") && <VakTegel nr={5} {...vakStijl("voorlezen")} to="/kind/leren/voorlezen" titel={ui("ui.kind.learn.voorlezen")} />}
          {VAKKEN.filter((v) => on(v.id)).map((v, n) => (
            <VakTegel key={v.id} nr={6 + n} {...vakStijl(v.id)} to={`/kind/leren/vak/${v.id}`} titel={v.naam} sterren={ster(vakSubject(v.id, band))} />
          ))}
        </div>
        <p className="nest-tip"><VakIcoon naam="ster" size={28} />{ui("ui.kind.learn.verzamel_sterren_voor_stickers")}</p>
        </>}
      </div>
    </div>
  );

  if (!stop) {
    const naam = vakNaam(subject, band, lang);
    const st = vakStijl(subject);
    return (
      <div className={nestThema(band)}>
        <div className="wrap">
          <p style={{ marginTop: ".5rem" }}><button className="nest-terug" onClick={() => setSubject(null)}>{ui("ui.kind.learn.terug")}</button></p>
          <Welkom tekst={naam} sub={bandInfo(band).canRead ? ui("ui.kind.learn.volg_het_pad") : undefined} maatje={leerMaatje(subject, band)}
            voorlezen={() => speak(uiv("ui.kind.learn.naam_tik_op_nesto", { naam }), huidigeLeesTaal())}
            rechts={<span className={`vk-kop-icoon vt-${st.kleur}`}><VakIcoon naam={st.icoon} size={64} /></span>} />
          {synced > 0 && <div className="ok">{ui("ui.kind.learn.rondes_bewaard")}</div>}
          <Leerpad klaar={pad.klaar} kleur={st.kleur} netKlaar={netKlaar} onKies={start}
            onDicht={() => speak(ui("ui.kind.learn.les_nog_dicht"), huidigeLeesTaal())} />
        </div>
      </div>
    );
  }

  if (i >= questions.length) {
    const up = result && result.level > result.level_before;
    const down = result && result.level < result.level_before;
    const goed = score >= passMark(questions.length);
    return (
      <div className={nestThema(band)}>
        <div className="wrap nest-feest">
          {goed && <Confetti geluid={score === questions.length} />}
          <NestoMetMaatje maatje={leerMaatje(subject, band)} blij={goed} />
          <h1>{uiv("ui.kind.learn.score_van_totaal_goed", { score, totaal: questions.length })}</h1>
          <SterrenRij aantal={score} van={questions.length} />
          {result && <StarReward r={result} correct={score} />}
          {afloop && <div><PadAfloop afloop={afloop} /></div>}
          {offline && <p style={{ fontSize: "1.2rem" }}>{ui("ui.kind.learn.zonder_internet")}</p>}
          {up && <p className="ok" style={{ display: "inline-block" }}>{ui("ui.kind.learn.knap_moeilijker")}</p>}
          {down && <p className="muted">{ui("ui.kind.learn.makkelijker")}</p>}
          {err && <div className="error">{err}</div>}
          <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
            <button className="opnieuw" onClick={terugNaarPad}>{ui("ui.kind.learn.verder_op_het_pad")}</button>
            <button className="secondary" onClick={() => start(stop)}>{ui("ui.kind.learn.nog_een_keer")}</button>
          </div>
        </div>
      </div>
    );
  }

  const q = questions[i];
  const reverse = !q.say && subject === "woordjes";
  return (
    <div className={nestThema(band)}>
    <div className="wrap">
      <GameHeader onStop={() => setStop(null)} step={i} total={questions.length}
        right={<span title={uiv("ui.kind.learn.niveau_van_max", { niveau: level, max: MAX_LEVEL })}>{stop.titel}</span>} />
      <RondeTitel stop={stop} />
      {stop.soort === "snel" && <Tijdbalk key={`${round}-${i}`} seconden={SNEL_SECONDEN[band] ?? 12} stil={picked !== null} onOp={() => choose("⏱")} />}
      <div style={{ textAlign: "center" }}>
        {subject === "woordjes" && q.say ? <>
          <p className="leren-welk">{ui("ui.kind.learn.welk_plaatje")}</p>
          {/* Maatje naast de luisterknop: zo blijft er onder de vraag genoeg ruimte voor alle plaatjes. */}
          <div className="leren-vraagrij">
            <Meeleer naam={leerMaatje(subject, band)} goed={picked ? picked === q.correct : null} nr={i} />
            <button className="secondary leren-luister" onClick={() => speak(q.say!, lang)}>
              🔊 {bandInfo(band).canRead || band === "6-7" ? q.prompt : ""}</button>
          </div>
        </> : reverse ? <>
          <p>{uiv("ui.kind.learn.hoe_zeg_je_dit_in_taal", { taal: taalVan(lang) })}</p>
          <div className="leren-omgekeerd">{q.prompt}</div>
        </> : <>
          {q.say && <button className="link" onClick={() => speak(q.say!, huidigeLeesTaal())}>🔊 {q.say}</button>}
          <h1 className={`leren-som${q.big ? " groot" : ""}`}>{q.prompt}</h1>
        </>}
        {!plaatjesVraag && <Meeleer naam={leerMaatje(subject, band)} goed={picked ? picked === q.correct : null} nr={i} />}
        <div ref={plaatjesVraag ? rooster.ref : undefined} className={`answer-grid${plaatjesVraag ? " plaatjes" : ""}`}
          style={{ margin: plaatjesVraag ? ".6rem auto 0" : ".8rem auto 1.5rem", ...(plaatjesVraag ? rooster.stijl : undefined) }}>
          {q.answers.map((a) => (
            <button key={a} onClick={() => { if (!picked) choose(a, reverse ? spreek(a, lang, { karakter: "woord" }) : undefined); }}
              className={picked && a === q.correct ? "nm-goed" : picked && a === picked ? "nm-fout" : undefined}
              style={{ background: picked ? (a === q.correct ? "var(--groen)" : a === picked ? "var(--rood)" : "#fff") : "#fff",
                color: picked && (a === q.correct || a === picked) ? "#fff" : "var(--ink)", border: "2px solid var(--lijn)",
                fontSize: reverse ? "1.3rem" : undefined }}>
              {a}
            </button>
          ))}
        </div>
      </div>
    </div>
    </div>
  );
}
