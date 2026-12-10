import { useEffect, useMemo } from "react";
import { juich } from "../lib/stem";
import "./huisstijl.css";

const KLEUREN = ["#3d8fd1", "#efc56b", "#3aa66a", "#c8643b", "#eba07a", "#ffffff"];

// Confetti in de logokleuren, één keer vallend, met een feestgeluid en een juichzin van Nesto.
// Zit stil als het toestel minder beweging vraagt.
export function Confetti({ aantal = 40 }: { aantal?: number }) {
  const stukjes = useMemo(() => Array.from({ length: aantal }, (_, i) => ({
    left: Math.random() * 100, delay: Math.random() * 0.8, kleur: KLEUREN[i % KLEUREN.length], draai: Math.random() * 360,
  })), [aantal]);
  useEffect(() => { juich(); }, []);
  return <div className="nest-confetti" aria-hidden="true">
    {stukjes.map((s, i) => <i key={i} style={{ left: `${s.left}%`, background: s.kleur, animationDelay: `${s.delay}s`, rotate: `${s.draai}deg` }} />)}
  </div>;
}

export function SterrenRij({ aantal, van }: { aantal: number; van: number }) {
  return <div className="nest-sterrenrij" aria-label={`${aantal} van ${van} goed`}>
    {Array.from({ length: van }, (_, i) => <svg key={i} viewBox="0 0 24 24" className={i < aantal ? "aan" : ""}
      style={{ animationDelay: `${i * 90 + 300}ms` }}><path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z" /></svg>)}
  </div>;
}
