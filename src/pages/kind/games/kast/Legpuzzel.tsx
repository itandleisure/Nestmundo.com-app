import { vertaald } from "../../../../lib/taalpakket";
import { useEffect, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";
import { Plaatje as SchuifPlaatje } from "./Schuifplaatje";
import { schudden, toon } from "./reeks";

// Legpuzzel: leg de stukjes op de goede plek. Tik (of sleep) een stukje en tik dan op een vak.
// Kleuters: 4 tot 9 grote stukjes met het plaatje er vaag onder. 8-9 jaar: tot 25 stukjes zonder hulp onder het bord.
// 10-12 jaar: tot 36 stukjes, en vanaf niveau 3 liggen de stukjes ook nog gedraaid (tik op het pijltje om te draaien).

const AANTAL = 6;
function Plaatje({ soort }: { soort: number }) {
  if (soort < 3) return <SchuifPlaatje soort={soort} />;
  if (soort === 3) return <g>
    <defs><linearGradient id="lp-zee" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a9d0f0" /><stop offset="1" stopColor="#1f4e79" /></linearGradient></defs>
    <rect width="300" height="300" fill="url(#lp-zee)" />
    <path d="M0 270q40-20 80 0t80 0 80 0 60-6v36H0z" fill="#e9d9b3" />
    {[20, 60, 250, 280].map((x, i) => <path key={i} d={`M${x} 290q-12-40 4-70t-6-70`} stroke="#3aa66a" strokeWidth="8" fill="none" strokeLinecap="round" />)}
    <g transform="translate(90 110)"><path d="M0 30c30-40 90-40 110 0-20 40-80 40-110 0z" fill="#c8643b" /><path d="M110 30l30-24v48z" fill="#a54f2c" /><circle cx="30" cy="22" r="7" fill="#fff" /><circle cx="28" cy="22" r="3.5" fill="#163a5b" /><path d="M55 8q8 22 0 44" stroke="#efc56b" strokeWidth="6" fill="none" /></g>
    <g transform="translate(180 200) scale(.6)"><path d="M0 30c30-40 90-40 110 0-20 40-80 40-110 0z" fill="#efc56b" /><path d="M110 30l30-24v48z" fill="#d9a441" /><circle cx="30" cy="22" r="7" fill="#fff" /><circle cx="28" cy="22" r="3.5" fill="#163a5b" /></g>
    {[[60, 60, 8], [72, 36, 5], [230, 90, 9], [240, 60, 5], [150, 40, 6]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="none" stroke="#fff" strokeWidth="3" opacity=".8" />)}
    <path d="M120 270l12-26 12 26 26 4-20 16 6 26" fill="#eba07a" />
  </g>;
  if (soort === 4) return <g>
    <defs><linearGradient id="lp-bos" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f8d6c2" /><stop offset=".6" stopColor="#eba07a" /><stop offset="1" stopColor="#c8643b" /></linearGradient></defs>
    <rect width="300" height="300" fill="url(#lp-bos)" />
    <circle cx="60" cy="70" r="26" fill="#efc56b" />
    {[[40, 1], [130, .8], [230, 1.1]].map(([x, s], i) => <g key={i} transform={`translate(${x} ${200 - 60 * s}) scale(${s})`}>
      <rect x="-8" y="40" width="16" height="70" fill="#7a4a2a" /><path d="M0-40l45 60H-45zM0-10l50 60H-50z" fill={i === 1 ? "#2b8253" : "#3aa66a"} /></g>)}
    <rect y="250" width="300" height="50" fill="#2b8253" />
    {[[90, 262], [180, 270], [260, 258]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><rect x="-5" y="0" width="10" height="18" fill="#f7f3ee" /><path d="M-18 2a18 14 0 0 1 36 0z" fill="#c8643b" /><circle cx="-6" cy="-4" r="3" fill="#fff" /><circle cx="6" cy="-6" r="2.5" fill="#fff" /></g>)}
    <g transform="translate(160 60)"><ellipse cx="0" cy="0" rx="20" ry="16" fill="#3d8fd1" /><circle cx="8" cy="-6" r="4" fill="#fff" /><path d="M18-2l12 4-12 4z" fill="#efc56b" /><path d="M-6-4q-14-14-26-4 10 12 26 4z" fill="#1f4e79" /></g>
  </g>;
  return <g>
    <defs><radialGradient id="lp-ruimte" cx=".3" cy=".3" r="1"><stop offset="0" stopColor="#3d8fd1" /><stop offset=".5" stopColor="#1f4e79" /><stop offset="1" stopColor="#0f2a44" /></radialGradient></defs>
    <rect width="300" height="300" fill="url(#lp-ruimte)" />
    {[[30, 30], [270, 40], [110, 20], [200, 140], [40, 200], [280, 260], [150, 270], [90, 120]].map(([x, y], i) => <path key={i} d={`M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z`} fill="#fff" />)}
    <circle cx="210" cy="210" r="50" fill="#c8643b" /><ellipse cx="210" cy="210" rx="80" ry="16" fill="none" stroke="#efc56b" strokeWidth="8" transform="rotate(-20 210 210)" />
    <circle cx="190" cy="196" r="10" fill="#a54f2c" /><circle cx="226" cy="226" r="7" fill="#a54f2c" />
    <g transform="translate(80 150) rotate(-35)"><path d="M0-60c22 20 22 60 14 90H-14C-22 0-22-40 0-60z" fill="#f7f3ee" /><circle cx="0" cy="-16" r="9" fill="#3d8fd1" stroke="#1f4e79" strokeWidth="3" />
      <path d="M-14 10l-14 24h14zM14 10l14 24H14z" fill="#c8643b" /><path d="M-8 32q8 30 16 0" fill="#efc56b" /></g>
  </g>;
}

function cfg(g: number, l: number) {
  const n = [[2, 2, 3, 3, 3], [3, 3, 4, 4, 4], [4, 4, 5, 5, 5], [5, 5, 6, 6, 6]][g][l - 1];
  const [kol, rij] = g === 0 && l === 2 ? [3, 2] : [n, n];
  return { kol, rij, hulp: g === 0 ? 0.45 : g === 1 && l <= 3 ? 0.3 : 0, draai: g === 3 && l >= 3, plaatje: Math.floor(Math.random() * AANTAL) };
}
interface Stuk { id: number; rot: number }

export default function Legpuzzel({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p, totaal = c.kol * c.rij;
  const [bak, setBak] = useState<Stuk[]>([]);
  const [gelegd, setGelegd] = useState<boolean[]>([]);
  const [gekozen, setGekozen] = useState<number | null>(null);
  const [fouten, setFouten] = useState(0);
  const [mis, setMis] = useState<number | null>(null);
  useEffect(() => {
    setBak(schudden(Array.from({ length: totaal }, (_, id) => ({ id, rot: c.draai ? [0, 90, 180, 270][Math.floor(Math.random() * 4)] : 0 }))));
    setGelegd(Array(totaal).fill(false)); setGekozen(null); setFouten(0);
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const af = gelegd.length > 0 && gelegd.every(Boolean);

  function leg(vak: number) {
    if (gekozen === null || gelegd[vak]) return;
    const st = bak.find((s) => s.id === gekozen); if (!st) return;
    ronde.begin();
    if (st.id !== vak || st.rot !== 0) {
      setFouten((f) => f + 1); setMis(vak); setTimeout(() => setMis(null), 350); toon(false); return;
    }
    const n = gelegd.map((x, i) => x || i === vak); setGelegd(n); setBak(bak.filter((s) => s.id !== st.id)); setGekozen(null); toon(true);
    if (n.every(Boolean)) ronde.klaar(fouten <= Math.floor(totaal / 6) ? "up" : fouten > totaal / 2 ? "down" : "same");
  }
  function draai(id: number) { setBak(bak.map((s) => (s.id === id ? { ...s, rot: (s.rot + 90) % 360 } : s))); }
  const w = 300 / c.kol, h = 300 / c.rij;
  const stukje = (id: number) => <svg viewBox={`${(id % c.kol) * w} ${Math.floor(id / c.kol) * h} ${w} ${h}`} preserveAspectRatio="none"><Plaatje soort={c.plaatje} /></svg>;
  return (
    <Kader lang={lang} id="legpuzzel" titel={tx(lang, vertaald("spel.legpuzzel.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(c.draai ? "spel.legpuzzel.uitleg-draai" : "spel.legpuzzel.uitleg"))} voorlezen={leest(band)}
      klaar={af} result={ronde.result} onNieuw={ronde.nieuw} klaarTitel={tx(lang, vertaald("spel.legpuzzel.klaar"))}>
      <div className="lg-spel">
      <div className="lg-rij">
        <div className="lg-bord" style={{ gridTemplateColumns: `repeat(${c.kol}, 1fr)`, gridTemplateRows: `repeat(${c.rij}, 1fr)` }}>
          {c.hulp > 0 && <svg className="lg-hulp" viewBox="0 0 300 300" preserveAspectRatio="none" style={{ opacity: c.hulp }}><Plaatje soort={c.plaatje} /></svg>}
          {Array.from({ length: totaal }, (_, i) => (
            <button key={i} data-vak={i} className={`lg-vak ${gelegd[i] ? "vol" : ""} ${mis === i ? "k2-schud" : ""} ${gekozen !== null && !gelegd[i] ? "wacht" : ""}`} onClick={() => leg(i)} aria-label={String(i + 1)}>
              {gelegd[i] && stukje(i)}
            </button>
          ))}
        </div>
        {g >= 2 && <div className="sch-voorbeeld lg-voorbeeld"><svg viewBox="0 0 300 300"><Plaatje soort={c.plaatje} /></svg></div>}
      </div>
      <div className="lg-bak">
        {bak.map((s) => (
          <div key={s.id} className={`lg-los ${gekozen === s.id ? "gekozen" : ""}`} style={{ aspectRatio: `${w} / ${h}` }}>
            <button className="lg-stuk" style={{ transform: `rotate(${s.rot}deg)` }} onClick={() => setGekozen(gekozen === s.id ? null : s.id)}
              onPointerUp={(e) => {
                const doel = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest("[data-vak]") as HTMLElement | null;
                if (doel && gekozen === s.id) leg(Number(doel.dataset.vak));
              }} aria-pressed={gekozen === s.id}>{stukje(s.id)}</button>
            {c.draai && <button className="lg-draai" onClick={() => { draai(s.id); setGekozen(s.id); }} aria-label="↻">↻</button>}
          </div>
        ))}
      </div>
      </div>
    </Kader>
  );
}
