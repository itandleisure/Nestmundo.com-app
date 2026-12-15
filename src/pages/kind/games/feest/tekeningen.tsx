// Feestspel: alle plaatjes met code getekend in de logokleuren (docs/huisstijl.md). Geen emoji, geen bestanden.
import { K } from "../../../../huisstijl/kleuren";

const S = { strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

// Een vogeltje in de kleur van de speler. ogen="dicht" bij de uil en bij het wachten.
export function Vogel({ kleur, size = 48, kroon, draai }: { kleur: string; size?: number; kroon?: boolean; draai?: boolean }) {
  return <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" style={draai ? { transform: "scaleX(-1)" } : undefined}>
    {kroon && <path d="M34 10l4-8 5 6 5-6 4 8z" fill={K.honing} />}
    <ellipse cx="30" cy="38" rx="20" ry="17" fill={kleur} />
    <circle cx="44" cy="24" r="12" fill={kleur} />
    <path d="M14 34c-6 0-10 6-8 10 6 0 10-4 12-6z" fill="#00000022" />
    <path d="M22 40c6 4 12 4 16 0" stroke="#ffffff66" strokeWidth="4" fill="none" {...S} />
    <circle cx="47" cy="21" r="3.6" fill="#fff" /><circle cx="48" cy="21" r="1.9" fill={K.diep} />
    <path d="M55 24l8 3-8 3z" fill={K.honingDonker} />
    <path d="M24 55v6M34 55v6" stroke={K.diep} strokeWidth="3" {...S} />
  </svg>;
}

export function Bes({ rot, size = 34 }: { rot?: boolean; size?: number }) {
  return <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
    <circle cx="50" cy="58" r="32" fill={rot ? "#7a6a58" : K.terra} />
    {rot && <><circle cx="38" cy="52" r="6" fill="#5b4c3d" /><circle cx="62" cy="66" r="8" fill="#5b4c3d" /></>}
    <path d="M50 26c0-8 6-12 12-12M50 26c-6-6-14-6-18-2" stroke={rot ? "#6b6b4a" : K.bladDonker} strokeWidth="6" fill="none" {...S} />
    {!rot && <path d="M34 48a18 18 0 0 1 10-10" stroke={K.perzikLicht} strokeWidth="6" fill="none" {...S} />}
  </svg>;
}

export function Mandje({ kleur, size = 64 }: { kleur: string; size?: number }) {
  return <svg viewBox="0 0 100 60" width={size} height={size * 0.6} aria-hidden="true">
    <path d="M6 14h88l-10 42H16z" fill={kleur} />
    <path d="M6 14h88" stroke={K.diep} strokeWidth="6" {...S} />
    <path d="M30 18l4 34M50 18v34M70 18l-4 34M12 32h76" stroke="#00000030" strokeWidth="4" {...S} />
  </svg>;
}

// De uil: slaapt (ogen dicht), wiebelt (wordt wakker) of kijkt (ogen open).
export function Uil({ fase, size = 180 }: { fase: "slaap" | "wiebel" | "wakker"; size?: number }) {
  const open = fase === "wakker";
  return <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true" className={`fe-uil ${fase}`}>
    <path d="M6 112h108" stroke={K.bladDonker} strokeWidth="8" {...S} />
    <path d="M26 30l10 14M94 30L84 44" stroke="#7a5236" strokeWidth="8" {...S} />
    <ellipse cx="60" cy="68" rx="38" ry="42" fill="#8a5d3b" />
    <ellipse cx="60" cy="80" rx="24" ry="26" fill="#e8c9a0" />
    <path d="M48 78l4 4 4-4M60 90l4 4 4-4M64 76l4 4 4-4" stroke="#b78b62" strokeWidth="3" fill="none" {...S} />
    <circle cx="44" cy="52" r="15" fill={open ? "#fff" : "#a87a55"} /><circle cx="76" cy="52" r="15" fill={open ? "#fff" : "#a87a55"} />
    {open ? <>
      <circle cx="44" cy="52" r="8" fill={K.honing} /><circle cx="76" cy="52" r="8" fill={K.honing} />
      <circle cx="44" cy="52" r="4.5" fill={K.diep} /><circle cx="76" cy="52" r="4.5" fill={K.diep} />
    </> : <path d="M34 54c6 4 14 4 20 0M66 54c6 4 14 4 20 0" stroke={K.diep} strokeWidth="4" fill="none" {...S} />}
    <path d="M56 62h8l-4 8z" fill={K.honingDonker} />
    <path d="M44 108v6M54 108v6M66 108v6M76 108v6" stroke={K.honingDonker} strokeWidth="4" {...S} />
    {fase === "slaap" && <g className="fe-zzz" fill={K.navy} fontWeight="800"><text x="96" y="24" fontSize="14">z</text><text x="106" y="12" fontSize="10">z</text></g>}
  </svg>;
}

// Een nest dat hoger wordt met meer takjes.
export function NestToren({ kleur, takjes, max }: { kleur: string; takjes: number; max: number }) {
  const h = Math.min(1, takjes / Math.max(1, max));
  const lagen = Math.min(18, Math.round(h * 18));
  return <svg viewBox="0 0 100 200" className="fe-nesttoren" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    {Array.from({ length: lagen }, (_, j) => {
      const y = 186 - j * 9;
      return <path key={j} d={`M${14 + (j % 3) * 3} ${y}c20 ${j % 2 ? 6 : -6} 50 ${j % 2 ? -6 : 6} ${70 - (j % 3) * 4} 0`}
        stroke={j % 2 ? "#8a5d3b" : "#a87a55"} strokeWidth="7" fill="none" {...S} />;
    })}
    <path d="M8 186c10 12 74 12 84 0" stroke="#7a5236" strokeWidth="8" fill="none" {...S} />
    <g transform={`translate(30 ${150 - lagen * 9})`}><circle cx="20" cy="24" r="13" fill={kleur} /><circle cx="25" cy="21" r="2.5" fill={K.diep} /><path d="M32 23l7 2-7 3z" fill={K.honingDonker} /></g>
  </svg>;
}

export function Takje({ goud, size = 60 }: { goud?: boolean; size?: number }) {
  const k = goud ? K.honing : "#8a5d3b";
  return <svg viewBox="0 0 100 40" width={size} height={size * 0.4} aria-hidden="true">
    <path d="M6 30C30 22 60 18 94 10M48 20l12-14M70 15l8 10" stroke={k} strokeWidth="8" fill="none" {...S} />
    {goud && <path d="M86 4l2 5 5 1-4 3 1 5-4-3-5 3 1-5-4-3 5-1z" fill="#fff" />}
  </svg>;
}

export function Ballon({ kleur }: { kleur: string }) {
  return <svg viewBox="0 0 80 110" className="fe-ballon-svg" aria-hidden="true">
    <path d="M40 92c-2 8 4 10 0 18" stroke={K.diep} strokeWidth="2" fill="none" {...S} />
    <ellipse cx="40" cy="44" rx="34" ry="40" fill={kleur} />
    <path d="M36 84h8l-4 8z" fill={kleur} />
    <ellipse cx="28" cy="30" rx="8" ry="12" fill="#fff" opacity=".45" />
  </svg>;
}

export function Licht({ groen, size = 200 }: { groen: boolean; size?: number }) {
  return <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
    <circle cx="50" cy="50" r="46" fill={K.diep} />
    <circle cx="50" cy="50" r="38" fill={groen ? K.blad : K.terra} />
    <circle cx="38" cy="36" r="10" fill="#fff" opacity=".35" />
  </svg>;
}

// Vormpjes om nestplekken te herkennen zonder te lezen.
export function Vorm({ n, size = 30, kleur = K.navy }: { n: number; size?: number; kleur?: string }) {
  const v = [
    <circle key="c" cx="20" cy="20" r="15" fill={kleur} />,
    <path key="t" d="M20 4l17 30H3z" fill={kleur} />,
    <rect key="r" x="5" y="5" width="30" height="30" rx="4" fill={kleur} />,
    <path key="s" d="M20 3l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill={kleur} />,
    <path key="h" d="M20 36C4 24 2 14 8 8s12-2 12 4c0-6 6-10 12-4s4 16-12 28z" fill={kleur} />,
  ][n % 5];
  return <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">{v}</svg>;
}

export function LeegNest({ size = 90, dicht }: { size?: number; dicht?: boolean }) {
  return <svg viewBox="0 0 100 70" width={size} height={size * 0.7} aria-hidden="true">
    <path d="M6 30c8 34 80 34 88 0z" fill="#8a5d3b" />
    <path d="M8 32c14 8 70 8 84 0M14 42c20 6 52 6 72 0" stroke="#a87a55" strokeWidth="5" fill="none" {...S} />
    {dicht && <path d="M2 32C20 0 80 0 98 32c-30-8-68-8-96 0z" fill={K.blad} />}
    {dicht && <path d="M50 8v22M30 14l8 14M70 14l-8 14" stroke={K.bladDonker} strokeWidth="3" {...S} />}
  </svg>;
}

export function Kuiken({ size = 50 }: { size?: number }) {
  return <svg viewBox="0 0 60 50" width={size} height={size * 0.83} aria-hidden="true">
    <circle cx="30" cy="30" r="18" fill={K.honing} />
    <circle cx="24" cy="26" r="2.6" fill={K.diep} /><circle cx="36" cy="26" r="2.6" fill={K.diep} />
    <path d="M26 33h8l-4 5z" fill={K.terra} />
    <path d="M26 12c2-6 6-6 8 0" stroke={K.honingDonker} strokeWidth="3" fill="none" {...S} />
  </svg>;
}

export function Blaadje({ size = 30, kleur = K.blad }: { size?: number; kleur?: string }) {
  return <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
    <path d="M18 82C14 44 40 14 84 16c2 44-26 70-66 66z" fill={kleur} />
    <path d="M24 76C40 58 56 42 74 26" stroke="#00000030" strokeWidth="6" fill="none" {...S} />
  </svg>;
}

export function Tak({ breedte = 160 }: { breedte?: number }) {
  return <svg viewBox="0 0 200 40" width={breedte} height={breedte * 0.2} aria-hidden="true">
    <path d="M6 22C60 14 140 26 194 18" stroke="#7a5236" strokeWidth="12" fill="none" {...S} />
    <path d="M60 18l-10-14M130 22l14-14" stroke="#7a5236" strokeWidth="6" fill="none" {...S} />
    <path d="M44 4c6-4 12 0 10 6-6 2-12-2-10-6zM146 6c6-4 12 0 10 6-6 2-12-2-10-6z" fill={K.blad} />
  </svg>;
}

export function Vlag({ size = 36 }: { size?: number }) {
  return <svg viewBox="0 0 40 60" width={size * 0.67} height={size} aria-hidden="true">
    <path d="M8 4v54" stroke={K.diep} strokeWidth="4" {...S} />
    <path d="M10 6h24l-6 9 6 9H10z" fill={K.honing} />
  </svg>;
}

export function Kroon({ size = 80 }: { size?: number }) {
  return <svg viewBox="0 0 100 70" width={size} height={size * 0.7} aria-hidden="true">
    <path d="M10 60L4 14l26 20L50 4l20 30 26-20-6 46z" fill={K.honing} />
    <path d="M10 60h80" stroke={K.honingDonker} strokeWidth="8" {...S} />
    <circle cx="50" cy="40" r="7" fill={K.terra} /><circle cx="26" cy="46" r="5" fill={K.lucht} /><circle cx="74" cy="46" r="5" fill={K.blad} />
  </svg>;
}

export function Pijl({ links, size = 46 }: { links?: boolean; size?: number }) {
  return <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" style={links ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M8 20h22M20 8l12 12-12 12" stroke="#fff" strokeWidth="6" fill="none" {...S} />
  </svg>;
}

// Kleine plaatjes per minigame voor de uitleg.
export function MiniIcoon({ id, size = 110 }: { id: string; size?: number }) {
  const p = { width: size, height: size, viewBox: "0 0 100 100", "aria-hidden": true } as const;
  switch (id) {
    case "race": return <svg {...p}><rect x="6" y="30" width="88" height="16" rx="8" fill={K.luchtLicht} /><rect x="6" y="56" width="88" height="16" rx="8" fill={K.luchtLicht} />
      <circle cx="40" cy="38" r="10" fill={K.terra} /><circle cx="60" cy="64" r="10" fill={K.lucht} /><path d="M86 18v64" stroke={K.diep} strokeWidth="4" /><path d="M88 18h10v12H88z" fill={K.honing} /></svg>;
    case "reactie": return <svg {...p}><circle cx="50" cy="50" r="42" fill={K.diep} /><circle cx="50" cy="50" r="34" fill={K.blad} /><circle cx="40" cy="38" r="9" fill="#fff" opacity=".35" /></svg>;
    case "ballon": return <svg {...p}><ellipse cx="50" cy="42" rx="28" ry="34" fill={K.terra} /><path d="M50 76c-3 8 3 12 0 20" stroke={K.diep} strokeWidth="2" fill="none" /><ellipse cx="40" cy="30" rx="7" ry="10" fill="#fff" opacity=".45" /></svg>;
    case "streep": return <svg {...p}><rect x="6" y="40" width="88" height="22" rx="11" fill={K.luchtLicht} /><rect x="47" y="32" width="6" height="38" rx="3" fill={K.honing} /><circle cx="30" cy="51" r="12" fill={K.terra} /></svg>;
    case "kleur": return <svg {...p}><rect x="14" y="14" width="72" height="72" rx="16" fill={K.lucht} stroke="#fff" strokeWidth="6" /><circle cx="50" cy="50" r="14" fill="#fff" opacity=".6" /></svg>;
    case "uil": return <Uil fase="slaap" size={size} />;
    case "nest": return <svg {...p}><path d="M14 70c10 22 62 22 72 0z" fill="#8a5d3b" /><path d="M20 62c20-8 40-8 60 0M24 52c16-8 36-8 52 0" stroke="#a87a55" strokeWidth="7" fill="none" {...S} /><path d="M60 18l20-8" stroke={K.honing} strokeWidth="7" {...S} /></svg>;
    case "bessen": return <svg {...p}><circle cx="34" cy="26" r="11" fill={K.terra} /><circle cx="64" cy="40" r="11" fill="#7a6a58" /><path d="M18 64h64l-8 26H26z" fill={K.honing} /><path d="M18 64h64" stroke={K.diep} strokeWidth="5" {...S} /></svg>;
    case "nesten": return <svg {...p}>{[18, 50, 82].map((x) => <path key={x} d={`M${x - 14} 56c4 20 24 20 28 0z`} fill="#8a5d3b" />)}<circle cx="50" cy="48" r="10" fill={K.honing} /><path d="M2 56C10 36 26 36 34 56M66 56c8-20 24-20 32 0" fill={K.blad} /></svg>;
    case "tellen": return <svg {...p}>{[[24, 30], [50, 22], [76, 34], [36, 60], [66, 62]].map(([x, y]) => <g key={x}><ellipse cx={x} cy={y} rx="11" ry="8" fill={K.lucht} /><circle cx={x + 8} cy={y - 5} r="5" fill={K.lucht} /><path d={`M${x + 12} ${y - 5}l5 2-5 2z`} fill={K.honingDonker} /></g>)}</svg>;
    case "sjouwen": return <svg {...p}><path d="M8 50C40 44 60 56 92 48" stroke="#7a5236" strokeWidth="10" fill="none" {...S} /><circle cx="26" cy="64" r="11" fill={K.terra} /><circle cx="72" cy="64" r="11" fill={K.lucht} /><path d="M70 86h24" stroke={K.blad} strokeWidth="6" {...S} /></svg>;
    default: return <svg {...p}><circle cx="50" cy="50" r="40" fill={K.honing} /></svg>;
  }
}
