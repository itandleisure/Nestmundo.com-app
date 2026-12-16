import Nesto from "./Nesto";
import Figuurtje from "./Figuurtje";
import type { Karakter } from "./karakters";
import { huidigeLeesTaal } from "../lib/taalpakket";
import "./huisstijl.css";

const STERREN = [[30, 12, 0], [44, 30, 1.2], [58, 10, .6], [70, 34, 2], [84, 50, .3], [92, 14, 1.6], [52, 46, 2.4]];

// Kop boven een kinderscherm: Nesto in zijn nest met een tekstballon, op een heuvel onder de lucht.
// Tik op Nesto om de tekst te laten voorlezen (handig voor kinderen die nog niet lezen).
// maatje: iemand uit de Nestmundo-familie die rechts op de heuvel staat (zie Maatje.tsx).
export default function Welkom({ tekst, sub, voorlezen, stemming = "zwaai", rechts, maatje }: {
  tekst: string; sub?: string; voorlezen?: () => void; stemming?: "zwaai" | "blij" | "rustig"; rechts?: React.ReactNode; maatje?: Karakter;
}) {
  return (
    <div className="nest-kop">
      <span className="nk-zon" /><span className="nk-maan" />
      {STERREN.map(([x, y, d], i) => <span key={i} className="nk-ster" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} />)}
      <svg className="nk-wolk w1" viewBox="0 0 80 32"><path d="M10 30a10 10 0 0 1 4-19 14 14 0 0 1 26-6 12 12 0 0 1 22 6 10 10 0 0 1 8 19z" /></svg>
      <svg className="nk-wolk w2" viewBox="0 0 80 32"><path d="M10 30a10 10 0 0 1 4-19 14 14 0 0 1 26-6 12 12 0 0 1 22 6 10 10 0 0 1 8 19z" /></svg>
      <svg className="nk-heuvel" viewBox="0 0 400 60" preserveAspectRatio="none">
        <path d="M0 40C80 10 160 10 240 30S360 50 400 28V60H0z" className="h1" />
        <path d="M0 50C100 30 200 44 300 40S380 34 400 44V60H0z" className="h2" />
      </svg>
      <div className="nk-pip"><Nesto size={112} stemming={stemming} onClick={voorlezen} /></div>
      <div className="nk-ballon" onClick={voorlezen}>
        <strong>{tekst}</strong>
        {sub && <span>{sub}</span>}
      </div>
      {(rechts || maatje) && <div className="nk-rechts">
        {maatje && <span className="nk-maatje"><Figuurtje naam={maatje} size={112} onClick={voorlezen} taal={huidigeLeesTaal()} /></span>}
        {rechts}
      </div>}
    </div>
  );
}
