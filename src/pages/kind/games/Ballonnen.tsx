import { geluid } from "../../../lib/geluid";
import { useCallback, useEffect, useRef, useState } from "react";
import { useGameLevel } from "../../../lib/gameLevel";
import { SpelKlaar, SpelKop } from "../../../huisstijl/Spel";
import { ui, uiv } from "../../../lib/taalpakket";

// Ballonnen prikken, ook voor kleuters (geen tekst nodig):
// elk level heeft een doel (10, 15 of 20 ballonnen), te zien als rij ballonnetjes bovenin.
// Doel gehaald = feestje, en met ▶️ door naar het volgende level: de ballonnen gaan sneller.
// Het bereikte level wordt onthouden (learn_levels, "spel-ballonnen").

const goalFor = (lvl: number) => (lvl <= 2 ? 10 : lvl <= 4 ? 15 : 20);
const riseMs = (lvl: number) => Math.max(2200, 6500 - (lvl - 1) * 700);
const spawnMs = (lvl: number) => Math.max(420, 1000 - (lvl - 1) * 90);
// Ballonkleuren uit het logo (lijf, schaduw).
const KLEUREN = [["#3d8fd1", "#2f74ad"], ["#c8643b", "#a54f2c"], ["#efc56b", "#d9a441"], ["#3aa66a", "#2b8253"], ["#eba07a", "#d07a50"], ["#1f4e79", "#163a5b"]];
const HUES = KLEUREN.map((_, i) => i);

export function BallonTekening({ kleur, klein }: { kleur: number; klein?: boolean }) {
  const [a, b] = KLEUREN[kleur % KLEUREN.length];
  return <svg viewBox="0 0 64 104" aria-hidden="true">
    <g className={klein ? undefined : "bl-wiebel"}>
      {!klein && <path d="M32 70c-4 8 4 14 0 22s4 10 0 12" stroke="#1f4e7980" strokeWidth="2" fill="none" strokeLinecap="round" />}
      <path d="M32 4C15 4 4 18 4 34c0 18 16 32 28 36 12-4 28-18 28-36C60 18 49 4 32 4z" fill={a} />
      <path d="M48 16c6 6 8 14 6 22-4 14-14 24-22 28 10-8 18-18 18-32 0-6-1-12-2-18z" fill={b} opacity=".55" />
      <path d="M18 18c-4 4-6 10-6 14" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".8" />
      <path d="M27 70h10l-5 6z" fill={b} />
    </g>
  </svg>;
}
function Plop({ kleur }: { kleur: number }) {
  const [a] = KLEUREN[kleur % KLEUREN.length];
  return <svg viewBox="0 0 64 64" className="bl-plop" aria-hidden="true">
    {Array.from({ length: 8 }, (_, i) => <rect key={i} x="29" y="2" width="6" height="16" rx="3" fill={a} transform={`rotate(${i * 45} 32 32)`} />)}
    <circle cx="32" cy="32" r="6" fill="#efc56b" />
  </svg>;
}

let audio: AudioContext | null = null;
function toon(freq: number, ms: number, delay = 0, type: OscillatorType = "triangle") {
  try {
    audio = geluid();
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
      <SpelKop id="ballonnen" titel={ui("ui.kind.games.ballonnen.ballonnen_prikken")} niveau={Math.min(lvl, 5)} rechts={
        <span className="bl-teller" aria-label={uiv("ui.algemeen.a_van_b", { a: popped, b: goal })}>
          {Array.from({ length: goal }, (_, i) => <span key={i} style={{ opacity: i < popped ? 1 : 0.25, width: 18 }}><BallonTekening kleur={i} klein /></span>)}
        </span>} />
      <div className="bl-lucht">
        <svg className="nk-wolk w1" viewBox="0 0 80 32"><path d="M10 30a10 10 0 0 1 4-19 14 14 0 0 1 26-6 12 12 0 0 1 22 6 10 10 0 0 1 8 19z" /></svg>
        <svg className="nk-wolk w2" viewBox="0 0 80 32"><path d="M10 30a10 10 0 0 1 4-19 14 14 0 0 1 26-6 12 12 0 0 1 22 6 10 10 0 0 1 8 19z" /></svg>
        <svg className="nk-heuvel" viewBox="0 0 400 60" preserveAspectRatio="none">
          <path d="M0 40C80 10 160 10 240 30S360 50 400 28V60H0z" className="h1" />
          <path d="M0 50C100 30 200 44 300 40S380 34 400 44V60H0z" className="h2" />
        </svg>
        {balloons.map((b) => (
          <button key={b.id} className="bl-ballon" onPointerDown={() => prik(b)} aria-label={ui("ui.kind.games.ballonnen.ballon")}
            style={{ left: `${b.x}%`, animation: `bl-op ${riseMs(lvl)}ms linear forwards`, animationPlayState: b.popped ? "paused" : "running" }}>
            {b.popped ? <Plop kleur={b.hue} /> : <BallonTekening kleur={b.hue} />}
          </button>
        ))}
        {done && (
          <div className="bl-feest">
            <SpelKlaar titel={ui("ui.kind.games.ballonnen.alle_ballonnen_geprikt")} compact sterren={{ aantal: Math.min(lvl, 5), van: 5 }}
              knoppen={<button className="opnieuw" onClick={volgende} aria-label={ui("ui.kind.games.ballonnen.volgend_level")}>{ui("ui.kind.games.ballonnen.volgende")}</button>} />
          </div>
        )}
      </div>
    </div>
  );
}
