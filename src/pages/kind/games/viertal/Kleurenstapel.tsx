// Kleurenstapel offline: tegen Nesto, Lina en Kiko, of met 2 tot 4 kinderen samen op één tablet (de tablet gaat rond,
// met eerst een scherm "Geef de tablet aan ..." zodat niemand andermans kaarten ziet). Werkt zonder internet.
// Online spelen (elk op een eigen tablet) gaat via de wachtruimte in Viertal.tsx.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { BOTS, KAART, type Bot, type Deelnemer, type KaartStaat, type KaartZicht } from "../../../../../supabase/functions/_shared/viertal/index.ts";
import { KARAKTERS } from "../../../../huisstijl/karakters";
import Figuurtje from "../../../../huisstijl/Figuurtje";
import { SpelKlaar, SpelKop, SpelUitleg } from "../../../../huisstijl/Spel";
import { huidigeLeesTaal, ui, uiv } from "../../../../lib/taalpakket";
import { speak } from "../../../../lib/words";
import { useGameLevel } from "../../../../lib/gameLevel";
import { Vogel } from "../feest/tekeningen";
import KaartBord, { KLEUR_SLEUTEL, SPELER_KLEUREN } from "./KaartBord";
import "../feest/feest.css";
import "./viertal.css";

const lees = (t: string) => speak(t, huidigeLeesTaal());

// Uitslag na afloop, voor online en offline.
export function Uitslag({ rang, namen, bots, ik, knoppen }: { rang: number[][]; namen: string[]; bots: (Bot | null)[]; ik: number[]; knoppen: ReactNode }) {
  const winnaars = rang[0] ?? [];
  const mensWint = winnaars.some((i) => ik.includes(i));
  const titel = winnaars.length > 1
    ? uiv("ui.kind.games.feest.winnen", { naam: winnaars.map((i) => namen[i]).join(" & ") })
    : uiv("ui.kind.games.feest.wint", { naam: namen[winnaars[0]] ?? "" });
  let plek = 0;
  return <SpelKlaar titel={titel} geluid={mensWint} rustig={!mensWint} maatje="lina" knoppen={knoppen}>
    <div className="fe-tabel">{rang.map((groep) => {
      const p = plek; plek += groep.length;
      return groep.map((i) => <div key={i} className="fe-rij" style={{ borderColor: SPELER_KLEUREN[i] }}>
        <i className={`fe-plek p${p}`}>{p + 1}</i>
        {bots[i] ? <Figuurtje naam={bots[i]!} size={36} taal={huidigeLeesTaal()} /> : <Vogel kleur={SPELER_KLEUREN[i]} size={34} kroon={p === 0} />}
        <span className="fe-n">{namen[i]}</span>
      </div>);
    })}</div>
  </SpelKlaar>;
}

export default function Kleurenstapel({ memberId, band, naam, onOnline }: { memberId?: string; band: AgeLevel; naam?: string; onOnline?: () => void }) {
  const opslag = `nm.kleurenstapel.${memberId ?? "?"}`;
  const [mensen, setMensen] = useState<number>(() => Number(localStorage.getItem(opslag)) || 1);
  const [, bewaarNiveau] = useGameLevel(memberId, "spel-kleurenstapel");
  const [spel, setSpel] = useState<{ s: KaartStaat; deel: Deelnemer[]; namen: string[] } | null>(null);
  const [toonVoor, setToonVoor] = useState<number | null>(null); // samen op één tablet: wie nu kijkt
  const geteld = useRef(false);

  function begin() {
    try { localStorage.setItem(opslag, String(mensen)); } catch { /* vol */ }
    const deel: Deelnemer[] = Array.from({ length: 4 }, (_, i) => ({ bot: i < mensen ? null : BOTS[(i - mensen) % BOTS.length] }));
    const namen = deel.map((d, i) => d.bot ? KARAKTERS[d.bot].naam
      : mensen === 1 && naam ? naam : ui(`ui.kind.games.feest.kleur.${KLEUR_SLEUTEL[i]}`));
    const s = KAART.nieuw(deel, band);
    geteld.current = false;
    setToonVoor(mensen > 1 ? null : 0);
    setSpel({ s, deel, namen });
  }

  // De computer zet met een kleine pauze, zodat je kunt zien wat er gebeurt.
  useEffect(() => {
    if (!spel || KAART.klaar(spel.s)) return;
    const wie = spel.s.beurt;
    if (!spel.deel[wie].bot) return;
    const t = window.setTimeout(() => {
      setSpel((o) => o && { ...o, s: KAART.zet(o.s, wie, KAART.bot(o.s, wie)) });
    }, 900);
    return () => window.clearTimeout(t);
  }, [spel]);

  // Niveau binnen de leeftijdsgroep bijhouden (alleen tegen de computer).
  useEffect(() => {
    const rang = spel && KAART.klaar(spel.s);
    if (!rang || geteld.current || mensen !== 1) return;
    geteld.current = true;
    bewaarNiveau(rang[0].includes(0) ? "up" : rang[rang.length - 1].includes(0) ? "down" : "same");
  }, [spel, mensen, bewaarNiveau]);

  if (!spel) {
    const uitleg = ui("ui.kind.games.kaart.uitleg");
    return <div className="fe-menu">
      <SpelKop id="kleurenstapel" titel={ui("ui.lib.games.kleurenstapel")} />
      <SpelUitleg voorlezen={() => lees(uitleg)}>{uitleg}</SpelUitleg>
      <div className="vt-maatjes"><Figuurtje naam="nesto" size={70} taal={huidigeLeesTaal()} /><Figuurtje naam="lina" size={70} taal={huidigeLeesTaal()} /><Figuurtje naam="kiko" size={70} taal={huidigeLeesTaal()} /></div>
      <h3>{ui("ui.kind.games.viertal.hoeveel_op_deze_tablet")}</h3>
      <div className="fe-kies">{[1, 2, 3, 4].map((n) => (
        <button key={n} className={`fe-chip ${mensen === n ? "aan" : ""}`} aria-pressed={mensen === n} aria-label={String(n)} onClick={() => setMensen(n)}>
          <span className="fe-chipvogels">{SPELER_KLEUREN.slice(0, n).map((k) => <Vogel key={k} kleur={k} size={34} />)}</span>
          <b>{n}</b>
        </button>
      ))}</div>
      <p className="fe-noot">{mensen < 4 ? ui("ui.kind.games.viertal.aanvullen_uitleg") : ui("ui.kind.games.viertal.tablet_rond")}</p>
      <button className="fe-go" onClick={begin}>{ui("ui.kind.games.feest.start")}</button>
      {onOnline && <p><button className="secondary" onClick={onOnline}>{ui("ui.kind.games.viertal.online_met_vriendjes")}</button></p>}
    </div>;
  }

  const { s, deel, namen } = spel;
  const bots = deel.map((d) => d.bot);
  const rang = KAART.klaar(s);
  const mensIdx = deel.map((d, i) => (d.bot ? -1 : i)).filter((i) => i >= 0);
  // Wie kijkt er nu? Alleen tegen de computer altijd speler 0. Samen op één tablet: wie aan de beurt is (na het doorgeven).
  const kijker = mensen === 1 ? 0 : deel[s.beurt].bot ? toonVoor ?? mensIdx[0] : s.beurt;

  if (rang) {
    return <div className="fe-scherm fe-eind">
      <Uitslag rang={rang} namen={namen} bots={bots} ik={mensIdx} knoppen={<>
        <button className="opnieuw" onClick={begin}>{ui("ui.kind.games.nog_een_keer")}</button>
        <button className="secondary" onClick={() => setSpel(null)}>{ui("ui.kind.games.feest.andere_spelers")}</button>
      </>} />
    </div>;
  }

  // Samen op één tablet: eerst doorgeven, zodat de vorige speler jouw kaarten niet ziet.
  if (mensen > 1 && !deel[s.beurt].bot && toonVoor !== s.beurt) {
    return <div className="vt-doorgeven" style={{ background: SPELER_KLEUREN[s.beurt] }}>
      <Vogel kleur="#fff" size={110} />
      <h2>{uiv("ui.kind.games.viertal.geef_de_tablet_aan", { naam: namen[s.beurt] })}</h2>
      <button className="fe-go" onClick={() => setToonVoor(s.beurt)}>{uiv("ui.kind.games.viertal.ik_ben", { naam: namen[s.beurt] })}</button>
    </div>;
  }

  return <div className="vt-scherm">
    <KaartBord zicht={KAART.zicht(s, kijker) as KaartZicht} ik={kijker} namen={namen} bots={bots} kleuter={band === "3-5"}
      magZetten={s.beurt === kijker} onZet={(z) => {
        try { setSpel({ ...spel, s: KAART.zet(s, kijker, z) }); } catch { /* zet mocht niet */ }
      }} />
  </div>;
}
