import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Vogelzang: vier vogeltjes zingen een liedje, steeds één toon langer. Zing het na door op de vogels te tikken.
// Kleuters mogen het altijd opnieuw horen; oudere kinderen hebben een paar kansen.

const VOGELS = [
  { kleur: "#3d8fd1", donker: "#2f74ad", toon: 392 }, { kleur: "#efc56b", donker: "#d9a441", toon: 523 },
  { kleur: "#3aa66a", donker: "#2b8253", toon: 659 }, { kleur: "#c8643b", donker: "#a54f2c", toon: 784 },
];
let ctx: AudioContext | null = null;
function fluit(f: number, ms: number) {
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.06, t + ms / 2000);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + ms / 1000);
  } catch { /* geen geluid */ }
}
function cfg(band: string, l: number) {
  const g = GROEP[band as keyof typeof GROEP] ?? 1;
  return { doel: [3, 4, 6, 8][g] + l - 1 + (g === 3 ? Math.floor(l / 2) : 0), kansen: [99, 3, 2, 1][g], ms: Math.max(280, 650 - g * 70 - l * 25) };
}

function Vogel({ kleur, donker, zingt }: { kleur: string; donker: string; zingt: boolean }) {
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    <ellipse cx="48" cy="58" rx="32" ry="30" fill={kleur} />
    <ellipse cx="40" cy="66" rx="16" ry="12" fill="#fff" opacity=".3" />
    <path d="M70 56c12-4 20 4 18 14-10 2-16-2-18-14z" fill={donker} />
    <circle cx="58" cy="44" r="8" fill="#fff" /><circle cx="60" cy="44" r="4" fill="#163a5b" />
    {zingt ? <path d="M74 44l20-8-6 10 6 10z" fill="#eba07a" /> : <path d="M74 42l16 6-16 6z" fill="#eba07a" />}
    {zingt && <path d="M88 22c4 2 4 6 0 8M94 16c7 4 7 12 0 16" stroke={donker} strokeWidth="3.5" strokeLinecap="round" fill="none" />}
  </svg>;
}

export default function Vogelzang({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const ronde = useRonde(startLevel, (l) => cfg(band, l), onRound);
  const c = ronde.p;
  const [reeks, setReeks] = useState<number[]>([]);
  const [stap, setStap] = useState(0);
  const [zingt, setZingt] = useState<number | null>(null);
  const [luisteren, setLuisteren] = useState(true);
  const [fouten, setFouten] = useState(0);
  const [eind, setEind] = useState<"win" | "op" | null>(null);
  const timers = useRef<number[]>([]);
  const stil = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  function speelVoor(r: number[]) {
    stil(); setLuisteren(true); setStap(0);
    r.forEach((v, i) => {
      timers.current.push(window.setTimeout(() => { setZingt(v); fluit(VOGELS[v].toon, c.ms * .8); }, 700 + i * c.ms * 1.3));
      timers.current.push(window.setTimeout(() => setZingt(null), 700 + i * c.ms * 1.3 + c.ms * .8));
    });
    timers.current.push(window.setTimeout(() => setLuisteren(false), 700 + r.length * c.ms * 1.3));
  }
  useEffect(() => {
    const r = [Math.floor(Math.random() * 4)];
    setReeks(r); setFouten(0); setEind(null); speelVoor(r);
    return stil;
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function tik(v: number) {
    if (luisteren || eind) return;
    ronde.begin();
    fluit(VOGELS[v].toon, 300); setZingt(v); timers.current.push(window.setTimeout(() => setZingt(null), 250));
    if (reeks[stap] !== v) {
      const f = fouten + 1; setFouten(f);
      if (f >= c.kansen) { setEind("op"); ronde.klaar(reeks.length - 1 >= c.doel * .6 ? "same" : "down"); return; }
      speelVoor(reeks); return;
    }
    if (stap + 1 < reeks.length) { setStap(stap + 1); return; }
    if (reeks.length >= c.doel) { setEind("win"); ronde.klaar(fouten === 0 ? "up" : "same"); return; }
    const r = [...reeks, Math.floor(Math.random() * 4)]; setReeks(r); setLuisteren(true);
    timers.current.push(window.setTimeout(() => speelVoor(r), 500));
  }
  return (
    <Kader lang={lang} id="vogelzang" titel={tx(lang, { nl: "Vogelzang", en: "Birdsong", es: "Canto de pájaros" })} lvl={ronde.lvl}
      uitleg={tx(lang, { nl: "Luister en kijk welke vogels zingen. Tik ze daarna in dezelfde volgorde na. Elke keer komt er een toon bij!", en: "Listen and watch which birds sing. Then tap them in the same order. Each time a note is added!", es: "Escucha qué pájaros cantan. Luego tócalos en el mismo orden. ¡Cada vez hay una nota más!" })}
      voorlezen={leest(band)} klaar={eind !== null} result={ronde.result} onNieuw={ronde.nieuw} rustig={eind === "op"}
      klaarTitel={eind === "win" ? tx(lang, { nl: `Prachtig! Je zong ${c.doel} tonen na.`, en: `Beautiful! You sang ${c.doel} notes.`, es: `¡Precioso! Cantaste ${c.doel} notas.` }) : tx(lang, { nl: `Je kwam tot ${reeks.length - 1} tonen. Nog een keer?`, en: `You reached ${reeks.length - 1} notes. Again?`, es: `Llegaste a ${reeks.length - 1} notas. ¿Otra vez?` })}>
      <div className="vz-status">
        <span className={`vz-oor ${luisteren ? "aan" : ""}`}>{luisteren ? tx(lang, { nl: "👂 Luister…", en: "👂 Listen…", es: "👂 Escucha…" }) : tx(lang, { nl: "👆 Jouw beurt!", en: "👆 Your turn!", es: "👆 ¡Tu turno!" })}</span>
        <span className="kw-teller">{Array.from({ length: c.doel }, (_, i) => <i key={i} className={i < reeks.length - (luisteren ? 1 : 0) ? "aan" : ""} />)}</span>
      </div>
      <div className="ks-bord vz-tak">
        {VOGELS.map((v, i) => (
          <button key={i} className={`vz-vogel ${zingt === i ? "zingt" : ""}`} style={{ ["--kl" as string]: v.kleur, ["--kd" as string]: v.donker }}
            onClick={() => tik(i)} aria-label={`vogel ${i + 1}`}><Vogel {...v} zingt={zingt === i} /></button>
        ))}
      </div>
    </Kader>
  );
}
