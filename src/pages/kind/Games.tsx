import { homeLang } from "../../lib/lang";
import Ballonnen from "./games/Ballonnen";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSession } from "../../lib/session";
import { fmtMin, usePlaytimeMeter } from "../../lib/playtime";
import TimeUp from "../../components/TimeUp";
import Brush from "./games/Brush";
import VliegUit from "./games/vlieguit/VliegUit";
import Kiezels from "./games/kiezels/Kiezels";
import Puzzels from "./games/puzzels/Puzzels";
import Spellenkast from "./games/kast/Spellenkast";
import Pixels from "./games/pixels/Pixels";
import HupPakkie from "./games/actie/HupPakkie";
import Oogstmeester from "./games/actie/Oogstmeester";
import Landjepik from "./games/actie/Landjepik";
import { memberAgeLevel } from "../../lib/ageLevel";
import { telSpelStart, useGameLevel } from "../../lib/gameLevel";
import SlotMelding from "../../huisstijl/SlotMelding";
import { SPELLEN, zichtbareSpellen, type SpelId } from "../../lib/games";
import Welkom from "../../huisstijl/Welkom";
import VakTegel from "../../huisstijl/VakTegel";
import { VakIcoon } from "../../huisstijl/Iconen";
import { vakStijl } from "../../huisstijl/kleuren";
import { SpelKlaar, SpelKop, SpelUitleg } from "../../huisstijl/Spel";
import { speak } from "../../lib/words";
import { LokaalSpel, SamenSpelen } from "./games/samen/Samen";
import { SAMEN_INFO, tegenNaam, useSamenPartijen, wachtOpMij, type SamenSpelId } from "../../lib/samen";
import { useOnline } from "../../lib/online";

const TWEE: SamenSpelId[] = ["zee", "hokjes"]; // Vier in het Nest en Drie op een Tak tegen de computer: Spellenkast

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
      <SpelKop id="paartjes" titel="Paartjes zoeken" />
      <div className="row memory-keuze" role="group" aria-label="Hoeveel paren?">
        <span className="muted">Paren:</span>
        {PAIR_CHOICES.map((n) => (
          <button key={n} className={`chip ${n === pairs ? "on" : ""}`} aria-pressed={n === pairs} onClick={() => choose(n)}>{n}</button>
        ))}
      </div>
      <SpelUitleg voorlezen={() => speak("Zoek de paren!", "nl")}>Zoek de paren! Beurten: <b>{moves}</b></SpelUitleg>
      <div className={`memory ${pairs > 18 ? "veel heel-veel" : pairs > 8 ? "veel" : ""}`}>
        {cards.map((c, i) => {
          const show = open.includes(i) || found.has(c);
          return <button key={i} className={found.has(c) ? "open gevonden" : show ? "open" : ""} onClick={() => flip(i)} aria-label={show ? c : "kaart"}>{show ? c : ""}</button>;
        })}
      </div>
      {done && <SpelKlaar titel="Super! Alles gevonden!" geluid knoppen={<>
        <button className="opnieuw" onClick={reset}>Nog een keer</button>
        <button className="secondary" onClick={onSluit}>Sluiten</button>
      </>}><span>In {moves} beurten.</span></SpelKlaar>}
    </div>
  );
}

// Oudere kinderen beginnen bij ballonnen prikken een paar levels verder.
const BAND_OFFSET: Record<string, number> = { "3-5": 0, "6-7": 1, "8-9": 2, "10-12": 3 };

export default function Games() {
  const { member, family, preview } = useSession();
  const [params] = useSearchParams();
  const [game, setGame] = useState<SpelId | null>(() => (params.get("spel") === "samen" ? "samen" : null));
  const [samenStart, setSamenStart] = useState<SamenSpelId | undefined>();
  const online = useOnline();
  // Uitnodigingen en "jouw beurt" van online spellen (bolletje op de tegel en een melding bovenaan).
  const { partijen } = useSamenPartijen(member?.role === "child" && !preview ? member.id : undefined, online && game === null);
  const wacht = wachtOpMij(partijen);
  const uitnodiging = (partijen ?? []).find((p) => p.status === "uitnodiging" && p.ik === 1);
  // Alleen de spellen die bij de leeftijdsgroep passen (of die een ouder voor dit kind heeft aangezet).
  // Gratis speelvriend-gezin: alleen Samen spelen en de spellen voor twee; de andere spellen zijn te zien maar op slot.
  const gratis = family?.soort === "speelvriend";
  const magGratis = ["samen", ...TWEE] as SpelId[];
  const zichtbaar = gratis ? [...new Set([...magGratis, ...zichtbareSpellen(member, memberAgeLevel(member))])] : zichtbareSpellen(member, memberAgeLevel(member));
  const [slotWat, setSlotWat] = useState<string | null>(null);
  // Niveau binnen de leeftijdsgroep (1-5) per spel, uit learn_levels (subject "spel-...").
  const [brushLevel, saveBrushLevel] = useGameLevel(member?.id, "spel-poetsen");
  const remaining = usePlaytimeMeter(member?.id, "games", game !== null);
  return (
    <div className="wrap">
      <div className="row" style={{ justifyContent: "space-between", margin: ".5rem 0 1rem" }}>
        {game ? <button className="nest-terug" style={{ border: 0 }} onClick={() => setGame(null)}>← Andere spelletjes</button> : <Link className="nest-terug" to="/kind">← Terug</Link>}
        {game && <span className="clock">⏰ {fmtMin(remaining)}</span>}
      </div>
      {!game && <>
        <Welkom tekst="Waar heb je zin in?" sub="Spelletjes kosten speeltijd. Speel lekker!" rechts={<VakIcoon naam="spelletjes" size={64} />} />
        {uitnodiging && zichtbaar.includes("samen") && <button className="card sm-melding" onClick={() => setGame("samen")}>
          🎉 <b>{tegenNaam(uitnodiging, homeLang(member, family))}</b> wil {SAMEN_INFO[uitnodiging.spel].naam} met je spelen! Tik hier.
        </button>}
        <div className="vaktegels">
          {SPELLEN.filter((sp) => zichtbaar.includes(sp.id))
            .sort((a, b) => (gratis ? Number(!magGratis.includes(a.id)) - Number(!magGratis.includes(b.id)) : 0)).map((sp, n) => (
            <VakTegel key={sp.id} nr={n} {...vakStijl(sp.id)} titel={sp.naam} onClick={() => { setGame(sp.id); telSpelStart(member?.id, sp.id); }}
              bolletje={sp.id === "samen" ? wacht : undefined} slot={gratis && !magGratis.includes(sp.id) ? () => setSlotWat(sp.naam) : undefined} />
          ))}
        </div>
        {slotWat && <SlotMelding wat={slotWat} onSluit={() => setSlotWat(null)} />}
      </>}
      {game === "paartjes" && <Paartjes start={MEMORY_PAIRS[memberAgeLevel(member)] ?? 6} memberId={member?.id} onSluit={() => setGame(null)} />}
      {game === "ballonnen" && <Ballonnen memberId={member?.id} startOffset={BAND_OFFSET[memberAgeLevel(member)] ?? 0} />}
      {game === "poetsen" && <Brush lang={homeLang(member, family)} band={memberAgeLevel(member)} startLevel={brushLevel} onRound={saveBrushLevel} />}
      {game === "vlieguit" && <VliegUit standaardLeeftijd={memberAgeLevel(member)} onSluit={() => setGame(null)} />}
      {game === "kiezels" && <Kiezels standaardLeeftijd={memberAgeLevel(member)} onSluit={() => setGame(null)} />}
      {game === "puzzels" && <Puzzels memberId={member?.id} lang={homeLang(member, family)} band={memberAgeLevel(member)} />}
      {game === "kast" && <Spellenkast memberId={member?.id} lang={homeLang(member, family)} band={memberAgeLevel(member)} />}
      {game === "pixels" && <Pixels memberId={member?.id} band={memberAgeLevel(member)} lang={homeLang(member, family)} />}
      {game === "salto" && <HupPakkie memberId={member?.id} band={memberAgeLevel(member)} lang={homeLang(member, family)} onSluit={() => setGame(null)} />}
      {game === "oogst" && <Oogstmeester memberId={member?.id} band={memberAgeLevel(member)} lang={homeLang(member, family)} onSluit={() => setGame(null)} />}
      {game === "landjepik" && <Landjepik memberId={member?.id} band={memberAgeLevel(member)} lang={homeLang(member, family)} onSluit={() => setGame(null)} />}
      {game === "samen" && <SamenSpelen memberId={member?.id} band={memberAgeLevel(member)} taal={homeLang(member, family)}
        preview={preview || member?.role !== "child"} startSpel={samenStart} onSluit={() => { setGame(null); setSamenStart(undefined); }} />}
      {game && (TWEE as string[]).includes(game) && <LokaalSpel key={game} spel={game as SamenSpelId} band={memberAgeLevel(member)} memberId={member?.id}
        onSluit={() => setGame(null)} onOnline={() => { setSamenStart(game as SamenSpelId); setGame("samen"); }} />}
      {game && remaining === 0 && <TimeUp />}
    </div>
  );
}
