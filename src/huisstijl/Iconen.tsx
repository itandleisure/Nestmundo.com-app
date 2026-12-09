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
  ster: () => <path d="M48 10l11 23 25 3-18 17 5 25-23-12-23 12 5-25-18-17 25-3z" fill={K.honing} />,
};

export const ICOON_NAMEN = Object.keys(iconen);

export function VakIcoon({ naam, size = 96 }: { naam: string; size?: number }) {
  const teken = iconen[naam] ?? iconen.ster;
  return <svg className="vak-icoon" viewBox="0 0 96 96" width={size} height={size} aria-hidden="true">{teken()}</svg>;
}
