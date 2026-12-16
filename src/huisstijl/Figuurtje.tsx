import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { K } from "./kleuren";
import { karakterNaam, type Karakter } from "./karakters";
import "./huisstijl.css";

// De vaste karakters van Nestmundo als getekende figuren (raster 200x200, logokleuren, geen omlijning).
// Ze knipperen en dobberen zachtjes; staat het toestel op "minder beweging", dan staan ze stil.
// Gebruik: <Figuurtje naam="mila" />. Namen en aanspreekwoorden staan in karakters.ts.
const huid = { licht: "#f6d2b8", roze: "#f3d6c2", perzik: "#f1c9a5", bruin: "#c98f62" };

function Ogen({ x1, x2, y, r = 4.6 }: { x1: number; x2: number; y: number; r?: number }) {
  return <g className="fg-ogen" style={{ transformOrigin: `100px ${y}px` }}>
    <circle cx={x1} cy={y} r={r} fill={K.diep} /><circle cx={x2} cy={y} r={r} fill={K.diep} />
    <circle cx={x1 + 1.4} cy={y - 1.6} r={1.3} fill="#fff" /><circle cx={x2 + 1.4} cy={y - 1.6} r={1.3} fill="#fff" />
  </g>;
}
const Wangen = ({ x1, x2, y, kl = K.perzik }: { x1: number; x2: number; y: number; kl?: string }) =>
  <><circle cx={x1} cy={y} r="4.5" fill={kl} opacity=".65" /><circle cx={x2} cy={y} r="4.5" fill={kl} opacity=".65" /></>;
const Schaduw = ({ rx = 50 }: { rx?: number }) => <ellipse cx="100" cy="188" rx={rx} ry="7" fill="#1f4e7918" />;
const Lach = ({ y, w = 10 }: { y: number; w?: number }) =>
  <path d={`M${100 - w} ${y}c${w * .6} ${w * .6} ${w * 1.4} ${w * .6} ${w * 2} 0`} stroke={K.diep} strokeWidth="3.5" strokeLinecap="round" fill="none" />;

const TEKENING: Record<Karakter, () => React.ReactNode> = {
  nesto: () => <>
    <Schaduw rx={60} />
    <g className="fg-lijf">
      <path d="M90 58c-3-16 6-28 18-28" stroke={K.blad} strokeWidth="9" strokeLinecap="round" fill="none" />
      <ellipse cx="100" cy="104" rx="48" ry="44" fill={K.blad} /><ellipse cx="88" cy="118" rx="25" ry="18" fill="#5cbd86" />
      <path className="fg-zwaai" d="M132 104c22-6 34 6 31 22-16 3-28-3-31-22z" fill={K.bladDonker} />
      <path d="M140 88l22 8-22 8z" fill={K.honing} />
      <g className="fg-ogen" style={{ transformOrigin: "120px 86px" }}><circle cx="120" cy="86" r="13" fill="#fff" /><circle cx="123" cy="86" r="6.5" fill={K.diep} /><circle cx="125" cy="84" r="2" fill="#fff" /></g>
      <circle cx="108" cy="104" r="5" fill={K.perzik} opacity=".7" />
    </g>
    <path d="M44 120h112c-3 34-25 56-56 56s-53-22-56-56z" fill={K.terra} />
    <path d="M60 140c26 7 54 7 80 0" stroke={K.perzik} strokeWidth="7" strokeLinecap="round" fill="none" />
  </>,
  mila: () => <>
    <Schaduw />
    <g className="fg-lijf">
      <path d="M66 186v-48a34 34 0 0 1 68 0v48z" fill={K.lucht} />
      <path d="M100 118v68" stroke="#2f74ad" strokeWidth="3" /><path d="M78 150h12" stroke={K.luchtLicht} strokeWidth="5" strokeLinecap="round" />
      <path d="M70 134c-6 10-6 22-2 32" stroke={K.lucht} strokeWidth="13" strokeLinecap="round" fill="none" />
      <circle cx="100" cy="80" r="38" fill={K.terra} />
      <path d="M60 86c-10 22 0 40 12 46M140 86c10 22 0 40-12 46" stroke={K.terra} strokeWidth="16" strokeLinecap="round" fill="none" />
      <circle cx="100" cy="90" r="31" fill={huid.licht} />
      <path d="M70 78c10-22 50-26 62-2-18-6-44-6-62 2z" fill={K.terra} />
      <circle cx="74" cy="60" r="9" fill={K.terra} /><circle cx="126" cy="60" r="9" fill={K.terra} />
      <Ogen x1={89} x2={112} y={92} />
      <Lach y={106} w={8} />
      <Wangen x1={81} x2={120} y={102} />
      <path className="fg-zwaai" d="M128 132c14-4 22-14 26-28" stroke={K.lucht} strokeWidth="13" strokeLinecap="round" fill="none" />
      <circle className="fg-zwaai" cx="155" cy="100" r="8" fill={huid.licht} />
      <circle cx="104" cy="99" r="1.4" fill={K.terra} /><circle cx="96" cy="100" r="1.4" fill={K.terra} /><circle cx="100" cy="97" r="1.2" fill={K.terra} />
    </g>
  </>,
  teo: () => <>
    <Schaduw rx={44} />
    <g className="fg-lijf">
      <path d="M72 186v-38a28 28 0 0 1 56 0v38z" fill={K.honing} />
      <path d="M72 160h56" stroke={K.honingDonker} strokeWidth="6" /><path d="M72 172h56" stroke={K.honingDonker} strokeWidth="6" />
      <path d="M124 140c10 2 16 8 18 16" stroke={K.honing} strokeWidth="12" strokeLinecap="round" fill="none" />
      <circle cx="148" cy="164" r="15" fill={K.terra} /><path d="M135 160c8 3 18 3 26 0" stroke="#fff" strokeWidth="3" fill="none" />
      <path d="M76 140c-8 4-12 12-12 20" stroke={K.honing} strokeWidth="12" strokeLinecap="round" fill="none" />
      <circle cx="100" cy="98" r="35" fill={huid.perzik} />
      <circle cx="65" cy="100" r="7" fill={huid.perzik} /><circle cx="135" cy="100" r="7" fill={huid.perzik} />
      <path d="M65 92c0-26 18-37 35-37s35 11 35 37c-10-12-22-17-35-17S75 80 65 92z" fill="#8a5a3c" />
      <path d="M100 55c-2-10 6-14 11-10" stroke="#8a5a3c" strokeWidth="6" strokeLinecap="round" fill="none" />
      <Ogen x1={88} x2={112} y={100} r={5} />
      <path d="M88 113c6 10 18 10 24 0z" fill={K.diep} /><path d="M93 117c4 3 10 3 14 0" stroke={K.perzik} strokeWidth="3" strokeLinecap="round" />
      <Wangen x1={77} x2={123} y={110} />
    </g>
  </>,
  kiko: () => <>
    <Schaduw rx={62} />
    <g className="fg-lijf">
      <ellipse cx="108" cy="148" rx="50" ry="30" fill={K.perzik} /><ellipse cx="124" cy="160" rx="20" ry="14" fill={K.perzikLicht} />
      <path className="fg-staart" d="M154 138c16-8 22 4 16 14" stroke={K.perzik} strokeWidth="10" strokeLinecap="round" fill="none" />
      <path d="M78 170v12M140 170v12" stroke={K.perzik} strokeWidth="12" strokeLinecap="round" />
      <circle cx="74" cy="104" r="34" fill={K.perzik} />
      <path className="fg-oor" d="M48 86c-14 4-18 28-6 36 8-6 10-22 6-36z" fill={K.terra} />
      <path className="fg-oor" d="M100 86c14 4 18 28 6 36-8-6-10-22-6-36z" fill={K.terra} />
      <ellipse cx="74" cy="118" rx="18" ry="13" fill={K.perzikLicht} /><ellipse cx="74" cy="111" rx="7" ry="5" fill={K.diep} />
      <Ogen x1={62} x2={87} y={98} />
      <path d="M68 124c4 4 8 4 12 0" stroke={K.diep} strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M77 127c0 10 7 12 9 5z" fill={K.terra} />
      <path d="M54 136h40" stroke={K.lucht} strokeWidth="7" strokeLinecap="round" /><circle cx="74" cy="144" r="5" fill={K.honing} />
    </g>
  </>,
  oma: () => <>
    <Schaduw rx={52} />
    <g className="fg-lijf">
      <path d="M60 186v-46a40 40 0 0 1 80 0v46z" fill={K.blad} />
      <path d="M84 110l16 22 16-22" fill="#fff" /><circle cx="100" cy="146" r="3" fill="#fff" /><circle cx="100" cy="162" r="3" fill="#fff" />
      <path d="M134 136c8 6 10 14 6 22" stroke={K.blad} strokeWidth="12" strokeLinecap="round" fill="none" />
      <rect x="128" y="146" width="34" height="26" rx="5" fill={K.navy} /><rect x="132" y="150" width="26" height="16" rx="3" fill={K.luchtLicht} />
      <path d="M139 162c3-6 9-6 12 0" stroke={K.terra} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <circle cx="100" cy="84" r="32" fill={huid.roze} />
      <path d="M66 82c-2-26 16-38 34-38s36 12 34 38c-6-14-18-20-34-20s-28 6-34 20z" fill="#e7e3df" />
      <circle cx="100" cy="46" r="13" fill="#e7e3df" />
      <Ogen x1={87} x2={113} y={88} r={3.6} />
      <circle cx="87" cy="88" r="9" fill="none" stroke={K.navy} strokeWidth="3" /><circle cx="113" cy="88" r="9" fill="none" stroke={K.navy} strokeWidth="3" />
      <path d="M96 88h8" stroke={K.navy} strokeWidth="3" />
      <Lach y={104} />
      <Wangen x1={78} x2={122} y={100} />
    </g>
  </>,
  opa: () => <>
    <Schaduw rx={54} />
    <g className="fg-lijf">
      <path d="M58 186v-46a42 42 0 0 1 84 0v46z" fill={K.navy} />
      <path d="M88 112l12 18 12-18" fill={K.luchtLicht} /><path d="M100 130v56" stroke={K.diep} strokeWidth="3" />
      <circle cx="90" cy="150" r="3" fill={K.honing} /><circle cx="90" cy="166" r="3" fill={K.honing} />
      <path d="M62 136c-8 8-10 18-8 28" stroke={K.navy} strokeWidth="13" strokeLinecap="round" fill="none" />
      <path d="M150 112v74" stroke={K.terraDonker} strokeWidth="6" strokeLinecap="round" /><path d="M150 112c0-10 12-10 12 0" stroke={K.terraDonker} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M136 136c8 2 12 6 14 10" stroke={K.navy} strokeWidth="13" strokeLinecap="round" fill="none" />
      <circle cx="100" cy="84" r="32" fill={huid.licht} />
      <circle cx="68" cy="88" r="7" fill={huid.licht} /><circle cx="132" cy="88" r="7" fill={huid.licht} />
      <path d="M70 80c-2-8 0-14 4-18M130 80c2-8 0-14-4-18" stroke="#e7e3df" strokeWidth="8" strokeLinecap="round" fill="none" />
      <path d="M64 66c4-20 20-28 36-28s34 8 38 28c-20-6-54-6-74 0z" fill={K.terra} />
      <path d="M62 66h78c4 0 4 6 0 6H62c-4 0-4-6 0-6z" fill={K.terraDonker} />
      <Ogen x1={88} x2={112} y={86} r={4} />
      <path d="M86 76h8M106 76h8" stroke="#e7e3df" strokeWidth="4" strokeLinecap="round" />
      <path d="M84 102c6-6 12-6 16-2 4-4 10-4 16 2-6 4-12 4-16 0-4 4-10 4-16 0z" fill="#e7e3df" />
      <path d="M94 110c4 3 8 3 12 0" stroke={K.diep} strokeWidth="3" strokeLinecap="round" fill="none" />
      <Wangen x1={76} x2={124} y={96} />
    </g>
  </>,
  lina: () => <>
    <Schaduw />
    <g className="fg-lijf">
      <path d="M64 186v-44a36 36 0 0 1 72 0v44z" fill={K.honing} /><path d="M64 162h72" stroke={K.terra} strokeWidth="7" />
      <path d="M68 140c-10 6-14 14-14 24" stroke={K.honing} strokeWidth="12" strokeLinecap="round" fill="none" />
      <circle cx="54" cy="172" r="14" fill="#fff" />
      <path d="M44 164l9 6 10-4M47 182l6-12M62 182l-9-12" stroke={K.diep} strokeWidth="2.5" fill="none" />
      <path className="fg-staart" d="M134 84c10 10 10 34 2 52" stroke="#2a1d18" strokeWidth="14" strokeLinecap="round" fill="none" />
      <circle cx="100" cy="88" r="31" fill={huid.bruin} />
      <path d="M66 90c-4-30 14-42 34-42s38 12 34 42c-4-10-8-14-10-16-16 4-32 2-48-6-4 6-8 14-10 22z" fill="#2a1d18" />
      <circle cx="132" cy="72" r="8" fill={K.terra} />
      <Ogen x1={89} x2={111} y={92} />
      <Lach y={106} />
      <Wangen x1={80} x2={120} y={102} kl="#a85f3c" />
    </g>
  </>,
};

// Alleen de tekening (zonder eigen <svg>), om een figuur in een groter plaatje te zetten. Raster 200x200, voeten op y=188.
export function FiguurTekening({ naam }: { naam: Karakter }) {
  return <g className={`figuurtje figuur-${naam}`}>{TEKENING[naam]()}</g>;
}

export default function Figuurtje({ naam, size = 140, onClick, taal = "nl" }:
  { naam: Karakter; size?: number; onClick?: () => void; taal?: string }) {
  return <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={karakterNaam(naam, taal)}
    className={`figuurtje figuur-${naam}`} onClick={onClick} style={onClick ? { cursor: "pointer" } : undefined}>
    {TEKENING[naam]()}
  </svg>;
}

export const FIGUUR_NAAM = (k: Karakter, taal = "nl") => karakterNaam(k, taal);

// Een figuur als plaatje voor een <canvas> (bijvoorbeeld in Landjepik). Wordt één keer per figuur gemaakt en
// werkt zonder internet: de tekening wordt hier in het toestel omgezet, er wordt niets opgehaald.
const beelden = new Map<Karakter, HTMLImageElement>();
export function figuurBeeld(naam: Karakter): HTMLImageElement {
  let img = beelden.get(naam);
  if (img) return img;
  const nieuw = (img = new Image());
  beelden.set(naam, nieuw);
  // Even later tekenen: dit mag ook vanuit een render worden aangeroepen. Teken pas als het plaatje klaar is
  // (img.complete en img.naturalWidth > 0).
  setTimeout(() => {
    const div = document.createElement("div");
    const root = createRoot(div);
    flushSync(() => root.render(<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">{TEKENING[naam]()}</svg>));
    const svg = div.innerHTML;
    root.unmount();
    nieuw.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }, 0);
  return nieuw;
}
