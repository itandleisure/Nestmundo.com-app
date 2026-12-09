// Een schoolvak in Leren (Aardrijkskunde, Topografie, Geschiedenis, Natuur en techniek).
// Per leeftijdsgroep een eigen leerlijn (groep 1-2 t/m 7-8) met 5 niveaus. Werkt zonder internet;
// de uitslag gaat via record_learning (de server bepaalt sterren, speeltijd en het nieuwe niveau).
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Feedback, GameHeader } from "../../../components/GameUi";
import StarReward from "../../../components/StarReward";
import { useSession } from "../../../lib/session";
import { supabase } from "../../../lib/supabase";
import { AGE_LEVELS, memberAgeLevel, type AgeLevel } from "../../../lib/ageLevel";
import { bandInfo, MAX_LEVEL } from "../../../lib/ageBands";
import { isOn } from "../../../lib/sections";
import { flushPending, recordShift, type RecordResult } from "../../../lib/leerWachtrij";
import Welkom from "../../../huisstijl/Welkom";
import Nesto from "../../../huisstijl/Nesto";
import { VakIcoon } from "../../../huisstijl/Iconen";
import { Confetti, SterrenRij } from "../../../huisstijl/Feest";
import { nestThema, vakStijl } from "../../../huisstijl/kleuren";
import { kiesUitBank, vanBank, type Bank } from "./bank";
import { AARDRIJKSKUNDE } from "./aardrijkskunde";
import { GESCHIEDENIS } from "./geschiedenis";
import { NATUUR } from "./natuur";
import { topografieRonde } from "./topografie";
import { KaartBeeld, type Kleur } from "./kaart";
import { vakInfo, vakSubject, VRAGEN_PER_RONDE, type Vak, type VakId, type VakVraag } from "./vakken";
import Leerpad, { PadAfloop, RondeTitel, Tijdbalk } from "../../../huisstijl/Leerpad";
import { niveauVan, padSleutel, SNEL_SECONDEN, SOORT_UITLEG, useLeerpad, type Afloop, type Stop } from "../../../lib/leerpad";
import "./vakken.css";

const BANKEN: Record<Exclude<VakId, "topografie">, Bank> = { aardrijkskunde: AARDRIJKSKUNDE, geschiedenis: GESCHIEDENIS, natuur: NATUUR };

export function maakRonde(vak: VakId, groep: AgeLevel, niveau: number): VakVraag[] {
  const n = VRAGEN_PER_RONDE(groep);
  if (vak === "topografie") return topografieRonde(groep, niveau, n);
  return kiesUitBank(BANKEN[vak][groep], niveau, n, `nm-vak-${vak}-${groep}`).map(vanBank);
}

function zeg(text: string, cancel = true) {
  if (!("speechSynthesis" in window) || !text) return;
  if (cancel) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\p{Extended_Pictographic}|\p{Regional_Indicator}|️|‍/gu, "").trim());
  u.lang = "nl-NL";
  u.rate = 0.9;
  speechSynthesis.speak(u);
}

const GOED = ["Goed zo!", "Super!", "Knap gedaan!", "Helemaal goed!", "Top!"];

export default function VakPagina() {
  const { vak: id } = useParams();
  const vak = vakInfo(id);
  const { member } = useSession();
  if (!vak || !isOn(member?.learn_subjects, vak.id)) return <Navigate to="/kind/leren" replace />;
  return <VakSpel key={vak.id} vak={vak} />;
}

function VakSpel({ vak }: { vak: Vak }) {
  const { member } = useSession();
  const eigen = memberAgeLevel(member);
  const [groep, setGroep] = useState<AgeLevel>(eigen);
  const [sterren, setSterren] = useState<Record<string, number>>({});
  const [vragen, setVragen] = useState<VakVraag[] | null>(null);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [keuze, setKeuze] = useState<number | null>(null);
  const [getikt, setGetikt] = useState<string | null>(null);
  const [goed, setGoed] = useState<boolean | null>(null);
  const [result, setResult] = useState<RecordResult | null>(null);
  const [synced, setSynced] = useState(0);
  const [stop, setStop] = useState<Stop | null>(null);
  const [afloop, setAfloop] = useState<Afloop | null>(null);
  const [netKlaar, setNetKlaar] = useState<number | undefined>(undefined);
  const [ronde, setRonde] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const scoreRef = useRef(0);
  scoreRef.current = score;

  const subject = vakSubject(vak.id, groep);
  const pad = useLeerpad(member?.id, padSleutel(subject, groep), sterren[subject] ?? 1);
  const niveau = stop ? niveauVan(stop, pad.moeiteBij === stop.nr) : 1;
  const leest = bandInfo(groep).canRead;
  const kleuter = groep === "3-5";

  useEffect(() => {
    if (!member) return;
    const k = `nm.vakniveaus.${member.id}.${vak.id}`;
    try { setSterren(JSON.parse(localStorage.getItem(k) || "{}")); } catch { /* niets */ }
    supabase.from("learn_levels").select("subject, level").eq("member_id", member.id).like("subject", `${vak.id}-%`)
      .then(({ data }) => {
        if (!data) return;
        const m: Record<string, number> = {};
        data.forEach((r: { subject: string; level: number }) => { m[r.subject] = r.level; });
        setSterren(m);
        try { localStorage.setItem(k, JSON.stringify(m)); } catch { /* vol */ }
      });
  }, [member, vak.id, result, synced]);

  useEffect(() => {
    if (!member) return;
    const go = () => flushPending(member.id).then((s) => s && setSynced((x) => x + s));
    go();
    window.addEventListener("online", go);
    return () => window.removeEventListener("online", go);
  }, [member]);

  useEffect(() => () => { window.clearTimeout(timer.current); window.speechSynthesis?.cancel(); }, []);

  const v = vragen?.[i];
  useEffect(() => {
    if (!v) return;
    setKeuze(null); setGetikt(null); setGoed(null);
    zeg(v.vraag);
  }, [v]);

  function start(st: Stop) {
    window.clearTimeout(timer.current);
    setStop(st); setAfloop(null); setRonde((r) => r + 1);
    setVragen(maakRonde(vak.id, groep, niveauVan(st, pad.moeiteBij === st.nr))); setI(0); setScore(0); setResult(null);
    if (st.soort !== "les") zeg(SOORT_UITLEG[st.soort]);
  }
  function terugNaarPad() {
    window.clearTimeout(timer.current); window.speechSynthesis?.cancel();
    setNetKlaar(afloop && afloop.klaarNa > afloop.klaarVoor ? afloop.klaarVoor : undefined);
    setVragen(null); setStop(null);
  }
  // Tijd op in de snelle ronde: telt als fout, het goede antwoord komt in beeld.
  function tijdOp() {
    if (goed !== null || !v) return;
    setKeuze(-1);
    antwoord(false);
  }

  function antwoord(ok: boolean) {
    setGoed(ok);
    if (ok) {
      setScore((s) => s + 1);
      zeg(GOED[Math.floor(Math.random() * GOED.length)]);
      zeg(v!.uitleg, false);
      timer.current = window.setTimeout(volgende, Math.min(6000, 1800 + v!.uitleg.length * 45));
    } else {
      zeg("Bijna!"); zeg(v!.uitleg, false);
    }
  }

  function kies(n: number) {
    if (keuze !== null || goed !== null || !v) return;
    setKeuze(n);
    antwoord(n === v.goed);
  }

  function tik(gid: string) {
    if (goed !== null || !v?.tik) return;
    setGetikt(gid);
    antwoord(v.tik.includes(gid));
  }

  async function volgende() {
    window.clearTimeout(timer.current);
    window.speechSynthesis?.cancel();
    if (!vragen) return;
    if (i + 1 < vragen.length) { setI(i + 1); return; }
    setI(vragen.length);
    if (stop) setAfloop(pad.afronden(stop.nr, scoreRef.current, vragen.length));
    setResult(await recordShift({ member_id: member!.id, subject, correct: scoreRef.current, total: vragen.length }));
  }

  const stijl = vakStijl(vak.id);

  // --- Beginscherm: leerlijn kiezen ---
  if (!vragen) {
    const l = vak.leerlijn[groep];
    const groet = vak.naam;
    return (
      <div className={nestThema(eigen)}>
        <div className="wrap vk">
          <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind/leren">← Terug</Link></p>
          <Welkom tekst={groet} sub={`${l.groep}: ${l.themas}`} voorlezen={() => zeg(`${groet}. ${l.themas}. Druk op start!`)}
            rechts={<span className={`vk-kop-icoon vt-${stijl.kleur}`}><VakIcoon naam={stijl.icoon} size={64} /></span>} />
          {synced > 0 && <div className="ok">Je rondes van zonet zijn bewaard. {synced === 1 ? "Je hebt een nieuwe sticker!" : `Je hebt ${synced} nieuwe stickers!`}</div>}
          <div className="vk-groepen" role="group" aria-label="Kies je leerlijn">
            {AGE_LEVELS.map((g) => {
              const ll = vak.leerlijn[g];
              const lv = sterren[vakSubject(vak.id, g)] ?? 1;
              return (
                <button key={g} type="button" className={`vk-groep ${g === groep ? "aan" : ""}`} aria-pressed={g === groep}
                  onClick={() => { setGroep(g); setNetKlaar(undefined); zeg(ll.groep); }}>
                  <strong>{ll.groep}</strong>
                  <span className="vk-groep-bouw">{ll.bouw}{g === eigen ? " · jouw groep" : ""}</span>
                  <span className="vk-groep-sterren" aria-label={`Niveau ${lv} van ${MAX_LEVEL}`}>{"★".repeat(lv)}<i>{"★".repeat(MAX_LEVEL - lv)}</i></span>
                </button>
              );
            })}
          </div>
          <Leerpad klaar={pad.klaar} kleur={stijl.kleur} netKlaar={netKlaar} onKies={start}
            onDicht={() => zeg("Die les is nog dicht. Doe eerst de les bij Nesto!")} />
          <p className="nest-tip"><VakIcoon naam="ster" size={28} />Elk goed antwoord is een ster. Verzamel sterren voor stickers en extra speeltijd!</p>
        </div>
      </div>
    );
  }

  // --- Uitslag ---
  if (i >= vragen.length) {
    const r = result && typeof result === "object" ? result : null;
    const up = r && r.level != null && r.level_before != null && r.level > r.level_before;
    const down = r && r.level != null && r.level_before != null && r.level < r.level_before;
    const blij = score * 10 >= vragen.length * 7;
    return (
      <div className={nestThema(eigen)}>
        <div className="wrap nest-feest">
          {blij && <Confetti />}
          <Nesto size={130} stemming={blij ? "blij" : "rustig"} />
          <h1>{score} van de {vragen.length} goed!</h1>
          <SterrenRij aantal={score} van={vragen.length} />
          {result == null && <p>Even opslaan…</p>}
          {result === "offline" && <p style={{ fontSize: "1.2rem" }}>Je speelt zonder internet. Je sterren komen in je stickerboek zodra er weer internet is.</p>}
          {result === "error" && <div className="error">Opslaan lukte niet. Probeer het later nog eens.</div>}
          {r && <StarReward r={r} correct={scoreRef.current} />}
          {afloop && <div><PadAfloop afloop={afloop} /></div>}
          {up && <p className="ok" style={{ display: "inline-block" }}>🚀 Knap! Volgende keer wordt het iets moeilijker.</p>}
          {down && <p className="muted">Volgende keer wordt het iets makkelijker.</p>}
          <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
            <button className="opnieuw" onClick={terugNaarPad}>Verder op het pad ▶</button>
            {stop && <button className="secondary" onClick={() => start(stop)}>Nog een keer</button>}
          </div>
        </div>
      </div>
    );
  }

  if (!v) return null;
  const klaar = goed !== null;
  const kleuren: Record<string, Kleur> = { ...(v.kleuren ?? {}) };
  if (klaar && v.tik) {
    if (getikt && getikt !== "zee") kleuren[getikt] = goed ? "goed" : "fout";
    if (!goed && v.tik.length === 1 && v.tik[0] !== "zee") kleuren[v.tik[0]] = "goed";
  }
  if (klaar && v.kleuren && !v.tik) for (const k of Object.keys(v.kleuren)) kleuren[k] = goed ? "goed" : "doel";
  const metPlaatjes = v.opties.some((o) => o.emoji);
  const toonNaam = klaar && v.tik && v.tik.length === 1 && v.tik[0] !== "zee" ? [v.tik[0]] : undefined;

  return (
    <div className={nestThema(eigen)}>
      <div className="wrap vk">
        <GameHeader onStop={() => { window.clearTimeout(timer.current); window.speechSynthesis?.cancel(); setVragen(null); setStop(null); }} step={i} total={vragen.length}
          right={<span title={`Niveau ${niveau} van ${MAX_LEVEL}`}>{stop?.titel}</span>} />
        {stop && <RondeTitel stop={stop} />}
        {stop?.soort === "snel" && <Tijdbalk key={`${ronde}-${i}`} seconden={SNEL_SECONDEN[groep] ?? 12} stil={goed !== null} onOp={tijdOp} />}

        <p className="vk-vraag">
          <button className="vk-luister" aria-label="Nog een keer horen" onClick={() => zeg(v.vraag)}>🔊</button>
          <span className={leest ? "" : "vk-vraag-klein"}>{v.vraag}</span>
        </p>
        {v.plaatje && <div className="vk-plaatje" aria-hidden>{v.plaatje}</div>}

        <div className={`vk-veld ${v.kaart && v.opties.length ? "met-kaart" : ""}`}>
        {v.kaart && <div className="vk-kaart-vak">
          <KaartBeeld kaart={v.kaart} kleuren={kleuren} punt={v.punt} silhouet={v.silhouet} namen={toonNaam}
            onTik={v.tik && !klaar ? tik : undefined} label={v.vraag} />
        </div>}

        <div className="vk-kant">
        {v.opties.length > 0 && <>
          {!leest && <p style={{ textAlign: "center", margin: ".2rem 0" }}>
            <button className="link vk-lees-op" onClick={() => { zeg(v.vraag); v.opties.forEach((o) => zeg(o.tekst, false)); }}>🔊 Lees de antwoorden voor</button>
          </p>}
          <div className={`vk-opties ${metPlaatjes ? "plaatjes" : ""} n${v.opties.length}`}>
            {v.opties.map((o, n) => {
              const st = !klaar ? "" : n === v.goed ? "goed nm-goed" : n === keuze ? "fout nm-fout" : "uit";
              return (
                <button key={`${i}-${n}`} className={`vk-optie ${st}`} aria-label={o.tekst || o.emoji}
                  onClick={() => { if (!leest && o.tekst) zeg(o.tekst); kies(n); }}>
                  {o.emoji && <span className="vk-emoji">{o.emoji}</span>}
                  {o.tekst && !(kleuter && o.emoji) && <span>{o.tekst}</span>}
                </button>
              );
            })}
          </div>
        </>}

        {klaar && (
          <div className="vk-uitleg">
            <Feedback good={goed} title={goed ? "Goed zo!" : "Bijna!"}>{v.uitleg}</Feedback>
            <button className="opnieuw" onClick={volgende}>{i + 1 < vragen.length ? "Volgende ▶" : "Klaar 🏁"}</button>
          </div>
        )}
        </div>
        </div>
      </div>
    </div>
  );
}
