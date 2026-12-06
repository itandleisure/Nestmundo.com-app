import { homeLang } from "../../lib/lang";
import Ballonnen from "./games/Ballonnen";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../lib/session";
import { fmtMin, usePlaytimeMeter } from "../../lib/playtime";
import TimeUp from "../../components/TimeUp";
import Brush from "./games/Brush";
import VliegUit from "./games/vlieguit/VliegUit";
import Kiezels from "./games/kiezels/Kiezels";
import Puzzels from "./games/puzzels/Puzzels";
import { memberAgeLevel } from "../../lib/ageLevel";
import { useGameLevel } from "../../lib/gameLevel";

const EMOJI = ["🐶", "🐱", "🦊", "🐸", "🐵", "🦄", "🐙", "🐢", "🐳", "🦋", "🍓", "🚀"];

function Memory() {
  const [cards, setCards] = useState<string[]>([]);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const reset = () => {
    const pick = [...EMOJI].sort(() => Math.random() - 0.5).slice(0, 8);
    setCards([...pick, ...pick].sort(() => Math.random() - 0.5));
    setOpen([]); setFound(new Set()); setMoves(0);
  };
  useEffect(reset, []);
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
  const done = found.size === 8 && cards.length > 0;
  return (
    <div>
      <p>Zoek de paren! Beurten: {moves}</p>
      <div className="memory">
        {cards.map((c, i) => {
          const show = open.includes(i) || found.has(c);
          return <button key={i} className={show ? "open" : ""} onClick={() => flip(i)} aria-label={show ? c : "kaart"}>{show ? c : ""}</button>;
        })}
      </div>
      {done && <div className="ok" style={{ marginTop: "1rem" }}>Super! Alles gevonden in {moves} beurten. <button className="link" onClick={reset}>Nog een keer</button></div>}
    </div>
  );
}

// Oudere kinderen beginnen bij ballonnen prikken een paar levels verder.
const BAND_OFFSET: Record<string, number> = { "3-5": 0, "6-7": 1, "8-9": 2, "10-12": 3 };

export default function Games() {
  const { member, family } = useSession();
  const [game, setGame] = useState<"memory" | "ballonnen" | "poetsen" | "vlieguit" | "kiezels" | "puzzels" | null>(null);
  // Niveau binnen de leeftijdsgroep (1-5) per spel, uit learn_levels (subject "spel-...").
  const [brushLevel, saveBrushLevel] = useGameLevel(member?.id, "spel-poetsen");
  const remaining = usePlaytimeMeter(member?.id, "games", game !== null);
  return (
    <div className="wrap">
      <div className="row" style={{ justifyContent: "space-between", margin: ".5rem 0 1rem" }}>
        {game ? <button className="link" onClick={() => setGame(null)}>← Andere spelletjes</button> : <Link to="/kind">← Terug</Link>}
        {game && <span className="clock">⏰ {fmtMin(remaining)}</span>}
      </div>
      {!game && <>
        <h1>🎮 Spelletjes</h1>
        <div className="tiles">
          <button className="tile" onClick={() => setGame("memory")}><span className="big-emoji">🃏</span>Memory</button>
          <button className="tile" onClick={() => setGame("ballonnen")}><span className="big-emoji">🎈</span>Ballonnen prikken</button>
          <button className="tile" onClick={() => setGame("poetsen")}><span className="big-emoji">🪥</span>Tanden poetsen</button>
          <button className="tile" onClick={() => setGame("vlieguit")}><span className="big-emoji">🪺</span>Vlieg Uit!</button>
          <button className="tile" onClick={() => setGame("kiezels")}><span className="big-emoji">🪨</span>Kiezels</button>
          <button className="tile" onClick={() => setGame("puzzels")}><span className="big-emoji">🧩</span>Puzzels</button>
        </div>
        <p className="muted" style={{ marginTop: "1rem" }}>Spelletjes kosten speeltijd. Het racespel en meer spelletjes komen later.</p>
      </>}
      {game === "memory" && <Memory />}
      {game === "ballonnen" && <Ballonnen memberId={member?.id} startOffset={BAND_OFFSET[memberAgeLevel(member)] ?? 0} />}
      {game === "poetsen" && <Brush lang={homeLang(member, family)} band={memberAgeLevel(member)} startLevel={brushLevel} onRound={saveBrushLevel} />}
      {game === "vlieguit" && <VliegUit standaardLeeftijd={memberAgeLevel(member)} />}
      {game === "kiezels" && <Kiezels standaardLeeftijd={memberAgeLevel(member)} />}
      {game === "puzzels" && <Puzzels memberId={member?.id} lang={homeLang(member, family)} band={memberAgeLevel(member)} />}
      {game && remaining === 0 && <TimeUp />}
    </div>
  );
}
