// De speelborden van Samen spelen. Dezelfde borden voor tegen een vogel, samen op de tablet en online.
// Alles met code getekend (geen plaatjes), grote tikvlakken voor op de tablet.
import type { DrieStaat, HokjesStaat, HokjesZet, Speler, VierStaat, ZeeStaat } from "../../../../../supabase/functions/_shared/samen/index.ts";
import { gezonken, vrijeRij } from "../../../../../supabase/functions/_shared/samen/index.ts";
import { SPELER_KLEUR } from "../../../../lib/samen";
import { ui, uiv } from "../../../../lib/taalpakket";

export function Eitje({ wie, size = 40 }: { wie: Speler; size?: number }) {
  return <svg viewBox="0 0 40 48" width={size} height={size * 1.2} aria-hidden="true">
    <ellipse cx="20" cy="27" rx="16" ry="20" fill={SPELER_KLEUR[wie]} />
    <ellipse cx="13" cy="18" rx="4" ry="6" fill="#ffffff" opacity=".55" />
    {wie === 1 && <path d="M8 30l6-4 6 4 6-4 6 4" stroke="#ffffff" strokeWidth="2.5" fill="none" opacity=".7" strokeLinecap="round" strokeLinejoin="round" />}
    {wie === 0 && <><circle cx="16" cy="32" r="2.4" fill="#ffffff" opacity=".7" /><circle cx="25" cy="27" r="2.4" fill="#ffffff" opacity=".7" /><circle cx="23" cy="37" r="2" fill="#ffffff" opacity=".7" /></>}
  </svg>;
}

export function Vogeltje({ wie, size = 56 }: { wie: Speler; size?: number }) {
  const k = SPELER_KLEUR[wie];
  return <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
    <ellipse cx="30" cy="38" rx="20" ry="17" fill={k} />
    <circle cx="44" cy="24" r="12" fill={k} />
    <path d="M14 34c-6 0-10 6-8 10 6 0 10-4 12-6z" fill="#00000022" />
    <circle cx="47" cy="21" r="3.5" fill="#fff" /><circle cx="48" cy="21" r="1.8" fill="#163a5b" />
    <path d="M55 24l8 3-8 3z" fill="#163a5b" />
    {wie === 1 && <path d="M38 12l3-7 3 7" stroke={k} strokeWidth="3" fill="none" strokeLinecap="round" />}
    <path d="M24 55v6M34 55v6" stroke="#163a5b" strokeWidth="3" strokeLinecap="round" />
  </svg>;
}

// ---------------------------------------------------------------
// Vier Eitjes
// ---------------------------------------------------------------
export function VierBord({ s, magZetten, onZet }: { s: VierStaat; magZetten: boolean; onZet: (z: { kolom: number }) => void }) {
  return <div className="sm-vier" style={{ "--kol": s.kol } as React.CSSProperties}>
    {Array.from({ length: s.kol }, (_, c) => {
      const kan = magZetten && vrijeRij(s, c) >= 0;
      return <button key={c} className="sm-kolom" disabled={!kan} onClick={() => onZet({ kolom: c })} aria-label={uiv("ui.kind.games.samen.borden.rijtje_a", { a: c + 1 })}>
        {Array.from({ length: s.rij }, (_, r) => {
          const i = r * s.kol + c, v = s.bord[i];
          return <span key={r} className={`sm-gat ${s.lijn.includes(i) ? "sm-lijn" : ""} ${i === s.laatste ? "sm-nieuw" : ""}`}
            style={{ "--r": r + 1 } as React.CSSProperties}>
            {v !== -1 && <Eitje wie={v as Speler} />}
          </span>;
        })}
      </button>;
    })}
  </div>;
}

// ---------------------------------------------------------------
// Drie op een Tak
// ---------------------------------------------------------------
export function DrieBord({ s, magZetten, onZet }: { s: DrieStaat; magZetten: boolean; onZet: (z: { vak: number }) => void }) {
  return <div className="sm-drie">
    {s.bord.map((v, i) => (
      <button key={i} className={`sm-tak ${s.lijn.includes(i) ? "sm-lijn" : ""} ${i === s.laatste ? "sm-nieuw" : ""}`}
        disabled={!magZetten || v !== -1} onClick={() => onZet({ vak: i })} aria-label={uiv("ui.kind.games.samen.borden.vak_a", { a: i + 1 })}>
        <svg className="sm-takje" viewBox="0 0 100 20" aria-hidden="true"><path d="M4 12c30-6 60 4 92-4" stroke="#8a5a3b" strokeWidth="6" strokeLinecap="round" fill="none" /><path d="M60 9c6-8 14-8 18-6-4 4-10 6-18 6z" fill="#3aa66a" /></svg>
        {v !== -1 && <span className="sm-vogel"><Vogeltje wie={v as Speler} /></span>}
      </button>
    ))}
  </div>;
}

// ---------------------------------------------------------------
// Hokjespik
// ---------------------------------------------------------------
export function HokjesBord({ s, magZetten, onZet }: { s: HokjesStaat; magZetten: boolean; onZet: (z: HokjesZet) => void }) {
  const stap = 60, rand = 18;
  const w = s.b * stap + rand * 2, h = s.h * stap + rand * 2;
  const x = (c: number) => rand + c * stap, y = (r: number) => rand + r * stap;
  const isLaatste = (soort: "h" | "v", i: number) => s.laatste?.soort === soort && s.laatste.i === i;
  const lijn = (soort: "h" | "v", i: number, x1: number, y1: number, x2: number, y2: number, v: number) => (
    <g key={`${soort}${i}`}>
      {v !== -1 && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={SPELER_KLEUR[v]} strokeWidth={isLaatste(soort, i) ? 9 : 7} strokeLinecap="round"
        className={isLaatste(soort, i) ? "sm-nieuw-lijn" : undefined} />}
      {v === -1 && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#1f4e7922" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />}
      {v === -1 && magZetten && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth="26" className="sm-tik"
        role="button" aria-label={ui("ui.kind.games.samen.borden.trek_streepje")} onClick={() => onZet({ soort, i })} />}
    </g>
  );
  return <svg className="sm-hokjes" viewBox={`0 0 ${w} ${h}`}>
    {s.hok.map((v, i) => {
      if (v === -1) return null;
      const r = Math.floor(i / s.b), c = i % s.b;
      return <g key={`k${i}`}>
        <rect x={x(c) + 4} y={y(r) + 4} width={stap - 8} height={stap - 8} rx="8" fill={SPELER_KLEUR[v]} opacity=".35" />
        <g transform={`translate(${x(c) + stap / 2 - 13} ${y(r) + stap / 2 - 15})`}><Eitje wie={v as Speler} size={26} /></g>
      </g>;
    })}
    {s.hor.map((v, i) => { const r = Math.floor(i / s.b), c = i % s.b; return lijn("h", i, x(c), y(r), x(c + 1), y(r), v); })}
    {s.ver.map((v, i) => { const r = Math.floor(i / (s.b + 1)), c = i % (s.b + 1); return lijn("v", i, x(c), y(r), x(c), y(r + 1), v); })}
    {Array.from({ length: (s.h + 1) * (s.b + 1) }, (_, k) => (
      <circle key={`p${k}`} cx={x(k % (s.b + 1))} cy={y(Math.floor(k / (s.b + 1)))} r="6" fill="#1f4e79" pointerEvents="none" />
    ))}
  </svg>;
}

// ---------------------------------------------------------------
// Zeezoeker
// ---------------------------------------------------------------
function Zee({ n, boten, schoten, raak, tikbaar, onTik, klein, laatste }: {
  n: number; boten: number[][]; schoten: number[]; raak: number[]; tikbaar: boolean; onTik?: (v: number) => void; klein?: boolean; laatste?: number;
}) {
  const bootVan = new Map<number, number[]>();
  for (const b of boten) for (const v of b) bootVan.set(v, b);
  return <div className={`sm-zee ${klein ? "sm-klein" : ""}`} style={{ "--n": n } as React.CSSProperties}>
    {Array.from({ length: n * n }, (_, v) => {
      const boot = bootVan.get(v);
      const geschoten = schoten.includes(v);
      const isRaak = raak.includes(v) || (geschoten && !!boot);
      const zonk = !!boot && gezonken(boot, raak);
      const cls = ["sm-vak", boot ? "sm-boot" : "", zonk ? "sm-gezonken" : "", geschoten ? (isRaak ? "sm-raak" : "sm-mis") : "", v === laatste ? "sm-nieuw" : ""].join(" ");
      const kan = tikbaar && !geschoten;
      return <button key={v} className={cls} disabled={!kan} onClick={() => onTik?.(v)} aria-label={geschoten ? (isRaak ? ui("ui.kind.games.samen.borden.raak") : ui("ui.kind.games.samen.borden.mis")) : ui("ui.kind.games.samen.borden.water")}>
        {geschoten && (isRaak ? <span className="sm-vlam">✸</span> : <span className="sm-plons">•</span>)}
      </button>;
    })}
  </div>;
}

export function ZeeBord({ s, ik, magZetten, onZet }: { s: ZeeStaat; ik: Speler; magZetten: boolean; onZet: (z: { vak: number } | { schud: true }) => void }) {
  const tegen: Speler = ik === 0 ? 1 : 0;
  const nogNietGeschoten = s.schoten[ik].length === 0 && !s.klaar;
  return <div className="sm-zeeen">
    <div className="sm-zee-blok">
      <div className="sm-zee-kop">{ui("ui.kind.games.samen.borden.zee_van_de_ander")}</div>
      <Zee n={s.n} boten={s.boten[tegen]} schoten={s.schoten[ik]} raak={s.raak[ik]} tikbaar={magZetten}
        onTik={(v) => onZet({ vak: v })} laatste={s.laatste?.wie === ik ? s.laatste.vak : undefined} />
    </div>
    <div className="sm-zee-blok sm-eigen">
      <div className="sm-zee-kop">{ui("ui.kind.games.samen.borden.jouw_zee")}</div>
      <Zee n={s.n} boten={s.boten[ik]} schoten={s.schoten[tegen]} raak={s.raak[tegen]} tikbaar={false} klein
        laatste={s.laatste?.wie === tegen ? s.laatste.vak : undefined} />
      {nogNietGeschoten && <button className="secondary sm-schud" onClick={() => onZet({ schud: true })}>{ui("ui.kind.games.samen.borden.bootjes_schudden")}</button>}
    </div>
  </div>;
}
