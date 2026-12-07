import { useCallback, useEffect, useRef, useState } from "react";
import { useGameLevel } from "../../../lib/gameLevel";

// Ballonnen prikken, ook voor kleuters (geen tekst nodig):
// elk level heeft een doel (10, 15 of 20 ballonnen), te zien als rij ballonnetjes bovenin.
// Doel gehaald = feestje, en met ▶️ door naar het volgende level: de ballonnen gaan sneller.
// Het bereikte level wordt onthouden (learn_levels, "spel-ballonnen").

const goalFor = (lvl: number) => (lvl <= 2 ? 10 : lvl <= 4 ? 15 : 20);
const riseMs = (lvl: number) => Math.max(2200, 6500 - (lvl - 1) * 700);
const spawnMs = (lvl: number) => Math.max(420, 1000 - (lvl - 1) * 90);
const HUES = [0, 40, 120, 200, 280, 320];

let audio: AudioContext | null = null;
function toon(freq: number, ms: number, delay = 0, type: OscillatorType = "triangle") {
  try {
    audio ??= new AudioContext();
    const t = audio.currentTime + delay / 1000;
    const o = audio.createOscillator(); const g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + ms / 1000);
  } catch { /* geen geluid mogelijk */ }
}
const plop = () => { toon(660, 90, 0, "square"); toon(990, 80, 40); };
const feest = () => [523, 659, 784, 1047].forEach((f, i) => toon(f, 220, i * 140));

interface Ballon { id: number; x: number; hue: number; born: number; popped?: number }

export default function Ballonnen({ memberId, startOffset = 0 }: { memberId?: string; startOffset?: number }) {
  const [savedLevel, save] = useGameLevel(memberId, "spel-ballonnen");
  const [level, setLevel] = useState<number | null>(null);
  const [balloons, setBalloons] = useState<Ballon[]>([]);
  const [popped, setPopped] = useState(0);
  const [done, setDone] = useState(false);
  const nextId = useRef(0);

  // Begin op het onthouden level (oudere kinderen een stapje verder).
  useEffect(() => { if (level === null) setLevel(Math.max(1, savedLevel + startOffset)); }, [savedLevel, startOffset, level]);

  const lvl = level ?? 1;
  const goal = goalFor(lvl);

  useEffect(() => {
    if (level === null || done) return;
    const t = setInterval(() => {
      const now = Date.now();
      setBalloons((b) => [
        ...b.filter((x) => (x.popped ? now - x.popped < 350 : now - x.born < riseMs(lvl))),
        { id: nextId.current++, x: 4 + Math.random() * 84, hue: HUES[Math.floor(Math.random() * HUES.length)], born: now },
      ]);
    }, spawnMs(lvl));
    return () => clearInterval(t);
  }, [level, lvl, done]);

  const prik = useCallback((b: Ballon) => {
    if (b.popped || done) return;
    plop();
    setBalloons((x) => x.map((y) => (y.id === b.id ? { ...y, popped: Date.now() } : y)));
    setPopped((p) => {
      const n = p + 1;
      if (n >= goal) { setDone(true); feest(); if (lvl < 5) save("up"); }
      return n;
    });
  }, [done, goal, lvl, save]);

  function volgende() {
    setLevel(lvl + 1); setPopped(0); setBalloons([]); setDone(false);
  }

  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: ".4rem" }}>
        <span aria-label={`Level ${lvl}`} style={{ fontSize: "1.3rem" }}>{"⭐".repeat(Math.min(lvl, 10))}</span>
        <span aria-label={`${popped} van ${goal}`} style={{ display: "flex", flexWrap: "wrap", gap: 2, fontSize: "1.1rem" }}>
          {Array.from({ length: goal }, (_, i) => <span key={i} style={{ opacity: i < popped ? 1 : 0.2 }}>🎈</span>)}
        </span>
      </div>
      <div style={{ position: "relative", height: 440, background: "linear-gradient(#bfe3ff, #eef8ff)", borderRadius: 16, overflow: "hidden", touchAction: "manipulation" }}>
        <style>{`@keyframes ballon-op { from { transform: translateY(0) } to { transform: translateY(-540px) } }
          @keyframes ballon-feest { 0% { transform: scale(.3) } 60% { transform: scale(1.2) } 100% { transform: scale(1) } }`}</style>
        {balloons.map((b) => (
          <button key={b.id} onPointerDown={() => prik(b)} aria-label="Ballon"
            style={{ position: "absolute", left: `${b.x}%`, bottom: -70, fontSize: "3.2rem", background: "none", padding: 0, border: 0,
              filter: `hue-rotate(${b.hue}deg)`, animation: `ballon-op ${riseMs(lvl)}ms linear forwards`,
              animationPlayState: b.popped ? "paused" : "running" }}>{b.popped ? "💥" : "🎈"}</button>
        ))}
        {done && (
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            background: "rgba(255,255,255,.75)", gap: "1rem" }}>
            <div style={{ fontSize: "5rem", animation: "ballon-feest .6s ease-out" }}>🎉</div>
            <div style={{ fontSize: "2rem" }}>{"⭐".repeat(Math.min(lvl, 10))}</div>
            <button className="opnieuw" onClick={volgende} aria-label="Volgend level" style={{ fontSize: "2.5rem", padding: ".4rem 1.6rem", borderRadius: 999 }}>▶️</button>
          </div>
        )}
      </div>
    </div>
  );
}
