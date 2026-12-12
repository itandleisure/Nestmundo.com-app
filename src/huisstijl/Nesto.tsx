import { K } from "./kleuren";
import "./huisstijl.css";
import { ui } from "../lib/taalpakket";

// Nesto, de vogel uit het Nestmundo-logo, als mascotte. Hij zit in zijn nest, knippert en wiebelt.
// stemming: "zwaai" (begroeten), "blij" (goed gedaan, springt), "rustig".
export default function Nesto({ size = 120, stemming = "zwaai", onClick }:
  { size?: number; stemming?: "zwaai" | "blij" | "rustig"; onClick?: () => void }) {
  return (
    <svg className={`pip pip-${stemming}`} viewBox="0 0 120 120" width={size} height={size} onClick={onClick}
      role="img" aria-label={ui("ui.huisstijl.nesto.nesto_de_nestvogel")} style={onClick ? { cursor: "pointer" } : undefined}>
      <g className="pip-lijf">
        <path className="pip-kuif" d="M52 30c-2-10 4-18 12-18" stroke={K.blad} strokeWidth="6" strokeLinecap="round" fill="none" />
        <ellipse cx="58" cy="58" rx="30" ry="28" fill={K.blad} />
        <ellipse cx="50" cy="66" rx="16" ry="12" fill="#5cbd86" />
        <path className="pip-vleugel" d="M78 56c14-4 22 4 20 14-10 2-18-2-20-14z" fill={K.bladDonker} />
        <path d="M84 46l14 5-14 5z" fill={K.honing} />
        <g className="pip-oog">
          <circle cx="70" cy="46" r="9" fill={K.wit} />
          <circle cx="72" cy="46" r="4.5" fill={K.diep} />
          <circle cx="73.5" cy="44.5" r="1.5" fill={K.wit} />
        </g>
        <circle cx="62" cy="58" r="4" fill={K.perzik} opacity=".7" />
      </g>
      <path d="M14 70h92c-2 22-20 38-46 38S16 92 14 70z" fill={K.terra} />
      <path d="M26 84c22 6 46 6 68 0" stroke={K.perzik} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M14 70h92" stroke={K.terraDonker} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
