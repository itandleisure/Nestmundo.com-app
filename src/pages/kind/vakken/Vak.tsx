// Een schoolvak in Leren (Aardrijkskunde, Topografie, Geschiedenis, Natuur en techniek).
// Per leeftijdsgroep een eigen leerlijn (groep 1-2 t/m 7-8) met 5 niveaus. Werkt zonder internet;
// de uitslag gaat via record_learning (de server bepaalt sterren, speeltijd en het nieuwe niveau).
import { useEffect, useRef, useState } from "react";
import { spreek, stilte } from "../../../lib/stem";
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
import { leerMaatje, maatjeStem, NestoMetMaatje } from "../../../huisstijl/Maatje";
import { VakIcoon } from "../../../huisstijl/Iconen";
import { Confetti, SterrenRij } from "../../../huisstijl/Feest";
import { nestThema, vakStijl } from "../../../huisstijl/kleuren";
import { kiesUitBank, vanBank, voorLanden, type Bank } from "./bank";
import { AARDRIJKSKUNDE } from "./aardrijkskunde";
import { GESCHIEDENIS } from "./geschiedenis";
import { NATUUR } from "./natuur";
import { inhoudLanden, topografieRonde, type TopoLand } from "./topografie";
import { routeOpToestel } from "../../../lib/verhuisverhaalData";
import { KaartBeeld, type Kleur } from "./kaart";
import { themasVoor, vakInfo, vakSubject, VRAGEN_PER_RONDE, type Vak, type VakId, type VakVraag } from "./vakken";
import Leerpad, { PadAfloop, RondeTitel, Tijdbalk } from "../../../huisstijl/Leerpad";
import { niveauVan, padSleutel, SNEL_SECONDEN, SOORT_UITLEG, useLeerpad, type Afloop, type Stop } from "../../../lib/leerpad";
import "./vakken.css";
import { ui, uiv, huidigeLeesTaal } from "../../../lib/taalpakket";

const BANKEN: Record<Exclude<VakId, "topografie">, Bank> = { aardrijkskunde: AARDRIJKSKUNDE, geschiedenis: GESCHIEDENIS, natuur: NATUUR };

export function maakRonde(vak: VakId, groep: AgeLevel, niveau: number, landen: TopoLand[] = inhoudLanden()): VakVraag[] {
  const n = VRAGEN_PER_RONDE(groep);
  if (vak === "topografie") return topografieRonde(groep, niveau, n, landen);
  return kiesUitBank(voorLanden(BANKEN[vak][groep], landen), niveau, n, `nm-vak-${vak}-${groep}`).map(vanBank);
}

function zeg(text: string, cancel = true) {
  if (!text) return;
  void spreek(text.replace(/\p{Regional_Indicator}|\u200D/gu, ""), huidigeLeesTaal(), { wacht: !cancel, snelheid: 0.9 });
}

const GOED = [ui("ui.kind.vakken.vak.goed_zo"), ui("ui.kind.vakken.vak.super"), ui("ui.kind.vakken.vak.knap_gedaan"), ui("ui.kind.vakken.vak.helemaal_goed"), ui("ui.kind.vakken.vak.top")];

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

  useEffect(() => () => { window.clearTimeout(timer.current); stilte(); }, []);

  const v = vragen?.[i];
  useEffect(() => {
    if (!v) return;
    setKeuze(null); setGetikt(null); setGoed(null);
    zeg(v.vraag);
  }, [v]);

  function start(st: Stop) {
    window.clearTimeout(timer.current);
    setStop(st); setAfloop(null); setRonde((r) => r + 1);
    setVragen(maakRonde(vak.id, groep, niveauVan(st, pad.moeiteBij === st.nr), inhoudLanden(routeOpToestel(member?.id)))); setI(0); setScore(0); setResult(null);
    if (st.soort !== "les") zeg(SOORT_UITLEG[st.soort]);
  }
  function terugNaarPad() {
    window.clearTimeout(timer.current); stilte();
    setNetKlaar(afloop && afloop.klaarNa > afloop.klaarVoor ? afloop.klaarVoor : undefined);
    setVragen(null); setStop(null);
  }
  // Tijd op in de snelle ronde: telt als fout, het goede antwoord komt in beeld.
  function tijdOp() {
    if (goed !== null || !v) return;
    setKeuze(-1);
    antwoord(false);
  }

  // Het complimentje zegt het maatje van het vak met zijn eigen stem; de uitleg doet Nesto erachteraan.
  function lof(tekst: string) {
    void spreek(tekst, huidigeLeesTaal(), { karakter: maatjeStem(leerMaatje(vak.id)), snelheid: 0.9 });
  }

  function antwoord(ok: boolean) {
    setGoed(ok);
    if (ok) {
      setScore((s) => s + 1);
      lof(GOED[Math.floor(Math.random() * GOED.length)]);
      zeg(v!.uitleg, false);
      timer.current = window.setTimeout(volgende, Math.min(6000, 1800 + v!.uitleg.length * 45));
    } else {
      lof(ui("ui.kind.vakken.vak.bijna")); zeg(v!.uitleg, false);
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
    stilte();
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
    const themas = themasVoor(l, inhoudLanden(routeOpToestel(member?.id)));
    const groet = vak.naam;
    return (
      <div className={nestThema(eigen)}>
        <div className="wrap vk">
          <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind/leren">{ui("ui.kind.vakken.vak.terug")}</Link></p>
          <Welkom tekst={groet} sub={`${l.groep}: ${themas}`} maatje={leerMaatje(vak.id)} voorlezen={() => zeg(`${groet}. ${themas}. ${ui("ui.kind.vakken.vak.druk_op_start")}`)}
            rechts={<span className={`vk-kop-icoon vt-${stijl.kleur}`}><VakIcoon naam={stijl.icoon} size={64} /></span>} />
          {synced > 0 && <div className="ok">{uiv("ui.kind.vakken.vak.je_rondes_van_zonet_zijn", { a: synced === 1 ? ui("ui.kind.vakken.vak.je_hebt_een_nieuwe_sticker") : uiv("ui.kind.vakken.vak.je_hebt_synced_nieuwe_stickers", { synced }) })}</div>}
          <div className="vk-groepen" role="group" aria-label={ui("ui.kind.vakken.vak.kies_je_leerlijn")}>
            {AGE_LEVELS.map((g) => {
              const ll = vak.leerlijn[g];
              const lv = sterren[vakSubject(vak.id, g)] ?? 1;
              return (
                <button key={g} type="button" className={`vk-groep ${g === groep ? "aan" : ""}`} aria-pressed={g === groep}
                  onClick={() => { setGroep(g); setNetKlaar(undefined); zeg(ll.groep); }}>
                  <strong>{ll.groep}</strong>
                  <span className="vk-groep-bouw">{ll.bouw}{g === eigen ? " · " + ui("ui.kind.vakken.vak.jouw_groep") : ""}</span>
                  <span className="vk-groep-sterren" aria-label={uiv("ui.kind.vakken.vak.niveau_lv_van_max_level", { lv, MAX_LEVEL })}>{"★".repeat(lv)}<i>{"★".repeat(MAX_LEVEL - lv)}</i></span>
                </button>
              );
            })}
          </div>
          <Leerpad klaar={pad.klaar} kleur={stijl.kleur} netKlaar={netKlaar} onKies={start}
            onDicht={() => zeg(ui("ui.kind.vakken.vak.die_les_is_nog_dicht"))} />
          <p className="nest-tip"><VakIcoon naam="ster" size={28} />{ui("ui.kind.vakken.vak.elk_goed_antwoord_is_een")}</p>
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
          {blij && <Confetti geluid={score === vragen.length} />}
          <NestoMetMaatje maatje={leerMaatje(vak.id)} blij={blij} />
          <h1>{uiv("ui.kind.vakken.vak.score_van_de_length_goed", { score, length: vragen.length })}</h1>
          <SterrenRij aantal={score} van={vragen.length} />
          {result == null && <p>{ui("ui.kind.vakken.vak.even_opslaan")}</p>}
          {result === "offline" && <p style={{ fontSize: "1.2rem" }}>{ui("ui.kind.vakken.vak.je_speelt_zonder_internet_je")}</p>}
          {result === "error" && <div className="error">{ui("ui.kind.vakken.vak.opslaan_lukte_niet_probeer_het")}</div>}
          {r && <StarReward r={r} correct={scoreRef.current} />}
          {afloop && <div><PadAfloop afloop={afloop} /></div>}
          {up && <p className="ok" style={{ display: "inline-block" }}>{ui("ui.kind.vakken.vak.knap_volgende_keer_wordt_het")}</p>}
          {down && <p className="muted">{ui("ui.kind.vakken.vak.volgende_keer_wordt_het_iets")}</p>}
          <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
            <button className="opnieuw" onClick={terugNaarPad}>{ui("ui.kind.vakken.vak.verder_op_het_pad")}</button>
            {stop && <button className="secondary" onClick={() => start(stop)}>{ui("ui.kind.vakken.vak.nog_een_keer")}</button>}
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
        <GameHeader onStop={() => { window.clearTimeout(timer.current); stilte(); setVragen(null); setStop(null); }} step={i} total={vragen.length}
          right={<span title={uiv("ui.kind.vakken.vak.niveau_niveau_van_max_level", { niveau, MAX_LEVEL })}>{stop?.titel}</span>} />
        {stop && <RondeTitel stop={stop} />}
        {stop?.soort === "snel" && <Tijdbalk key={`${ronde}-${i}`} seconden={SNEL_SECONDEN[groep] ?? 12} stil={goed !== null} onOp={tijdOp} />}

        <p className="vk-vraag">
          <button className="vk-luister" aria-label={ui("ui.kind.vakken.vak.nog_een_keer_horen")} onClick={() => zeg(v.vraag)}>🔊</button>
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
            <button className="link vk-lees-op" onClick={() => { zeg(v.vraag); v.opties.forEach((o) => zeg(o.tekst, false)); }}>{ui("ui.kind.vakken.vak.lees_de_antwoorden_voor")}</button>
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
            <Feedback good={goed} maatje={leerMaatje(vak.id)} title={goed ? ui("ui.kind.vakken.vak.goed_zo") : ui("ui.kind.vakken.vak.bijna")}>{v.uitleg}</Feedback>
            <button className="opnieuw" onClick={volgende}>{i + 1 < vragen.length ? ui("ui.kind.vakken.vak.volgende") : ui("ui.kind.vakken.vak.klaar")}</button>
          </div>
        )}
        </div>
        </div>
      </div>
    </div>
  );
}
