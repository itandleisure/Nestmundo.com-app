import { geluid as geluidskaart } from "../../../../lib/geluid";
import { vertaald, ui } from "../../../../lib/taalpakket";
import { useEffect, useRef, type ReactNode } from "react";
import { SpelKlaar, SpelKop } from "../../../../huisstijl/Spel";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { speak } from "../../../../lib/words";
import { tx, type Tekst } from "../puzzels/Kader";
import "./actie.css";

// Gedeelde bouwstenen voor de actiespellen (Hup Pakkie!, Oogstmeester, Landjepik).
// Alles wordt met code getekend op een canvas: geen plaatjes of bibliotheken, dus klein en zonder internet speelbaar.

export { tx, type Tekst };
export type Taal = "nl" | "en" | "es";
export const taalVan = (lang: string): Taal => (lang === "es" || lang === "en" ? lang : "nl");

// Oudere kinderen (8-12) krijgen een stoerder, donker ontwerp.
export const isStoer = (band: AgeLevel) => band === "8-9" || band === "10-12";

// Kleuters en beginnende lezers: korte zinnetjes worden voorgelezen.
export function zeg(taal: Taal, t: Tekst, band: AgeLevel) {
  if (band === "3-5" || band === "6-7") speak(tx(taal, t), taal);
}

let audio: AudioContext | null = null;
export function toon(freq: number, ms: number, delay = 0, type: OscillatorType = "triangle", vol = 0.18) {
  try {
    audio = geluidskaart();
    const t = audio.currentTime + delay / 1000;
    const o = audio.createOscillator(); const g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + ms / 1000);
  } catch { /* geen geluid mogelijk */ }
}
export const geluid = {
  hup: () => { toon(420, 120, 0, "square", 0.1); toon(640, 120, 60, "square", 0.08); },
  plof: () => toon(180, 140, 0, "sine", 0.25),
  ping: () => { toon(880, 90); toon(1320, 120, 50); },
  oei: () => { toon(330, 180, 0, "sawtooth", 0.08); toon(220, 260, 140, "sawtooth", 0.08); },
  kassa: () => { toon(1046, 80); toon(1318, 80, 70); toon(1568, 160, 140); },
  feest: () => [523, 659, 784, 1047].forEach((f, i) => toon(f, 220, i * 140)),
  tik: () => toon(1200, 30, 0, "square", 0.05),
};

export type Stap = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => void;
export type Wijzer = (x: number, y: number, w: number, h: number) => void;

// Een canvas dat zich aanpast aan de breedte, scherp tekent op tablets en elke frame stap() aanroept.
export function SpelDoek(props: { stap: Stap; onDown?: Wijzer; onMove?: Wijzer; onUp?: Wijzer; label: string; className?: string; stijl?: React.CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cb = useRef(props);
  cb.current = props;
  const maat = useRef({ w: 0, h: 0 });
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    let raf = 0;
    let last = performance.now();
    const pas = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      maat.current = { w: r.width, h: r.height };
      c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    pas();
    const ro = new ResizeObserver(pas);
    ro.observe(c);
    const lus = (t: number) => {
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
      last = t;
      cb.current.stap(ctx, maat.current.w, maat.current.h, dt);
      raf = requestAnimationFrame(lus);
    };
    raf = requestAnimationFrame(lus);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  const pos = (e: React.PointerEvent, f?: Wijzer) => {
    if (!f) return;
    const r = ref.current!.getBoundingClientRect();
    // Omrekenen naar de maat waarin getekend wordt: die kan verschillen als het spel kleiner is gezet (SpelPassend, CSS zoom).
    const { w, h } = maat.current.w ? maat.current : { w: r.width, h: r.height };
    f((e.clientX - r.left) * (w / r.width), (e.clientY - r.top) * (h / r.height), w, h);
  };
  return (
    <canvas
      ref={ref}
      className={`ac-doek ${props.className ?? ""}`}
      style={props.stijl}
      role="img"
      aria-label={props.label}
      onPointerDown={(e) => { ref.current!.setPointerCapture(e.pointerId); e.preventDefault(); pos(e, props.onDown); }}
      onPointerMove={(e) => pos(e, props.onMove)}
      onPointerUp={(e) => pos(e, props.onUp)}
      onPointerCancel={(e) => pos(e, props.onUp)}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}

// Toetsen (voor wie met een toetsenbord speelt). Alleen zolang het spel open is.
export function useToetsen(neer: (k: string) => void, op?: (k: string) => void) {
  const cb = useRef({ neer, op });
  cb.current = { neer, op };
  useEffect(() => {
    const d = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
      if (!e.repeat) cb.current.neer(e.key);
    };
    const u = (e: KeyboardEvent) => cb.current.op?.(e.key);
    window.addEventListener("keydown", d);
    window.addEventListener("keyup", u);
    return () => { window.removeEventListener("keydown", d); window.removeEventListener("keyup", u); };
  }, []);
}

const START: Tekst = vertaald("spel.basis.start");
const ZO: Tekst = vertaald("spel.basis.zo-speel-je");

// Startscherm: titel, uitleg (kleuters: plaatjes en voorlezen), grote startknop.
export function StartScherm(props: {
  titel: string; icoon: string; vak: string; band: AgeLevel; taal: Taal; niveau: number; stoer: boolean;
  regels: string[]; plaatjes: string[]; voorlezen: Tekst; onStart: () => void; extra?: ReactNode;
}) {
  const kleuter = props.band === "3-5";
  useEffect(() => { zeg(props.taal, props.voorlezen, props.band); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`ac-start ${props.stoer ? "ac-stoer" : ""}`}>
      <SpelKop id={props.vak} titel={props.titel} niveau={props.niveau} />
      {kleuter ? (
        <button className="ac-plaatjes" onClick={() => speak(tx(props.taal, props.voorlezen), props.taal)} aria-label={ui("ui.kind.games.actie.basis.voorlezen")}>
          {props.plaatjes.map((p, i) => <span key={i}>{p}</span>)}
          <small>🔊</small>
        </button>
      ) : (
        <div className="card ac-regels">
          <strong>{tx(props.taal, ZO)}</strong>
          <ul>{props.regels.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
      )}
      {props.extra}
      <button className="terra ac-groot" onClick={props.onStart}>{tx(props.taal, START)}</button>
    </div>
  );
}

const NOG: Tekst = vertaald("spel.basis.nog-een-keer");
const DICHT: Tekst = vertaald("spel.basis.sluiten");

export function EindScherm(props: { gewonnen: boolean; titel: string; tekst?: string; extra?: ReactNode; taal: Taal; onNog: () => void; onSluit: () => void }) {
  return (
    <div className="overlay">
      <SpelKlaar titel={props.titel} rustig={!props.gewonnen} knoppen={<>
        <button className="opnieuw" onClick={props.onNog}>{tx(props.taal, NOG)}</button>
        <button className="secondary" onClick={props.onSluit}>{tx(props.taal, DICHT)}</button>
      </>}>{props.tekst && <span>{props.tekst}</span>}{props.extra}</SpelKlaar>
    </div>
  );
}

// Handige tekenhulpjes
export function rondRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}
export const willekeurig = (a: number, b: number) => a + Math.random() * (b - a);
