// Eierpad offline: tegen Nesto, Lina en Kiko, of met 2 tot 4 kinderen samen op één tablet. Gooien doe je gewoon om de
// beurt op dezelfde tablet; bij het minispel gaat de tablet rond (met eerst "Geef de tablet aan ..."), zodat niemand
// ziet wat een ander kiest. Werkt zonder internet. Online spelen (elk op een eigen tablet) gaat via de wachtruimte.
import { useEffect, useRef, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { BOTS, PAD, type Deelnemer, type PadStaat, type PadZicht } from "../../../../../supabase/functions/_shared/viertal/index.ts";
import { KARAKTERS } from "../../../../huisstijl/karakters";
import Figuurtje from "../../../../huisstijl/Figuurtje";
import { SpelKop, SpelUitleg } from "../../../../huisstijl/Spel";
import { huidigeLeesTaal, ui, uiv } from "../../../../lib/taalpakket";
import { speak } from "../../../../lib/words";
import { useGameLevel } from "../../../../lib/gameLevel";
import { Vogel } from "../feest/tekeningen";
import { KLEUR_SLEUTEL, SPELER_KLEUREN } from "./KaartBord";
import PadBord from "./PadBord";
import { Uitslag } from "./Kleurenstapel";
import "../feest/feest.css";
import "./viertal.css";

const lees = (t: string) => speak(t, huidigeLeesTaal());

export default function Eierpad({ memberId, band, naam, onOnline }: { memberId?: string; band: AgeLevel; naam?: string; onOnline?: () => void }) {
  const opslag = `nm.eierpad.${memberId ?? "?"}`;
  const [mensen, setMensen] = useState<number>(() => Number(localStorage.getItem(opslag)) || 1);
  const [, bewaarNiveau] = useGameLevel(memberId, "spel-eierpad");
  const [spel, setSpel] = useState<{ s: PadStaat; deel: Deelnemer[]; namen: string[] } | null>(null);
  const [toonVoor, setToonVoor] = useState<number | null>(null); // minispel samen op één tablet: wie nu kijkt
  const geteld = useRef(false);

  function begin() {
    try { localStorage.setItem(opslag, String(mensen)); } catch { /* vol */ }
    const deel: Deelnemer[] = Array.from({ length: 4 }, (_, i) => ({ bot: i < mensen ? null : BOTS[(i - mensen) % BOTS.length] }));
    const namen = deel.map((d, i) => d.bot ? KARAKTERS[d.bot].naam
      : mensen === 1 && naam ? naam : ui(`ui.kind.games.feest.kleur.${KLEUR_SLEUTEL[i]}`));
    geteld.current = false;
    setToonVoor(null);
    setSpel({ s: PAD.nieuw(deel, band), deel, namen });
  }

  // De computer gooit met een kleine pauze, zodat je kunt zien wat er gebeurt. Bij het minispel kiest hij meteen (stiekem).
  useEffect(() => {
    if (!spel || PAD.klaar(spel.s)) return;
    const wie = PAD.wachtOp(spel.s).find((i) => spel.deel[i].bot);
    if (wie === undefined) return;
    const t = window.setTimeout(() => {
      setSpel((o) => o && { ...o, s: PAD.zet(o.s, wie, PAD.bot(o.s, wie)) });
    }, spel.s.fase === "gooi" ? 1100 : 150);
    return () => window.clearTimeout(t);
  }, [spel]);

  // Niveau binnen de leeftijdsgroep bijhouden (alleen tegen de computer).
  useEffect(() => {
    const rang = spel && PAD.klaar(spel.s);
    if (!rang || geteld.current || mensen !== 1) return;
    geteld.current = true;
    bewaarNiveau(rang[0].includes(0) ? "up" : rang[rang.length - 1].includes(0) ? "down" : "same");
  }, [spel, mensen, bewaarNiveau]);

  if (!spel) {
    const uitleg = ui("ui.kind.games.pad.uitleg");
    return <div className="fe-menu">
      <SpelKop id="eierpad" titel={ui("ui.lib.games.eierpad")} />
      <SpelUitleg voorlezen={() => lees(uitleg)}>{uitleg}</SpelUitleg>
      <div className="vt-maatjes"><Figuurtje naam="nesto" size={70} taal={huidigeLeesTaal()} /><Figuurtje naam="lina" size={70} taal={huidigeLeesTaal()} /><Figuurtje naam="kiko" size={70} taal={huidigeLeesTaal()} /></div>
      <h3>{ui("ui.kind.games.viertal.hoeveel_op_deze_tablet")}</h3>
      <div className="fe-kies">{[1, 2, 3, 4].map((n) => (
        <button key={n} className={`fe-chip ${mensen === n ? "aan" : ""}`} aria-pressed={mensen === n} aria-label={String(n)} onClick={() => setMensen(n)}>
          <span className="fe-chipvogels">{SPELER_KLEUREN.slice(0, n).map((k) => <Vogel key={k} kleur={k} size={34} />)}</span>
          <b>{n}</b>
        </button>
      ))}</div>
      <p className="fe-noot">{mensen < 4 ? ui("ui.kind.games.viertal.aanvullen_uitleg") : ui("ui.kind.games.pad.tablet_rond")}</p>
      <button className="fe-go" onClick={begin}>{ui("ui.kind.games.feest.start")}</button>
      {onOnline && <p><button className="secondary" onClick={onOnline}>{ui("ui.kind.games.viertal.online_met_vriendjes")}</button></p>}
    </div>;
  }

  const { s, deel, namen } = spel;
  const bots = deel.map((d) => d.bot);
  const rang = PAD.klaar(s);
  const mensIdx = deel.map((d, i) => (d.bot ? -1 : i)).filter((i) => i >= 0);

  if (rang) {
    return <div className="fe-scherm fe-eind">
      <Uitslag rang={rang} namen={namen} bots={bots} ik={mensIdx} knoppen={<>
        <button className="opnieuw" onClick={begin}>{ui("ui.kind.games.nog_een_keer")}</button>
        <button className="secondary" onClick={() => setSpel(null)}>{ui("ui.kind.games.feest.andere_spelers")}</button>
      </>} />
    </div>;
  }

  // Wie kijkt er nu? Bij het gooien wie aan de beurt is (of de eerste speler als de computer gooit).
  // Bij het minispel de eerstvolgende die nog moet kiezen; samen op één tablet eerst doorgeven.
  const kiezer = s.fase === "mini" ? mensIdx.find((i) => s.mini?.keuze[i] === null) : undefined;
  const kijker = s.fase === "mini" ? kiezer ?? mensIdx[0] : deel[s.beurt].bot ? mensIdx[0] : s.beurt;
  if (mensen > 1 && s.fase === "mini" && kiezer !== undefined && toonVoor !== kiezer) {
    return <div className="vt-doorgeven" style={{ background: SPELER_KLEUREN[kiezer] }}>
      <Vogel kleur="#fff" size={110} />
      <h2>{uiv("ui.kind.games.viertal.geef_de_tablet_aan", { naam: namen[kiezer] })}</h2>
      <button className="fe-go" onClick={() => setToonVoor(kiezer)}>{uiv("ui.kind.games.viertal.ik_ben", { naam: namen[kiezer] })}</button>
    </div>;
  }

  return <div className="vt-scherm">
    <PadBord zicht={PAD.zicht(s, kijker) as PadZicht} ik={kijker} namen={namen} bots={bots} kleuter={band === "3-5"}
      magZetten onZet={(z) => {
        try { setSpel({ ...spel, s: PAD.zet(s, kijker, z) }); } catch { /* zet mocht niet */ }
      }} />
  </div>;
}
