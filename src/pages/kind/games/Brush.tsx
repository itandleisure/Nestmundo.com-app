import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { speak } from "../../../lib/words";
import type { AgeLevel } from "../../../lib/ageLevel";
import { MAX_LEVEL } from "../../../lib/ageBands";
import "./brush.css";

// Tanden poetsen: het kind veegt met de vinger (of muis) over het gebit tot alle aanslag weg is.
// Alles wordt hier getekend (SVG) en geluid wordt met Web Audio gemaakt, dus het spel heeft
// geen internet nodig en laadt niets van buiten.

const SKIN = ["#f6d3b3", "#e9b48c", "#c98e62", "#8d5a3b", "#f1c7a0"];
const HAIR = ["#3b2a1e", "#6b4423", "#d9a441", "#1d1d1d", "#a0522d"];
const DIRT = ["#c9b458", "#b5a642", "#a3ae4c", "#d4bf6a"];

const TEXT: Record<string, { start: string; done: string; hint: string; again: string; doneTitle: string; harder: string }> = {
  nl: { start: "Poets alle tanden schoon!", done: "Wauw! Wat een schone tanden!", hint: "Veeg met je vinger over de tanden",
    again: "Nog een keer", doneTitle: "Schone tanden!", harder: "Volgende keer iets moeilijker!" },
  en: { start: "Brush all the teeth clean!", done: "Wow! Such clean teeth!", hint: "Rub the teeth with your finger",
    again: "Play again", doneTitle: "Clean teeth!", harder: "Next time a bit harder!" },
  es: { start: "¡Cepilla todos los dientes!", done: "¡Guau! ¡Qué dientes tan limpios!", hint: "Frota los dientes con el dedo",
    again: "Otra vez", doneTitle: "¡Dientes limpios!", harder: "¡La próxima vez, un poco más difícil!" },
};

interface Tooth { id: number; x: number; y: number; w: number; h: number; upper: boolean; clean: boolean }
interface Spot { tooth: number; x: number; y: number; r: number; dirt: number; max: number; color: string; bug: boolean }
interface Foam { id: number; x: number; y: number; r: number }

// Per leeftijdsgroep (zie docs/leeftijdsgroepen.md): hoeveel vuil, hoeveel beestjes, hoe groot de borstel,
// hoeveel poetsen nodig is, of je tegen de klok speelt en of de aanslag terugkomt als je te lang wacht.
// Binnen de groep maakt het niveau (1-5) het steeds iets moeilijker.
interface Cfg { spots: [number, number]; bugs: number; brush: number; rub: number; timer: number | null; regrow: number }
const BANDS: Record<AgeLevel, Cfg> = {
  "3-5": { spots: [1, 2], bugs: 1, brush: 34, rub: 80, timer: null, regrow: 0 },
  "6-7": { spots: [2, 3], bugs: 3, brush: 26, rub: 120, timer: null, regrow: 0 },
  "8-9": { spots: [2, 3], bugs: 4, brush: 22, rub: 170, timer: 55, regrow: 0.01 },
  "10-12": { spots: [3, 4], bugs: 6, brush: 18, rub: 240, timer: 45, regrow: 0.03 },
};

export function brushConfig(band: AgeLevel, level: number): Cfg {
  const b = BANDS[band] ?? BANDS["6-7"];
  const l = Math.min(Math.max(level, 1), MAX_LEVEL) - 1;
  return {
    spots: b.spots,
    bugs: Math.min(b.bugs + Math.floor(l / 2), 8),
    brush: b.brush - l,
    rub: Math.round(b.rub * (1 + 0.12 * l)),
    timer: b.timer == null ? null : b.timer - 3 * l,
    regrow: b.regrow,
  };
}

function makeLevel(cfg: Cfg) {
  const teeth: Tooth[] = [];
  const spots: Spot[] = [];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6; i++) {
      const cx = 200 + (i - 2.5) * 34;
      const curve = 0.0012 * (cx - 200) ** 2;
      const upper = row === 0;
      const t: Tooth = { id: teeth.length, x: cx - 15.5, y: upper ? 222 + curve : 300 - curve, w: 31, h: upper ? 50 : 46, upper, clean: false };
      teeth.push(t);
      const n = cfg.spots[0] + Math.floor(Math.random() * (cfg.spots[1] - cfg.spots[0] + 1));
      for (let k = 0; k < n; k++) {
        spots.push({ tooth: t.id, x: t.x + 7 + Math.random() * (t.w - 14), y: t.y + 9 + Math.random() * (t.h - 18),
          r: 7 + Math.random() * 5, dirt: 1, max: 1, color: DIRT[Math.floor(Math.random() * DIRT.length)], bug: false });
      }
    }
  }
  // Een paar vieze beestjes: die moet je wat langer wegpoetsen.
  const bugTeeth = [...teeth].sort(() => Math.random() - 0.5).slice(0, cfg.bugs);
  for (const t of bugTeeth) {
    spots.push({ tooth: t.id, x: t.x + t.w / 2, y: t.y + t.h / 2, r: 11, dirt: 1.6, max: 1.6, color: "#7fae3e", bug: true });
  }
  return {
    teeth, spots,
    skin: SKIN[Math.floor(Math.random() * SKIN.length)],
    hair: HAIR[Math.floor(Math.random() * HAIR.length)],
    style: Math.floor(Math.random() * 3),
  };
}

// Klein geluidje zonder geluidsbestanden.
function useSounds() {
  const ctx = useRef<AudioContext | null>(null);
  const unlock = useCallback(() => {
    if (ctx.current) return;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) ctx.current = new AC();
  }, []);
  const tone = useCallback((freq: number, at = 0, dur = 0.18, vol = 0.12) => {
    const c = ctx.current;
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.value = freq;
    const t0 = c.currentTime + at;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }, []);
  const ting = useCallback(() => { tone(1318, 0, 0.25); tone(1760, 0.08, 0.3, 0.08); }, [tone]);
  const fanfare = useCallback(() => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.35, 0.14)); }, [tone]);
  return { unlock, ting, fanfare };
}

function Hair({ style, color }: { style: number; color: string }) {
  if (style === 1) {
    // krullen
    return <g fill={color}>
      {[60, 95, 130, 165, 200, 235, 270, 305, 340].map((x, i) => (
        <circle key={x} cx={x} cy={i % 2 ? 62 : 82 + Math.abs(x - 200) * 0.35} r={38} />
      ))}
    </g>;
  }
  return <g fill={color}>
    <path d="M36 200 Q30 40 200 38 Q370 40 364 200 Q340 108 200 100 Q60 108 36 200Z" />
    {style === 2 && <>
      <circle cx={28} cy={150} r={36} /><circle cx={372} cy={150} r={36} />
      <circle cx={52} cy={140} r={9} fill="#e8505b" /><circle cx={348} cy={140} r={9} fill="#e8505b" />
    </>}
  </g>;
}

// band = leeftijdsgroep van het kind, startLevel = niveau binnen de groep (1-5).
// onRound meldt na elke ronde of het niveau omhoog, gelijk of omlaag moet.
export default function Brush({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (result: "up" | "same" | "down") => void;
}) {
  const t = TEXT[lang] ?? TEXT.nl;
  const [lvl, setLvl] = useState(startLevel);
  const played = useRef(false);
  // Het opgeslagen niveau komt even later binnen; daarna houdt het spel het zelf bij.
  useEffect(() => {
    if (played.current || startedAtRef.current || startLevel === lvl) return;
    setLvl(startLevel);
    setLevel(makeLevel(brushConfig(band, startLevel)));
  }, [startLevel]); // eslint-disable-line react-hooks/exhaustive-deps
  const cfg = useMemo(() => brushConfig(band, lvl), [band, lvl]);
  const [level, setLevel] = useState(() => makeLevel(cfg));
  const [result, setResult] = useState<"up" | "same" | "down" | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [, force] = useState(0);
  const [done, setDone] = useState(false);
  const [started, setStarted] = useState(false);
  const [brushAt, setBrushAt] = useState<{ x: number; y: number } | null>(null);
  const [sparkles, setSparkles] = useState<{ id: number; x: number; y: number }[]>([]);
  const foam = useRef<Foam[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const down = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const travel = useRef(0);
  const ids = useRef(0);
  const frame = useRef(0);
  const finishing = useRef(false);
  const startedAtRef = useRef<number | null>(null);
  const sounds = useSounds();

  const total = useMemo(() => level.spots.reduce((s, p) => s + p.max, 0), [level]);
  const left = level.spots.reduce((s, p) => s + p.dirt, 0);
  const progress = done ? 1 : 1 - left / total;

  useEffect(() => { speak(t.start, lang); }, [level, t.start, lang]);

  const redraw = useCallback(() => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => { frame.current = 0; force((n) => n + 1); });
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function toSvg(e: { clientX: number; clientY: number }) {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }

  function rub(p: { x: number; y: number }) {
    const prev = last.current;
    last.current = p;
    if (!prev) return;
    const d = Math.min(Math.hypot(p.x - prev.x, p.y - prev.y), 40);
    if (d < 0.5) return;
    let touched = false;
    for (const s of level.spots) {
      if (s.dirt <= 0) continue;
      if (Math.hypot(p.x - s.x, p.y - s.y) < s.r + cfg.brush) {
        s.dirt = Math.max(0, s.dirt - d / cfg.rub);
        if (s.dirt < 0.04) s.dirt = 0;
        touched = true;
      }
    }
    // schuim als je in de mond poetst
    travel.current += d;
    if (p.x > 90 && p.x < 310 && p.y > 215 && p.y < 365 && travel.current > 14) {
      travel.current = 0;
      const id = ids.current++;
      foam.current.push({ id, x: p.x + (Math.random() - 0.5) * 20, y: p.y + (Math.random() - 0.5) * 20, r: 4 + Math.random() * 6 });
      if (foam.current.length > 40) foam.current.shift();
    }
    if (touched) {
      for (const tooth of level.teeth) {
        if (tooth.clean) continue;
        if (level.spots.every((s) => s.tooth !== tooth.id || s.dirt === 0)) {
          tooth.clean = true;
          sounds.ting();
          const id = ids.current++;
          setSparkles((sp) => [...sp, { id, x: tooth.x + tooth.w / 2, y: tooth.y + tooth.h / 2 }]);
          setTimeout(() => setSparkles((sp) => sp.filter((x) => x.id !== id)), 900);
        }
      }
      if (level.teeth.every((x) => x.clean) && !finishing.current) {
        finishing.current = true;
        down.current = false;
        setTimeout(() => {
          const secs = startedAtRef.current ? (Date.now() - startedAtRef.current) / 1000 : 0;
          const target = cfg.timer ?? 40 + 8 * (lvl - 1);
          const res = secs <= target ? "up" : secs > target * 2 ? "down" : "same";
          setResult(res);
          played.current = true;
          onRound?.(res);
          setDone(true);
          sounds.fanfare();
          speak(t.done, lang);
        }, 500);
      }
    }
    redraw();
  }

  // Gemeenschappelijk voor muis, pen en vinger.
  function start(e: { clientX: number; clientY: number }) {
    if (done) return;
    sounds.unlock();
    down.current = true;
    setStarted(true);
    setStartedAt((v) => v ?? Date.now());
    if (!startedAtRef.current) startedAtRef.current = Date.now();
    const p = toSvg(e);
    last.current = p;
    setBrushAt(p);
  }
  function move(e: { clientX: number; clientY: number }, show: boolean) {
    if (done) return;
    const p = toSvg(e);
    if (!p) return;
    if (show || down.current) setBrushAt(p);
    if (down.current) rub(p);
  }
  function end() {
    down.current = false;
    last.current = null;
  }

  // Muis en pen via pointer events. Vingers gaan via touch events (hieronder): Safari op iPhone/iPad
  // breekt pointer events op een SVG anders af om te scrollen, waardoor de borstel na een tikje stopt.
  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "touch") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start(e);
  };
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "touch") return;
    move(e, e.pointerType === "mouse");
  };
  const onUp = (e: React.PointerEvent) => { if (e.pointerType !== "touch") end(); };
  const onLeave = (e: React.PointerEvent) => { if (e.pointerType === "mouse") { setBrushAt(null); end(); } };

  const touch = useRef({ start, move, end });
  touch.current = { start, move, end };
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const opts = { passive: false } as AddEventListenerOptions;
    const ts = (e: TouchEvent) => { e.preventDefault(); touch.current.start(e.touches[0]); };
    const tm = (e: TouchEvent) => { e.preventDefault(); touch.current.move(e.touches[0], true); };
    const te = (e: TouchEvent) => { if (e.touches.length === 0) touch.current.end(); };
    el.addEventListener("touchstart", ts, opts);
    el.addEventListener("touchmove", tm, opts);
    el.addEventListener("touchend", te);
    el.addEventListener("touchcancel", te);
    return () => {
      el.removeEventListener("touchstart", ts);
      el.removeEventListener("touchmove", tm);
      el.removeEventListener("touchend", te);
      el.removeEventListener("touchcancel", te);
    };
  }, []);

  // klok en terugkomende aanslag (vanaf 8 jaar)
  useEffect(() => {
    if (!startedAt || done) return;
    const iv = setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt) / 1000));
      if (cfg.regrow > 0) {
        for (const s of level.spots) {
          if (s.dirt > 0 && !level.teeth[s.tooth].clean) s.dirt = Math.min(s.max, s.dirt + cfg.regrow);
        }
        redraw();
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [startedAt, done, cfg.regrow, level, redraw]);

  const stars = cfg.timer == null ? 3 : seconds <= cfg.timer ? 3 : seconds <= cfg.timer * 1.5 ? 2 : 1;

  function again() {
    const next = result === "up" ? Math.min(lvl + 1, MAX_LEVEL) : result === "down" ? Math.max(lvl - 1, 1) : lvl;
    setLvl(next);
    setResult(null);
    startedAtRef.current = null;
    setStartedAt(null);
    setSeconds(0);
    foam.current = [];
    finishing.current = false;
    setDone(false);
    setStarted(false);
    setBrushAt(null);
    setLevel(makeLevel(brushConfig(band, next)));
  }

  const toothFill = (tooth: Tooth) => {
    const own = level.spots.filter((s) => s.tooth === tooth.id);
    const dirty = own.reduce((a, s) => a + s.dirt, 0) / own.reduce((a, s) => a + s.max, 0);
    // van gelig naar wit
    const mix = (a: number, b: number) => Math.round(a + (b - a) * (1 - dirty));
    return `rgb(${mix(236, 255)},${mix(222, 255)},${mix(170, 255)})`;
  };

  const happy = done || progress > 0.7;

  return (
    <div className="brush-game">
      <div className="row brush-top">
        <span className="brush-level" aria-label={`Niveau ${lvl} van ${MAX_LEVEL}`}>
          {"⭐".repeat(lvl)}<span style={{ opacity: .25 }}>{"⭐".repeat(MAX_LEVEL - lvl)}</span>
        </span>
        {cfg.timer != null && <span className="clock">⏱️ {seconds}s</span>}
      </div>
      <div className="brush-bar" aria-label={`${Math.round(progress * 100)}% schoon`}>
        <span style={{ width: `${progress * 100}%` }} />
        <b>🦷</b>
      </div>
      <div className="brush-stage" ref={stage}>
        <svg ref={svg} viewBox="0 0 400 440" className={done ? "" : "brushing"}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={onLeave}
          role="img" aria-label={done ? t.doneTitle : t.hint}>
          <defs>
            <clipPath id="brush-mouth"><rect x="90" y="215" width="220" height="150" rx="62" /></clipPath>
            <radialGradient id="brush-cheek"><stop offset="0" stopColor="#ff8a8a" stopOpacity=".55" /><stop offset="1" stopColor="#ff8a8a" stopOpacity="0" /></radialGradient>
          </defs>

          {/* hoofd */}
          {level.style === 1 && <Hair style={1} color={level.hair} />}
          <circle cx="34" cy="235" r="28" fill={level.skin} />
          <circle cx="366" cy="235" r="28" fill={level.skin} />
          <circle cx="200" cy="225" r="172" fill={level.skin} />
          {level.style !== 1 && <Hair style={level.style} color={level.hair} />}

          {/* ogen */}
          {happy ? (
            <g stroke="#2b2b3a" strokeWidth="9" strokeLinecap="round" fill="none">
              <path d="M112 168 Q140 136 168 168" /><path d="M232 168 Q260 136 288 168" />
            </g>
          ) : (
            <g>
              <ellipse cx="140" cy="160" rx="26" ry="30" fill="#fff" />
              <ellipse cx="260" cy="160" rx="26" ry="30" fill="#fff" />
              <circle cx="143" cy="166" r="14" fill="#2b2b3a" /><circle cx="257" cy="166" r="14" fill="#2b2b3a" />
              <circle cx="148" cy="160" r="5" fill="#fff" /><circle cx="262" cy="160" r="5" fill="#fff" />
              <g stroke="#2b2b3a" strokeWidth="6" strokeLinecap="round">
                <path d="M114 118 L162 110" /><path d="M238 110 L286 118" />
              </g>
            </g>
          )}
          <ellipse cx="200" cy="205" rx="14" ry="10" fill="#000" opacity=".08" />
          <circle cx="92" cy="240" r="38" fill="url(#brush-cheek)" opacity={happy ? 1 : 0.4} />
          <circle cx="308" cy="240" r="38" fill="url(#brush-cheek)" opacity={happy ? 1 : 0.4} />

          {done ? (
            /* grote lach met glimmende tanden */
            <g className="brush-smile">
              <path d="M100 250 Q200 400 300 250 Z" fill="#7a2230" />
              <path d="M104 252 L296 252 Q290 272 280 284 L120 284 Q110 272 104 252Z" fill="#fff" />
              <ellipse cx="200" cy="335" rx="50" ry="18" fill="#e0717e" />
              <text x="300" y="250" fontSize="34" className="brush-twinkle">✨</text>
              <text x="70" y="290" fontSize="26" className="brush-twinkle late">✨</text>
            </g>
          ) : (
            <g>
              <rect x="90" y="215" width="220" height="150" rx="62" fill="#5e1824" />
              <g clipPath="url(#brush-mouth)">
                <rect x="80" y="205" width="240" height="30" fill="#e0717e" />
                <rect x="80" y="345" width="240" height="30" fill="#e0717e" />
                <ellipse cx="200" cy="318" rx="58" ry="26" fill="#d65c6b" />
                {level.teeth.map((tooth) => (
                  <rect key={tooth.id} x={tooth.x} y={tooth.y} width={tooth.w} height={tooth.h} rx="9"
                    fill={toothFill(tooth)} stroke="#e7dccb" strokeWidth="1.5" />
                ))}
                {level.spots.map((s, i) => s.dirt > 0 && (s.bug ? (
                  <g key={i} transform={`translate(${s.x} ${s.y}) scale(${0.45 + 0.55 * (s.dirt / s.max)})`} opacity={Math.min(1, s.dirt / s.max + 0.2)}>
                    <circle r="11" fill={s.color} />
                    <circle cx="-4" cy="-3" r="3.2" fill="#fff" /><circle cx="4" cy="-3" r="3.2" fill="#fff" />
                    <circle cx="-4" cy="-2.5" r="1.6" fill="#222" /><circle cx="4" cy="-2.5" r="1.6" fill="#222" />
                    <path d="M-4 4 Q0 7 4 4" stroke="#355" strokeWidth="1.5" fill="none" />
                  </g>
                ) : (
                  <circle key={i} cx={s.x} cy={s.y} r={s.r * (0.5 + 0.5 * s.dirt)} fill={s.color} opacity={0.25 + 0.65 * s.dirt} />
                )))}
                {foam.current.map((f) => <circle key={f.id} className="brush-foam" cx={f.x} cy={f.y} r={f.r} />)}
              </g>
            </g>
          )}

          {sparkles.map((s) => <text key={s.id} x={s.x} y={s.y} className="brush-sparkle" textAnchor="middle">✨</text>)}

          {/* aanwijzing: een vinger die heen en weer veegt tot het kind begint */}
          {!started && !done && <text x="200" y="330" fontSize="46" textAnchor="middle" className="brush-hint">👆</text>}

          {/* de tandenborstel volgt je vinger */}
          {brushAt && !done && (
            <g transform={`translate(${brushAt.x} ${brushAt.y}) rotate(-25)`} pointerEvents="none">
              <rect x="10" y="-7" width="120" height="14" rx="7" fill="#3a8fd6" />
              <rect x="-24" y="-11" width="40" height="22" rx="6" fill="#3a8fd6" />
              <g fill="#fff" stroke="#cfe6f7" strokeWidth="1">
                {[-20, -12, -4, 4].map((x) => <rect key={x} x={x} y="-26" width="6" height="16" rx="2" />)}
              </g>
            </g>
          )}
        </svg>
        {done && <div className="brush-confetti" aria-hidden>
          {Array.from({ length: 36 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 37) % 100}%`, background: ["#c8643b", "#1f4e79", "#0a7a55", "#f2c14e", "#e8505b"][i % 5],
              animationDelay: `${(i % 9) * 0.12}s`, animationDuration: `${1.8 + (i % 5) * 0.3}s` }} />
          ))}
        </div>}
      </div>
      {done ? (
        <div className="ok brush-done">
          <span className="big-emoji">{"⭐".repeat(stars)}</span> <b>{t.doneTitle}</b>
          {cfg.timer != null && <span>⏱️ {seconds}s</span>}
          {result === "up" && lvl < MAX_LEVEL && <span>⬆️ {t.harder}</span>}
          <button className="opnieuw" onClick={() => again()}>🪥 {t.again}</button>
        </div>
      ) : (
        <p className="muted" style={{ textAlign: "center" }}>{t.hint}</p>
      )}
    </div>
  );
}
