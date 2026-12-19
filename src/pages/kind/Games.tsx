import { homeLang } from "../../lib/lang";
import Ballonnen from "./games/Ballonnen";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { isSelfPlay, useSession } from "../../lib/session";
import NiveauKiezer from "../../components/NiveauKiezer";
import { bandInfo } from "../../lib/ageBands";
import { fmtMin, usePlaytimeMeter } from "../../lib/playtime";
import TimeUp from "../../components/TimeUp";
import Brush from "./games/Brush";
import VliegUit from "./games/vlieguit/VliegUit";
import Kiezels from "./games/kiezels/Kiezels";
import Puzzels from "./games/puzzels/Puzzels";
import KastSpel from "./games/kast/Spellenkast";
import Pixels from "./games/pixels/Pixels";
import HupPakkie from "./games/actie/HupPakkie";
import Oogstmeester from "./games/actie/Oogstmeester";
import Landjepik from "./games/actie/Landjepik";
import Feestspel from "./games/feest/Feestspel";
import Kleurenstapel from "./games/viertal/Kleurenstapel";
import Eierpad from "./games/viertal/Eierpad";
import Cijferstenen from "./games/viertal/Cijferstenen";
import ViertalOnline, { VIERTAL_NAAM, VIERTAL_TEGEL } from "./games/viertal/Viertal";
import { gastheerNaam, useViertalKamers } from "../../lib/viertal";
import Wolkenwereld from "./games/wolkenwereld/Wolkenwereld";
import { memberAgeLevel } from "../../lib/ageLevel";
import { telSpelStart, useGameLevel } from "../../lib/gameLevel";
import SlotMelding from "../../huisstijl/SlotMelding";
import { isKastSpel, SPELLEN, zichtbareSpellen, type SpelId } from "../../lib/games";
import Welkom from "../../huisstijl/Welkom";
import SpelPassend from "../../huisstijl/SpelPassend";
import VakTegel from "../../huisstijl/VakTegel";
import { VakIcoon } from "../../huisstijl/Iconen";
import { vakStijl } from "../../huisstijl/kleuren";
import { SpelKlaar, SpelKop, SpelUitleg } from "../../huisstijl/Spel";
import { speak } from "../../lib/words";
import { LokaalSpel, onlineVoor, SamenSpelen } from "./games/samen/Samen";
import { SAMEN_INFO, tegenNaam, useSamenPartijen, wachtOpMij, type SamenSpelId } from "../../lib/samen";
import { useOnline } from "../../lib/online";
import Figuurtje from "../../huisstijl/Figuurtje";
import { huidigeLeesTaal, ui, uiv } from "../../lib/taalpakket";

const TWEE: SamenSpelId[] = ["zee", "hokjes"]; // Vier in het Nest en Drie op een Tak tegen de computer: eigen tegel (uit de kast)

const EMOJI = ["🐶", "🐱", "🦊", "🐸", "🐵", "🦄", "🐙", "🐢", "🐳", "🦋", "🍓", "🚀",
  "🐼", "🐨", "🦁", "🐯", "🐷", "🐮", "🐔", "🐧", "🦉", "🐝", "🐞", "🦀",
  "🍎", "🍌", "🍉", "🍒", "🥕", "🌽", "🍕", "🧁", "⚽", "🚗", "🌈", "⭐"];

// Paartjes zoeken: hoe ouder, hoe meer paren. Het kind kan zelf een ander aantal kiezen (tot 36).
const MEMORY_PAIRS: Record<string, number> = { "3-5": 4, "6-7": 6, "8-9": 8, "10-12": 10 };
const PAIR_CHOICES = [3, 4, 6, 8, 10, 12, 18, 24, 36];
const pairsKey = (id?: string) => `nm.memory.paren.${id ?? "?"}`;

function Paartjes({ start, memberId, onSluit }: { start: number; memberId?: string; onSluit: () => void }) {
  const [pairs, setPairs] = useState(() => {
    const saved = Number(localStorage.getItem(pairsKey(memberId)));
    return PAIR_CHOICES.includes(saved) ? saved : start;
  });
  const [cards, setCards] = useState<string[]>([]);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const reset = () => {
    const pick = [...EMOJI].sort(() => Math.random() - 0.5).slice(0, pairs);
    setCards([...pick, ...pick].sort(() => Math.random() - 0.5));
    setOpen([]); setFound(new Set()); setMoves(0);
  };
  useEffect(reset, [pairs]); // eslint-disable-line react-hooks/exhaustive-deps
  function choose(n: number) {
    localStorage.setItem(pairsKey(memberId), String(n));
    setPairs(n);
  }
  function flip(i: number) {
    if (open.length === 2 || open.includes(i) || found.has(cards[i])) return;
    const next = [...open, i];
    setOpen(next);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      setTimeout(() => {
        if (cards[next[0]] === cards[next[1]]) setFound((f) => new Set(f).add(cards[next[0]]));
        setOpen([]);
      }, 800);
    }
  }
  const done = found.size === pairs && cards.length > 0;
  return (
    <div>
      <SpelKop id="paartjes" titel={ui("ui.lib.games.paartjes_zoeken")} />
      <div className="row memory-keuze" role="group" aria-label={ui("ui.kind.games.hoeveel_paren")}>
        <span className="muted">{ui("ui.kind.games.paren")}</span>
        {PAIR_CHOICES.map((n) => (
          <button key={n} className={`chip ${n === pairs ? "on" : ""}`} aria-pressed={n === pairs} onClick={() => choose(n)}>{n}</button>
        ))}
      </div>
      <SpelUitleg voorlezen={() => speak(ui("ui.kind.games.zoek_de_paren"), huidigeLeesTaal())}>{ui("ui.kind.games.zoek_de_paren")} {ui("ui.kind.games.beurten")} <b>{moves}</b></SpelUitleg>
      <div className={`memory ${pairs > 18 ? "veel heel-veel" : pairs > 8 ? "veel" : ""}`}>
        {cards.map((c, i) => {
          const show = open.includes(i) || found.has(c);
          return <button key={i} className={found.has(c) ? "open gevonden" : show ? "open" : ""} onClick={() => flip(i)} aria-label={show ? c : ui("ui.kind.games.kaart")}>{show ? c : ""}</button>;
        })}
      </div>
      {done && <SpelKlaar titel={ui("ui.kind.games.super_alles_gevonden")} geluid knoppen={<>
        <button className="opnieuw" onClick={reset}>{ui("ui.kind.games.nog_een_keer")}</button>
        <button className="secondary" onClick={onSluit}>{ui("ui.kind.games.sluiten")}</button>
      </>}><span>{uiv("ui.kind.games.in_n_beurten", { n: moves })}</span></SpelKlaar>}
    </div>
  );
}

// "{naam} wil {spel} met je spelen!" met de naam vetgedrukt, waar die ook in de zin staat.
function Uitnodiging({ naam, spel }: { naam: string; spel: string }) {
  const [voor, na = ""] = uiv("ui.kind.games.naam_wil_spel_met_je_spelen", { spel }).split("{naam}");
  return <>{voor}<b>{naam}</b>{na}</>;
}

// Oudere kinderen beginnen bij ballonnen prikken een paar levels verder.
const BAND_OFFSET: Record<string, number> = { "3-5": 0, "6-7": 1, "8-9": 2, "10-12": 3 };

export default function Games() {
  const { member, family, preview } = useSession();
  const [params] = useSearchParams();
  const [game, kiesSpel] = useState<SpelId | null>(() => (params.get("spel") === "samen" ? "samen" : null));
  // Een ouder die zelf speelt kiest na het openen van een spel eerst met één tik het niveau.
  const zelf = isSelfPlay();
  const [niveauGekozen, setNiveauGekozen] = useState(false);
  // Bij openen of sluiten van een spel bovenaan beginnen: anders blijft de pagina staan waar de tegel stond
  // (onderaan de lijst) en valt op de tablet de kop met de uitleg buiten beeld.
  const setGame = (g: SpelId | null) => { setNiveauGekozen(false); kiesSpel(g); window.scrollTo(0, 0); };
  const kiezen = zelf && game !== null && !niveauGekozen;
  const [samenStart, setSamenStart] = useState<SamenSpelId | undefined>();
  const online = useOnline();
  // Uitnodigingen en "jouw beurt" van online spellen (bolletje op de tegel en een melding bovenaan).
  const { partijen } = useSamenPartijen(member?.role === "child" && !preview ? member.id : undefined, online && game === null);
  const uitnodiging = (partijen ?? []).find((p) => p.status === "uitnodiging" && p.ik === 1);
  // Spellen voor 2 tot 4 spelers (Viertal): uitnodigingen voor de wachtruimte.
  const { kamers } = useViertalKamers(member?.role === "child" && !preview ? member.id : undefined, online && game === null);
  const viertalUitnodiging = (kamers ?? []).find((k) => k.mijn_status === "uitgenodigd" && k.status === "wachten");
  const [viertalOnline, setViertalOnline] = useState(false);
  const wacht = wachtOpMij(partijen) + (kamers ?? []).filter((k) => k.mijn_status === "uitgenodigd" && k.status === "wachten").length;
  // Alleen de spellen die bij de leeftijdsgroep passen (of die een ouder voor dit kind heeft aangezet).
  // Gratis speelvriend-gezin: alleen Samen spelen en de spellen voor twee; de andere spellen zijn te zien maar op slot.
  const gratis = family?.soort === "speelvriend";
  const magGratis = ["samen", ...TWEE] as SpelId[];
  const zichtbaar = zelf ? SPELLEN.map((sp) => sp.id) : gratis ? [...new Set([...magGratis, ...zichtbareSpellen(member, memberAgeLevel(member))])] : zichtbareSpellen(member, memberAgeLevel(member));
  const [slotWat, setSlotWat] = useState<string | null>(null);
  // Online of offline spelen. De keuze wordt onthouden; zonder internet altijd offline.
  const [soortKeuze, setSoortKeuze] = useState<"online" | "offline">(() =>
    localStorage.getItem("nm.spelletjes.soort") === "online" ? "online" : "offline");
  const kiesSoort = (k: "online" | "offline") => { setSoortKeuze(k); try { localStorage.setItem("nm.spelletjes.soort", k); } catch { /* vol */ } };
  const soort = online ? soortKeuze : "offline";
  const toonOnline = soort === "online" && zichtbaar.includes("samen");
  // Niveau binnen de leeftijdsgroep (1-5) per spel, uit learn_levels (subject "spel-...").
  const [brushLevel, saveBrushLevel] = useGameLevel(member?.id, "spel-poetsen");
  const remaining = usePlaytimeMeter(member?.id, "games", game !== null && !kiezen, { wat: game });
  return (
    <div className="wrap">
      <div className="row spel-balk" style={{ justifyContent: "space-between", margin: ".5rem 0 1rem" }}>
        {game ? <button className="nest-terug" style={{ border: 0 }} onClick={() => setGame(null)}>{ui("ui.kind.games.andere_spelletjes")}</button> : <Link className="nest-terug" to="/kind">{ui("ui.kind.games.terug")}</Link>}
        {/* Op het overzicht staat de speeltijdklok ook, zodat het kind ziet hoeveel tijd er nog is (zonder af te tellen). */}
        {!game && remaining != null && !zelf && <span className="clock">⏰ {fmtMin(remaining)}</span>}
        {game && !kiezen && <div className="row" style={{ gap: ".5rem", alignItems: "center" }}>
          {/* Laat zien voor welke leeftijd dit spel staat. Een ouder die zelf speelt kan hier opnieuw kiezen. */}
          {zelf
            ? <button className="spel-niveau" onClick={() => setNiveauGekozen(false)}>{bandInfo(memberAgeLevel(member)).emoji} {bandInfo(memberAgeLevel(member)).label}</button>
            : <span className="spel-niveau">{bandInfo(memberAgeLevel(member)).emoji} {bandInfo(memberAgeLevel(member)).label}</span>}
          <span className="clock">⏰ {fmtMin(remaining)}</span>
        </div>}
      </div>
      {!game && <>
        <Welkom maatje="teo" tekst={ui("ui.kind.games.waar_heb_je_zin_in")} sub={ui("ui.kind.games.spelletjes_kosten_speeltijd")} rechts={<VakIcoon naam="spelletjes" size={64} />} />
        {uitnodiging && zichtbaar.includes("samen") && <button className="card sm-melding" onClick={() => setGame("samen")}>
          🎉 <Uitnodiging naam={tegenNaam(uitnodiging, homeLang(member, family))} spel={SAMEN_INFO[uitnodiging.spel].naam} />
        </button>}
        {viertalUitnodiging && zichtbaar.includes("samen") && <button className="card sm-melding" onClick={() => { setViertalOnline(true); setGame(VIERTAL_TEGEL[viertalUitnodiging.spel] as SpelId); }}>
          🎉 <Uitnodiging naam={gastheerNaam(viertalUitnodiging, homeLang(member, family))} spel={VIERTAL_NAAM[viertalUitnodiging.spel]?.() ?? ""} />
        </button>}
        {/* Eerst kiezen: online (met een vriendje of broertje/zusje, elk op een eigen tablet) of offline (alles wat zonder
            internet werkt, ook de spellen voor twee tegen Nesto of samen op één tablet). Zonder internet is online grijs,
            zodat een kind in de auto meteen ziet dat het naar offline moet. Nesto en Lina helpen bij de spelletjes. */}
        {zichtbaar.includes("samen") && <div className="spel-keuze" role="tablist">
          <button role="tab" aria-selected={soort === "online"} disabled={!online}
            className={`spel-keuze-knop ${soort === "online" ? "on" : ""}`} onClick={() => kiesSoort("online")}>
            <Figuurtje naam="nesto" size={48} taal={huidigeLeesTaal()} />
            <span>🌐 {ui("ui.kind.games.online")}<small>{online ? ui("ui.kind.games.speel_online_uitleg") : ui("ui.kind.games.geen_internet_kies_offline")}</small></span>
            {!!wacht && online && <span className="tile-bolletje">{wacht}</span>}
          </button>
          <button role="tab" aria-selected={soort === "offline"}
            className={`spel-keuze-knop ${soort === "offline" ? "on" : ""}`} onClick={() => kiesSoort("offline")}>
            <Figuurtje naam="lina" size={48} taal={huidigeLeesTaal()} />
            <span>📴 {ui("ui.kind.games.offline")}<small>{ui("ui.kind.games.offline_uitleg")}</small></span>
          </button>
        </div>}
        {toonOnline ? <div className="vaktegels">
          <VakTegel nr={0} {...vakStijl("samen")} titel={ui("ui.kind.games.mijn_online_spellen")} bolletje={wacht}
            onClick={() => { setSamenStart(undefined); setGame("samen"); telSpelStart(member?.id, "samen"); }} />
          {onlineVoor(memberAgeLevel(member)).map((s, n) => (
            <VakTegel key={s} nr={n + 1} {...vakStijl(s)} titel={SAMEN_INFO[s].naam}
              onClick={() => { setSamenStart(s); setGame("samen"); telSpelStart(member?.id, "samen"); }} />
          ))}
          {/* Met z'n drieën of vieren: één wachtruimte, wie er niet is wordt aangevuld door Nesto, Lina en Kiko. */}
          <VakTegel nr={onlineVoor(memberAgeLevel(member)).length + 1} {...vakStijl("eierpad")} titel={ui("ui.lib.games.eierpad")}
            onClick={() => { setViertalOnline(true); setGame("eierpad"); telSpelStart(member?.id, "eierpad"); }} />
          <VakTegel nr={onlineVoor(memberAgeLevel(member)).length + 3} {...vakStijl("cijferstenen")} titel={ui("ui.lib.games.cijferstenen")}
            onClick={() => { setViertalOnline(true); setGame("cijferstenen"); telSpelStart(member?.id, "cijferstenen"); }} />
          <VakTegel nr={onlineVoor(memberAgeLevel(member)).length + 2} {...vakStijl("kleurenstapel")} titel={ui("ui.lib.games.kleurenstapel")}
            onClick={() => { setViertalOnline(true); setGame("kleurenstapel"); telSpelStart(member?.id, "kleurenstapel"); }} />
        </div> : <div className="vaktegels">
          {SPELLEN.filter((sp) => zichtbaar.includes(sp.id) && sp.id !== "samen")
            .sort((a, b) => (gratis ? Number(!magGratis.includes(a.id)) - Number(!magGratis.includes(b.id)) : 0)).map((sp, n) => (
            <VakTegel key={sp.id} nr={n} {...vakStijl(sp.id)} titel={sp.naam} onClick={() => { setViertalOnline(false); setGame(sp.id); telSpelStart(member?.id, sp.id); }}
              slot={gratis && !magGratis.includes(sp.id) ? () => setSlotWat(sp.naam) : undefined} />
          ))}
        </div>}
        {slotWat && <SlotMelding wat={slotWat} onSluit={() => setSlotWat(null)} />}
      </>}
      {kiezen && <NiveauKiezer onGekozen={() => setNiveauGekozen(true)} />}
      {/* Op de tablet past het spel altijd in één scherm (zie SpelPassend). */}
      {!kiezen && game && <SpelPassend key={game} uit={game === "pixels" || game === "wolkenwereld"}>
      {game === "paartjes" && <Paartjes start={MEMORY_PAIRS[memberAgeLevel(member)] ?? 6} memberId={member?.id} onSluit={() => setGame(null)} />}
      {game === "ballonnen" && <Ballonnen memberId={member?.id} startOffset={BAND_OFFSET[memberAgeLevel(member)] ?? 0} />}
      {game === "poetsen" && <Brush lang={homeLang(member, family)} band={memberAgeLevel(member)} startLevel={brushLevel} onRound={saveBrushLevel} />}
      {game === "vlieguit" && <VliegUit standaardLeeftijd={memberAgeLevel(member)} onSluit={() => setGame(null)} />}
      {game === "kiezels" && <Kiezels standaardLeeftijd={memberAgeLevel(member)} onSluit={() => setGame(null)} />}
      {game === "puzzels" && <Puzzels memberId={member?.id} lang={homeLang(member, family)} band={memberAgeLevel(member)} />}
      {isKastSpel(game) && <KastSpel key={game} id={game} memberId={member?.id} lang={homeLang(member, family)} band={memberAgeLevel(member)} onSluit={() => setGame(null)} />}
      {game === "pixels" && <Pixels memberId={member?.id} band={memberAgeLevel(member)} lang={homeLang(member, family)} />}
      {game === "salto" && <HupPakkie memberId={member?.id} band={memberAgeLevel(member)} lang={homeLang(member, family)} onSluit={() => setGame(null)} />}
      {game === "oogst" && <Oogstmeester memberId={member?.id} band={memberAgeLevel(member)} lang={homeLang(member, family)} onSluit={() => setGame(null)} />}
      {game === "landjepik" && <Landjepik memberId={member?.id} band={memberAgeLevel(member)} lang={homeLang(member, family)} onSluit={() => setGame(null)} />}
      {game === "wolkenwereld" && <Wolkenwereld memberId={member?.id} familyId={family?.id} band={memberAgeLevel(member)} lang={homeLang(member, family)} onSluit={() => setGame(null)} />}
      {game === "feest" && <Feestspel memberId={member?.id} band={memberAgeLevel(member)} />}
      {game === "kleurenstapel" && (viertalOnline && member?.role === "child" && !preview
        ? <ViertalOnline memberId={member?.id} band={memberAgeLevel(member)} taal={homeLang(member, family)} spel="kaart" onSluit={() => setGame(null)} />
        : <Kleurenstapel memberId={member?.id} band={memberAgeLevel(member)} naam={member?.display_name ?? undefined}
          onOnline={online && member?.role === "child" && !preview && zichtbaar.includes("samen") ? () => setViertalOnline(true) : undefined} />)}
      {game === "eierpad" && (viertalOnline && member?.role === "child" && !preview
        ? <ViertalOnline memberId={member?.id} band={memberAgeLevel(member)} taal={homeLang(member, family)} spel="pad" onSluit={() => setGame(null)} />
        : <Eierpad memberId={member?.id} band={memberAgeLevel(member)} naam={member?.display_name ?? undefined}
          onOnline={online && member?.role === "child" && !preview && zichtbaar.includes("samen") ? () => setViertalOnline(true) : undefined} />)}
      {game === "cijferstenen" && (viertalOnline && member?.role === "child" && !preview
        ? <ViertalOnline memberId={member?.id} band={memberAgeLevel(member)} taal={homeLang(member, family)} spel="tegel" onSluit={() => setGame(null)} />
        : <Cijferstenen memberId={member?.id} band={memberAgeLevel(member)} naam={member?.display_name ?? undefined}
          onOnline={online && member?.role === "child" && !preview && zichtbaar.includes("samen") ? () => setViertalOnline(true) : undefined} />)}
      {game === "samen" && <SamenSpelen memberId={member?.id} band={memberAgeLevel(member)} taal={homeLang(member, family)}
        preview={preview || member?.role !== "child"} startSpel={samenStart} onSluit={() => { setGame(null); setSamenStart(undefined); }} />}
      {game && (TWEE as string[]).includes(game) && <LokaalSpel key={game} spel={game as SamenSpelId} band={memberAgeLevel(member)} memberId={member?.id}
        onSluit={() => setGame(null)} onOnline={() => { setSamenStart(game as SamenSpelId); kiesSpel("samen"); }} />}
      </SpelPassend>}
      {game && remaining === 0 && <TimeUp memberId={member?.id} />}
    </div>
  );
}
