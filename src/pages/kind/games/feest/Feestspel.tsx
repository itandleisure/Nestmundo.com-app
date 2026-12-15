// Feestspel: korte minigames voor 1 tot 4 spelers op één tablet. Iedereen heeft onderaan een eigen vak met een
// grote knop (of keuzeknoppen, of links/rechts). Alleen spelen? Dan spelen Mila, Teo en Lina mee als computer.
// Na elke minigame punten; na de laatste wint wie de meeste punten heeft de kroon.
// Eigen spelregels, namen en ontwerp. Werkt zonder internet en zonder reclame. Alle teksten uit de taalpakketten.
import { useEffect, useRef, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { useGameLevel } from "../../../../lib/gameLevel";
import { huidigeLeesTaal, ui, uiv } from "../../../../lib/taalpakket";
import { speak } from "../../../../lib/words";
import { SpelKlaar, SpelKop, SpelUitleg } from "../../../../huisstijl/Spel";
import { K } from "../../../../huisstijl/kleuren";
import { KARAKTERS } from "../../../../huisstijl/karakters";
import { geluid, toon } from "../actie/basis";
import { MINIS, miniNaam, miniUitleg, type Mini, type MiniDef, type Speler, type Uitslag } from "./minis";
import { Kroon, MiniIcoon, Pijl, Vogel } from "./tekeningen";
import "./feest.css";

const GROEP: Record<AgeLevel, number> = { "3-5": 0, "6-7": 1, "8-9": 2, "10-12": 3 };
const KLEUREN = [
  { kleur: K.terra, sleutel: "rood" }, { kleur: K.lucht, sleutel: "blauw" },
  { kleur: K.honing, sleutel: "geel" }, { kleur: K.blad, sleutel: "groen" },
];
const BOTS = [KARAKTERS.mila.naam, KARAKTERS.teo.naam, KARAKTERS.lina.naam];
const TOETSEN = ["a", "l", "q", "p"];
const RONDES = [3, 5, 7];

type Fase = "menu" | "intro" | "tel" | "spel" | "uitslag" | "eind";
interface Keuze { mensen: number; aanvullen: boolean; rondes: number }

function punten(u: Uitslag, n: number): number[] {
  if (u.punten) return u.punten;
  const PT = n === 2 ? [2, 0] : n === 3 ? [3, 1, 0] : [3, 2, 1, 0];
  const p = Array(n).fill(0);
  let plek = 0;
  for (const groep of u.rang) { groep.forEach((i) => { p[i] = PT[plek] ?? 0; }); plek += groep.length; }
  return p;
}

const lees = (t: string) => speak(t, huidigeLeesTaal());

export default function Feestspel({ memberId, band }: { memberId?: string; band: AgeLevel }) {
  const g = GROEP[band] ?? 1;
  const opslag = `nm.feest.${memberId ?? "?"}`;
  const [keuze, setKeuze] = useState<Keuze>(() => {
    try { return { mensen: 1, aanvullen: true, rondes: 5, ...JSON.parse(localStorage.getItem(opslag) ?? "{}") }; }
    catch { return { mensen: 1, aanvullen: true, rondes: 5 }; }
  });
  const [niveau, bewaarNiveau] = useGameLevel(memberId, "spel-feest");
  const [fase, setFase] = useState<Fase>("menu");
  const [, setFrame] = useState(0);
  const sp = useRef<Speler[]>([]);
  const volgorde = useRef<MiniDef[]>([]);
  const ronde = useRef(0);
  const totaal = useRef<number[]>([]);
  const mini = useRef<Mini | null>(null);
  const tel = useRef(0);
  const goTot = useRef(0);
  const eindeOp = useRef<{ op: number; u: Uitslag } | null>(null);
  const laatste = useRef<{ u: Uitslag; plus: number[] } | null>(null);
  const flits = useRef<{ in: number[]; fout: number[]; goed: number[] }>({ in: [], fout: [], goed: [] });
  const faseRef = useRef<Fase>("menu");
  faseRef.current = fase;

  const nu = () => performance.now();
  const metBots = keuze.mensen === 1 || keuze.aanvullen;

  function bewaar(k: Keuze) { setKeuze(k); try { localStorage.setItem(opslag, JSON.stringify(k)); } catch { /* vol */ } }

  function begin() {
    const n = metBots ? 4 : keuze.mensen;
    sp.current = Array.from({ length: n }, (_, i) => ({
      kleur: KLEUREN[i].kleur,
      naam: i < keuze.mensen ? ui(`ui.kind.games.feest.kleur.${KLEUREN[i].sleutel}`) : BOTS[i - keuze.mensen],
      bot: i >= keuze.mensen,
    }));
    totaal.current = sp.current.map(() => 0);
    ronde.current = 0;
    const pool = MINIS.filter((m) => !m.past || m.past(n));
    const lijst: MiniDef[] = [];
    while (lijst.length < keuze.rondes) {
      const schud = [...pool].sort(() => Math.random() - 0.5);
      if (lijst.length && schud[0] === lijst[lijst.length - 1]) schud.push(schud.shift()!);
      lijst.push(...schud);
    }
    volgorde.current = lijst.slice(0, keuze.rondes);
    intro();
  }

  function intro() {
    mini.current = null;
    setFase("intro");
    if (g <= 1) lees(miniUitleg(volgorde.current[ronde.current].id, sp.current.length));
  }

  function aftellen() {
    const skill = Math.min(0.95, Math.max(0.15, 0.2 + g * 0.12 + (niveau - 1) * 0.09));
    mini.current = volgorde.current[ronde.current].maak({
      sp: sp.current, g, niveau, skill,
      meld: (i, goed) => { (goed ? flits.current.goed : flits.current.fout)[i] = nu() + 250; if (goed) toon(620 + i * 110, 60, 0, "square", 0.05); else geluid.oei(); },
    });
    eindeOp.current = null;
    tel.current = 3;
    toon(440, 150);
    setFase("tel");
  }

  function druk(i: number, k?: number) {
    flits.current.in[i] = nu() + 100;
    if (faseRef.current !== "spel" || !mini.current) return;
    const r = mini.current.druk(i, k);
    if (r === 1) toon(500 + i * 120, 60, 0, "square", 0.05);
    else if (r === -1) { toon(140, 200, 0, "sawtooth", 0.08); flits.current.fout[i] = nu() + 400; }
    else if (k !== undefined) geluid.tik();
  }

  function naarUitslag(u: Uitslag) {
    const plus = punten(u, sp.current.length);
    plus.forEach((p, i) => { totaal.current[i] += p; });
    laatste.current = { u, plus };
    ronde.current++;
    mini.current = null;
    [659, 784, 988].forEach((f, j) => toon(f, 180, j * 100));
    setFase("uitslag");
  }

  function eind() {
    setFase("eind");
    // Niveau alleen aanpassen als er tegen de computer is gespeeld.
    if (!sp.current.some((s) => s.bot)) return;
    const orde = [...totaal.current.keys()].sort((a, b) => totaal.current[b] - totaal.current[a]);
    const top = totaal.current[orde[0]], bodem = totaal.current[orde[orde.length - 1]];
    const mensen = sp.current.map((s, i) => (s.bot ? -1 : i)).filter((i) => i >= 0);
    if (mensen.some((i) => totaal.current[i] === top)) bewaarNiveau("up");
    else if (mensen.every((i) => totaal.current[i] === bodem)) bewaarNiveau("down");
    else bewaarNiveau("same");
  }

  // De spellus: aftellen, de tijd laten lopen, computerspelers, einde.
  useEffect(() => {
    if (fase !== "tel" && fase !== "spel") return;
    let raf = 0, vorige = nu();
    const lus = (t: number) => {
      const dt = Math.min(0.05, Math.max(0, (t - vorige) / 1000)); vorige = t;
      const m = mini.current;
      if (faseRef.current === "tel") {
        const voor = Math.ceil(tel.current);
        tel.current -= dt;
        if (tel.current <= 0) { goTot.current = nu() + 600; toon(880, 300); faseRef.current = "spel"; setFase("spel"); }
        else if (Math.ceil(tel.current) !== voor) toon(440, 150);
      } else if (m) {
        m.tik(dt);
        sp.current.forEach((s, i) => {
          if (!s.bot) return;
          const z = m.bot(i, dt);
          if (!z) return;
          if ("stuur" in z) m.stuur?.(i, z.stuur); else druk(i, z.k);
        });
        if (!eindeOp.current) { const u = m.klaar(); if (u) eindeOp.current = { op: nu() + 300, u }; }
        else if (nu() > eindeOp.current.op) { naarUitslag(eindeOp.current.u); return; }
      }
      setFrame((f) => (f + 1) % 1e6);
      raf = requestAnimationFrame(lus);
    };
    raf = requestAnimationFrame(lus);
    return () => cancelAnimationFrame(raf);
  }, [fase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Toetsenbord (computer): A, L, Q en P zijn de knoppen van speler 1 tot 4.
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.repeat || !mini.current || mini.current.bediening !== "knop") return;
      const i = TOETSEN.indexOf(e.key.toLowerCase());
      if (i >= 0 && i < sp.current.length && !sp.current[i].bot) druk(i);
    };
    addEventListener("keydown", kd);
    return () => removeEventListener("keydown", kd);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ----------------------------------------------------------------- menu
  if (fase === "menu") {
    const uitleg = ui("ui.kind.games.feest.uitleg");
    return <div className="fe-menu">
      <SpelKop id="feest" titel={ui("ui.lib.games.feestspel")} niveau={niveau} />
      <SpelUitleg voorlezen={() => lees(uitleg)}>{uitleg}</SpelUitleg>
      <h3>{ui("ui.kind.games.feest.hoeveel_spelers")}</h3>
      <div className="fe-kies">{[1, 2, 3, 4].map((n) => (
        <button key={n} className={`fe-chip ${keuze.mensen === n ? "aan" : ""}`} aria-pressed={keuze.mensen === n}
          aria-label={String(n)} onClick={() => bewaar({ ...keuze, mensen: n })}>
          <span className="fe-chipvogels">{KLEUREN.slice(0, n).map((k) => <Vogel key={k.sleutel} kleur={k.kleur} size={34} />)}</span>
          <b>{n}</b>
        </button>
      ))}</div>
      {keuze.mensen === 1 && <p className="fe-noot">{ui("ui.kind.games.feest.alleen")}</p>}
      {keuze.mensen > 1 && keuze.mensen < 4 && <label className="fe-vink">
        <input type="checkbox" checked={keuze.aanvullen} onChange={(e) => bewaar({ ...keuze, aanvullen: e.target.checked })} />
        {ui("ui.kind.games.feest.aanvullen")}
      </label>}
      <h3>{ui("ui.kind.games.feest.hoeveel_spelletjes")}</h3>
      <div className="fe-kies">{RONDES.map((r) => (
        <button key={r} className={`fe-chip klein ${keuze.rondes === r ? "aan" : ""}`} aria-pressed={keuze.rondes === r}
          onClick={() => bewaar({ ...keuze, rondes: r })}>{uiv("ui.kind.games.feest.n_spelletjes", { n: r })}</button>
      ))}</div>
      <button className="fe-go" onClick={begin}>{ui("ui.kind.games.feest.start")}</button>
    </div>;
  }

  const spelers = sp.current;
  const nr = Math.min(fase === "uitslag" ? ronde.current - 1 : ronde.current, volgorde.current.length - 1);
  const M = volgorde.current[nr];
  const kop = <div className="fe-kop">
    <span className="fe-kopnaam"><MiniIcoon id={M.id} size={30} /> {miniNaam(M.id)}</span>
    <span className="fe-kopstand">{spelers.map((s, i) => <span key={i} style={{ background: s.kleur }}><Vogel kleur="#fff" size={20} /> {totaal.current[i]}</span>)}</span>
    <small>{uiv("ui.kind.games.feest.spel_a_van_b", { a: nr + 1, b: volgorde.current.length })}</small>
  </div>;

  // ----------------------------------------------------------------- uitleg van een minigame
  if (fase === "intro") {
    const uitleg = miniUitleg(M.id, spelers.length);
    return <div className="fe-scherm">
      {kop}
      <div className="fe-ov">
        <MiniIcoon id={M.id} size={120} />
        <h2 className="fe-titel">{miniNaam(M.id)}</h2>
        <SpelUitleg voorlezen={() => lees(uitleg)}>{uitleg}</SpelUitleg>
        <button className="fe-go" onClick={aftellen}>{ui("ui.kind.games.feest.klaar_go")}</button>
      </div>
    </div>;
  }

  // ----------------------------------------------------------------- uitslag van een minigame
  if (fase === "uitslag" && laatste.current) {
    const { u, plus } = laatste.current;
    const winnaars = u.punten && u.punten.every((p) => p === 0) ? [] : u.rang[0] ?? [];
    const klaar = ronde.current >= volgorde.current.length;
    const medaille = ["1", "2", "3", "4"];
    let plek = 0;
    return <div className="fe-scherm">
      {kop}
      <div className="fe-ov">
        <h2 className="fe-titel">{winnaars.length === 0 ? ui("ui.kind.games.feest.helaas") : winnaarTekst(winnaars.map((i) => spelers[i].naam))}</h2>
        <div className="fe-tabel">{u.rang.map((groep) => {
          const p = plek; plek += groep.length;
          return groep.map((i) => <div key={i} className="fe-rij" style={{ borderColor: spelers[i].kleur }}>
            <i className={`fe-plek p${p}`}>{medaille[p]}</i><Vogel kleur={spelers[i].kleur} size={34} />
            <span className="fe-n">{spelers[i].naam}</span><b className="fe-plus">+{plus[i]}</b>
          </div>);
        })}</div>
        <button className="fe-go" onClick={() => (klaar ? eind() : intro())}>{klaar ? ui("ui.kind.games.feest.wie_wint_kroon") : ui("ui.kind.games.feest.volgend_spel")}</button>
      </div>
    </div>;
  }

  // ----------------------------------------------------------------- de kroon
  if (fase === "eind") {
    const orde = [...totaal.current.keys()].sort((a, b) => totaal.current[b] - totaal.current[a]);
    const top = totaal.current[orde[0]];
    const winnaars = orde.filter((i) => totaal.current[i] === top);
    const mensWint = winnaars.some((i) => !spelers[i].bot);
    return <div className="fe-scherm fe-eind">
      <SpelKlaar titel={winnaarTekst(winnaars.map((i) => spelers[i].naam))} geluid={mensWint} rustig={!mensWint}
        knoppen={<>
          <button className="opnieuw" onClick={begin}>{ui("ui.kind.games.nog_een_keer")}</button>
          <button className="secondary" onClick={() => setFase("menu")}>{ui("ui.kind.games.feest.andere_spelers")}</button>
        </>}>
        <div className="fe-kroon"><Kroon size={70} /></div>
        <div className="fe-tabel">{orde.map((i) => <div key={i} className="fe-rij" style={{ borderColor: spelers[i].kleur }}>
          <Vogel kleur={spelers[i].kleur} size={34} kroon={totaal.current[i] === top} />
          <span className="fe-n">{spelers[i].naam}</span><b>{uiv("ui.kind.games.feest.n_punten", { n: totaal.current[i] })}</b>
        </div>)}</div>
      </SpelKlaar>
    </div>;
  }

  // ----------------------------------------------------------------- spelen
  const m = mini.current;
  if (!m) return null;
  const t = nu();
  const keuzes = m.bediening === "keuze" ? m.keuzes?.() : undefined;
  return <div className="fe-scherm">
    {kop}
    <div className="fe-veld">
      {m.teken()}
      {fase === "tel" && <div className="fe-tel">{Math.max(1, Math.ceil(tel.current))}</div>}
      {fase === "spel" && t < goTot.current && <div className="fe-tel go">{ui("ui.kind.games.feest.go")}</div>}
    </div>
    <div className={`fe-vakjes n${spelers.length}`}>{spelers.map((s, i) => {
      const cls = `${flits.current.in[i] > t ? "in" : ""} ${flits.current.fout[i] > t ? "fout" : ""} ${flits.current.goed[i] > t ? "goed" : ""} ${s.bot ? "bot" : ""}`;
      const naam = <span className="fe-vaknaam"><Vogel kleur="#fff" size={26} />{s.naam}</span>;
      if (m.bediening === "knop") {
        return <button key={i} className={`fe-vakje knop ${cls}`} style={{ background: s.kleur }} disabled={s.bot}
          aria-label={uiv("ui.kind.games.feest.knop_van", { naam: s.naam })}
          onPointerDown={(e) => { e.preventDefault(); if (!s.bot) druk(i); }} onContextMenu={(e) => e.preventDefault()}>
          {naam}
        </button>;
      }
      if (m.bediening === "stuur") {
        const zet = (r: -1 | 0 | 1) => (e: React.PointerEvent) => { e.preventDefault(); if (!s.bot && faseRef.current === "spel") m.stuur?.(i, r); };
        return <div key={i} className={`fe-vakje stuur ${cls}`} style={{ background: s.kleur }}>
          {naam}
          <div className="fe-stuurknoppen">
            <button disabled={s.bot} aria-label={ui("ui.kind.games.feest.links")} onPointerDown={zet(-1)} onPointerUp={zet(0)} onPointerLeave={zet(0)} onPointerCancel={zet(0)} onContextMenu={(e) => e.preventDefault()}><Pijl links /></button>
            <button disabled={s.bot} aria-label={ui("ui.kind.games.feest.rechts")} onPointerDown={zet(1)} onPointerUp={zet(0)} onPointerLeave={zet(0)} onPointerCancel={zet(0)} onContextMenu={(e) => e.preventDefault()}><Pijl /></button>
          </div>
        </div>;
      }
      const gekozen = m.gekozen?.(i) ?? null;
      return <div key={i} className={`fe-vakje keuze ${cls}`} style={{ background: s.kleur }}>
        {naam}
        <div className="fe-keuzeknoppen">{keuzes && Array.from({ length: keuzes.aantal }, (_, k) => (
          <button key={k} disabled={s.bot || !keuzes.open || gekozen !== null} className={gekozen === k && !s.bot ? "gekozen" : ""}
            aria-label={keuzes.label(k)} onPointerDown={(e) => { e.preventDefault(); if (!s.bot) druk(i, k); }}>{keuzes.teken(k)}</button>
        ))}</div>
      </div>;
    })}</div>
  </div>;
}

function winnaarTekst(namen: string[]) {
  return namen.length > 1
    ? uiv("ui.kind.games.feest.winnen", { naam: namen.join(" & ") })
    : uiv("ui.kind.games.feest.wint", { naam: namen[0] });
}
