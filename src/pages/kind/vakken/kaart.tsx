// Een landkaart voor Topografie: met code getekend (SVG), werkt zonder internet.
// De vormen staan in kaartdata.ts (gemaakt met scripts/kaarten/maak.py).
import type { CSSProperties } from "react";
import { ui } from "../../../lib/taalpakket";

export interface Gebied { id: string; naam: string; d: string; x: number; y: number; g: number; vraag?: boolean }
export interface Punt { naam: string; x: number; y: number }
export interface Kaart {
  id: string; w: number; h: number;
  gebieden: Gebied[]; achter: string[]; water: string[]; punten: Punt[];
  kader?: [number, number, number, number];
}

export type Kleur = "doel" | "goed" | "fout" | "zacht";

export function KaartBeeld({ kaart, kleuren = {}, punt, onTik, silhouet, namen, label }: {
  kaart: Kaart;
  kleuren?: Record<string, Kleur>;
  punt?: Punt;
  onTik?: (id: string) => void;        // id van het gebied, of "zee"
  silhouet?: boolean;                  // alleen de vorm, zonder grenzen
  namen?: string[];                    // deze gebieden krijgen hun naam erbij
  label?: string;
}) {
  const r = kaart.w / 90;
  return (
    <svg className={`vk-kaart ${onTik ? "tikbaar" : ""} ${silhouet ? "silhouet" : ""}`} viewBox={`0 0 ${kaart.w} ${kaart.h}`}
      style={{ "--verhouding": kaart.w / kaart.h } as CSSProperties}
      role="img" aria-label={label ?? ui("ui.kind.vakken.kaart.landkaart")}>
      <rect className="vk-zee" x={0} y={0} width={kaart.w} height={kaart.h} onClick={onTik ? () => onTik("zee") : undefined} />
      {kaart.achter.map((d, i) => <path key={`a${i}`} className="vk-achter" d={d} />)}
      {kaart.gebieden.map((g) => (
        <path key={g.id} className={`vk-gebied ${kleuren[g.id] ?? ""}`} d={g.d}
          onClick={onTik ? (e) => { e.stopPropagation(); onTik(g.id); } : undefined} />
      ))}
      {kaart.water.map((d, i) => <path key={`w${i}`} className="vk-water" d={d} onClick={onTik ? () => onTik("zee") : undefined} />)}
      {kaart.kader && <rect className="vk-kader" x={kaart.kader[0]} y={kaart.kader[1]} width={kaart.kader[2]} height={kaart.kader[3]} rx={8} />}
      {punt && <g className="vk-punt" transform={`translate(${punt.x} ${punt.y})`}>
        <circle className="vk-punt-golf" r={r * 2.2} />
        <circle className="vk-punt-stip" r={r} />
      </g>}
      {namen && kaart.gebieden.filter((g) => namen.includes(g.id)).map((g) => (
        <text key={`n${g.id}`} className="vk-naam" x={g.x} y={g.y} style={{ fontSize: kaart.w / 30 }}>{g.naam}</text>
      ))}
    </svg>
  );
}
