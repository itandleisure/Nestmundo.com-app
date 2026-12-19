import { K } from "./kleuren";

// Eigen getekende iconen voor de vakken. Regels (docs/huisstijl.md): vlak getekend op een raster van 96,
// alleen logokleuren, ronde lijnuiteinden, één witte glimlijn, geen zwarte omlijning.
const S = { strokeLinecap: "round", strokeLinejoin: "round" } as const;

const iconen: Record<string, () => React.ReactNode> = {
  woordjes: () => <>
    <path d="M14 22a10 10 0 0 1 10-10h34a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10H34l-12 10v-10h0a10 10 0 0 1-8-10z" fill={K.lucht} />
    <path d="M24 26h30M24 36h20" stroke={K.wit} strokeWidth="6" {...S} fill="none" />
    <path d="M42 50a8 8 0 0 1 8-8h26a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8h-2v10l-12-10H50a8 8 0 0 1-8-8z" fill={K.honing} />
    <circle cx="54" cy="58" r="4" fill={K.diep} /><circle cx="64" cy="58" r="4" fill={K.diep} /><circle cx="74" cy="58" r="4" fill={K.diep} />
  </>,
  sommen: () => <>
    <rect x="10" y="50" width="34" height="34" rx="8" fill={K.lucht} />
    <rect x="52" y="50" width="34" height="34" rx="8" fill={K.terra} />
    <rect x="31" y="12" width="34" height="34" rx="8" fill={K.honing} transform="rotate(-8 48 29)" />
    <path d="M48 21v16M40 29h16" stroke={K.diep} strokeWidth="6" {...S} />
    <circle cx="20" cy="60" r="4.5" fill={K.wit} /><circle cx="34" cy="74" r="4.5" fill={K.wit} />
    <circle cx="61" cy="59" r="4.5" fill={K.wit} /><circle cx="69" cy="67" r="4.5" fill={K.wit} /><circle cx="77" cy="75" r="4.5" fill={K.wit} />
  </>,
  klok: () => <>
    <circle cx="24" cy="20" r="10" fill={K.honing} /><circle cx="72" cy="20" r="10" fill={K.honing} />
    <path d="M30 80l-6 8M66 80l6 8" stroke={K.diep} strokeWidth="6" {...S} />
    <circle cx="48" cy="52" r="34" fill={K.terra} />
    <circle cx="48" cy="52" r="26" fill={K.wit} />
    <path d="M48 34v18l12 8" stroke={K.diep} strokeWidth="6" {...S} fill="none" />
    <circle cx="48" cy="52" r="4" fill={K.terra} />
    <path d="M28 34a26 26 0 0 1 10-8" stroke={K.perzikLicht} strokeWidth="5" {...S} fill="none" />
  </>,
  kassa: () => <>
    <circle cx="36" cy="30" r="13" fill={K.blad} /><path d="M36 17c2-6 6-8 10-8" stroke={K.bladDonker} strokeWidth="4" {...S} fill="none" />
    <circle cx="60" cy="32" r="11" fill={K.honing} /><circle cx="60" cy="32" r="6" fill="none" stroke={K.honingDonker} strokeWidth="3" />
    <path d="M10 40h76l-8 40a6 6 0 0 1-6 5H24a6 6 0 0 1-6-5z" fill={K.terra} />
    <path d="M20 56h56M23 70h50" stroke={K.perzik} strokeWidth="5" {...S} />
    <path d="M10 40h76" stroke={K.terraDonker} strokeWidth="6" {...S} />
  </>,
  tekenen: () => <>
    <path d="M10 76c10-14 18 6 28-6s16 8 26-4 14 2 22-2" stroke={K.blad} strokeWidth="6" {...S} fill="none" />
    <g transform="rotate(40 54 40)">
      <rect x="44" y="6" width="20" height="54" rx="4" fill={K.honing} />
      <rect x="44" y="6" width="20" height="10" rx="4" fill={K.perzik} />
      <path d="M44 60h20L54 80z" fill={K.perzikLicht} />
      <path d="M50 72h8L54 80z" fill={K.terra} />
      <path d="M50 22v32" stroke={K.wit} strokeWidth="4" {...S} opacity=".8" />
    </g>
  </>,
  voorlezen: () => <>
    <path d="M48 30c-10-8-26-10-38-8v54c12-2 28 0 38 8 10-8 26-10 38-8V22c-12-2-28 0-38 8z" fill={K.lucht} />
    <path d="M48 32c-8-6-20-8-32-6v44c12-2 24 0 32 6z" fill={K.wit} />
    <path d="M48 32c8-6 20-8 32-6v44c-12-2-24 0-32 6z" fill="#eef5fc" />
    <path d="M22 38c7-1 13 0 18 3M22 48c7-1 13 0 18 3M56 41c5-3 11-4 18-3M56 51c5-3 11-4 18-3" stroke={K.luchtLicht} strokeWidth="4" {...S} fill="none" />
    <path d="M48 8l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill={K.honing} />
  </>,
  luisteren: () => <>
    <path d="M14 56a34 34 0 0 1 68 0" stroke={K.navy} strokeWidth="9" {...S} fill="none" />
    <rect x="8" y="50" width="20" height="32" rx="9" fill={K.terra} /><rect x="68" y="50" width="20" height="32" rx="9" fill={K.terra} />
    <path d="M14 58v16" stroke={K.wit} strokeWidth="4" {...S} opacity=".8" />
    <path d="M48 30l4 9 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill={K.honing} />
  </>,
  aardrijkskunde: () => <>
    <circle cx="48" cy="48" r="38" fill={K.luchtLicht} />
    <circle cx="66" cy="30" r="9" fill={K.honing} />
    <path d="M10 62l22-28 14 16 10-10 30 26v2a38 38 0 0 1-76 0z" fill={K.blad} />
    <path d="M32 34l7 9-7-2-6 4z" fill={K.wit} />
    <path d="M18 76c12-6 22 4 32-2s20 2 28-2" stroke={K.lucht} strokeWidth="7" {...S} fill="none" />
  </>,
  topografie: () => <>
    <path d="M10 22l24-8 28 8 24-8v62l-24 8-28-8-24 8z" fill={K.perzikLicht} />
    <path d="M34 14v62M62 22v62" stroke={K.perzik} strokeWidth="3" />
    <path d="M20 66c8-4 10-16 22-16s14-12 24-14" stroke={K.terra} strokeWidth="5" strokeDasharray="2 9" {...S} fill="none" />
    <circle cx="20" cy="66" r="5" fill={K.lucht} />
    <path d="M70 38V14" stroke={K.diep} strokeWidth="5" {...S} />
    <path d="M70 14h16l-5 6 5 6H70z" fill={K.blad} />
  </>,
  geschiedenis: () => <>
    <path d="M24 40h48v44H24z" fill={K.perzik} />
    <path d="M10 30h20v54H10zM66 30h20v54H66z" fill={K.terra} />
    <path d="M10 24h6v6h4v-6h6v6h4v6H10zM66 24h6v6h4v-6h6v6h4v6H66z" fill={K.terra} />
    <path d="M24 40h6v-6h6v6h6v-6h12v6h6v-6h6v6h6" stroke={K.perzik} strokeWidth="0" fill="none" />
    <path d="M38 84V66a10 10 0 0 1 20 0v18z" fill={K.diep} />
    <path d="M48 40V10" stroke={K.diep} strokeWidth="4" {...S} />
    <path d="M48 10h18l-5 6 5 6H48z" fill={K.honing} />
    <path d="M16 42v30" stroke={K.perzik} strokeWidth="4" {...S} />
  </>,
  natuur: () => <>
    <path d="M14 78C8 46 30 24 62 22c2 34-16 56-48 56z" fill={K.blad} />
    <path d="M18 74c10-16 22-28 36-40" stroke={K.bladDonker} strokeWidth="5" {...S} fill="none" />
    <circle cx="66" cy="52" r="18" fill={K.honing} />
    <path d="M58 70h16v8a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4z" fill={K.diep} />
    <path d="M60 50c0-4 3-7 6-7" stroke={K.wit} strokeWidth="4" {...S} fill="none" />
    <path d="M66 22v-8M86 32l6-5M46 32l-5-5" stroke={K.honingDonker} strokeWidth="4" {...S} />
  </>,
  leren: () => <>
    <path d="M30 22a18 18 0 0 1 36 0" stroke={K.terraDonker} strokeWidth="6" {...S} fill="none" />
    <rect x="16" y="22" width="64" height="64" rx="16" fill={K.terra} />
    <rect x="16" y="22" width="64" height="26" rx="13" fill={K.perzik} />
    <rect x="28" y="56" width="40" height="22" rx="7" fill={K.terraDonker} />
    <rect x="42" y="42" width="12" height="12" rx="3" fill={K.honing} />
    <path d="M24 30h14" stroke={K.wit} strokeWidth="4" {...S} opacity=".8" />
  </>,
  spelletjes: () => <>
    <rect x="12" y="36" width="72" height="40" rx="20" fill={K.lucht} />
    <path d="M28 50v12M22 56h12" stroke={K.wit} strokeWidth="6" {...S} />
    <circle cx="64" cy="51" r="5" fill={K.honing} /><circle cx="72" cy="61" r="5" fill={K.terra} />
    <path d="M48 36V24c0-6 6-8 12-8" stroke={K.diep} strokeWidth="5" {...S} fill="none" />
    <path d="M22 42c4-3 8-4 12-4" stroke={K.luchtLicht} strokeWidth="4" {...S} fill="none" />
  </>,
  filmpjes: () => <>
    <path d="M36 10l12 14 12-14" stroke={K.diep} strokeWidth="5" {...S} fill="none" />
    <rect x="10" y="24" width="76" height="54" rx="14" fill={K.terra} />
    <rect x="18" y="32" width="60" height="38" rx="8" fill={K.perzikLicht} />
    <path d="M42 42v18l16-9z" fill={K.terra} />
    <path d="M30 84h36" stroke={K.diep} strokeWidth="6" {...S} />
    <path d="M24 38h10" stroke={K.wit} strokeWidth="4" {...S} />
  </>,
  stickers: () => <>
    <rect x="14" y="12" width="60" height="74" rx="10" fill={K.blad} />
    <rect x="22" y="20" width="60" height="66" rx="10" fill={K.wit} />
    <path d="M52 28l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z" fill={K.honing} />
    <circle cx="38" cy="70" r="8" fill={K.lucht} /><circle cx="64" cy="70" r="8" fill={K.terra} />
    <path d="M82 66v10a10 10 0 0 1-10 10H62z" fill={K.luchtLicht} />
  </>,
  paartjes: () => <>
    <rect x="12" y="20" width="40" height="56" rx="8" fill={K.lucht} transform="rotate(-10 32 48)" />
    <rect x="44" y="20" width="40" height="56" rx="8" fill={K.wit} stroke={K.terra} strokeWidth="4" transform="rotate(8 64 48)" />
    <path d="M64 40c-4-6-14-2-10 6l10 10 10-10c4-8-6-12-10-6z" fill={K.terra} transform="rotate(8 64 48)" />
    <path d="M22 34l4 14M30 30l4 14" stroke={K.luchtLicht} strokeWidth="4" {...S} transform="rotate(-10 32 48)" />
  </>,
  ballonnen: () => <>
    <path d="M34 62c-2 10 6 14 2 26M62 58c2 10-6 16-2 28" stroke={K.diep} strokeWidth="3" {...S} fill="none" />
    <ellipse cx="34" cy="38" rx="20" ry="24" fill={K.terra} />
    <ellipse cx="62" cy="34" rx="20" ry="24" fill={K.lucht} />
    <path d="M30 62l4-2 4 2-4 4zM58 58l4-2 4 2-4 4z" fill={K.diep} />
    <path d="M54 20c-4 2-6 6-6 10M26 24c-4 2-6 6-6 10" stroke={K.wit} strokeWidth="4" {...S} fill="none" />
  </>,
  poetsen: () => <>
    <g transform="rotate(-35 48 48)">
      <rect x="42" y="30" width="12" height="62" rx="6" fill={K.lucht} />
      <rect x="40" y="10" width="16" height="24" rx="4" fill={K.wit} stroke={K.luchtLicht} strokeWidth="3" />
      <path d="M44 14v16M48 14v16M52 14v16" stroke={K.luchtLicht} strokeWidth="2" />
      <path d="M46 44v36" stroke={K.wit} strokeWidth="3" {...S} opacity=".7" />
    </g>
    <circle cx="22" cy="24" r="7" fill={K.wit} stroke={K.luchtLicht} strokeWidth="3" /><circle cx="14" cy="40" r="4" fill={K.wit} stroke={K.luchtLicht} strokeWidth="2" />
    <circle cx="78" cy="70" r="6" fill={K.wit} stroke={K.luchtLicht} strokeWidth="3" />
  </>,
  vlieguit: () => <>
    <path d="M12 66h52c-2 14-12 22-26 22S14 80 12 66z" fill={K.terra} />
    <path d="M20 76c12 3 24 3 36 0" stroke={K.perzik} strokeWidth="4" {...S} fill="none" />
    <ellipse cx="64" cy="34" rx="16" ry="14" fill={K.blad} />
    <path d="M60 30c-8-10-22-8-24 0 8 2 16 4 24 0z" fill={K.bladDonker} />
    <circle cx="70" cy="30" r="4" fill={K.wit} /><circle cx="71" cy="30" r="2" fill={K.diep} />
    <path d="M79 30l9 3-9 3z" fill={K.honing} />
    <path d="M40 56c6-4 10-8 14-12" stroke={K.luchtLicht} strokeWidth="4" strokeDasharray="1 8" {...S} />
  </>,
  kiezels: () => <>
    <ellipse cx="30" cy="66" rx="20" ry="14" fill={K.lucht} />
    <ellipse cx="66" cy="68" rx="18" ry="12" fill={K.terra} />
    <ellipse cx="48" cy="40" rx="18" ry="14" fill={K.honing} />
    <circle cx="66" cy="22" r="9" fill={K.blad} />
    <path d="M20 60c4-4 10-5 14-4M40 34c4-4 10-4 14-3" stroke={K.wit} strokeWidth="4" {...S} fill="none" />
  </>,
  puzzels: () => <>
    <path d="M14 30h20a8 8 0 1 1 16 0h16v18a8 8 0 1 1 0 16v18H14z" fill={K.honing} />
    <path d="M66 48a8 8 0 1 1 0 16" fill={K.honing} />
    <path d="M50 14h32v32H66a8 8 0 1 0-16 0z" fill={K.blad} transform="translate(4 -4)" />
    <path d="M22 40v20" stroke={K.wit} strokeWidth="5" {...S} />
  </>,
  pixels: () => <>
    {[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3].map((c) => {
      const kl = [K.lucht, K.honing, K.terra, K.blad, K.perzik, K.wit][(r * 3 + c * 2 + (r === c ? 2 : 0)) % 6];
      return <rect key={`${r}${c}`} x={14 + c * 17} y={14 + r * 17} width="15" height="15" rx="3" fill={kl} stroke={kl === K.wit ? K.luchtLicht : "none"} strokeWidth="2" />;
    }))}
  </>,
  salto: () => <>
    <path d="M14 18c20-12 50-12 68 6" stroke={K.perzik} strokeWidth="4" strokeDasharray="2 8" {...S} fill="none" />
    <rect x="30" y="34" width="34" height="50" rx="6" fill={K.honing} />
    <path d="M30 46h34" stroke={K.honingDonker} strokeWidth="4" />
    <rect x="52" y="20" width="5" height="18" rx="2" fill={K.terra} transform="rotate(12 54 28)" />
    <circle cx="41" cy="60" r="3.5" fill={K.diep} /><circle cx="53" cy="60" r="3.5" fill={K.diep} />
    <path d="M41 70c4 4 8 4 12 0" stroke={K.diep} strokeWidth="3.5" {...S} fill="none" />
    <path d="M36 52v24" stroke={K.wit} strokeWidth="3" {...S} opacity=".7" />
  </>,
  oogst: () => <>
    <path d="M8 84c20-6 60-6 80 0" stroke={K.honing} strokeWidth="8" {...S} />
    <rect x="14" y="44" width="50" height="22" rx="8" fill={K.terra} />
    <path d="M40 44V28h20l10 16z" fill={K.lucht} />
    <path d="M44 32h12l6 10H44z" fill={K.luchtLicht} />
    <circle cx="26" cy="70" r="12" fill={K.diep} /><circle cx="26" cy="70" r="5" fill={K.honing} />
    <circle cx="66" cy="72" r="9" fill={K.diep} /><circle cx="66" cy="72" r="4" fill={K.honing} />
    <path d="M70 52h14" stroke={K.diep} strokeWidth="5" {...S} />
  </>,
  feest: () => <>
    <path d="M14 86L40 30l26 26z" fill={K.terra} />
    <path d="M24 64l14 8M31 48l20 12" stroke={K.honing} strokeWidth="6" {...S} />
    <path d="M58 20c4-8 12-8 14 0M74 36c8-2 12 4 8 10M50 12l4-6" stroke={K.lucht} strokeWidth="5" fill="none" {...S} />
    <circle cx="84" cy="20" r="5" fill={K.blad} /><circle cx="66" cy="54" r="4" fill={K.honing} /><circle cx="86" cy="62" r="5" fill={K.perzik} />
    <ellipse cx="74" cy="80" rx="13" ry="10" fill={K.lucht} /><circle cx="83" cy="71" r="7" fill={K.lucht} />
    <circle cx="85" cy="70" r="2" fill={K.diep} /><path d="M89 72l5 2-5 2z" fill={K.honingDonker} />
  </>,
  // Samen spelen (spellen voor twee spelers)
  zee: () => <>
    <rect x="10" y="10" width="76" height="76" rx="12" fill={K.lucht} />
    <path d="M10 34h76M10 58h76M34 10v76M58 10v76" stroke={K.luchtLicht} strokeWidth="2" opacity=".7" />
    <path d="M20 66h28l-5 9H25z" fill={K.terra} /><path d="M33 66V48l11 14z" fill={K.wit} />
    <circle cx="70" cy="26" r="9" fill={K.wit} /><circle cx="70" cy="26" r="4" fill={K.terra} />
    <path d="M58 46c4-3 8-3 12 0s8 3 12 0" stroke={K.wit} strokeWidth="3" fill="none" {...S} />
  </>,
  hokjes: () => <>
    <rect x="10" y="10" width="76" height="76" rx="12" fill={K.zand} />
    <rect x="22" y="22" width="26" height="26" fill={K.honing} /><rect x="48" y="48" width="26" height="26" fill={K.lucht} />
    <path d="M22 22h52M22 48h52M22 74h26M22 22v52M48 22v52M74 22v26" stroke={K.diep} strokeWidth="4" {...S} />
    <path d="M74 48v26h-26" stroke={K.terra} strokeWidth="4" strokeDasharray="1 7" {...S} />
    {[22, 48, 74].map((x) => [22, 48, 74].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="4.5" fill={K.diep} />))}
  </>,
  samen: () => <>
    <circle cx="48" cy="48" r="38" fill={K.lucht} />
    <path d="M20 40c10-4 14 6 24 2s8-14 18-12 12 8 16 6M16 58c12 2 16-6 28-2s14 10 24 6" stroke={K.blad} strokeWidth="9" fill="none" {...S} />
    <circle cx="30" cy="70" r="11" fill={K.honing} /><circle cx="27" cy="68" r="2" fill={K.diep} /><circle cx="33" cy="68" r="2" fill={K.diep} />
    <path d="M27 73q3 3 6 0" stroke={K.diep} strokeWidth="2" fill="none" {...S} />
    <circle cx="68" cy="26" r="11" fill={K.terra} /><circle cx="65" cy="24" r="2" fill={K.wit} /><circle cx="71" cy="24" r="2" fill={K.wit} />
    <path d="M65 29q3 3 6 0" stroke={K.wit} strokeWidth="2" fill="none" {...S} />
    <path d="M40 62c8-8 14-18 20-26" stroke={K.wit} strokeWidth="3" strokeDasharray="2 6" fill="none" {...S} />
  </>,
  landjepik: () => <>
    <rect x="10" y="10" width="76" height="76" rx="12" fill={K.luchtLicht} />
    <path d="M10 50h30V30h30v36H86v8a12 12 0 0 1-12 12H22a12 12 0 0 1-12-12z" fill={K.blad} />
    <path d="M70 30v36" stroke={K.terra} strokeWidth="5" strokeDasharray="2 7" {...S} />
    <path d="M40 30V12" stroke={K.diep} strokeWidth="4" {...S} />
    <path d="M40 12h14l-4 5 4 5H40z" fill={K.honing} />
  </>,
  verhuizen: () => <>
    <rect x="34" y="12" width="28" height="16" rx="7" fill="none" stroke={K.diep} strokeWidth="6" />
    <rect x="12" y="26" width="72" height="56" rx="12" fill={K.terra} />
    <path d="M12 46h72" stroke={K.terraDonker} strokeWidth="5" />
    <circle cx="66" cy="62" r="11" fill={K.lucht} /><path d="M58 60c4 2 10 2 16-2M66 51v22" stroke={K.wit} strokeWidth="3" {...S} fill="none" />
    <rect x="22" y="54" width="22" height="14" rx="4" fill={K.honing} />
    <path d="M20 34h20" stroke={K.perzik} strokeWidth="5" {...S} />
  </>,
  uitjes: () => <>
    <path d="M48 46L26 86M48 46l22 40" stroke={K.diep} strokeWidth="6" {...S} />
    <circle cx="48" cy="44" r="30" fill="none" stroke={K.lucht} strokeWidth="6" />
    <path d="M48 14v60M18 44h60M27 23l42 42M69 23L27 65" stroke={K.luchtLicht} strokeWidth="3" />
    <rect x="40" y="6" width="16" height="12" rx="4" fill={K.terra} /><rect x="74" y="36" width="16" height="12" rx="4" fill={K.honing} />
    <rect x="40" y="70" width="16" height="12" rx="4" fill={K.blad} /><rect x="6" y="36" width="16" height="12" rx="4" fill={K.perzik} />
    <circle cx="48" cy="44" r="6" fill={K.diep} /><path d="M18 86h60" stroke={K.diep} strokeWidth="6" {...S} />
  </>,
  koffer: () => <>
    <path d="M36 26v-8a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v8" stroke={K.diep} strokeWidth="6" fill="none" {...S} />
    <rect x="12" y="26" width="72" height="54" rx="12" fill={K.terra} />
    <path d="M32 26v54M64 26v54" stroke={K.terraDonker} strokeWidth="6" />
    <circle cx="26" cy="84" r="5" fill={K.diep} /><circle cx="70" cy="84" r="5" fill={K.diep} />
    <circle cx="48" cy="52" r="11" fill={K.lucht} /><path d="M37 52h22M48 41c-5 6-5 16 0 22M48 41c5 6 5 16 0 22" stroke={K.wit} strokeWidth="2.5" fill="none" />
    <path d="M20 34h6" stroke={K.perzik} strokeWidth="4" {...S} />
  </>,
  verhaal: () => <>
    <path d="M48 34c-10-8-26-10-38-8v52c12-2 28 0 38 8 10-8 26-10 38-8V26c-12-2-28 0-38 8z" fill={K.perzik} />
    <path d="M48 36c-8-6-20-8-32-6v42c12-2 24 0 32 6zM48 36c8-6 20-8 32-6v42c-12-2-24 0-32 6z" fill={K.wit} />
    <path d="M22 62l10-10 8 8 6-6" stroke={K.blad} strokeWidth="4" fill="none" {...S} />
    <path d="M56 58c8-2 14-8 18-14" stroke={K.lucht} strokeWidth="3" strokeDasharray="1 6" {...S} fill="none" />
    <path d="M72 38l8 2-5 6z" fill={K.terra} />
    <path d="M48 8l9 7v11H39V15z" fill={K.honing} /><rect x="45" y="18" width="6" height="8" fill={K.terra} />
  </>,
  community: () => <>
    <circle cx="30" cy="40" r="12" fill={K.honing} /><path d="M12 76a18 18 0 0 1 36 0z" fill={K.honing} />
    <circle cx="66" cy="40" r="12" fill={K.blad} /><path d="M48 76a18 18 0 0 1 36 0z" fill={K.blad} />
    <circle cx="48" cy="34" r="13" fill={K.terra} /><path d="M28 80a20 20 0 0 1 40 0z" fill={K.terra} />
    <path d="M58 6h26a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6h-4l-6 6v-6H58a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6z" fill={K.lucht} />
    <path d="M62 15h18" stroke={K.wit} strokeWidth="4" {...S} />
  </>,
  prikbord: () => <>
    <rect x="8" y="14" width="80" height="66" rx="8" fill={K.honingDonker} />
    <rect x="14" y="20" width="68" height="54" rx="4" fill={K.honing} />
    <rect x="20" y="28" width="26" height="22" rx="2" fill={K.wit} transform="rotate(-5 33 39)" />
    <rect x="50" y="26" width="26" height="20" rx="2" fill={K.luchtLicht} transform="rotate(4 63 36)" />
    <rect x="44" y="50" width="28" height="18" rx="2" fill={K.perzikLicht} transform="rotate(-3 58 59)" />
    <path d="M25 37h16M25 43h11" stroke={K.diep} strokeWidth="3" {...S} />
    <circle cx="33" cy="29" r="4" fill={K.terra} /><circle cx="63" cy="27" r="4" fill={K.blad} /><circle cx="58" cy="51" r="4" fill={K.navy} />
    <path d="M18 24h10" stroke={K.wit} strokeWidth="3" {...S} />
  </>,
  microfoon: () => <>
    <rect x="34" y="8" width="28" height="48" rx="14" fill={K.terra} />
    <path d="M34 26h10M34 36h10M52 26h10M52 36h10" stroke={K.terraDonker} strokeWidth="3" {...S} />
    <path d="M22 42a26 26 0 0 0 52 0" stroke={K.diep} strokeWidth="6" fill="none" {...S} />
    <path d="M48 68v14M34 84h28" stroke={K.diep} strokeWidth="6" {...S} />
    <path d="M40 16v14" stroke={K.perzik} strokeWidth="4" {...S} />
    <path d="M80 20c4 4 4 12 0 16M86 14c8 8 8 20 0 28" stroke={K.honing} strokeWidth="4" fill="none" {...S} />
  </>,
  kindplus: () => <>
    <circle cx="40" cy="34" r="16" fill={K.honing} />
    <path d="M14 84a26 26 0 0 1 52 0z" fill={K.lucht} />
    <path d="M30 30c2-8 14-10 20-4" stroke={K.honingDonker} strokeWidth="5" fill="none" {...S} />
    <circle cx="70" cy="56" r="16" fill={K.blad} />
    <path d="M70 48v16M62 56h16" stroke={K.wit} strokeWidth="5" {...S} />
  </>,
  tandwiel: () => <>
    <g transform="translate(48 48)">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x="-7" y="-40" width="14" height="18" rx="4" fill={K.navy} transform={`rotate(${a})`} />)}
      <circle r="28" fill={K.navy} /><circle r="13" fill={K.honing} /><circle r="6" fill={K.navy} />
      <path d="M-18-12a22 22 0 0 1 10-8" stroke={K.luchtLicht} strokeWidth="4" fill="none" {...S} />
    </g>
  </>,
  // Spellenkast
  kast: () => <>
    <rect x="12" y="10" width="72" height="78" rx="10" fill={K.terra} />
    <rect x="18" y="16" width="60" height="66" rx="6" fill={K.perzikLicht} />
    <path d="M18 48h60" stroke={K.terra} strokeWidth="5" />
    <rect x="22" y="28" width="22" height="18" rx="3" fill={K.lucht} /><rect x="46" y="22" width="26" height="24" rx="3" fill={K.blad} />
    <rect x="22" y="58" width="16" height="22" rx="3" fill={K.honing} />
    <rect x="44" y="62" width="22" height="18" rx="5" fill={K.wit} /><circle cx="50" cy="68" r="2.5" fill={K.diep} /><circle cx="60" cy="74" r="2.5" fill={K.diep} />
    <path d="M24 30v12" stroke={K.wit} strokeWidth="3" {...S} />
  </>,
  drieopeentak: () => <>
    <path d="M10 30h76M10 54h76M34 8v76M60 8v76" stroke={K.perzikLicht} strokeWidth="5" {...S} />
    <path d="M14 26c0-10 8-14 16-14 0 8-6 14-16 14z" fill={K.blad} /><path d="M40 50c0-10 8-14 16-14 0 8-6 14-16 14z" fill={K.blad} />
    <path d="M66 76c0-10 8-14 16-14 0 8-6 14-16 14z" fill={K.blad} />
    <circle cx="74" cy="20" r="9" fill={K.terra} /><circle cx="22" cy="72" r="9" fill={K.terra} />
    <path d="M12 16l74 66" stroke={K.honing} strokeWidth="5" {...S} opacity=".9" />
  </>,
  vierinhetnest: () => <>
    <rect x="8" y="18" width="80" height="66" rx="12" fill={K.lucht} />
    {[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((k) => {
      const kl = [[0, 0, 0, 2], [0, 0, 2, 1], [1, 2, 1, 1]][r][k];
      return <circle key={`${r}${k}`} cx={22 + k * 17.5} cy={36 + r * 18} r="7" fill={kl === 1 ? K.blad : kl === 2 ? K.terra : K.luchtLicht} />;
    }))}
    <circle cx="74" cy="10" r="7" fill={K.blad} /><path d="M74 20v4" stroke={K.wit} strokeWidth="3" {...S} />
    <path d="M14 26h10" stroke={K.wit} strokeWidth="4" {...S} />
  </>,
  vogelzang: () => <>
    <path d="M10 70h76" stroke={K.terraDonker} strokeWidth="6" {...S} />
    {[[26, K.lucht], [70, K.terra]].map(([x, kl]) => <g key={x as number}>
      <ellipse cx={x as number} cy="54" rx="14" ry="13" fill={kl as string} />
      <circle cx={(x as number) + 5} cy="49" r="3.5" fill={K.wit} /><circle cx={(x as number) + 6} cy="49" r="1.8" fill={K.diep} />
      <path d={`M${(x as number) + 12} 50l8-3-3 5 3 5z`} fill={K.perzik} />
    </g>)}
    <path d="M44 34v-20l14-4v18" stroke={K.navy} strokeWidth="4" fill="none" {...S} />
    <ellipse cx="40" cy="34" rx="5" ry="4" fill={K.navy} /><ellipse cx="54" cy="28" rx="5" ry="4" fill={K.navy} />
    <circle cx="80" cy="20" r="3" fill={K.honing} /><circle cx="14" cy="26" r="3" fill={K.honing} />
  </>,
  kiekeboemollen: () => <>
    <ellipse cx="48" cy="78" rx="38" ry="10" fill="#6b4a2f" />
    <ellipse cx="48" cy="56" rx="22" ry="26" fill="#7a5a43" />
    <ellipse cx="48" cy="64" rx="12" ry="10" fill={K.perzikLicht} />
    <circle cx="40" cy="48" r="4.5" fill={K.wit} /><circle cx="56" cy="48" r="4.5" fill={K.wit} />
    <circle cx="41" cy="49" r="2.2" fill={K.diep} /><circle cx="57" cy="49" r="2.2" fill={K.diep} />
    <ellipse cx="48" cy="59" rx="5" ry="3.5" fill={K.terra} />
    <ellipse cx="48" cy="80" rx="38" ry="8" fill={K.blad} /><path d="M18 78h14" stroke="#5cbd86" strokeWidth="4" {...S} />
  </>,
  schuifplaatje: () => <>
    {[[10, 10, K.luchtLicht], [38, 10, K.lucht], [66, 10, K.honing], [10, 38, K.blad], [38, 38, K.luchtLicht], [10, 66, K.bladDonker], [38, 66, K.blad], [66, 66, K.blad]].map(([x, y, kl], i) =>
      <rect key={i} x={x as number} y={y as number} width="24" height="24" rx="6" fill={kl as string} />)}
    <rect x="66" y="38" width="24" height="24" rx="6" fill="none" stroke={K.perzik} strokeWidth="3" strokeDasharray="4 4" />
    <path d="M56 50h8M60 46l4 4-4 4" stroke={K.terra} strokeWidth="4" fill="none" {...S} />
    <path d="M14 14h8" stroke={K.wit} strokeWidth="3" {...S} />
  </>,
  lantaarntjes: () => <>
    {[[28, 50], [68, 50]].map(([x, y], i) => <g key={i}>
      <circle cx={x} cy={y} r="20" fill={K.honing} opacity={i ? .15 : .35} />
      <path d={`M${x - 8} ${y - 22}h16`} stroke={K.diep} strokeWidth="5" {...S} />
      <rect x={x - 12} y={y - 16} width="24" height="30" rx="8" fill={i ? "#8a9bb0" : K.honing} />
      {!i && <path d={`M${x} ${y - 6}c4 5 4 9 0 12-4-3-4-7 0-12z`} fill={K.terra} />}
      <path d={`M${x - 8} ${y + 14}h16`} stroke={K.diep} strokeWidth="5" {...S} />
    </g>)}
    <path d="M22 38v12" stroke={K.wit} strokeWidth="3" {...S} />
  </>,
  kronkelworm: () => <>
    {[[18, 70], [30, 64], [40, 54], [46, 42], [56, 34], [68, 32]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 5 ? 12 : 10} fill={i % 2 ? K.blad : "#5cbd86"} />)}
    <circle cx="70" cy="28" r="3" fill={K.diep} /><circle cx="74" cy="34" r="3" fill={K.diep} />
    <circle cx="80" cy="66" r="9" fill={K.terra} /><path d="M80 57c0-4 3-6 6-6" stroke={K.bladDonker} strokeWidth="3" fill="none" {...S} />
    <path d="M76 62a5 5 0 0 1 3-3" stroke={K.perzikLicht} strokeWidth="3" fill="none" {...S} />
  </>,
  nestjesstapelen: () => <>
    {[[10, 10, "#f8d6c2", "2"], [50, 10, K.perzik, "4"], [10, 50, K.honing, "8"], [50, 50, K.terra, "16"]].map(([x, y, kl, t]) => <g key={t as string}>
      <rect x={x as number} y={y as number} width="36" height="36" rx="10" fill={kl as string} />
      <text x={(x as number) + 18} y={(y as number) + 25} fontSize={(t as string).length > 1 ? 16 : 20} fill={t === "16" ? K.wit : K.diep} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">{t}</text>
    </g>)}
    <path d="M16 16h10" stroke={K.wit} strokeWidth="3" {...S} />
  </>,
  schelpenstrand: () => <>
    <rect x="8" y="12" width="80" height="72" rx="14" fill="#f3e2b0" />
    <path d="M8 30c14-8 26 6 40-2s26-8 40 0V26a14 14 0 0 0-14-14H22A14 14 0 0 0 8 26z" fill={K.lucht} />
    <path d="M30 70a14 14 0 0 1 28 0z" fill={K.perzik} /><path d="M44 56v14M37 59l4 11M51 59l-4 11" stroke={K.wit} strokeWidth="2.5" {...S} />
    <ellipse cx="70" cy="50" rx="9" ry="6" fill={K.terra} /><circle cx="67" cy="44" r="2" fill={K.diep} /><circle cx="73" cy="44" r="2" fill={K.diep} />
    <text x="24" y="54" fontSize="16" fill={K.lucht} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">2</text>
  </>,
  raadhetwoord: () => <>
    {[[30, K.lucht], [48, K.honing], [66, K.terra]].map(([x, kl], i) => <g key={i}>
      <path d={`M${x} ${40}L48 66`} stroke={K.diep} strokeWidth="1.5" opacity=".5" />
      <ellipse cx={x as number} cy={i === 1 ? 22 : 30} rx="11" ry="13" fill={kl as string} />
    </g>)}
    <path d="M34 64h28l-4 18H38z" fill={K.terra} /><path d="M34 70h28" stroke={K.perzik} strokeWidth="3" />
    <rect x="10" y="86" width="14" height="4" rx="2" fill={K.navy} /><rect x="28" y="86" width="14" height="4" rx="2" fill={K.navy} />
    <rect x="54" y="86" width="14" height="4" rx="2" fill={K.navy} /><rect x="72" y="86" width="14" height="4" rx="2" fill={K.navy} />
    <text x="49" y="91" fontSize="12" fill={K.navy} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">?</text>
  </>,
  // Puzzels (elk een eigen icoon, zelfde regels als de vakken)
  sudoku: () => <>
    <rect x="10" y="10" width="76" height="76" rx="14" fill={K.wit} />
    <rect x="10" y="10" width="38" height="38" rx="14" fill={K.luchtLicht} /><rect x="48" y="48" width="38" height="38" rx="14" fill={K.luchtLicht} />
    <path d="M48 14v68M14 48h68" stroke={K.lucht} strokeWidth="5" {...S} />
    <text x="29" y="38" fontSize="22" fill={K.diep} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">1</text><text x="67" y="38" fontSize="22" fill={K.terra} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">2</text>
    <text x="29" y="76" fontSize="22" fill={K.terra} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">2</text><text x="67" y="76" fontSize="22" fill={K.diep} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">1</text>
  </>,
  woordzoeker: () => <>
    <rect x="8" y="12" width="64" height="64" rx="12" fill={K.perzikLicht} />
    <rect x="13" y="35" width="54" height="18" rx="9" fill={K.honing} />
    {[..."ABCD"].map((l, c) => <text key={`a${c}`} x={22 + c * 12.5} y="29" fontSize="13" fill={K.terra} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">{l}</text>)}
    {[..."NEST"].map((l, c) => <text key={`b${c}`} x={22 + c * 12.5} y="49" fontSize="13" fill={K.diep} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">{l}</text>)}
    <text x="22" y="69" fontSize="13" fill={K.terra} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">K</text><text x="34.5" y="69" fontSize="13" fill={K.terra} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">I</text>
    <circle cx="64" cy="62" r="16" fill="#ffffffb0" stroke={K.lucht} strokeWidth="7" />
    <path d="M76 74l10 10" stroke={K.navy} strokeWidth="9" {...S} />
    <path d="M56 57a10 10 0 0 1 6-5" stroke={K.wit} strokeWidth="4" fill="none" {...S} />
  </>,
  kamers: () => <>
    <rect x="10" y="10" width="44" height="34" rx="9" fill={K.terra} />
    <rect x="58" y="10" width="28" height="76" rx="9" fill={K.honing} />
    <rect x="10" y="48" width="44" height="38" rx="9" fill={K.lucht} />
    <text x="32" y="35" fontSize="22" fill={K.wit} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">4</text><text x="72" y="56" fontSize="22" fill={K.diep} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">3</text>
    <text x="32" y="75" fontSize="22" fill={K.wit} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">6</text>
    <path d="M17 18h14" stroke={K.perzikLicht} strokeWidth="4" {...S} />
  </>,
  zonmaan: () => <>
    {[-60, -30, 0, 30, 60].map((a) => <path key={a} d="M48 8v10" stroke={K.honing} strokeWidth="6" {...S} transform={`rotate(${a - 90} 48 48)`} />)}
    <path d="M48 18a30 30 0 0 0 0 60z" fill={K.honing} />
    <path d="M48 18a30 30 0 0 1 0 60z" fill={K.navy} />
    <path d="M64 30a18 18 0 1 0 4 32 20 20 0 0 1-4-32z" fill="#f3e2b0" />
    <circle cx="72" cy="34" r="2.5" fill={K.wit} />
    <path d="M30 34a16 16 0 0 1 8-8" stroke={K.wit} strokeWidth="4" fill="none" {...S} />
  </>,
  tentjes: () => <>
    <rect x="6" y="74" width="84" height="12" rx="6" fill={K.blad} />
    <path d="M12 78L40 30l28 48z" fill={K.terra} />
    <path d="M40 30l-9 48h18z" fill={K.terraDonker} />
    <path d="M40 30l-6-10M40 30l6-10" stroke={K.diep} strokeWidth="4" {...S} />
    <rect x="73" y="58" width="6" height="18" rx="2" fill={K.terraDonker} />
    <circle cx="76" cy="48" r="13" fill={K.blad} /><circle cx="71" cy="44" r="4" fill="#5cbd86" />
    <path d="M22 66l8-14" stroke={K.perzik} strokeWidth="4" {...S} />
  </>,
  bruggen: () => <>
    <rect x="6" y="12" width="84" height="72" rx="16" fill={K.luchtLicht} />
    <path d="M38 32h20M24 46v12" stroke={K.terra} strokeWidth="8" {...S} />
    <path d="M43 28v8M48 28v8M53 28v8" stroke={K.perzikLicht} strokeWidth="2.5" {...S} />
    <circle cx="24" cy="32" r="14" fill={K.blad} /><circle cx="72" cy="32" r="14" fill={K.blad} /><circle cx="24" cy="70" r="12" fill={K.blad} />
    <text x="24" y="38" fontSize="16" fill={K.wit} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">2</text><text x="72" y="38" fontSize="16" fill={K.wit} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">1</text>
    <text x="24" y="76" fontSize="15" fill={K.wit} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">1</text>
    <path d="M50 66c6-4 11 4 17 0s11 4 17 0" stroke={K.lucht} strokeWidth="4" fill="none" {...S} />
  </>,
  doolhof: () => <>
    <rect x="8" y="8" width="80" height="80" rx="16" fill={K.perzikLicht} />
    <path d="M22 22h52v24M22 36v38h22M74 74H58V58M36 36v24M36 36h24v24H48" stroke={K.navy} strokeWidth="6" fill="none" {...S} />
    <circle cx="15" cy="29" r="5" fill={K.blad} />
    <path d="M67 64l2.4 5 5.6.6-4.2 3.8 1.2 5.6-5-2.8-5 2.8 1.2-5.6-4.2-3.8 5.6-.6z" fill={K.honing} transform="translate(-21 -6)" />
    <path d="M16 15h10" stroke={K.wit} strokeWidth="4" {...S} />
  </>,
  verbind: () => <>
    <path d="M48 12L58 38 86 38 63 54 72 82 48 65 24 82 33 54 10 38 38 38z" fill="none" stroke={K.lucht} strokeWidth="4" strokeDasharray="1 8" {...S} />
    <path d="M48 12L58 38 86 38 63 54" fill="none" stroke={K.terra} strokeWidth="5" {...S} />
    {[[48, 12], [58, 38], [86, 38], [63, 54], [72, 82], [48, 65], [24, 82], [33, 54], [10, 38], [38, 38]].map(([x, y], i) =>
      <circle key={i} cx={x} cy={y} r={i < 4 ? 6 : 5} fill={i < 4 ? K.terra : K.navy} />)}
    <g transform="rotate(35 50 62)"><rect x="44" y="40" width="12" height="30" rx="3" fill={K.honing} /><path d="M44 70h12l-6 10z" fill={K.perzikLicht} /><path d="M47.5 76h5L50 80z" fill={K.diep} /></g>
  </>,
  rebus: () => <>
    <rect x="6" y="22" width="40" height="50" rx="12" fill={K.wit} />
    <path d="M26 36c-10 0-14 10-12 18s8 12 12 12 10-4 12-12-2-18-12-18z" fill={K.blad} />
    <path d="M26 36c0-6 4-8 8-8" stroke={K.bladDonker} strokeWidth="4" fill="none" {...S} />
    <path d="M18 50a8 8 0 0 1 4-6" stroke={K.wit} strokeWidth="3.5" fill="none" {...S} />
    <rect x="52" y="22" width="38" height="50" rx="12" fill={K.honing} />
    <text x="71" y="60" fontSize="30" fill={K.diep} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">?</text>
  </>,
  kruiswoord: () => <>
    {[8, 30, 52, 74].map((x, i) => <rect key={`h${i}`} x={x} y="38" width="20" height="20" rx="5" fill={i === 2 ? K.honing : K.lucht} />)}
    {[10, 66].map((y, i) => <rect key={`v${i}`} x="52" y={y} width="20" height="20" rx="5" fill={K.terra} />)}
    {[..."NEST"].map((l, i) => <text key={i} x={18 + i * 22} y="53" fontSize="14" fill={i === 2 ? K.diep : K.wit} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">{l}</text>)}
    <text x="62" y="25" fontSize="14" fill={K.wit} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">Z</text><text x="62" y="81" fontSize="14" fill={K.wit} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">N</text>
    <path d="M12 42h6" stroke={K.luchtLicht} strokeWidth="3" {...S} />
  </>,
  tegenpolen: () => <>
    <circle cx="30" cy="44" r="22" fill={K.lucht} /><circle cx="74" cy="50" r="11" fill={K.terra} />
    <path d="M20 34a12 12 0 0 1 8-6" stroke={K.wit} strokeWidth="4" fill="none" {...S} />
    <path d="M30 80h40M30 80l7-7M30 80l7 7M70 80l-7-7M70 80l-7 7" stroke={K.navy} strokeWidth="5" fill="none" {...S} />
  </>,
  cijferleggen: () => <>
    <rect x="8" y="12" width="80" height="44" rx="12" fill={K.perzikLicht} />
    {[0, 1, 2].map((i) => <rect key={i} x={16 + i * 22} y="22" width="18" height="24" rx="5" fill={i < 2 ? K.lucht : K.wit} />)}
    <text x="25" y="40" fontSize="16" fill={K.wit} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">4</text><text x="47" y="40" fontSize="16" fill={K.wit} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">2</text>
    <g transform="rotate(-8 62 72)"><rect x="50" y="58" width="22" height="28" rx="6" fill={K.honing} /><text x="61" y="78" fontSize="18" fill={K.diep} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" textAnchor="middle">7</text></g>
    <path d="M80 50c2 8-2 14-8 16" stroke={K.terra} strokeWidth="4" fill="none" {...S} /><path d="M71 61l1 5 5-1" stroke={K.terra} strokeWidth="4" fill="none" {...S} />
  </>,
  verschillen: () => <>
    {[6, 50].map((x, i) => <g key={x}>
      <rect x={x} y="14" width="40" height="52" rx="10" fill={K.luchtLicht} />
      <path d={`M${x} 52c12-8 22-8 40 0v4a10 10 0 0 1-10 10H${x + 10}a10 10 0 0 1-10-10z`} fill={K.blad} />
      {i === 0 && <circle cx={x + 28} cy="30" r="7" fill={K.honing} />}
      <circle cx={x + 12} cy="32" r="4" fill={K.wit} />
    </g>)}
    <circle cx="78" cy="30" r="12" fill="none" stroke={K.terra} strokeWidth="4.5" strokeDasharray="5 4" />
    <circle cx="38" cy="76" r="10" fill={K.wit} stroke={K.navy} strokeWidth="5" /><path d="M45 83l8 8" stroke={K.navy} strokeWidth="6" {...S} />
  </>,
  speurneus: () => <>
    <rect x="10" y="14" width="50" height="62" rx="8" fill={K.wit} />
    {[28, 42, 56].map((y, i) => <g key={y}><path d={`M18 ${y}h8`} stroke={i === 1 ? K.terra : K.blad} strokeWidth="4" {...S} /><path d={`M32 ${y}h20`} stroke={K.luchtLicht} strokeWidth="4" {...S} /></g>)}
    <circle cx="60" cy="56" r="18" fill={K.luchtLicht} stroke={K.navy} strokeWidth="6" /><path d="M73 69l14 14" stroke={K.navy} strokeWidth="8" {...S} />
    <path d="M52 50a9 9 0 0 1 7-6" stroke={K.wit} strokeWidth="4" fill="none" {...S} />
  </>,
  klusjes: () => <>
    <path d="M62 10L44 52" stroke={K.terraDonker} strokeWidth="7" {...S} />
    <path d="M30 48l26 10-8 24c-1 3-4 4-7 3L18 76c-3-1-4-4-3-7z" fill={K.honing} />
    <path d="M24 66l20 8M28 56l-4 12M38 60l-4 12M48 64l-4 12" stroke={K.honingDonker} strokeWidth="4" {...S} />
    <path d="M74 52l4 9 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill={K.blad} />
    <path d="M72 20l3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1z" fill={K.lucht} />
    <path d="M34 52l14 5" stroke={K.wit} strokeWidth="4" {...S} opacity=".8" />
  </>,
  spaarpot: () => <>
    <rect x="40" y="8" width="18" height="18" rx="9" fill={K.honing} />
    <path d="M44 17h10" stroke={K.honingDonker} strokeWidth="3" {...S} />
    <ellipse cx="46" cy="56" rx="34" ry="26" fill={K.perzik} />
    <circle cx="76" cy="54" r="10" fill={K.perzik} /><circle cx="78" cy="54" r="5" fill={K.terra} />
    <path d="M26 34l-4-10 12 4" fill={K.perzik} />
    <rect x="38" y="32" width="18" height="5" rx="2.5" fill={K.terraDonker} />
    <path d="M28 76v10M60 76v10" stroke={K.terra} strokeWidth="8" {...S} />
    <circle cx="60" cy="48" r="3.5" fill={K.diep} />
    <path d="M20 54a24 24 0 0 1 10-14" stroke={K.perzikLicht} strokeWidth="4" {...S} fill="none" />
  </>,
  // Bellen met opa en oma: een tablet met een blij gezicht en een telefoonhoorn.
  bellen: () => <>
    <rect x="12" y="14" width="58" height="68" rx="10" fill={K.navy} />
    <rect x="18" y="20" width="46" height="52" rx="6" fill={K.luchtLicht} />
    <circle cx="41" cy="40" r="11" fill={K.perzik} />
    <path d="M30 34c2-8 20-8 22 0" stroke={K.wit} strokeWidth="5" fill="none" {...S} />
    <circle cx="37" cy="40" r="1.8" fill={K.diep} /><circle cx="45" cy="40" r="1.8" fill={K.diep} />
    <path d="M37 45q4 3 8 0" stroke={K.diep} strokeWidth="2" fill="none" {...S} />
    <path d="M26 72c0-10 7-15 15-15s15 5 15 15z" fill={K.terra} />
    <circle cx="70" cy="66" r="18" fill={K.blad} />
    <path d="M62 60c1 8 7 14 15 15l3-4-5-4-3 2c-3-1-5-3-6-6l2-3-4-5z" fill={K.wit} />
    <path d="M22 26a8 8 0 0 1 6-4" stroke={K.wit} strokeWidth="3" fill="none" {...S} opacity=".7" />
  </>,
  // Dam in het Nest: een damboard met eitjes en een kroontje.
  dammen: () => <>
    <rect x="12" y="12" width="72" height="72" rx="10" fill={K.perzikLicht} />
    {[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3].map((c) => (r + c) % 2 ? <rect key={`${r}${c}`} x={12 + c * 18} y={12 + r * 18} width="18" height="18" fill={K.terra} opacity=".55" /> : null))}
    <ellipse cx="39" cy="60" rx="11" ry="13" fill={K.honing} /><ellipse cx="35" cy="55" rx="3" ry="4" fill={K.wit} opacity=".6" />
    <ellipse cx="57" cy="38" rx="11" ry="13" fill={K.terra} /><ellipse cx="53" cy="33" rx="3" ry="4" fill={K.wit} opacity=".6" />
    <path d="M47 20l4 6 6-7 6 7 4-6v10H47z" fill={K.honingDonker} />
  </>,
  // Koningsjacht: een koningsstuk met een kroon.
  koningsjacht: () => <>
    <circle cx="48" cy="48" r="38" fill={K.luchtLicht} />
    <path d="M30 80h36l-4-10H34z" fill={K.navy} />
    <path d="M36 70c2-12 4-22 2-30h20c-2 8 0 18 2 30z" fill={K.navy} />
    <ellipse cx="48" cy="40" rx="14" ry="5" fill={K.diep} />
    <path d="M34 34l4-14 6 8 4-12 4 12 6-8 4 14z" fill={K.honing} />
    <circle cx="48" cy="14" r="3.5" fill={K.honing} />
    <path d="M40 50v14" stroke={K.wit} strokeWidth="3" {...S} opacity=".5" />
  </>,
  bessenflipper: () => <>
    <path d="M14 90V26l14-16h40l14 16v64" fill={K.luchtLicht} stroke={K.terraDonker} strokeWidth="5" {...S} />
    <circle cx="34" cy="36" r="9" fill="#6b4a2f" /><circle cx="62" cy="36" r="9" fill="#6b4a2f" /><circle cx="48" cy="54" r="9" fill="#6b4a2f" />
    <path d="M24 78l14 6M72 78l-14 6" stroke={K.bladDonker} strokeWidth="7" {...S} />
    <circle cx="56" cy="68" r="6" fill={K.terra} />
  </>,
  takkentouwtjes: () => <>
    <path d="M48 88V20" stroke={K.terraDonker} strokeWidth="8" {...S} />
    <path d="M48 50L20 34M48 36l26-14M48 66l24-10" stroke={K.terraDonker} strokeWidth="5" {...S} />
    <circle cx="20" cy="32" r="9" fill={K.blad} /><circle cx="76" cy="22" r="10" fill={K.blad} /><circle cx="74" cy="56" r="8" fill={K.blad} />
    <path d="M30 86c6-10-4-20 2-30s-2-20 4-30" stroke={K.honing} strokeWidth="4" strokeDasharray="5 4" fill="none" {...S} />
    <circle cx="48" cy="14" r="8" fill={K.terra} />
  </>,
  nestjestoren: () => <>
    <path d="M10 84h76" stroke={K.terraDonker} strokeWidth="6" {...S} />
    {[20, 48, 76].map((x) => <path key={x} d={`M${x} 82V30`} stroke={K.diep} strokeWidth="4" {...S} />)}
    <rect x="6" y="70" width="28" height="11" rx="5" fill={K.lucht} /><rect x="10" y="59" width="20" height="11" rx="5" fill={K.blad} />
    <rect x="13" y="48" width="14" height="11" rx="5" fill={K.honing} /><rect x="40" y="70" width="16" height="11" rx="5" fill={K.terra} />
  </>,
  verfplas: () => <>
    {[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3].map((k) => {
      const kl = [[K.lucht, K.lucht, K.honing, K.blad], [K.lucht, K.terra, K.honing, K.blad], [K.honing, K.terra, K.lucht, K.lucht], [K.blad, K.blad, K.terra, K.honing]][r][k];
      return <rect key={`${r}${k}`} x={10 + k * 19} y={10 + r * 19} width="18" height="18" rx="4" fill={kl} />;
    }))}
    <path d="M70 88l14-30" stroke={K.diep} strokeWidth="6" {...S} /><path d="M84 58l4-10" stroke={K.lucht} strokeWidth="8" {...S} />
  </>,
  hogerlager: () => <>
    <rect x="10" y="20" width="36" height="52" rx="8" fill={K.wit} stroke={K.diep} strokeWidth="4" />
    <rect x="50" y="20" width="36" height="52" rx="8" fill={K.terra} />
    <path d="M60 44c0-10 8-14 16-14 0 8-6 14-16 14z" fill={K.perzikLicht} />
    <text x="28" y="55" textAnchor="middle" fontSize="26" fontWeight="800" fill={K.diep}>7</text>
    <path d="M38 12l10-8 10 8M38 82l10 8 10-8" stroke={K.blad} strokeWidth="5" fill="none" {...S} />
  </>,
  watkomterna: () => <>
    <circle cx="16" cy="48" r="10" fill={K.terra} /><rect x="30" y="38" width="20" height="20" rx="4" fill={K.honing} />
    <circle cx="64" cy="48" r="10" fill={K.terra} />
    <rect x="72" y="32" width="20" height="32" rx="8" fill={K.wit} stroke={K.lucht} strokeWidth="3" strokeDasharray="4 3" />
    <text x="82" y="56" textAnchor="middle" fontSize="20" fontWeight="800" fill={K.lucht}>?</text>
  </>,
  dagennacht: () => <>
    <rect x="10" y="10" width="76" height="76" rx="12" fill={K.blad} />
    {[[30, 30, K.wit], [66, 30, K.diep], [30, 66, K.diep], [66, 66, K.wit], [48, 48, K.honing]].map(([x, y, kl], i) =>
      <circle key={i} cx={x as number} cy={y as number} r="13" fill={kl as string} />)}
    <path d="M48 41a7 7 0 1 0 6 10 6 6 0 0 1-6-10z" fill={K.diep} />
  </>,
  zaadjeszaaien: () => <>
    <rect x="6" y="26" width="84" height="44" rx="22" fill="#8a5a3c" />
    {[24, 42, 60, 78].map((x) => <ellipse key={x} cx={x - 6} cy="48" rx="7" ry="12" fill="#6b4a2f" />)}
    {[[16, 44], [20, 50], [36, 46], [54, 50], [58, 44], [72, 48]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill={K.honing} />)}
    <path d="M30 18c4-8 12-8 16 0" stroke={K.blad} strokeWidth="4" fill="none" {...S} />
  </>,
  kleurcode: () => <>
    {[[K.terra, K.honing, K.blad, K.lucht], [K.honing, K.honing, K.blad, K.terra]].map((rij, r) => rij.map((kl, k) =>
      <ellipse key={`${r}${k}`} cx={16 + k * 18} cy={30 + r * 30} rx="7" ry="9" fill={kl} />))}
    {[[84, 24, 1], [84, 36, 0], [84, 54, 1], [84, 66, 1]].map(([x, y, vol], i) =>
      <circle key={i} cx={x} cy={y} r="4.5" fill={vol ? K.diep : "none"} stroke={K.diep} strokeWidth="2" />)}
  </>,
  // Spellenkast pakket 2 (uit het oude spellenportaal)
  tellen: () => <>
    <rect x="10" y="14" width="76" height="68" rx="14" fill={K.luchtLicht} />
    {[[28, 36], [48, 30], [68, 38], [36, 60], [60, 62]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill={i % 2 ? K.honing : K.terra} />)}
    <path d="M24 33a5 5 0 0 1 5-4" stroke={K.wit} strokeWidth="3" {...S} fill="none" />
  </>,
  sorteren: () => <>
    <rect x="12" y="58" width="16" height="24" rx="5" fill={K.lucht} /><rect x="32" y="44" width="16" height="38" rx="5" fill={K.blad} />
    <rect x="52" y="30" width="16" height="52" rx="5" fill={K.honing} /><rect x="72" y="14" width="14" height="68" rx="5" fill={K.terra} />
    <path d="M16 64v10" stroke={K.wit} strokeWidth="3" {...S} />
  </>,
  patroon: () => <>
    <circle cx="18" cy="48" r="11" fill={K.terra} /><rect x="35" y="37" width="22" height="22" rx="4" fill={K.lucht} />
    <circle cx="74" cy="48" r="11" fill={K.terra} />
    <rect x="12" y="70" width="72" height="12" rx="6" fill={K.honing} /><path d="M20 76h20" stroke={K.wit} strokeWidth="3" {...S} />
    <path d="M36 22c0-8 12-8 12 0 0 6-6 6-6 11M42 39v1" stroke={K.diep} strokeWidth="4" {...S} fill="none" transform="translate(6 -14)" />
  </>,
  nietbij: () => <>
    <circle cx="26" cy="30" r="13" fill={K.blad} /><circle cx="70" cy="30" r="13" fill={K.blad} /><circle cx="26" cy="68" r="13" fill={K.blad} />
    <rect x="57" y="55" width="26" height="26" rx="5" fill={K.terra} transform="rotate(12 70 68)" />
    <path d="M21 26a6 6 0 0 1 6-4" stroke={K.wit} strokeWidth="3" {...S} fill="none" />
  </>,
  schaduw: () => <>
    <circle cx="34" cy="44" r="22" fill={K.honing} /><circle cx="28" cy="38" r="3" fill={K.diep} /><circle cx="40" cy="38" r="3" fill={K.diep} />
    <path d="M27 50q7 6 14 0" stroke={K.diep} strokeWidth="3" {...S} fill="none" />
    <circle cx="66" cy="58" r="22" fill={K.diep} opacity=".85" />
  </>,
  legpuzzel: () => <>
    <path d="M14 14h30v10a6 6 0 1 0 0 12v8H14z" fill={K.lucht} /><path d="M50 14h32v30H72a6 6 0 1 0-12 0h-10z" fill={K.honing} />
    <path d="M14 50h22a6 6 0 1 1 12 0v32H14z" fill={K.blad} /><path d="M54 52h28v30H54z" fill={K.terra} transform="rotate(8 68 67)" />
    <path d="M20 20h14" stroke={K.wit} strokeWidth="3" {...S} />
  </>,
  kronkelpad: () => <>
    <rect x="10" y="10" width="76" height="76" rx="12" fill={K.zand} />
    <path d="M26 26h44v22H26v22h44" stroke={K.terra} strokeWidth="9" fill="none" {...S} />
    <circle cx="26" cy="26" r="9" fill={K.navy} /><circle cx="70" cy="70" r="9" fill={K.navy} />
    <path d="M24 22v8M66 66h6v8" stroke={K.wit} strokeWidth="3" {...S} fill="none" />
  </>,
  xylofoon: () => <>
    {[K.terra, K.honing, K.blad, K.lucht, K.navy].map((kl, i) => <rect key={i} x={12 + i * 15} y={16 + i * 6} width="12" height={64 - i * 12} rx="5" fill={kl} />)}
    <path d="M60 84l22-26" stroke={K.diep} strokeWidth="4" {...S} /><circle cx="82" cy="56" r="6" fill={K.perzik} />
    <path d="M16 22v10" stroke={K.wit} strokeWidth="3" {...S} />
  </>,
  rijmpjes: () => <>
    <path d="M12 22a10 10 0 0 1 10-10h30a10 10 0 0 1 10 10v16a10 10 0 0 1-10 10H32l-10 8v-8a10 10 0 0 1-10-10z" fill={K.lucht} />
    <path d="M36 56a10 10 0 0 1 10-10h28a10 10 0 0 1 10 10v14a10 10 0 0 1-10 10v8l-10-8H46a10 10 0 0 1-10-10z" fill={K.honing} />
    <path d="M24 28q8-8 16 0t16 0M48 62q8-8 16 0t16 0" stroke={K.wit} strokeWidth="4" fill="none" {...S} />
  </>,
  letters: () => <>
    <rect x="10" y="12" width="76" height="72" rx="12" fill={K.zand} />
    <path d="M24 70l16-44 16 44M30 54h20" stroke={K.navy} strokeWidth="8" fill="none" {...S} />
    <path d="M58 74l22-30" stroke={K.terra} strokeWidth="7" {...S} /><path d="M80 44l4-6" stroke={K.honing} strokeWidth="7" {...S} />
  </>,
  vijfletters: () => <>
    {[K.blad, K.honing, K.zand, K.blad, K.zand].map((kl, i) => <ellipse key={i} cx={14 + i * 17} cy="38" rx="7.5" ry="10" fill={kl} stroke={kl === K.zand ? K.perzik : "none"} strokeWidth="2" />)}
    {[K.blad, K.blad, K.blad, K.blad, K.blad].map((kl, i) => <ellipse key={i} cx={14 + i * 17} cy="64" rx="7.5" ry="10" fill={kl} />)}
    <path d="M11 33v4" stroke={K.wit} strokeWidth="2.5" {...S} />
  </>,
  schaken: () => <>
    <circle cx="48" cy="48" r="38" fill={K.luchtLicht} />
    <path d="M30 80h36l-4-10H34z" fill={K.navy} /><path d="M36 70c2-12 4-22 2-30h20c-2 8 0 18 2 30z" fill={K.navy} />
    <ellipse cx="48" cy="40" rx="14" ry="5" fill={K.diep} /><path d="M34 34l4-14 6 8 4-12 4 12 6-8 4 14z" fill={K.honing} />
    <path d="M40 50v14" stroke={K.wit} strokeWidth="3" {...S} opacity=".5" />
  </>,
  blokstapel: () => <>
    {[[14, 58, K.terra], [32, 58, K.terra], [50, 58, K.honing], [68, 58, K.lucht], [32, 40, K.blad], [50, 40, K.honing], [50, 22, K.honing], [68, 76, K.lucht], [14, 76, K.navy], [32, 76, K.navy], [50, 76, K.navy]].map(([x, y, kl], i) =>
      <rect key={i} x={x as number} y={y as number} width="16" height="16" rx="4" fill={kl as string} />)}
    <path d="M17 62h8" stroke={K.wit} strokeWidth="3" {...S} />
  </>,
  grijpmachine: () => <>
    <rect x="14" y="10" width="68" height="78" rx="12" fill={K.terra} /><rect x="22" y="18" width="52" height="50" rx="6" fill={K.luchtLicht} />
    <path d="M48 18v16" stroke={K.diep} strokeWidth="3" /><path d="M40 42l8-8 8 8M40 42l2 8M56 42l-2 8" stroke={K.honingDonker} strokeWidth="4" fill="none" {...S} />
    <circle cx="36" cy="60" r="6" fill={K.honing} /><circle cx="58" cy="60" r="6" fill={K.blad} /><rect x="26" y="74" width="16" height="8" rx="3" fill={K.diep} />
  </>,
  turbosprint: () => <>
    <rect x="22" y="8" width="52" height="80" rx="8" fill={K.navy} /><path d="M48 12v12M48 36v12M48 60v12" stroke={K.wit} strokeWidth="4" {...S} />
    <rect x="52" y="44" width="16" height="30" rx="6" fill={K.honing} /><rect x="55" y="50" width="10" height="7" rx="2" fill={K.luchtLicht} />
    <path d="M30 22l3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1z" fill={K.honing} />
  </>,
  poolen: () => <>
    <rect x="8" y="20" width="80" height="56" rx="12" fill={K.terraDonker} /><rect x="15" y="27" width="66" height="42" rx="6" fill={K.blad} />
    {[[18, 30], [48, 28], [78, 30], [18, 66], [48, 68], [78, 66]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill={K.diep} />)}
    <circle cx="34" cy="48" r="6" fill={K.wit} /><circle cx="58" cy="44" r="6" fill={K.honing} /><circle cx="66" cy="54" r="6" fill={K.terra} />
  </>,
  voetbal: () => <>
    <rect x="10" y="14" width="76" height="40" rx="4" fill="none" stroke={K.navy} strokeWidth="5" />
    <path d="M20 18v32M32 18v32M44 18v32M56 18v32M68 18v32M14 30h68M14 42h68" stroke={K.luchtLicht} strokeWidth="1.5" />
    <rect x="6" y="60" width="84" height="28" rx="10" fill={K.blad} /><circle cx="48" cy="70" r="12" fill={K.wit} /><circle cx="48" cy="70" r="4.5" fill={K.diep} />
  </>,
  ontsnap: () => <>
    <rect x="22" y="10" width="52" height="78" rx="6" fill={K.terra} /><rect x="28" y="16" width="40" height="66" rx="4" fill={K.terraDonker} />
    <circle cx="60" cy="50" r="4" fill={K.honing} /><path d="M66 30a10 10 0 1 1 0 .1M74 38l12 12M80 44l4-4" stroke={K.honing} strokeWidth="5" fill="none" {...S} />
  </>,
  kristalruil: () => <>
    <path d="M30 10l18 20-18 20-18-20Z" fill={K.lucht} /><path d="M30 18l10 12-10 12-10-12Z" fill={K.luchtLicht} />
    <path d="M66 10l18 10v20l-18 10-18-10V20Z" fill={K.blad} /><path d="M66 18l10 6v12l-10 6-10-6V24Z" fill={K.bladDonker} opacity=".5" />
    <path d="M30 52c10 12 16 20 16 28a16 14 0 0 1-32 0c0-8 6-16 16-28Z" fill={K.terra} />
    <path d="M66 54l6 13 14 2-10 10 3 14-13-7-13 7 3-14-10-10 14-2Z" fill={K.honing} />
    <path d="M22 26l5-6M24 74l4-6" stroke={K.wit} strokeWidth="4" {...S} />
  </>,
  hapvis: () => <>
    <ellipse cx="56" cy="56" rx="26" ry="19" fill={K.honing} /><path d="M78 56l14-13v26z" fill={K.honing} />
    <path d="M52 37l10-9 6 11z" fill={K.honingDonker} /><circle cx="40" cy="50" r="5" fill={K.wit} /><circle cx="39" cy="50" r="2.5" fill={K.diep} />
    <path d="M31 62q5 4 10 0" stroke={K.diep} strokeWidth="3" fill="none" {...S} />
    <ellipse cx="20" cy="26" rx="11" ry="8" fill={K.terra} /><path d="M29 26l9-7v14z" fill={K.terra} />
    <circle cx="15" cy="24" r="2.5" fill={K.wit} />
  </>,
  bellenschieter: () => <>
    {[[20, 18, K.terra], [40, 18, K.lucht], [60, 18, K.blad], [80, 18, K.honing], [30, 35, K.honing], [50, 35, K.terra], [70, 35, K.lucht]].map(([x, y, k], i) =>
      <circle key={i} cx={x as number} cy={y as number} r="9.5" fill={k as string} />)}
    <path d="M48 76L60 48" stroke={K.wit} strokeWidth="4" strokeDasharray="2 7" {...S} />
    <circle cx="48" cy="78" r="10" fill={K.blad} /><circle cx="45" cy="75" r="3" fill={K.wit} opacity=".7" />
  </>,
  blokkenkist: () => <>
    <rect x="12" y="12" width="72" height="72" rx="10" fill={K.honingDonker} />
    {[[18, 18], [42, 18], [42, 42], [18, 66], [42, 66], [66, 66]].map(([x, y], i) =>
      <rect key={i} x={x} y={y} width="21" height="21" rx="4" fill={i < 3 ? K.terra : K.terraDonker} />)}
    <rect x="66" y="18" width="21" height="21" rx="4" fill={K.zand} opacity=".5" />
  </>,
  bessenketting: () => <>
    <path d="M22 24H50V52H74" stroke={K.terra} strokeWidth="8" fill="none" {...S} />
    {[[22, 24], [50, 24], [50, 52], [74, 52]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="10" fill={K.terra} />)}
    {[[22, 52, K.lucht], [22, 76, K.blad], [50, 76, K.honing], [74, 24, K.blad], [74, 76, K.lucht]].map(([x, y, k], i) =>
      <circle key={i} cx={x as number} cy={y as number} r="9" fill={k as string} />)}
  </>,
  heuvelcrosser: () => <>
    <path d="M0 80q24-26 48-10t48-8v34H0z" fill={K.blad} />
    <circle cx="30" cy="56" r="12" stroke={K.diep} strokeWidth="5" fill="none" /><circle cx="66" cy="50" r="12" stroke={K.diep} strokeWidth="5" fill="none" />
    <path d="M30 56l18-4 10-16M48 52l-8-14h16M66 50l-8-14" stroke={K.terra} strokeWidth="5" fill="none" {...S} />
    <path d="M44 36l8-12" stroke={K.honing} strokeWidth="8" {...S} /><circle cx="54" cy="16" r="8" fill="#c98f62" />
    <path d="M46 14a8 8 0 0 1 16 0z" fill={K.lucht} />
  </>,
  koppenduel: () => <>
    <path d="M10 84h76" stroke={K.wit} strokeWidth="4" {...S} />
    <circle cx="28" cy="40" r="17" fill="#c98f62" /><path d="M11 40c0-20 34-22 34-2-8-6-20-8-34 2z" fill="#2a1d18" />
    <circle cx="33" cy="42" r="2.5" fill={K.diep} />
    <circle cx="70" cy="40" r="17" fill="#7a5a3a" /><circle cx="64" cy="38" r="5" fill={K.wit} /><circle cx="63" cy="38" r="2.5" fill={K.diep} />
    <path d="M56 26l2-9 6 7M84 26l-2-9-6 7" fill="#7a5a3a" />
    <circle cx="49" cy="70" r="10" fill={K.wit} /><circle cx="49" cy="70" r="4" fill={K.diep} />
  </>,
  // Kleurenstapel: vier kaarten in een waaier (rood, blauw, geel, groen).
  kleurenstapel: () => <>
    <rect x="14" y="26" width="34" height="50" rx="7" fill={K.terra} stroke={K.wit} strokeWidth="3" transform="rotate(-22 31 70)" />
    <rect x="26" y="20" width="34" height="50" rx="7" fill={K.lucht} stroke={K.wit} strokeWidth="3" transform="rotate(-8 43 66)" />
    <rect x="38" y="20" width="34" height="50" rx="7" fill={K.honing} stroke={K.wit} strokeWidth="3" transform="rotate(8 55 66)" />
    <rect x="50" y="26" width="34" height="50" rx="7" fill={K.blad} stroke={K.wit} strokeWidth="3" transform="rotate(22 67 70)" />
    <circle cx="70" cy="50" r="9" fill={K.wit} opacity=".5" transform="rotate(22 67 70)" />
  </>,
  cijferstenen: () => <>
    {[[10, 30, K.terra, "3"], [32, 30, K.terra, "4"], [54, 30, K.terra, "5"], [22, 56, K.lucht, "7"], [44, 56, K.honingDonker, "7"], [66, 56, K.bladDonker, "7"]].map(([x, y, c, t], i) =>
      <g key={i}><rect x={x as number} y={y as number} width="20" height="24" rx="4" fill={K.zand} stroke={K.wit} strokeWidth="2" />
        <text x={(x as number) + 10} y={(y as number) + 18} textAnchor="middle" fontSize="15" fontWeight="900" fill={c as string}>{t}</text></g>)}
  </>,
  eierpad: () => <>
    {[[14, 62], [30, 70], [48, 72], [66, 66], [80, 52], [76, 34]].map(([x, y], i) => <rect key={i} x={x - 8} y={y - 8} width="16" height="16" rx="4" fill={[K.lucht, K.terra, K.lucht, K.blad, K.lucht, K.honing][i]} stroke={K.wit} strokeWidth="2.5" />)}
    <ellipse cx="44" cy="40" rx="15" ry="19" fill={K.honing} stroke={K.wit} strokeWidth="3" />
    <ellipse cx="38" cy="33" rx="4" ry="7" fill={K.wit} opacity=".6" />
    <rect x="62" y="10" width="22" height="22" rx="5" fill={K.wit} /><circle cx="68" cy="16" r="2.6" fill={K.navy} /><circle cx="78" cy="26" r="2.6" fill={K.navy} /><circle cx="73" cy="21" r="2.6" fill={K.navy} />
  </>,
  wolkenwereld: () => <>
    <path d="M20 46a12 12 0 0 1 4-23 16 16 0 0 1 30-4 12 12 0 0 1 20 9 10 10 0 0 1-2 18z" fill={K.wit} />
    <path d="M14 62h30l-4 8H18z" fill={K.blad} /><path d="M18 70h22l-11 16z" fill={K.terraDonker} />
    <path d="M52 76h30l-4 8H56z" fill={K.honing} />
    <circle cx="66" cy="52" r="7" fill="#c98f62" /><path d="M60 60h12v10H60z" fill={K.terra} />
    <path d="M62 70v6M70 70v6" stroke={K.diep} strokeWidth="4" {...S} />
    <path d="M30 62V44" stroke={K.wit} strokeWidth="3" {...S} /><path d="M30 44l10 4-10 4z" fill={K.terra} />
    <path d="M44 66q6-14 16-8" stroke={K.diep} strokeWidth="3" strokeDasharray="2 5" fill="none" {...S} />
  </>,
  ster:() => <path d="M48 10l11 23 25 3-18 17 5 25-23-12-23 12 5-25-18-17 25-3z" fill={K.honing} />,
};

export const ICOON_NAMEN = Object.keys(iconen);

export function VakIcoon({ naam, size = 96 }: { naam: string; size?: number }) {
  const teken = iconen[naam] ?? iconen.ster;
  return <svg className="vak-icoon" viewBox="0 0 96 96" width={size} height={size} aria-hidden="true">{teken()}</svg>;
}
