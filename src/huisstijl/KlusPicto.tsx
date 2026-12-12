import { K } from "./kleuren";
import { ui } from "../lib/taalpakket";

// Pictogrammen voor klusjes en spaardoelen, in de huisstijl (docs/huisstijl.md): vlak getekend op een raster van 96,
// alleen logokleuren, ronde lijnuiteinden, één lichte glimlijn, geen zwarte omlijning.
// Zo herkent een kind dat nog niet leest het klusje aan het plaatje.
const S = { strokeLinecap: "round", strokeLinejoin: "round" } as const;

const pictos: Record<string, () => React.ReactNode> = {
  bed: () => <>
    <rect x="10" y="30" width="10" height="52" rx="5" fill={K.terraDonker} />
    <rect x="76" y="46" width="10" height="36" rx="5" fill={K.terraDonker} />
    <rect x="14" y="54" width="68" height="18" rx="6" fill={K.terra} />
    <rect x="22" y="40" width="22" height="14" rx="7" fill={K.wit} />
    <path d="M40 42h36a6 6 0 0 1 6 6v8H40z" fill={K.lucht} />
    <path d="M48 47h20" stroke={K.luchtLicht} strokeWidth="4" {...S} />
  </>,
  tafel: () => <>
    <rect x="8" y="50" width="80" height="10" rx="5" fill={K.honingDonker} />
    <path d="M18 60v24M78 60v24" stroke={K.honingDonker} strokeWidth="7" {...S} />
    <ellipse cx="48" cy="44" rx="20" ry="8" fill={K.wit} />
    <ellipse cx="48" cy="43" rx="12" ry="4.5" fill={K.luchtLicht} />
    <path d="M20 20v24M16 20v8a4 4 0 0 0 8 0v-8" stroke={K.diep} strokeWidth="4" {...S} fill="none" />
    <path d="M76 20c-6 4-6 14 0 16v8" stroke={K.diep} strokeWidth="4" {...S} fill="none" />
  </>,
  afruimen: () => <>
    <rect x="18" y="62" width="44" height="8" rx="4" fill={K.luchtLicht} />
    <rect x="16" y="52" width="48" height="8" rx="4" fill={K.wit} stroke={K.luchtLicht} strokeWidth="2" />
    <rect x="20" y="42" width="40" height="8" rx="4" fill={K.lucht} />
    <path d="M30 30h18" stroke={K.wit} strokeWidth="4" {...S} />
    <path d="M66 30h14v40" stroke={K.blad} strokeWidth="6" {...S} fill="none" />
    <path d="M72 62l8 10 8-10" stroke={K.blad} strokeWidth="6" {...S} fill="none" />
    <rect x="22" y="22" width="36" height="16" rx="8" fill={K.honing} />
  </>,
  afwas: () => <>
    <circle cx="30" cy="18" r="6" fill={K.wit} stroke={K.luchtLicht} strokeWidth="3" />
    <circle cx="46" cy="12" r="4" fill={K.wit} stroke={K.luchtLicht} strokeWidth="2" />
    <circle cx="62" cy="20" r="7" fill={K.wit} stroke={K.luchtLicht} strokeWidth="3" />
    <ellipse cx="48" cy="42" rx="22" ry="12" fill={K.wit} stroke={K.perzik} strokeWidth="4" />
    <path d="M10 44h76l-8 34a8 8 0 0 1-8 6H26a8 8 0 0 1-8-6z" fill={K.lucht} />
    <path d="M24 56c8 4 16 4 24 0s16-4 24 0" stroke={K.luchtLicht} strokeWidth="4" {...S} fill="none" />
  </>,
  speelgoed: () => <>
    <rect x="22" y="14" width="22" height="22" rx="5" fill={K.honing} transform="rotate(-10 33 25)" />
    <circle cx="62" cy="24" r="12" fill={K.lucht} />
    <path d="M56 18a8 8 0 0 1 8-3" stroke={K.wit} strokeWidth="3" {...S} fill="none" />
    <rect x="12" y="40" width="72" height="44" rx="8" fill={K.terra} />
    <rect x="8" y="36" width="80" height="12" rx="6" fill={K.terraDonker} />
    <path d="M38 62h20" stroke={K.perzik} strokeWidth="6" {...S} />
  </>,
  planten: () => <>
    <path d="M60 84H28l-4-22h40z" fill={K.terra} />
    <path d="M44 62V46" stroke={K.bladDonker} strokeWidth="5" {...S} />
    <path d="M44 50c-12 0-18-8-18-16 10 0 18 6 18 16z" fill={K.blad} />
    <path d="M44 46c0-10 8-16 18-16 0 8-6 16-18 16z" fill={K.blad} />
    <path d="M60 14h18a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H60z" fill={K.lucht} transform="rotate(20 70 27)" />
    <path d="M58 22L40 16" stroke={K.lucht} strokeWidth="6" {...S} />
    <path d="M34 22v4M28 26v4M38 30v3" stroke={K.luchtLicht} strokeWidth="4" {...S} />
  </>,
  huisdier: () => <>
    <path d="M14 58h68l-6 22a6 6 0 0 1-6 4H26a6 6 0 0 1-6-4z" fill={K.terra} />
    <ellipse cx="48" cy="58" rx="34" ry="8" fill={K.terraDonker} />
    <circle cx="36" cy="54" r="5" fill={K.honingDonker} /><circle cx="48" cy="52" r="5" fill={K.honingDonker} /><circle cx="60" cy="54" r="5" fill={K.honingDonker} />
    <path d="M26 70h16" stroke={K.perzik} strokeWidth="4" {...S} />
    <path d="M34 26h28" stroke={K.wit} strokeWidth="10" {...S} />
    <circle cx="32" cy="21" r="6" fill={K.wit} /><circle cx="32" cy="31" r="6" fill={K.wit} />
    <circle cx="64" cy="21" r="6" fill={K.wit} /><circle cx="64" cy="31" r="6" fill={K.wit} />
  </>,
  tanden: () => <>
    <path d="M24 26c0-10 10-14 24-8 14-6 24-2 24 8 0 12-4 18-6 30-2 14-6 24-10 24s-4-14-8-14-4 14-8 14-8-10-10-24c-2-12-6-18-6-30z" fill={K.wit} stroke={K.luchtLicht} strokeWidth="4" />
    <path d="M34 28c2-4 6-5 10-4" stroke={K.lucht} strokeWidth="4" {...S} fill="none" />
    <g transform="rotate(-40 76 64)">
      <rect x="72" y="50" width="8" height="40" rx="4" fill={K.blad} />
      <rect x="70" y="36" width="12" height="16" rx="3" fill={K.honing} />
    </g>
  </>,
  was: () => <>
    <path d="M30 30c4-8 14-8 18 0" stroke={K.lucht} strokeWidth="8" {...S} fill="none" />
    <path d="M44 26l10-8 14 6-4 10" fill={K.terra} />
    <path d="M12 38h72l-8 42a6 6 0 0 1-6 4H26a6 6 0 0 1-6-4z" fill={K.honing} />
    <path d="M24 50h48M26 62h44M28 74h40" stroke={K.honingDonker} strokeWidth="4" {...S} />
    <rect x="8" y="34" width="80" height="10" rx="5" fill={K.honingDonker} />
  </>,
  vuilnis: () => <>
    <rect x="38" y="10" width="20" height="8" rx="4" fill={K.bladDonker} />
    <rect x="14" y="18" width="68" height="12" rx="6" fill={K.bladDonker} />
    <path d="M20 32h56l-6 48a6 6 0 0 1-6 6H32a6 6 0 0 1-6-6z" fill={K.blad} />
    <path d="M38 42v32M58 42v32" stroke={K.bladDonker} strokeWidth="5" {...S} />
    <path d="M30 42l2 20" stroke={K.wit} strokeWidth="4" {...S} opacity=".7" />
  </>,
  stofzuigen: () => <>
    <rect x="10" y="50" width="38" height="28" rx="14" fill={K.terra} />
    <circle cx="20" cy="80" r="6" fill={K.diep} /><circle cx="40" cy="80" r="6" fill={K.diep} />
    <path d="M18 58h12" stroke={K.perzik} strokeWidth="4" {...S} />
    <path d="M46 60c10 0 16-8 18-20l6-26" stroke={K.lucht} strokeWidth="6" {...S} fill="none" />
    <path d="M60 84h26" stroke={K.diep} strokeWidth="8" {...S} />
    <path d="M73 84L70 14" stroke={K.lucht} strokeWidth="6" {...S} />
  </>,
  schoenen: () => <>
    <path d="M10 70V48a6 6 0 0 1 6-6h12l6 12 12 4a10 10 0 0 1 8 10v2z" fill={K.lucht} />
    <rect x="8" y="70" width="48" height="8" rx="4" fill={K.diep} />
    <path d="M20 50h6M22 56h6" stroke={K.wit} strokeWidth="3" {...S} />
    <path d="M42 54V32a6 6 0 0 1 6-6h12l6 12 12 4a10 10 0 0 1 8 10v2z" fill={K.terra} />
    <rect x="40" y="54" width="48" height="8" rx="4" fill={K.diep} />
    <path d="M52 34h6M54 40h6" stroke={K.perzikLicht} strokeWidth="3" {...S} />
  </>,
  schooltas: () => <>
    <path d="M34 22a14 14 0 0 1 28 0" stroke={K.terraDonker} strokeWidth="6" {...S} fill="none" />
    <rect x="18" y="22" width="60" height="64" rx="16" fill={K.lucht} />
    <rect x="18" y="22" width="60" height="24" rx="12" fill={K.luchtLicht} />
    <rect x="30" y="56" width="36" height="20" rx="6" fill={K.terra} />
    <rect x="42" y="44" width="12" height="10" rx="3" fill={K.honing} />
    <path d="M26 30h10" stroke={K.wit} strokeWidth="4" {...S} />
  </>,
  koken: () => <>
    <path d="M36 28c-4-6 4-10 0-16M50 28c-4-6 4-10 0-16M64 28c-4-6 4-10 0-16" stroke={K.luchtLicht} strokeWidth="4" {...S} fill="none" />
    <path d="M18 40h60v30a14 14 0 0 1-14 14H32a14 14 0 0 1-14-14z" fill={K.terra} />
    <rect x="14" y="34" width="68" height="8" rx="4" fill={K.terraDonker} />
    <path d="M18 48H8M78 48h10" stroke={K.diep} strokeWidth="6" {...S} />
    <path d="M28 52v14" stroke={K.perzik} strokeWidth="4" {...S} />
  </>,
  boodschappen: () => <>
    <path d="M40 24c0-8 6-12 10-14" stroke={K.honingDonker} strokeWidth="6" {...S} fill="none" />
    <rect x="34" y="22" width="12" height="26" rx="6" fill={K.honing} transform="rotate(-12 40 35)" />
    <path d="M58 16l6 30" stroke={K.terra} strokeWidth="8" {...S} />
    <path d="M58 16l-4-6M58 16l2-8" stroke={K.blad} strokeWidth="4" {...S} />
    <path d="M14 40h68l-6 40a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6z" fill={K.blad} />
    <path d="M32 50a16 16 0 0 0 32 0" stroke={K.wit} strokeWidth="5" {...S} fill="none" />
  </>,
  huiswerk: () => <>
    <path d="M10 24c12-4 26-4 38 4v56c-12-8-26-8-38-4z" fill={K.lucht} />
    <path d="M86 24c-12-4-26-4-38 4v56c12-8 26-8 38-4z" fill={K.luchtLicht} />
    <path d="M18 38c8-2 16-1 22 2M18 50c8-2 16-1 22 2" stroke={K.wit} strokeWidth="4" {...S} />
    <g transform="rotate(35 70 40)">
      <rect x="64" y="10" width="12" height="52" rx="3" fill={K.honing} />
      <path d="M64 62l6 12 6-12z" fill={K.perzik} />
      <rect x="64" y="10" width="12" height="8" rx="3" fill={K.terra} />
    </g>
  </>,
  schoonmaken: () => <>
    <rect x="20" y="36" width="30" height="48" rx="10" fill={K.lucht} />
    <path d="M26 36V24h18l14-6v10l-14 2v6" fill={K.terra} />
    <path d="M66 18l10-4M66 24h12M66 30l10 4" stroke={K.luchtLicht} strokeWidth="4" {...S} />
    <path d="M28 48v24" stroke={K.luchtLicht} strokeWidth="4" {...S} />
    <rect x="54" y="62" width="34" height="22" rx="8" fill={K.honing} />
    <path d="M58 72h26" stroke={K.honingDonker} strokeWidth="4" {...S} />
  </>,
  auto: () => <>
    <path d="M14 60l8-18a8 8 0 0 1 7-5h38a8 8 0 0 1 7 5l8 18v12a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" fill={K.terra} />
    <path d="M28 54l5-10h30l5 10z" fill={K.luchtLicht} />
    <circle cx="30" cy="76" r="8" fill={K.diep} /><circle cx="66" cy="76" r="8" fill={K.diep} />
    <path d="M20 62h8M68 62h8" stroke={K.honing} strokeWidth="4" {...S} />
    <circle cx="24" cy="22" r="6" fill={K.wit} stroke={K.luchtLicht} strokeWidth="3" />
    <circle cx="40" cy="14" r="4" fill={K.wit} stroke={K.luchtLicht} strokeWidth="2" />
    <circle cx="72" cy="22" r="7" fill={K.wit} stroke={K.luchtLicht} strokeWidth="3" />
  </>,
  aankleden: () => <>
    <path d="M34 12l-22 12 8 18 8-4v46h40V38l8 4 8-18-22-12c-2 6-8 10-14 10s-12-4-14-10z" fill={K.blad} />
    <path d="M38 50h20" stroke={K.wit} strokeWidth="5" {...S} />
    <path d="M18 26l6 12" stroke={K.bladDonker} strokeWidth="4" {...S} />
  </>,
  // Spaardoelen
  fiets: () => <>
    <circle cx="24" cy="62" r="16" fill="none" stroke={K.diep} strokeWidth="6" />
    <circle cx="72" cy="62" r="16" fill="none" stroke={K.diep} strokeWidth="6" />
    <path d="M24 62l14-26h26l8 26M38 36l12 26 14-26" stroke={K.terra} strokeWidth="6" {...S} fill="none" />
    <path d="M32 30h12M64 36l2-10h8" stroke={K.lucht} strokeWidth="6" {...S} fill="none" />
  </>,
  bal: () => <>
    <circle cx="48" cy="48" r="36" fill={K.wit} stroke={K.luchtLicht} strokeWidth="4" />
    <path d="M48 32l14 10-5 16H39l-5-16z" fill={K.diep} />
    <path d="M48 12v20M62 42l18-6M57 58l10 18M39 58L29 76M34 42l-18-6" stroke={K.diep} strokeWidth="4" {...S} />
    <path d="M26 30a30 30 0 0 1 10-10" stroke={K.lucht} strokeWidth="4" {...S} fill="none" />
  </>,
  knuffel: () => <>
    <circle cx="26" cy="24" r="11" fill={K.terraDonker} /><circle cx="70" cy="24" r="11" fill={K.terraDonker} />
    <circle cx="48" cy="40" r="26" fill={K.terra} />
    <ellipse cx="48" cy="72" rx="24" ry="18" fill={K.terra} />
    <ellipse cx="48" cy="48" rx="11" ry="8" fill={K.perzikLicht} />
    <circle cx="38" cy="36" r="4" fill={K.diep} /><circle cx="58" cy="36" r="4" fill={K.diep} />
    <circle cx="48" cy="45" r="3.5" fill={K.diep} />
    <path d="M34 22a16 16 0 0 1 10-4" stroke={K.perzik} strokeWidth="4" {...S} fill="none" />
  </>,
  spel: () => <>
    <rect x="10" y="30" width="76" height="40" rx="20" fill={K.navy} />
    <path d="M28 42v16M20 50h16" stroke={K.wit} strokeWidth="6" {...S} />
    <circle cx="64" cy="44" r="5" fill={K.honing} /><circle cx="72" cy="54" r="5" fill={K.terra} />
    <path d="M22 36c4-2 8-3 12-3" stroke={K.lucht} strokeWidth="4" {...S} fill="none" />
  </>,
  cadeau: () => <>
    <rect x="14" y="40" width="68" height="44" rx="8" fill={K.lucht} />
    <rect x="10" y="30" width="76" height="16" rx="6" fill={K.luchtLicht} />
    <path d="M48 30v54" stroke={K.terra} strokeWidth="10" />
    <path d="M48 30c-10-14-26-12-22-2 2 4 12 4 22 2zM48 30c10-14 26-12 22-2-2 4-12 4-22 2z" fill={K.terra} />
    <path d="M22 52v20" stroke={K.wit} strokeWidth="4" {...S} />
  </>,
  boek: () => <>
    <rect x="18" y="12" width="60" height="74" rx="8" fill={K.blad} />
    <rect x="26" y="12" width="52" height="74" rx="8" fill={K.bladDonker} />
    <rect x="34" y="26" width="34" height="18" rx="4" fill={K.wit} />
    <path d="M70 80H26" stroke={K.wit} strokeWidth="5" {...S} />
    <path d="M24 20v58" stroke={K.wit} strokeWidth="3" {...S} opacity=".6" />
  </>,
  uitje: () => <>
    <path d="M10 30h76v12a8 8 0 0 0 0 16v12H10V58a8 8 0 0 0 0-16z" fill={K.honing} />
    <path d="M62 34v32" stroke={K.honingDonker} strokeWidth="4" strokeDasharray="5 5" {...S} />
    <path d="M34 40l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill={K.terra} />
    <path d="M18 36h14" stroke={K.wit} strokeWidth="4" {...S} />
  </>,
  ster: () => <path d="M48 10l11 23 25 3-18 17 5 25-23-12-23 12 5-25-18-17 25-3z" fill={K.honing} />,
};

export interface KlusSoort { id: string; titel: string }

// Klusjes met een eigen plaatje. De titel is de standaardnaam; ouders kunnen hem aanpassen.
export const KLUS_PICTOS: KlusSoort[] = [
  { id: "bed", titel: ui("ui.huisstijl.kluspicto.bed_opmaken") },
  { id: "tafel", titel: ui("ui.huisstijl.kluspicto.tafel_dekken") },
  { id: "afruimen", titel: ui("ui.huisstijl.kluspicto.tafel_afruimen") },
  { id: "afwas", titel: ui("ui.huisstijl.kluspicto.afwassen") },
  { id: "speelgoed", titel: ui("ui.huisstijl.kluspicto.speelgoed_opruimen") },
  { id: "planten", titel: ui("ui.huisstijl.kluspicto.planten_water_geven") },
  { id: "huisdier", titel: ui("ui.huisstijl.kluspicto.huisdier_eten_geven") },
  { id: "tanden", titel: ui("ui.huisstijl.kluspicto.tanden_poetsen") },
  { id: "aankleden", titel: ui("ui.huisstijl.kluspicto.zelf_aankleden") },
  { id: "was", titel: ui("ui.huisstijl.kluspicto.vuile_was_in_de_wasmand") },
  { id: "vuilnis", titel: ui("ui.huisstijl.kluspicto.vuilnis_buiten_zetten") },
  { id: "stofzuigen", titel: ui("ui.huisstijl.kluspicto.stofzuigen") },
  { id: "schoenen", titel: ui("ui.huisstijl.kluspicto.schoenen_opruimen") },
  { id: "schooltas", titel: ui("ui.huisstijl.kluspicto.schooltas_inpakken") },
  { id: "huiswerk", titel: ui("ui.huisstijl.kluspicto.huiswerk_maken") },
  { id: "koken", titel: ui("ui.huisstijl.kluspicto.helpen_met_koken") },
  { id: "boodschappen", titel: ui("ui.huisstijl.kluspicto.helpen_met_boodschappen") },
  { id: "schoonmaken", titel: ui("ui.huisstijl.kluspicto.helpen_schoonmaken") },
  { id: "auto", titel: ui("ui.huisstijl.kluspicto.auto_wassen") },
  { id: "ster", titel: ui("ui.huisstijl.kluspicto.iets_anders") },
];

// Plaatjes voor een spaardoel.
export const DOEL_PICTOS: KlusSoort[] = [
  { id: "speelgoed", titel: ui("ui.huisstijl.kluspicto.speelgoed") },
  { id: "fiets", titel: ui("ui.huisstijl.kluspicto.fiets") },
  { id: "bal", titel: ui("ui.huisstijl.kluspicto.bal") },
  { id: "knuffel", titel: ui("ui.huisstijl.kluspicto.knuffel") },
  { id: "spel", titel: ui("ui.huisstijl.kluspicto.spelletje") },
  { id: "boek", titel: ui("ui.huisstijl.kluspicto.boek") },
  { id: "uitje", titel: ui("ui.huisstijl.kluspicto.uitje") },
  { id: "cadeau", titel: ui("ui.huisstijl.kluspicto.cadeautje") },
  { id: "ster", titel: ui("ui.huisstijl.kluspicto.iets_anders") },
];

export function KlusPicto({ naam, size = 96 }: { naam: string; size?: number }) {
  const teken = pictos[naam] ?? pictos.ster;
  return <svg className="klus-picto" viewBox="0 0 96 96" width={size} height={size} aria-hidden="true">{teken()}</svg>;
}

// Een munt: goud voor euro's, koper voor centen.
export function Munt({ size = 36, cent = false, label }: { size?: number; cent?: boolean; label?: string }) {
  const vlak = cent ? K.perzik : K.honing;
  const rand = cent ? K.terra : K.honingDonker;
  return <svg className="munt" viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill={rand} />
    <circle cx="20" cy="19" r="15" fill={vlak} />
    {label ? <text x="20" y="25" textAnchor="middle" fontSize={label.length > 1 ? 13 : 16} fontWeight="800" fill={K.diep}>{label}</text>
      : <path d="M25 13a8 8 0 1 0 0 13M12 18h10M12 22h10" stroke={rand} strokeWidth="2.6" fill="none" {...S} />}
    <path d="M10 14a11 11 0 0 1 5-5" stroke={K.wit} strokeWidth="2.4" fill="none" {...S} opacity=".8" />
  </svg>;
}
