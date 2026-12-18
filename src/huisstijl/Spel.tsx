import { useState, type ReactNode } from "react";
import Figuurtje from "./Figuurtje";
import type { Karakter } from "./karakters";
import Nesto from "./Nesto";
import { VakIcoon } from "./Iconen";
import { vakStijl } from "./kleuren";
import { Confetti } from "./Feest";
import "./huisstijl.css";
import "./spel.css";
import { ui } from "../lib/taalpakket";

// Vaste onderdelen voor elk spelletje en elke puzzel (docs/huisstijl.md, "Spelletjes"):
// SpelKop (icoon, naam, niveau), SpelUitleg (Nesto vertelt hoe het werkt) en SpelKlaar (feestje aan het eind).

const STER = "M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z";

export function NiveauSterren({ niveau, max = 5, label = ui("ui.huisstijl.spel.niveau") }: { niveau: number; max?: number; label?: string }) {
  return <span className="spel-sterren" aria-label={`${label} ${niveau} / ${max}`}>
    {Array.from({ length: max }, (_, i) => <svg key={i} viewBox="0 0 24 24" className={i < niveau ? "aan" : ""}><path d={STER} /></svg>)}
  </span>;
}

export function Luidspreker() {
  return <svg className="spel-luid" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
    <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
  </svg>;
}

// Kop van een spel: gekleurd rondje met het eigen icoon, de naam en (optioneel) het niveau als sterren.
export function SpelKop({ id, titel, niveau, links, rechts }: {
  id: string; titel: string; niveau?: number; links?: ReactNode; rechts?: ReactNode;
}) {
  const st = vakStijl(id);
  return <div className={`spel-kop vt-${st.kleur}`}>
    {links}
    <span className="sk-badge"><VakIcoon naam={st.icoon} /></span>
    <h1>{titel}</h1>
    <span className="sk-rechts">{rechts}{niveau != null && <NiveauSterren niveau={niveau} />}</span>
  </div>;
}

// Nesto met een tekstballon met de uitleg. Tik op Nesto of de ballon om het te laten voorlezen.
export function SpelUitleg({ children, voorlezen, stemming = "rustig" }: {
  children: ReactNode; voorlezen?: () => void; stemming?: "zwaai" | "blij" | "rustig";
}) {
  // Compact: de uitleg staat ingeklapt op twee regels, zodat het speelveld de ruimte krijgt (vooral op de telefoon).
  // Tik op de ballon: hij klapt open (of weer dicht) en Nesto leest hem voor.
  const [open, setOpen] = useState(false);
  const tik = () => { setOpen((o) => !o); voorlezen?.(); };
  return <div className={`spel-uitleg ${open ? "open" : "dicht"}`}>
    <Nesto size={48} stemming={stemming} onClick={voorlezen} />
    <div className={`su-ballon kan-lezen`} onClick={tik} role="button" aria-expanded={open}
      aria-label={voorlezen ? ui("ui.huisstijl.spel.voorlezen") : undefined}>
      <span>{children}</span>
      {voorlezen ? <Luidspreker /> : <span className="su-pijl" aria-hidden="true">{open ? "▴" : "▾"}</span>}
    </div>
  </div>;
}

// Feestje als een spel af is: confetti, Nesto springt, sterren en de knoppen eronder.
// rustig: verloren of niet gelukt. Geen confetti, Nesto zit rustig (hij is nooit boos of verdrietig).
// Bij een feestje juicht er ook iemand uit de Nestmundo-familie mee (steeds een ander).
const JUICHERS: Karakter[] = ["mila", "teo", "lina", "kiko", "oma", "opa"];

// maatje: een vast familielid dat bij dit spel hoort (bijvoorbeeld Lina bij de spelletjes) juicht dan altijd mee.
export function SpelKlaar({ titel, children, sterren, knoppen, geluid = false, compact = false, rustig = false, maatje }: {
  titel: string; children?: ReactNode; sterren?: { aantal: number; van: number }; knoppen?: ReactNode;
  geluid?: boolean; compact?: boolean; rustig?: boolean; maatje?: Karakter;
}) {
  const [juicher] = useState(() => maatje ?? JUICHERS[Math.floor(Math.random() * JUICHERS.length)]);
  return <div className={`spel-klaar ${compact ? "compact" : ""} ${rustig ? "rustig" : ""}`} role="status">
    {!rustig && <Confetti aantal={36} geluid={geluid} />}
    <div className="skl-nesto"><Nesto size={compact ? 72 : 96} stemming={rustig ? "rustig" : "blij"} />
      {!rustig && <span className="skl-juicher"><Figuurtje naam={juicher} size={compact ? 64 : 84} /></span>}</div>
    <div className="skl-tekst">
      <strong>{titel}</strong>
      {sterren && <span className="skl-sterren"><NiveauSterren niveau={sterren.aantal} max={sterren.van} label={ui("ui.huisstijl.spel.sterren")} /></span>}
      {children}
    </div>
    {knoppen && <div className="skl-knoppen">{knoppen}</div>}
  </div>;
}
