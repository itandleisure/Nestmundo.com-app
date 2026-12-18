import { Link } from "react-router-dom";
import { VakIcoon } from "./Iconen";
import type { TegelKleur } from "./kleuren";
import "./huisstijl.css";
import { ui, uiv } from "../lib/taalpakket";

// Tegel in de Nestmundo-huisstijl: gekleurd vlak met een getekend icoon en de naam eronder.
// Gebruik `to` voor een link of `onClick` voor een knop. `sterren` (0-5) toont het niveau.
export default function VakTegel({ to, onClick, icoon, kleur, titel, sterren, max = 5, nr = 0, uit, nieuw, alleenOnline, bolletje, slot, er }: {
  to?: string; onClick?: () => void; icoon: string; kleur: TegelKleur; titel: string;
  sterren?: number; max?: number; nr?: number; uit?: boolean; nieuw?: boolean;
  alleenOnline?: boolean; // grijs met "Alleen online" (geen internet)
  bolletje?: number; // aantal dat op je wacht (bijv. uitnodigingen bij Samen spelen)
  er?: string; // groen bolletje: iemand is er nu (bijv. "Oma is er!" bij Bellen)
  slot?: () => void; // grijs met slotje (zit niet in een gratis account); tikken roept dit aan
}) {
  const inhoud = <>
    {nieuw && !alleenOnline && <span className="vt-nieuw">{ui("ui.huisstijl.vaktegel.nieuw")}</span>}
    {!!bolletje && <span className="tile-bolletje vt-bolletje" aria-label={uiv("ui.huisstijl.vaktegel.n_wacht_op_jou", { n: bolletje })}>{bolletje}</span>}
    {er && !alleenOnline && <span className="vt-er" role="status" aria-label={er} title={er} />}
    {alleenOnline && <span className="online-label vt-online">{ui("ui.huisstijl.vaktegel.alleen_online")}</span>}
    {slot && <span className="vt-slot" aria-label={ui("ui.huisstijl.vaktegel.op_slot")}>🔒</span>}
    <span className="vt-vlak"><span className="vt-stip" /><VakIcoon naam={icoon} /></span>
    <span className="vt-naam">{titel}</span>
    {sterren != null && <span className="vt-sterren" aria-label={uiv("ui.huisstijl.vaktegel.niveau_sterren_van_max", { sterren, max })}>
      {Array.from({ length: max }, (_, i) => <svg key={i} viewBox="0 0 24 24" className={i < sterren ? "aan" : ""}>
        <path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z" /></svg>)}
    </span>}
  </>;
  const cls = `vaktegel vt-${kleur}${uit ? " uit" : ""}${alleenOnline ? " alleen-online" : ""}${slot ? " op-slot" : ""}`;
  const style = { "--i": nr } as React.CSSProperties;
  if (slot) return <button type="button" className={cls} style={style} onClick={slot}>{inhoud}</button>;
  if (alleenOnline) return <div className={cls} style={style} aria-disabled="true" title={ui("ui.huisstijl.vaktegel.werkt_alleen_met_internet")}>{inhoud}</div>;
  return to ? <Link to={to} className={cls} style={style}>{inhoud}</Link>
    : <button type="button" className={cls} style={style} onClick={onClick}>{inhoud}</button>;
}

const VOLGORDE: TegelKleur[] = ["lucht", "honing", "blad", "terra", "perzik", "navy"];
export const tegelKleur = (i: number) => VOLGORDE[i % VOLGORDE.length];
