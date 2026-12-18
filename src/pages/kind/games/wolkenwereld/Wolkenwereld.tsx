import { useEffect, useRef, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { useGameLevel, type RoundResult } from "../../../../lib/gameLevel";
import { MAX_LEVEL } from "../../../../lib/ageBands";
import { huidigeLeesTaal, tekst } from "../../../../lib/taalpakket";
import { spreek } from "../../../../lib/stem";
import { NiveauSterren, SpelKlaar, SpelKop, SpelUitleg } from "../../../../huisstijl/Spel";
import Nesto from "../../../../huisstijl/Nesto";
import { geluid } from "../actie/basis";
import { maakWereld, type Modus } from "./banen";
import { wereldUitBouw, type Bouwsel, type EigenWereld } from "./eigen";
import { BouwLijst, BouwScherm } from "./Bouwen";
import { Motor, Voorbeeld, type Melding, type Stand, type Uitkomst } from "./motor";
import { HAAR_STIJLEN, HAARKLEUR, HOED_STIJLEN, HUID, KLEDING, bewaarPop, laadPop, type Pop } from "./figuren3d";
import { startMuziek, stopMuziek } from "./muziek";
import { MuziekKnop } from "./MuziekKnop";
import "./wolkenwereld.css";

// Wolkenwereld: een eigen Nestmundo-avonturenwereld in 3D (zelfde soort spel als de bekende bouw- en
// hindernisbaanwerelden, maar met een eigen naam, eigen figuren en eigen ontwerp). Je kleedt je eigen poppetje aan
// en kiest een avontuur: een hindernisbaan met vlaggetjes, munten zoeken op een zwevend eiland, of wiebeltegels.
// Nesto vliegt mee en helpt (hij vangt je op als je valt), Lina speelt mee. Geen chat, geen andere spelers,
// geen reclame en alles werkt zonder internet. Het poppetje wordt alleen op dit toestel bewaard.

const GROEP: Record<AgeLevel, number> = { "3-5": 0, "6-7": 1, "8-9": 2, "10-12": 3 };
type Avontuur = Exclude<Modus, "eigen">;
const MODI: { id: Avontuur; icoon: string }[] = [{ id: "baan", icoon: "🚩" }, { id: "munten", icoon: "🪙" }, { id: "tegels", icoon: "🟦" }];

export default function Wolkenwereld({ memberId, familyId, band, onSluit }: { memberId?: string; familyId?: string; band: AgeLevel; lang?: string; onSluit: () => void }) {
  // Alles in de taal van de schermen (dezelfde als de knoppen en het feestje eromheen), zodat er nooit twee talen
  // door elkaar staan, bijvoorbeeld als de app in het Spaans staat en het kind als taal Nederlands heeft.
  const lang = huidigeLeesTaal();
  const t = (k: string, w?: Record<string, string | number>) =>
    tekst(lang, `spel.wolkenwereld.${k}`).replace(/\{(\w+)\}/g, (m, x: string) => (w && x in w ? String(w[x]) : m));
  const g = GROEP[band];
  const leest = g <= 1; // kleuters en beginnende lezers: Nesto leest alles voor
  const [scherm, setScherm] = useState<"menu" | "aankleden" | "spel" | "bouwlijst" | "bouwen" | "eigen">("menu");
  const [modus, setModus] = useState<Avontuur>("baan");
  const [bewerk, setBewerk] = useState<EigenWereld | null>(null);               // de wereld op de bouwplaats (null = nieuw)
  const [eigen, setEigen] = useState<{ w: EigenWereld; vanMij: boolean } | null>(null); // de wereld die je speelt
  const [pop, setPop] = useState<Pop>(() => laadPop(memberId));
  const niveaus = {
    baan: useGameLevel(memberId, "spel-wolkenwereld-baan"),
    munten: useGameLevel(memberId, "spel-wolkenwereld-munten"),
    tegels: useGameLevel(memberId, "spel-wolkenwereld-tegels"),
  };
  const zeg = (s: string, wie: "nesto" | "lina" = "nesto") => { if (leest) void spreek(s, lang, { karakter: wie }); };

  useEffect(() => { if (scherm === "menu") zeg(t("hoi")); }, [scherm]); // eslint-disable-line react-hooks/exhaustive-deps
  // het eigen muziekje van Wolkenwereld (aan/uit met de knop rechtsboven)
  useEffect(() => { startMuziek(); return () => stopMuziek(); }, []);

  if (scherm === "aankleden") {
    return <Aankleden t={t} pop={pop} onKlaar={(p) => { setPop(p); bewaarPop(memberId, p); setScherm("menu"); }} />;
  }
  if (scherm === "bouwlijst") {
    return <BouwLijst t={t} g={g} memberId={memberId} familyId={familyId} zeg={(s) => zeg(s)} onTerug={() => setScherm("menu")}
      onNieuw={() => { setBewerk(null); setScherm("bouwen"); }} onBouw={(w) => { setBewerk(w); setScherm("bouwen"); }}
      onSpeel={(w, vanMij) => { setEigen({ w, vanMij }); setScherm("eigen"); }} />;
  }
  if (scherm === "bouwen") {
    return <BouwScherm t={t} g={g} pop={pop} wereld={bewerk} memberId={memberId} familyId={familyId} zeg={(s) => zeg(s)}
      onTerug={() => setScherm("bouwlijst")} onSpeel={(w) => { setBewerk(w); setEigen({ w, vanMij: true }); setScherm("eigen"); }} />;
  }
  if (scherm === "eigen" && eigen) {
    return <Spel key={eigen.w.id} t={t} modus="eigen" g={g} lvl={1} pop={pop} leest={leest} zeg={zeg} lang={lang}
      eigen={{ naam: eigen.w.naam, items: eigen.w.data }} onBouw={eigen.vanMij ? () => { setBewerk(eigen.w); setScherm("bouwen"); } : undefined}
      onUitslag={() => {}} onMenu={() => setScherm("bouwlijst")} onSluit={onSluit} />;
  }
  if (scherm === "spel") {
    const [lvl, save] = niveaus[modus];
    return <Spel key={modus} t={t} modus={modus} g={g} lvl={lvl} pop={pop} leest={leest} zeg={zeg} lang={lang}
      onUitslag={save} onMenu={() => setScherm("menu")} onSluit={onSluit} />;
  }
  return (
    <div className="ww">
      <SpelKop id="wolkenwereld" titel={t("titel")} rechts={<MuziekKnop t={t} />} />
      <div className="ww-menu">
        <div className="ww-pop">
          <PopVoorbeeld pop={pop} />
          <button className="ww-knop ww-aankleden" onClick={() => setScherm("aankleden")}>👕 {t("aankleden")}</button>
        </div>
        <div className="ww-avonturen">
          <div className="ww-nesto" onClick={() => zeg(t("hoi"))} role="button">
            <Nesto size={56} stemming="zwaai" /><span className="ww-ballon">{t("hoi")}</span>
          </div>
          {MODI.map((m) => (
            <button key={m.id} className={`ww-avontuur ww-${m.id}`} onClick={() => { setModus(m.id); setScherm("spel"); }}>
              <span className="ww-icoon" aria-hidden="true">{m.icoon}</span>
              <span className="ww-naam"><b>{t(`modus.${m.id}`)}</b><small>{t(`modus.${m.id}.kort`)}</small></span>
              <NiveauSterren niveau={niveaus[m.id][0]} />
            </button>
          ))}
          <button className="ww-avontuur ww-bouwen" onClick={() => setScherm("bouwlijst")}>
            <span className="ww-icoon" aria-hidden="true">🧱</span>
            <span className="ww-naam"><b>{t("modus.bouwen")}</b><small>{t("modus.bouwen.kort")}</small></span>
          </button>
        </div>
      </div>
    </div>
  );
}

function PopVoorbeeld({ pop, groot }: { pop: Pop; groot?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const v = useRef<Voorbeeld | null>(null);
  useEffect(() => {
    try { v.current = new Voorbeeld(ref.current!, pop); } catch { /* geen 3D op dit toestel */ }
    return () => { v.current?.stop(); v.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { v.current?.zet(pop); }, [pop]);
  return <canvas ref={ref} className={`ww-voorbeeld ${groot ? "groot" : ""}`} aria-hidden="true" />;
}

// Aankleden: tik op een kleur of blader met de pijltjes. Het poppetje verandert meteen (ook fijn voor wie nog niet leest).
function Aankleden({ t, pop: begin, onKlaar }: { t: (k: string) => string; pop: Pop; onKlaar: (p: Pop) => void }) {
  const [pop, setPop] = useState(begin);
  const zet = (p: Partial<Pop>) => setPop((x) => ({ ...x, ...p }));
  const blader = <K extends "haar" | "hoed">(k: K, lijst: readonly Pop[K][], stap: number) => {
    const i = lijst.indexOf(pop[k]);
    zet({ [k]: lijst[(i + stap + lijst.length) % lijst.length] } as Partial<Pop>);
  };
  const verrassing = () => {
    const w = (n: number) => Math.floor(Math.random() * n);
    setPop({ huid: w(HUID.length), haar: HAAR_STIJLEN[w(HAAR_STIJLEN.length)], haarKleur: w(HAARKLEUR.length), shirt: w(KLEDING.length),
      broek: w(KLEDING.length), schoen: w(KLEDING.length), hoed: HOED_STIJLEN[w(HOED_STIJLEN.length)] });
  };
  const kleuren = (lijst: number[], waarde: number, kies: (i: number) => void, naam: string) => (
    <div className="ww-kleuren" role="group" aria-label={naam}>
      {lijst.map((k, i) => <button key={i} className={`ww-kleur ${i === waarde ? "aan" : ""}`} style={{ background: `#${k.toString(16).padStart(6, "0")}` }}
        aria-label={`${naam} ${i + 1}`} aria-pressed={i === waarde} onClick={() => kies(i)} />)}
    </div>
  );
  const pijlen = (k: "haar" | "hoed", lijst: readonly string[]) => (
    <div className="ww-blader">
      <button className="ww-pijl" aria-label="◀" onClick={() => blader(k, lijst as never, -1)}>◀</button>
      <span>{t(`${k}.${pop[k]}`)}</span>
      <button className="ww-pijl" aria-label="▶" onClick={() => blader(k, lijst as never, 1)}>▶</button>
    </div>
  );
  return (
    <div className="ww">
      <SpelKop id="wolkenwereld" titel={t("aankleden")} />
      <div className="ww-kast">
        <div className="ww-pop"><PopVoorbeeld pop={pop} groot /></div>
        <div className="ww-keuzes">
          <div className="ww-rij"><span className="ww-label">🙂 {t("huid")}</span>{kleuren(HUID, pop.huid, (i) => zet({ huid: i }), t("huid"))}</div>
          <div className="ww-rij"><span className="ww-label">💇 {t("haar")}</span>{pijlen("haar", HAAR_STIJLEN)}
            {pop.haar !== "geen" && kleuren(HAARKLEUR, pop.haarKleur, (i) => zet({ haarKleur: i }), t("haarkleur"))}</div>
          <div className="ww-rij"><span className="ww-label">👕 {t("shirt")}</span>{kleuren(KLEDING, pop.shirt, (i) => zet({ shirt: i }), t("shirt"))}</div>
          <div className="ww-rij"><span className="ww-label">👖 {t("broek")}</span>{kleuren(KLEDING, pop.broek, (i) => zet({ broek: i }), t("broek"))}</div>
          <div className="ww-rij"><span className="ww-label">👟 {t("schoenen")}</span>{kleuren(KLEDING, pop.schoen, (i) => zet({ schoen: i }), t("schoenen"))}</div>
          <div className="ww-rij"><span className="ww-label">🧢 {t("hoed")}</span>{pijlen("hoed", HOED_STIJLEN)}</div>
          <div className="ww-onder">
            <button className="ww-knop" onClick={verrassing}>🎲 {t("verrassing")}</button>
            <button className="ww-knop terra" onClick={() => onKlaar(pop)}>✓ {t("klaar")}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

const JOY = 56; // straal van de joystick in pixels

function Spel({ t, modus, g, lvl: nieuwsteLvl, pop, leest, zeg, lang, eigen, onBouw, onUitslag, onMenu, onSluit }: {
  t: (k: string, w?: Record<string, string | number>) => string; modus: Modus; g: number; lvl: number; pop: Pop; leest: boolean; lang: string;
  eigen?: { naam: string; items: Bouwsel[] }; onBouw?: () => void;
  zeg: (s: string, wie?: "nesto" | "lina") => void; onUitslag: (r: RoundResult) => void; onMenu: () => void; onSluit: () => void;
}) {
  // Het niveau van deze ronde. Een nieuw niveau (na de uitslag) gaat pas in bij "Nog een keer".
  const [lvl, setLvl] = useState(nieuwsteLvl);
  const begonnen = useRef(false);
  useEffect(() => { if (!begonnen.current) setLvl(nieuwsteLvl); }, [nieuwsteLvl]);
  const doek = useRef<HTMLCanvasElement>(null);
  const motor = useRef<Motor | null>(null);
  const [ronde, setRonde] = useState(0);
  const [stand, setStand] = useState<Stand | null>(null);
  const [totaal, setTotaal] = useState({ munten: 0, vlaggen: 0, tijd: 0, levens: 0, ster: false });
  const [ballon, setBallon] = useState<string | null>(null);
  const [einde, setEinde] = useState<{ u: Uitkomst; r: RoundResult } | null>(null);
  const [geen3d, setGeen3d] = useState(false);
  const [hulp, setHulp] = useState(true); // wijzende hand bij de joystick, tot het kind gaat lopen
  const ballonTimer = useRef(0);
  const uitleg = t(`uitleg.${modus}${g === 0 ? ".klein" : ""}`);

  const toon = (s: string, hardop = true, wie: "nesto" | "lina" = "nesto") => {
    setBallon(s); window.clearTimeout(ballonTimer.current);
    ballonTimer.current = window.setTimeout(() => setBallon(null), 2600);
    if (hardop) zeg(s, wie);
  };

  useEffect(() => {
    const w = eigen ? wereldUitBouw(eigen.items) : maakWereld(modus, g, lvl);
    setTotaal({ munten: w.munten.length, vlaggen: w.vlaggen, tijd: w.tijd, levens: w.levens, ster: !!w.finish });
    setEinde(null); setHulp(true); begonnen.current = false;
    const melding = (m: Melding, n?: number) => {
      if (m === "vlag") { geluid.kassa(); toon(t("vlag", { n: n ?? 0 })); }
      else if (m === "gevangen") { geluid.oei(); toon(t(modus === "tegels" ? "gevangen.tegels" : "gevangen")); }
      else if (m === "lava") { geluid.oei(); toon(t("lava")); }
      else if (m === "munt") geluid.ping();
      else if (m === "veer") geluid.hup();
      else if (m === "eruit") geluid.oei();
      else if (m === "alle-munten" || m === "finish") geluid.feest();
    };
    const eindeCb = (u: Uitkomst) => {
      // zelfgebouwde werelden tellen niet mee voor het niveau
      const r: RoundResult = eigen ? "same" : uitslagVan(modus, g, u, w.tijd, w.munten.length);
      if (!eigen) onUitslag(r);
      window.setTimeout(() => setEinde({ u, r }), u.gewonnen ? 900 : 400);
    };
    try {
      motor.current = new Motor(doek.current!, w, modus, g, pop, { melding, stand: setStand, einde: eindeCb });
      if (import.meta.env.DEV) (window as unknown as { __wolkenwereld: unknown }).__wolkenwereld = motor.current; // alleen voor testen
    } catch { setGeen3d(true); }
    const welkom = window.setTimeout(() => toon(t(eigen ? `start.eigen.${w.finish ? "ster" : w.munten.length ? "munten" : "vrij"}` : `start.${modus}`)), 700);
    return () => { window.clearTimeout(welkom); motor.current?.stop(); motor.current = null; };
  }, [ronde, lvl]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!einde) return;
    const titel = eindTitel(t, modus, einde.u, totaal.munten, totaal.ster);
    zeg(titel, einde.u.gewonnen ? "lina" : "nesto");
  }, [einde]); // eslint-disable-line react-hooks/exhaustive-deps

  // Toetsenbord: pijltjes of WASD om te lopen, spatie om te springen, Q en E om rond te kijken.
  useEffect(() => {
    const ingedrukt = new Set<string>();
    const zet = () => {
      const m = motor.current; if (!m) return;
      m.invoer.x = (ingedrukt.has("ArrowRight") || ingedrukt.has("d") ? 1 : 0) - (ingedrukt.has("ArrowLeft") || ingedrukt.has("a") ? 1 : 0);
      m.invoer.y = (ingedrukt.has("ArrowDown") || ingedrukt.has("s") ? 1 : 0) - (ingedrukt.has("ArrowUp") || ingedrukt.has("w") ? 1 : 0);
    };
    const neer = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(k)) e.preventDefault();
      if (k === " " && !e.repeat && motor.current) { motor.current.invoer.spring = true; geluid.hup(); }
      if (k === "q" && motor.current) motor.current.invoer.draai += 0.15;
      if (k === "e" && motor.current) motor.current.invoer.draai -= 0.15;
      ingedrukt.add(k); zet(); setHulp(false); begonnen.current = true;
    };
    const op = (e: KeyboardEvent) => { ingedrukt.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); zet(); };
    window.addEventListener("keydown", neer); window.addEventListener("keyup", op);
    return () => { window.removeEventListener("keydown", neer); window.removeEventListener("keyup", op); };
  }, []);

  // Aanraken: links op het scherm verschijnt een joystick onder je duim, rechts slepen draait de camera.
  const joy = useRef<{ id: number; x: number; y: number } | null>(null);
  const draai = useRef<{ id: number; x: number } | null>(null);
  const joyEl = useRef<HTMLDivElement>(null);
  const knopEl = useRef<HTMLDivElement>(null);
  const neer = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (x < r.width * 0.5 && !joy.current) {
      joy.current = { id: e.pointerId, x, y };
      if (joyEl.current) { joyEl.current.style.display = "block"; joyEl.current.style.left = `${x}px`; joyEl.current.style.top = `${y}px`; }
      if (knopEl.current) knopEl.current.style.transform = "translate(-50%,-50%)";
      setHulp(false); begonnen.current = true;
    } else if (!draai.current) draai.current = { id: e.pointerId, x };
  };
  const schuif = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const m = motor.current;
    if (joy.current?.id === e.pointerId && m) {
      let dx = x - joy.current.x, dy = y - joy.current.y;
      const d = Math.hypot(dx, dy);
      if (d > JOY) { dx = (dx / d) * JOY; dy = (dy / d) * JOY; }
      m.invoer.x = dx / JOY; m.invoer.y = dy / JOY;
      if (knopEl.current) knopEl.current.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    } else if (draai.current?.id === e.pointerId && m) {
      m.invoer.draai -= (x - draai.current.x) * 0.009;
      draai.current.x = x;
    }
  };
  const los = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joy.current?.id === e.pointerId) {
      joy.current = null;
      if (motor.current) { motor.current.invoer.x = 0; motor.current.invoer.y = 0; }
      if (joyEl.current) joyEl.current.style.display = "none";
    }
    if (draai.current?.id === e.pointerId) draai.current = null;
  };
  const spring = (e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (motor.current) { motor.current.invoer.spring = true; geluid.hup(); }
  };

  const titel = einde ? eindTitel(t, modus, einde.u, totaal.munten, totaal.ster) : "";
  return (
    <div className="ww">
      <SpelKop id="wolkenwereld" titel={eigen ? eigen.naam : t(`modus.${modus}`)} niveau={eigen ? undefined : lvl}
        links={<button className="ww-terug" onClick={onMenu} aria-label={t("ander-avontuur")}>◀</button>} rechts={<MuziekKnop t={t} />} />
      {!einde && <SpelUitleg voorlezen={() => zeg(uitleg)}>{uitleg}</SpelUitleg>}
      <div className="ww-veld">
        <canvas ref={doek} className="ww-doek" aria-label={t("titel")} />
        {geen3d && <div className="ww-geen3d">{t("geen-3d")}</div>}
        <div className="ww-aanraak" onPointerDown={neer} onPointerMove={schuif} onPointerUp={los} onPointerCancel={los} onContextMenu={(e) => e.preventDefault()}>
          <div ref={joyEl} className="ww-joy" style={{ display: "none" }}><div ref={knopEl} className="ww-joyknop" /></div>
          {hulp && <div className="ww-hulp" aria-hidden="true"><span className="ww-hulp-ring" /><span className="ww-hulp-hand">👆</span></div>}
        </div>
        <div className="ww-hud">
          {(modus === "baan" || (modus === "eigen" && totaal.vlaggen > 0)) && <span>🚩 {stand?.vlag ?? 0}/{totaal.vlaggen}</span>}
          {(modus === "munten" || (modus === "eigen" && totaal.munten > 0)) && <span>🪙 {stand?.munten ?? 0}/{totaal.munten}</span>}
          {totaal.tijd > 0 && modus !== "baan" && modus !== "eigen" && <span>⏱ {Math.ceil(stand?.tijd ?? totaal.tijd)}</span>}
          {totaal.levens > 0 && (stand?.levens ?? totaal.levens) > 0 && <span>{"❤️".repeat(Math.max(0, stand?.levens ?? totaal.levens))}</span>}
        </div>
        {ballon && <div className="ww-zegt"><Nesto size={44} stemming="blij" /><span>{ballon}</span></div>}
        <button className="ww-spring" onPointerDown={spring} aria-label={t("springen")}>
          <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 8l14 16h-8v14H18V24h-8z" fill="currentColor" /></svg>
          <span>{t("springen")}</span>
        </button>
        {einde && <div className="overlay">
          <SpelKlaar titel={titel} rustig={!einde.u.gewonnen} maatje="lina" geluid={einde.u.gewonnen}
            sterren={eigen ? undefined : { aantal: Math.min(MAX_LEVEL, einde.r === "up" ? lvl + 1 : einde.r === "down" ? Math.max(1, lvl - 1) : lvl), van: MAX_LEVEL }}
            knoppen={<>
              <button className="opnieuw" onClick={() => { setLvl(nieuwsteLvl); setRonde((x) => x + 1); }}>{t("nog-een-keer")}</button>
              {onBouw && <button className="secondary" onClick={onBouw}>{t("bouw.verder-bouwen")}</button>}
              <button className="secondary" onClick={onMenu}>{t(eigen ? "bouw.naar-lijst" : "ander-avontuur")}</button>
              <button className="secondary" onClick={onSluit}>{t("sluiten")}</button>
            </>}>
            {!eigen && einde.r === "up" && lvl < MAX_LEVEL && <span>{t("moeilijker")}</span>}
            {!eigen && einde.r === "down" && lvl > 1 && <span>{t("makkelijker")}</span>}
          </SpelKlaar>
        </div>}
      </div>
    </div>
  );
}

// Hoe ging het? Omhoog bij weinig vallen of snel klaar, omlaag als het niet lukte (niveau 1-5 binnen de groep).
function uitslagVan(modus: Modus, g: number, u: Uitkomst, tijd: number, munten: number): RoundResult {
  if (modus === "baan") {
    if (u.vallen <= [3, 2, 2, 1][g]) return "up";
    if (u.vallen >= [10, 8, 7, 6][g]) return "down";
    return "same";
  }
  if (modus === "munten") {
    if (u.gewonnen) return tijd === 0 || u.tijd > tijd * 0.25 ? "up" : "same";
    return u.munten < munten / 2 ? "down" : "same";
  }
  if (!u.gewonnen) return "down";
  if (u.vallen <= (g === 0 ? 1 : 0)) return "up";
  return g === 0 && u.vallen >= 4 ? "down" : "same";
}

function eindTitel(t: (k: string, w?: Record<string, string | number>) => string, modus: Modus, u: Uitkomst, munten: number, ster = false) {
  if (modus === "eigen") return ster ? t(u.vallen === 0 ? "klaar.eigen.foutloos" : "klaar.eigen") : t("klaar.munten");
  if (modus === "baan") return u.vallen === 0 ? t("klaar.baan.foutloos") : t(u.vallen === 1 ? "klaar.baan.een" : "klaar.baan", { n: u.vallen });
  if (modus === "munten") return u.gewonnen ? t("klaar.munten") : t("klaar.munten.tijd", { n: u.munten, m: munten });
  return u.gewonnen ? (u.vallen === 0 ? t("klaar.tegels.foutloos") : t(u.vallen === 1 ? "klaar.tegels.een" : "klaar.tegels", { n: u.vallen })) : t("klaar.tegels.eruit");
}
