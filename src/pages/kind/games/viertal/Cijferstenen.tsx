// Cijferstenen offline: tegen Nesto, Lina en Kiko, of met 2 tot 4 kinderen samen op één tablet (de tablet gaat rond,
// met eerst een scherm "Geef de tablet aan ..." zodat niemand andermans stenen ziet). Werkt zonder internet.
// Online spelen (elk op een eigen tablet) gaat via de wachtruimte in Viertal.tsx.
import { useEffect, useRef, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { BOTS, TEGEL, type Deelnemer, type TegelStaat, type TegelZicht } from "../../../../../supabase/functions/_shared/viertal/index.ts";
import { KARAKTERS } from "../../../../huisstijl/karakters";
import Figuurtje from "../../../../huisstijl/Figuurtje";
import { SpelKop, SpelUitleg } from "../../../../huisstijl/Spel";
import { huidigeLeesTaal, ui, uiv } from "../../../../lib/taalpakket";
import { speak } from "../../../../lib/words";
import { useGameLevel } from "../../../../lib/gameLevel";
import { Vogel } from "../feest/tekeningen";
import { KLEUR_SLEUTEL, SPELER_KLEUREN } from "./KaartBord";
import TegelBord from "./TegelBord";
import { Uitslag } from "./Kleurenstapel";
import "../feest/feest.css";
import "./viertal.css";

const lees = (t: string) => speak(t, huidigeLeesTaal());

export default function Cijferstenen({ memberId, band, naam, onOnline }: { memberId?: string; band: AgeLevel; naam?: string; onOnline?: () => void }) {
  const opslag = `nm.cijferstenen.${memberId ?? "?"}`;
  const [mensen, setMensen] = useState<number>(() => Number(localStorage.getItem(opslag)) || 1);
  const [, bewaarNiveau] = useGameLevel(memberId, "spel-cijferstenen");
  const [spel, setSpel] = useState<{ s: TegelStaat; deel: Deelnemer[]; namen: string[] } | null>(null);
  const [toonVoor, setToonVoor] = useState<number | null>(null); // samen op één tablet: wie nu kijkt
  const geteld = useRef(false);

  function begin() {
    try { localStorage.setItem(opslag, String(mensen)); } catch { /* vol */ }
    const deel: Deelnemer[] = Array.from({ length: 4 }, (_, i) => ({ bot: i < mensen ? null : BOTS[(i - mensen) % BOTS.length] }));
    const namen = deel.map((d, i) => d.bot ? KARAKTERS[d.bot].naam
      : mensen === 1 && naam ? naam : ui(`ui.kind.games.feest.kleur.${KLEUR_SLEUTEL[i]}`));
    const s = TEGEL.nieuw(deel, band);
    geteld.current = false;
    setToonVoor(mensen > 1 ? null : 0);
    setSpel({ s, deel, namen });
  }

  // De computer zet met een kleine pauze (wat langer: dan zie je de nieuwe rijtjes), zodat je kunt zien wat er gebeurt.
  useEffect(() => {
    if (!spel || TEGEL.klaar(spel.s)) return;
    const wie = spel.s.beurt;
    if (!spel.deel[wie].bot) return;
    const t = window.setTimeout(() => {
      setSpel((o) => o && { ...o, s: TEGEL.zet(o.s, wie, TEGEL.bot(o.s, wie)) });
    }, 1300);
    return () => window.clearTimeout(t);
  }, [spel]);

  // Niveau binnen de leeftijdsgroep bijhouden (alleen tegen de computer).
  useEffect(() => {
    const rang = spel && TEGEL.klaar(spel.s);
    if (!rang || geteld.current || mensen !== 1) return;
    geteld.current = true;
    bewaarNiveau(rang[0].includes(0) ? "up" : rang[rang.length - 1].includes(0) ? "down" : "same");
  }, [spel, mensen, bewaarNiveau]);

  if (!spel) {
    const uitleg = ui("ui.kind.games.tegel.uitleg");
    return <div className="fe-menu">
      <SpelKop id="cijferstenen" titel={ui("ui.lib.games.cijferstenen")} />
      <SpelUitleg voorlezen={() => lees(uitleg)}>{uitleg}</SpelUitleg>
      <div className="vt-maatjes"><Figuurtje naam="nesto" size={70} taal={huidigeLeesTaal()} /><Figuurtje naam="lina" size={70} taal={huidigeLeesTaal()} /><Figuurtje naam="kiko" size={70} taal={huidigeLeesTaal()} /></div>
      <h3>{ui("ui.kind.games.viertal.hoeveel_op_deze_tablet")}</h3>
      <div className="fe-kies">{[1, 2, 3, 4].map((n) => (
        <button key={n} className={`fe-chip ${mensen === n ? "aan" : ""}`} aria-pressed={mensen === n} aria-label={String(n)} onClick={() => setMensen(n)}>
          <span className="fe-chipvogels">{SPELER_KLEUREN.slice(0, n).map((k) => <Vogel key={k} kleur={k} size={34} />)}</span>
          <b>{n}</b>
        </button>
      ))}</div>
      <p className="fe-noot">{mensen < 4 ? ui("ui.kind.games.viertal.aanvullen_uitleg") : ui("ui.kind.games.tegel.tablet_rond")}</p>
      <button className="fe-go" onClick={begin}>{ui("ui.kind.games.feest.start")}</button>
      {onOnline && <p><button className="secondary" onClick={onOnline}>{ui("ui.kind.games.viertal.online_met_vriendjes")}</button></p>}
    </div>;
  }

  const { s, deel, namen } = spel;
  const bots = deel.map((d) => d.bot);
  const rang = TEGEL.klaar(s);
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

  // Samen op één tablet: eerst doorgeven, zodat de vorige speler jouw stenen niet ziet.
  if (mensen > 1 && !deel[s.beurt].bot && toonVoor !== s.beurt) {
    return <div className="vt-doorgeven" style={{ background: SPELER_KLEUREN[s.beurt] }}>
      <Vogel kleur="#fff" size={110} />
      <h2>{uiv("ui.kind.games.viertal.geef_de_tablet_aan", { naam: namen[s.beurt] })}</h2>
      <button className="fe-go" onClick={() => setToonVoor(s.beurt)}>{uiv("ui.kind.games.viertal.ik_ben", { naam: namen[s.beurt] })}</button>
    </div>;
  }

  return <div className="vt-scherm">
    <TegelBord zicht={TEGEL.zicht(s, kijker) as TegelZicht} ik={kijker} namen={namen} bots={bots} kleuter={band === "3-5"}
      magZetten={s.beurt === kijker && !deel[s.beurt].bot} onZet={(z) => {
        try { setSpel({ ...spel, s: TEGEL.zet(s, kijker, z) }); } catch { /* zet mocht niet */ }
      }} />
  </div>;
}
