import { useId, type ReactNode } from "react";
import { FiguurTekening } from "../../../huisstijl/Figuurtje";
import type { Karakter } from "../../../huisstijl/karakters";
import type { Ding, Tafereel } from "./boekjes";

// Plaatjes bij de voorleesboekjes, helemaal met code getekend (eigen ontwerp, geen bestanden, werkt zonder internet).
// Een plaatje is een achtergrond (lucht + grond) met losse dingen erop. Elk ding staat met zijn onderkant
// op (x, y) in een vlak van 400 x 260; dingen in de lucht (zon, maan, wolk, ster) met hun midden.

const HUID = "#f2c7a5";

function Vogeltje({ k = "#f4a261", vlieg, kuif }: { k?: string; vlieg?: boolean; kuif?: string }) {
  return <g>
    {!vlieg && <path d="M-5 -2 v-6 M5 -2 v-6" stroke="#d68a2e" strokeWidth="2" strokeLinecap="round" />}
    {kuif && <path d="M-2 -27 q2 -10 8 -8 q-2 4 -3 8 Z" fill={kuif} />}
    <ellipse cx="0" cy="-16" rx="15" ry="13" fill={k} />
    <ellipse cx="2" cy="-12" rx="9" ry="7" fill="#fff" opacity=".55" />
    <path d="M14 -19 l9 3 l-9 3 Z" fill="#f6b93b" />
    <circle cx="7" cy="-20" r="2.6" fill="#1d2430" /><circle cx="7.8" cy="-20.8" r=".9" fill="#fff" />
    <g className={vlieg ? "pl-fladder" : ""}>
      <path d={vlieg ? "M-6 -18 q-14 -20 -22 -6 q10 2 22 8 Z" : "M-10 -16 q-8 6 -2 10 q8 0 12 -6 Z"} fill={k} stroke="#00000022" />
    </g>
    <path d="M-14 -14 l-9 -4 l2 7 Z" fill={k} />
  </g>;
}

function Boom({ v }: { v?: string }) {
  if (v === "den") return <g>
    <rect x="-6" y="-40" width="12" height="40" fill="#7a5233" />
    <path d="M0 -170 L40 -90 L22 -90 L50 -40 L-50 -40 L-22 -90 L-40 -90 Z" fill="#2c6e49" />
  </g>;
  if (v === "olijf") return <g>
    <path d="M-12 0 q4 -30 -6 -50 q14 6 18 -6 q4 14 18 4 q-12 22 -4 52 Z" fill="#8b6b4a" />
    <ellipse cx="0" cy="-80" rx="70" ry="38" fill="#8a9a5b" />
    <ellipse cx="-30" cy="-92" rx="34" ry="22" fill="#9aab6a" /><ellipse cx="30" cy="-95" rx="30" ry="20" fill="#7d8d4f" />
  </g>;
  const kroon = v === "herfst" ? ["#e07a2e", "#d4542b", "#f0a330"] : v === "kaal" ? null : ["#3f9d5a", "#2f8f4e", "#56b06d"];
  return <g>
    <path d="M-9 0 L-6 -80 L6 -80 L9 0 Z" fill="#7a5233" />
    <path d="M-2 -70 l-24 -26 M3 -76 l22 -24" stroke="#7a5233" strokeWidth="6" strokeLinecap="round" />
    {kroon && <>
      <circle cx="-34" cy="-100" r="34" fill={kroon[0]} /><circle cx="34" cy="-104" r="34" fill={kroon[1]} />
      <circle cx="0" cy="-130" r="40" fill={kroon[2]} /><circle cx="0" cy="-95" r="30" fill={kroon[0]} />
    </>}
  </g>;
}

function Mens({ k = "#2a9d8f", k2 = "#5b3a1e", v = "" }: { k?: string; k2?: string; v?: string }) {
  const lang = v.includes("lang"), groot = v.includes("groot"), bril = v.includes("bril"), pet = v.includes("pet"), baard = v.includes("baard");
  const h = groot ? 1.25 : 1;
  return <g transform={`scale(${h})`}>
    <path d="M-7 0 v-22 M7 0 v-22" stroke="#33415c" strokeWidth="7" strokeLinecap="round" />
    <path d="M-15 -20 L-12 -48 Q0 -54 12 -48 L15 -20 Z" fill={k} />
    <path d="M-12 -45 l-9 18 M12 -45 l9 18" stroke={k} strokeWidth="7" strokeLinecap="round" />
    <circle cx="-21" cy="-26" r="4" fill={HUID} /><circle cx="21" cy="-26" r="4" fill={HUID} />
    {lang && <path d="M-15 -62 q-4 22 -2 30 l8 -2 v-28 Z M15 -62 q4 22 2 30 l-8 -2 v-28 Z" fill={k2} />}
    <circle cx="0" cy="-64" r="13" fill={HUID} />
    {baard
      ? <path d="M-12 -62 q0 16 12 16 q12 0 12 -16 q-6 6 -12 6 q-6 0 -12 -6 Z" fill={k2} />
      : <path d="M-4 -59 q4 3 8 0" stroke="#7a4030" strokeWidth="1.6" fill="none" strokeLinecap="round" />}
    <circle cx="-4.5" cy="-65" r="1.7" fill="#1d2430" /><circle cx="4.5" cy="-65" r="1.7" fill="#1d2430" />
    {bril && <g stroke="#33415c" strokeWidth="1.3" fill="none"><circle cx="-4.5" cy="-65" r="4" /><circle cx="4.5" cy="-65" r="4" /><path d="M-.5 -65 h1" /></g>}
    {pet
      ? <path d="M-13 -68 q13 -16 26 0 Z M10 -68 h9" stroke="#1f4e79" strokeWidth="3" fill="#1f4e79" />
      : <path d="M-13 -66 q1 -14 13 -13 q12 -1 13 13 q-8 -6 -13 -6 q-6 0 -13 6 Z" fill={k2} />}
  </g>;
}

function Hond({ k = "#c68b59" }: { k?: string }) {
  return <g>
    <path className="pl-kwispel" d="M-30 -34 q-14 -12 -10 -26" stroke={k} strokeWidth="6" fill="none" strokeLinecap="round" />
    <ellipse cx="-4" cy="-30" rx="30" ry="16" fill={k} />
    <path d="M-24 -20 v20 M-12 -18 v18 M6 -18 v18 M16 -20 v20" stroke={k} strokeWidth="8" strokeLinecap="round" />
    <circle cx="28" cy="-46" r="16" fill={k} />
    <ellipse cx="40" cy="-41" rx="9" ry="6" fill="#e8c39e" /><circle cx="47" cy="-43" r="3" fill="#1d2430" />
    <circle cx="31" cy="-51" r="2.4" fill="#1d2430" />
    <path d="M18 -58 q-10 6 -6 22 q8 -4 10 -16 Z" fill="#8c5a33" />
  </g>;
}

function Kat({ k = "#e9a03b" }: { k?: string }) {
  return <g>
    <path className="pl-kwispel" d="M14 -4 q24 4 20 -22" stroke={k} strokeWidth="5" fill="none" strokeLinecap="round" />
    <ellipse cx="0" cy="-16" rx="18" ry="16" fill={k} />
    <circle cx="0" cy="-40" r="13" fill={k} />
    <path d="M-11 -46 l2 -14 l8 8 Z M11 -46 l-2 -14 l-8 8 Z" fill={k} />
    <path d="M-7 -41 q2.5 -3 5 0 M2 -41 q2.5 -3 5 0" stroke="#1d2430" strokeWidth="1.6" fill="none" />
    <path d="M-1.5 -36 h3 l-1.5 2 Z" fill="#c2566b" />
  </g>;
}

function Vuurtoren({ aan }: { aan?: boolean }) {
  return <g>
    {aan && <path className="pl-bundel" d="M0 -176 L-170 -210 L-170 -150 Z M0 -176 L170 -210 L170 -150 Z" fill="#ffe680" opacity=".45" />}
    <path d="M-24 0 L-15 -160 L15 -160 L24 0 Z" fill="#fff" stroke="#c9c2b8" />
    <path d="M-22.2 -30 L-20.6 -58 L20.6 -58 L22.2 -30 Z M-19 -86 L-17.5 -114 L17.5 -114 L19 -86 Z" fill="#d1495b" />
    <rect x="-5" y="-22" width="10" height="22" rx="5" fill="#7a5233" />
    <rect x="-20" y="-166" width="40" height="7" fill="#33415c" />
    <rect x="-12" y="-186" width="24" height="20" fill={aan ? "#ffd93d" : "#8d99ae"} stroke="#33415c" strokeWidth="2" />
    <path d="M-15 -186 L0 -200 L15 -186 Z" fill="#d1495b" />
  </g>;
}

function Huis({ k = "#f4e3c1", k2 = "#c8643b", v = "" }: { k?: string; k2?: string; v?: string }) {
  const deur = v.includes("blauw") ? "#2b6cb0" : "#7a5233";
  return <g>
    <rect x="-40" y="-60" width="80" height="60" fill={k} stroke="#00000018" />
    <path d="M-48 -58 L0 -100 L48 -58 Z" fill={k2} />
    <rect x="-9" y="-34" width="18" height="34" rx="2" fill={deur} />
    <rect x="-32" y="-48" width="16" height="16" fill={v.includes("licht") ? "#ffe680" : "#bde0fe"} stroke="#fff" strokeWidth="2" />
    <rect x="16" y="-48" width="16" height="16" fill={v.includes("licht") ? "#ffe680" : "#bde0fe"} stroke="#fff" strokeWidth="2" />
  </g>;
}

function Figuur({ d }: { d: Ding }): ReactNode {
  switch (d.t) {
    case "vogel": return <Vogeltje k={d.k} vlieg={d.v?.includes("vlieg")} kuif={d.k2} />;
    case "nest": return <g>
      <path d="M-34 -18 Q0 22 34 -18 Z" fill="#9c6b3f" />
      <path d="M-30 -16 q10 6 20 0 q10 6 20 0 q10 6 20 0 M-24 -6 q12 5 24 0 q12 5 24 0" stroke="#7a5233" strokeWidth="2.5" fill="none" />
    </g>;
    case "ei": return <g><ellipse cx="0" cy="-10" rx="8" ry="10" fill={d.k ?? "#f6f1e1"} stroke="#d8cfb8" /><circle cx="-2" cy="-13" r="1.5" fill="#b9d3e8" /><circle cx="3" cy="-7" r="1.2" fill="#b9d3e8" /></g>;
    case "boom": return <Boom v={d.v} />;
    case "struik": return <g fill={d.k ?? "#3f9d5a"}><circle cx="-18" cy="-16" r="18" /><circle cx="16" cy="-16" r="18" /><circle cx="0" cy="-28" r="20" /></g>;
    case "bloem": return <g className="pl-wiebel">
      <path d="M0 0 V-26" stroke="#2f8f4e" strokeWidth="3" />
      {[0, 72, 144, 216, 288].map((h) => <ellipse key={h} cx="0" cy="-38" rx="5" ry="8" fill={d.k ?? "#e76f8a"} transform={`rotate(${h} 0 -30)`} />)}
      <circle cx="0" cy="-30" r="5" fill="#f4c430" />
    </g>;
    case "zon": return <g>
      <g className="pl-draai">{Array.from({ length: 12 }, (_, i) => <rect key={i} x="-2" y="-40" width="4" height="12" rx="2" fill="#f6b93b" transform={`rotate(${i * 30})`} />)}</g>
      <circle r="24" fill="#ffd93d" />
    </g>;
    case "maan": return <path d="M10 -24 A26 26 0 1 0 10 24 A20 20 0 1 1 10 -24 Z" fill="#fff4c2" />;
    case "ster": return <path className="pl-knipper" d="M0 -9 L2.6 -2.6 L9 0 L2.6 2.6 L0 9 L-2.6 2.6 L-9 0 L-2.6 -2.6 Z" fill="#fff4c2" />;
    case "wolk": return <path d="M-40 12 q-20 0 -16 -16 q4 -12 20 -8 q6 -18 28 -14 q16 2 18 16 q20 -6 26 10 q4 12 -10 12 Z" fill={d.k ?? "#fff"} />;
    case "regen": return <g stroke="#9db4c8" strokeWidth="2" strokeLinecap="round" className="pl-regen">
      {Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${-70 + i * 10} ${(i * 37) % 50} l-5 14`} />)}
    </g>;
    case "berg": return <g><path d="M-110 0 L-10 -130 L90 0 Z" fill={d.k ?? "#8d99ae"} /><path d="M-10 -130 L-34 -98 L-18 -104 L-8 -94 L6 -108 L14 -110 Z" fill="#fff" /></g>;
    case "rots": return <path d="M-40 0 q-6 -26 14 -34 q16 -12 34 -2 q24 6 32 36 Z" fill="#6b7280" />;
    case "huis": return <Huis k={d.k} k2={d.k2} v={d.v} />;
    case "vuurtoren": return <Vuurtoren aan={d.v?.includes("aan")} />;
    case "toren": return <g>
      <rect x="-26" y="-120" width="52" height="120" fill="#cbb58f" />
      <path d="M-30 -120 h60 v-12 h-10 v6 h-10 v-6 h-10 v6 h-10 v-6 h-10 v6 h-10 v-6 Z" fill="#b59e76" />
      <path d="M-6 0 v-26 a6 6 0 0 1 12 0 v26 Z M-6 -86 v-14 a6 6 0 0 1 12 0 v14 Z" fill="#5b4632" />
    </g>;
    case "boot": return <g className="pl-dobber">
      <path d="M-40 -14 L40 -14 L28 0 L-28 0 Z" fill={d.k ?? "#d1495b"} />
      <path d="M0 -14 V-70" stroke="#5b4632" strokeWidth="3" /><path d="M2 -68 L32 -20 L2 -20 Z" fill="#fff" stroke="#ddd" />
    </g>;
    case "vis": return <g>
      <path d="M-22 -12 L-36 -24 L-36 0 Z" fill={d.k ?? "#f08c3a"} />
      <ellipse cx="0" cy="-12" rx="24" ry="13" fill={d.k ?? "#f08c3a"} />
      <circle cx="12" cy="-15" r="3" fill="#fff" /><circle cx="13" cy="-15" r="1.5" fill="#123" />
    </g>;
    case "slak": return <g>
      <path d="M-30 0 Q-34 -10 -20 -10 L26 -8 Q34 -8 34 -20 L38 -32 M30 -20 L32 -34" stroke="#c9a27c" strokeWidth="3" fill="#e3c4a0" strokeLinecap="round" />
      <path d="M-30 0 H30 Q34 -2 34 -10 L-26 -10 Z" fill="#e3c4a0" />
      <circle cx="38" cy="-33" r="2.5" fill="#1d2430" /><circle cx="32" cy="-35" r="2.5" fill="#1d2430" />
      <circle cx="2" cy="-26" r="20" fill={d.k ?? "#c8643b"} />
      <path d="M2 -26 m0 0 a5 5 0 1 1 5 -5 a10 10 0 1 1 -14 10 a15 15 0 1 1 20 -16" stroke="#8f3f1f" strokeWidth="2.4" fill="none" />
    </g>;
    case "egel": return <g>
      <path d="M-30 0 Q-36 -34 0 -36 Q26 -34 30 -10 L38 -4 Q34 0 30 0 Z" fill="#8c6a4f" />
      <path d="M-30 -8 l-8 -6 M-28 -20 l-8 -10 M-20 -30 l-4 -12 M-8 -35 l0 -12 M6 -35 l4 -12 M18 -30 l8 -10" stroke="#5b4632" strokeWidth="3" strokeLinecap="round" />
      <path d="M22 -14 Q34 -10 38 -4 L30 0 Z" fill="#e3c4a0" /><circle cx="38" cy="-5" r="2.4" fill="#1d2430" /><circle cx="27" cy="-12" r="2" fill="#1d2430" />
    </g>;
    case "hond": return <Hond k={d.k} />;
    case "kat": return <Kat k={d.k} />;
    case "bal": return <g className={d.v?.includes("stuiter") ? "pl-spring" : ""}><circle cy="-12" r="12" fill={d.k ?? "#e63946"} /><path d="M-6 -18 a8 8 0 0 1 8 -3" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" /></g>;
    case "appel": return <g><circle cy="-10" r="10" fill="#d62828" /><path d="M0 -20 v-5 M1 -23 q6 -6 9 -1 q-4 4 -9 1" stroke="#2f8f4e" strokeWidth="2" fill="#56b06d" /></g>;
    // Een vaste Nestmundo-figuur (v = karakter, bijv. "mila"); x/y is waar de voeten staan.
    case "figuur": return <svg x={-55} y={-104} width={110} height={110} viewBox="0 0 200 200" overflow="visible">
      <FiguurTekening naam={(d.v ?? "nesto") as Karakter} />
    </svg>;
    case "mens": return <Mens k={d.k} k2={d.k2} v={d.v} />;
    case "kaart": return <g>
      <path d="M-40 -60 L-14 -54 L14 -60 L40 -54 L40 0 L14 -6 L-14 0 L-40 -6 Z" fill="#f4e3c1" stroke="#c9a27c" />
      <path d="M-30 -14 q12 -30 26 -18 q14 12 30 -16" stroke="#c8643b" strokeWidth="2.4" strokeDasharray="4 4" fill="none" />
      <path d="M24 -50 l8 8 M32 -50 l-8 8" stroke="#d1495b" strokeWidth="3" strokeLinecap="round" />
    </g>;
    case "brief": return <g><rect x="-26" y="-36" width="52" height="36" rx="3" fill="#fff" stroke="#c9c2b8" /><path d="M-26 -36 L0 -14 L26 -36" stroke="#c9c2b8" fill="none" /><rect x="12" y="-32" width="10" height="12" fill="#d1495b" /></g>;
    case "blad": return <path className="pl-val" d="M0 0 q-10 -10 0 -20 q10 10 0 20 Z" fill={d.k ?? "#e07a2e"} />;
    case "lichtbundel": return <path className="pl-zwaai" d="M0 0 L120 -30 L120 30 Z" fill="#ffe680" opacity=".55" />;
    case "golf": return <path d="M-60 0 q15 -12 30 0 t30 0 t30 0 t30 0" stroke="#fff" strokeWidth="3" fill="none" opacity=".8" />;
    // Vallende ster: ster met een staart van licht; x/y is de ster zelf.
    case "vallster": return <g className="pl-knipper">
      <path d="M-70 -26 L-4 -1" stroke="#fff4c2" strokeWidth="3" strokeLinecap="round" opacity=".35" />
      <path d="M-40 -15 L-4 -1" stroke="#fff4c2" strokeWidth="3" strokeLinecap="round" opacity=".7" />
      <path d="M0 -8 L2.4 -2.4 L8 0 L2.4 2.4 L0 8 L-2.4 2.4 L-8 0 L-2.4 -2.4 Z" fill="#fff" />
    </g>;
    case "hartje": return <path className="pl-spring" d="M0 0 C-14 -10 -14 -24 -4 -24 C0 -24 0 -20 0 -20 C0 -20 0 -24 4 -24 C14 -24 14 -10 0 0 Z" fill="#e5383b" />;
    case "tekst": return <text fontSize="16" fontWeight="700" fill={d.k ?? "#1d2430"} textAnchor="middle" fontFamily="system-ui, sans-serif">{d.v}</text>;
  }
  return null;
}

function Achtergrond({ p, id }: { p: Tafereel; id: string }) {
  const lucht = { dag: ["#8ecae6", "#d9f0fb"], avond: ["#f4a261", "#ffd6a5"], nacht: ["#14213d", "#33415c"], storm: ["#5c677d", "#979dac"] }[p.lucht];
  const zee = p.lucht === "nacht" || p.lucht === "storm" ? "#2b4c6f" : "#3a86c8";
  return <>
    <defs>
      <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={lucht[0]} /><stop offset="1" stopColor={lucht[1]} /></linearGradient>
    </defs>
    <rect width="400" height="260" fill={`url(#${id}l)`} />
    {p.grond === "gras" && <path d="M0 190 Q100 175 200 186 T400 182 V260 H0 Z" fill="#7cc46d" />}
    {p.grond === "bos" && <><path d="M0 180 Q120 168 240 178 T400 172 V260 H0 Z" fill="#5aa25a" /><path d="M0 220 Q200 205 400 220 V260 H0 Z" fill="#4c8f4c" /></>}
    {p.grond === "herfst" && <path d="M0 188 Q100 176 200 186 T400 180 V260 H0 Z" fill="#c9a253" />}
    {p.grond === "zand" && <path d="M0 196 Q200 186 400 196 V260 H0 Z" fill="#f2d49b" />}
    {p.grond === "strand" && <><rect y="160" width="400" height="60" fill={zee} /><path d="M0 214 Q200 196 400 212 V260 H0 Z" fill="#f2d49b" /></>}
    {p.grond === "zee" && <rect y="150" width="400" height="110" fill={zee} />}
    {p.grond === "binnen" && <><rect width="400" height="200" fill="#f6e7cf" /><rect x="40" y="40" width="110" height="80" fill={`url(#${id}l)`} stroke="#fff" strokeWidth="6" /><rect y="200" width="400" height="60" fill="#c89f74" /></>}
    {p.grond === "dorp" && <><path d="M0 196 H400 V260 H0 Z" fill="#e6d3b3" /><path d="M0 212 H400 M0 232 H400 M0 250 H400" stroke="#d6c09c" strokeWidth="2" /></>}
  </>;
}

const ANIM: Record<string, string> = { zweef: "pl-zweef", wiebel: "pl-wiebel", spring: "pl-spring", drijf: "pl-drijf", val: "pl-val" };

// bijsnijden: het plaatje vult een vak met een vaste hoogte (de omslag, of het rustige plaatje boven een hoofdstuk);
// de onderkant (waar de figuren staan) blijft altijd in beeld.
export default function Plaatje({ p, klein, bijsnijden }: { p: Tafereel; klein?: boolean; bijsnijden?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={`plaatje ${klein ? "klein" : ""}`} viewBox="0 0 400 260" role="img" aria-hidden="true"
      preserveAspectRatio={bijsnijden ? "xMidYMax slice" : undefined}>
      <Achtergrond p={p} id={id} />
      <g className={klein ? "" : "pl-zoom"}>
        {p.dingen.map((d, i) => (
          <g key={i} transform={`translate(${d.x} ${d.y}) scale(${(d.spiegel ? -1 : 1) * (d.s ?? 1)} ${d.s ?? 1})${d.r ? ` rotate(${d.r})` : ""}`}>
            <g className={d.anim ? ANIM[d.anim] : ""} style={d.anim ? { animationDelay: `${(i % 5) * 0.35}s` } : undefined}><Figuur d={d} /></g>
          </g>
        ))}
      </g>
    </svg>
  );
}
