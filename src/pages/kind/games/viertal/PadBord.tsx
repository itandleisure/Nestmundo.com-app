// Eierpad: het spelbord. Wordt gebruikt voor online (elk op een eigen tablet), offline (tegen Nesto, Lina en Kiko of
// samen op één tablet) en op de tv. Een rondje van 20 vakjes rond het midden; in het midden de dobbelsteen en wat er
// net gebeurde. Na elke ronde een minispel: de vraag van Nesto of het nestjesspel van Lina.
// Alles met code getekend in de logokleuren (docs/huisstijl.md). Alle teksten uit de taalpakketten.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Bot, PadGooi, PadUitslag, PadZet, PadZicht, VakSoort } from "../../../../../supabase/functions/_shared/viertal/index.ts";
import { K } from "../../../../huisstijl/kleuren";
import Figuurtje from "../../../../huisstijl/Figuurtje";
import { Vogel } from "../feest/tekeningen";
import { huidigeLeesTaal, ui, uiv } from "../../../../lib/taalpakket";
import { speak } from "../../../../lib/words";
import { toon } from "../actie/basis";
import { SPELER_KLEUREN } from "./KaartBord";

const lees = (t: string) => speak(t, huidigeLeesTaal());
const VAK_KLEUR: Record<VakSoort, string> = { blauw: K.lucht, rood: K.terra, wind: K.blad, lina: K.honing };

// Vakje i op het bord (6 bij 6, alleen de rand): bovenaan van links naar rechts, dan rechts omlaag, enzovoort.
function vakPlek(i: number): [number, number] {
  if (i < 6) return [i, 0];
  if (i < 10) return [5, i - 5];
  if (i < 16) return [5 - (i - 10), 5];
  return [0, 5 - (i - 15)];
}

export function GoudenEi({ size = 28 }: { size?: number }) {
  return <svg viewBox="0 0 40 48" width={size} height={size * 1.2} aria-hidden="true">
    <ellipse cx="20" cy="27" rx="15" ry="19" fill={K.honing} stroke={K.honingDonker} strokeWidth="3" />
    <ellipse cx="14" cy="19" rx="4" ry="7" fill="#fff" opacity=".6" />
  </svg>;
}

export function Besjes({ size = 26 }: { size?: number }) {
  return <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
    <path d="M20 4c0 6 2 8 6 10" stroke={K.bladDonker} strokeWidth="3" fill="none" strokeLinecap="round" />
    <path d="M22 6c5-3 10-2 12 1-4 3-8 3-12-1z" fill={K.blad} />
    <circle cx="13" cy="24" r="8" fill="#8e3b6b" /><circle cx="26" cy="22" r="8" fill="#a5457c" /><circle cx="20" cy="32" r="7" fill="#7c2f5c" />
    <circle cx="11" cy="21" r="2" fill="#fff" opacity=".6" /><circle cx="24" cy="19" r="2" fill="#fff" opacity=".6" />
  </svg>;
}

export function Dobbel({ n, kleur = "#fff", size = 90 }: { n: number; kleur?: string; size?: number }) {
  const P: Record<number, [number, number][]> = {
    1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[28, 28], [50, 50], [72, 72]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]], 6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]],
  };
  return <svg viewBox="0 0 100 100" width={size} height={size} aria-label={String(n)} role="img">
    <rect x="5" y="5" width="90" height="90" rx="20" fill={kleur} stroke={K.navy} strokeWidth="5" />
    {(P[n] ?? []).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill={kleur === "#fff" ? K.navy : "#fff"} />)}
  </svg>;
}

function VakTeken({ v }: { v: VakSoort }) {
  if (v === "wind") return <path d="M-28 -8h34a10 10 0 1 0-10-10M-28 6h44a10 10 0 1 1-10 10M-28 20h22" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" />;
  if (v === "lina") return <g>
    <rect x="-22" y="-10" width="44" height="32" rx="4" fill="#fff" /><rect x="-26" y="-20" width="52" height="12" rx="3" fill="#fff" />
    <path d="M0-20v42" stroke={K.terra} strokeWidth="7" /><path d="M0-20c-14-16-24-2-10 0M0-20c14-16 24-2 10 0" stroke="#fff" strokeWidth="5" fill="none" />
  </g>;
  return <g transform="translate(-26 -30) scale(1.3)">
    <path d="M20 4c0 6 2 8 6 10" stroke={K.bladDonker} strokeWidth="3" fill="none" strokeLinecap="round" />
    <path d="M22 6c5-3 10-2 12 1-4 3-8 3-12-1z" fill={K.blad} stroke="#fff" strokeWidth="1.5" />
    {[[13, 24, 8], [26, 22, 8], [20, 32, 7]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={["#8e3b6b", "#a5457c", "#7c2f5c"][i]} stroke="#fff" strokeWidth="2" />)}
  </g>;
}

// Het rondje met vakjes, het gouden eitje en de pionnen. Het midden (kind) is vrij voor de dobbelsteen en uitleg.
function Bord({ z, kind, plus }: { z: PadZicht; kind: ReactNode; plus: (v: VakSoort) => string }) {
  return <div className="pd-bord">
    <svg viewBox="0 0 600 600" className="pd-svg" aria-hidden="true">
      <rect x="40" y="40" width="520" height="520" rx="60" fill="none" stroke={K.perzikLicht} strokeWidth="30" />
      {z.vakken.map((v, i) => {
        const [x, y] = vakPlek(i);
        return <g key={i} transform={`translate(${x * 100 + 50} ${y * 100 + 50})`}>
          <rect x="-45" y="-45" width="90" height="90" rx="18" fill={VAK_KLEUR[v]} stroke="#fff" strokeWidth="5" />
          <VakTeken v={v} />
          {plus(v) && <text x="0" y="40" textAnchor="middle" fontSize="20" fontWeight="900" fill="#fff">{plus(v)}</text>}
          {i === 0 && <path d="M-40 30c10 18 70 18 80 0" stroke={K.terraDonker} strokeWidth="8" fill="none" strokeLinecap="round" />}
        </g>;
      })}
      {(() => { const [x, y] = vakPlek(z.ei); return <g className="pd-ei" style={{ transform: `translate(${x * 100 + 50}px, ${y * 100 + 42}px)` }}>
        <ellipse cx="0" cy="0" rx="24" ry="30" fill={K.honing} stroke={K.honingDonker} strokeWidth="5" />
        <ellipse cx="-8" cy="-10" rx="6" ry="10" fill="#fff" opacity=".7" />
      </g>; })()}
      {z.plek.map((p, i) => {
        const [x, y] = vakPlek(p);
        const dx = (i % 2) * 40 - 20, dy = Math.floor(i / 2) * 40 - 20;
        return <g key={i} className={`pd-pion ${z.fase === "gooi" && z.beurt === i ? "beurt" : ""}`}
          style={{ transform: `translate(${x * 100 + 50 + dx}px, ${y * 100 + 50 + dy}px)` }}>
          <circle r="19" fill={SPELER_KLEUREN[i]} stroke="#fff" strokeWidth="5" />
          <circle cx="5" cy="-5" r="4" fill="#fff" /><circle cx="6" cy="-5" r="2" fill={K.diep} />
          <path d="M14 0l10 4-10 4z" fill={K.honing} />
        </g>;
      })}
    </svg>
    <div className="pd-midden">{kind}</div>
  </div>;
}

// Wat er net gebeurde, in een korte zin. Kiko blaft er altijd bij.
export function gooiZin(l: PadGooi, namen: string[], bots: (Bot | null)[]): string {
  const naam = namen[l.wie] ?? "";
  const delen = [uiv("ui.kind.games.pad.log.gooit", { naam, n: l.worp })];
  if (l.wind) delen.push(uiv("ui.kind.games.pad.log.wind", { naam }));
  if (l.vak === "blauw" && l.besjes) delen.push(uiv("ui.kind.games.pad.log.blauw", { n: l.besjes }));
  if (l.vak === "rood" && l.besjes) delen.push(uiv("ui.kind.games.pad.log.rood", { naam, n: -l.besjes }));
  if (l.vak === "lina") delen.push(uiv("ui.kind.games.pad.log.lina", { naam, n: l.besjes }));
  for (let x = 0; x < l.ei; x++) delen.push(uiv("ui.kind.games.pad.log.ei", { naam }));
  const z = delen.join(" ");
  return bots[l.wie] === "kiko" ? `${ui("ui.kind.games.viertal.waf")} ${z}` : z;
}

const somTekst = (v: { soort: string; a: number; b: number }) => uiv(`ui.kind.games.pad.som.${v.soort}`, { a: v.a, b: v.b });
export const vraagTekst = (v: { soort: string; a: number; b: number }) =>
  v.soort === "tel" ? ui("ui.kind.games.pad.mini.tel") : uiv("ui.kind.games.pad.mini.hoeveel_is", { som: somTekst(v) });

function Nestje({ n, buit }: { n: number; buit?: number }) {
  return <svg viewBox="0 0 100 80" width="100%" aria-hidden="true">
    <ellipse cx="50" cy="52" rx="44" ry="22" fill="#9a6a3f" />
    <path d="M8 48c20 14 64 14 84 0M12 56c18 10 58 10 76 0" stroke="#6e4524" strokeWidth="4" fill="none" />
    <ellipse cx="50" cy="44" rx="34" ry="12" fill="#6e4524" />
    {buit === undefined
      ? <text x="50" y="52" textAnchor="middle" fontSize="26" fontWeight="900" fill="#fff">{n + 1}</text>
      : <text x="50" y="52" textAnchor="middle" fontSize="26" fontWeight="900" fill={K.honing}>+{buit}</text>}
  </svg>;
}

function Wie({ gekozen, namen, bots }: { gekozen: boolean[]; namen: string[]; bots: (Bot | null)[] }) {
  return <div className="pd-wie">{gekozen.map((g, i) => <span key={i} className={g ? "ja" : ""} style={{ borderColor: SPELER_KLEUREN[i] }}>
    {bots[i] ? <Figuurtje naam={bots[i]!} size={30} taal={huidigeLeesTaal()} /> : <Vogel kleur={SPELER_KLEUREN[i]} size={28} />}
    {namen[i]} {g ? "✓" : "…"}
  </span>)}</div>;
}

// Het minispel: iedereen kiest tegelijk, elk op een eigen scherm. Op de tv (ik = -1) alleen kijken.
function Mini({ z, ik, namen, bots, onZet, kleuter }: { z: PadZicht; ik: number; namen: string[]; bots: (Bot | null)[]; onZet?: (k: PadZet) => void; kleuter: boolean }) {
  const m = z.mini!;
  const kan = !!onZet && ik >= 0 && z.mijnKeuze === null;
  const titel = m.soort === "vraag" ? ui("ui.kind.games.pad.mini.titel_vraag") : ui("ui.kind.games.pad.mini.titel_nest");
  const tekst = m.soort === "vraag" ? vraagTekst(m.vraag) : ui("ui.kind.games.pad.mini.nest_uitleg");
  useEffect(() => { if (kleuter && kan) lees(tekst); }, [z.ronde]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="pd-mini" role="dialog" aria-label={titel}>
    <div className="pd-mini-kop"><Figuurtje naam={m.soort === "vraag" ? "nesto" : "lina"} size={70} taal={huidigeLeesTaal()} /><h2>{titel}</h2></div>
    <p className="pd-mini-tekst">{tekst} {kleuter && <button className="link" onClick={() => lees(tekst)} aria-label={ui("ui.kind.games.pad.voorlezen")}>🔊</button>}</p>
    {m.soort === "vraag" && m.vraag.soort === "tel" && <div className="pd-eitjes">{Array.from({ length: m.vraag.a }, (_, i) => <GoudenEi key={i} size={46} />)}</div>}
    <div className={`pd-opties ${m.soort}`}>
      {m.soort === "vraag"
        ? m.vraag.opties.map((o, i) => <button key={i} className={z.mijnKeuze === i ? "gekozen" : ""} disabled={!kan}
            onClick={() => { toon(520, 80); onZet!({ kies: i }); }}>{o}</button>)
        : Array.from({ length: m.nesten }, (_, i) => <button key={i} className={`pd-nest ${z.mijnKeuze === i ? "gekozen" : ""}`} disabled={!kan}
            aria-label={String(i + 1)} onClick={() => { toon(520, 80); onZet!({ kies: i }); }}><Nestje n={i} /></button>)}
    </div>
    {(!kan || ik < 0) && <p className="pd-wacht">{ui("ui.kind.games.pad.mini.wacht")}</p>}
    <Wie gekozen={z.gekozen} namen={namen} bots={bots} />
  </div>;
}

// Uitslag van het laatste minispel.
function MiniUitslag({ u, namen, bots, onVerder }: { u: PadUitslag; namen: string[]; bots: (Bot | null)[]; onVerder?: () => void }) {
  return <div className="pd-mini" role="dialog">
    <div className="pd-mini-kop"><Figuurtje naam={u.soort === "vraag" ? "nesto" : "lina"} size={70} taal={huidigeLeesTaal()} />
      <h2>{u.soort === "vraag" ? uiv("ui.kind.games.pad.mini.goed_was", { n: u.vraag.opties[u.vraag.goed] }) : ui("ui.kind.games.pad.mini.titel_nest")}</h2></div>
    {u.soort === "vraag" && <p className="pd-mini-tekst">{vraagTekst(u.vraag)} <b>{u.vraag.opties[u.vraag.goed]}</b></p>}
    {u.soort === "nest" && <div className="pd-opties nest">{u.buit.map((b, i) => <div key={i} className="pd-nest open">
      <Nestje n={i} buit={b} />
      <span>{u.keuze.map((k, j) => (k === i ? <Vogel key={j} kleur={SPELER_KLEUREN[j]} size={26} /> : null))}</span>
    </div>)}</div>}
    <div className="pd-plus">{u.plus.map((p, i) => <span key={i} style={{ borderColor: SPELER_KLEUREN[i] }} className={p ? "ja" : ""}>
      {bots[i] ? <Figuurtje naam={bots[i]!} size={30} taal={huidigeLeesTaal()} /> : <Vogel kleur={SPELER_KLEUREN[i]} size={28} />}
      {namen[i]} <b>+{p}</b> <Besjes size={22} />
    </span>)}</div>
    {onVerder && <button className="fe-go" onClick={onVerder}>{ui("ui.kind.games.pad.verder")}</button>}
  </div>;
}

function Stand({ z, namen, bots, groot }: { z: PadZicht; namen: string[]; bots: (Bot | null)[]; groot?: boolean }) {
  return <div className={`pd-stand ${groot ? "groot" : ""}`}>{z.plek.map((_, i) => (
    <div key={i} className={`vt-ander ${z.fase === "gooi" && z.beurt === i ? "beurt" : ""}`} style={{ borderColor: SPELER_KLEUREN[i] }}>
      {bots[i] ? <Figuurtje naam={bots[i]!} size={groot ? 60 : 40} taal={huidigeLeesTaal()} /> : <Vogel kleur={SPELER_KLEUREN[i]} size={groot ? 56 : 36} />}
      <span className="vt-naam">{namen[i]}</span>
      <span className="pd-tel" aria-label={uiv("ui.kind.games.pad.n_eitjes", { n: z.eieren[i] })}><GoudenEi size={groot ? 30 : 20} /><b>{z.eieren[i]}</b></span>
      <span className="pd-tel" aria-label={uiv("ui.kind.games.pad.n_besjes", { n: z.besjes[i] })}><Besjes size={groot ? 30 : 22} /><b>{z.besjes[i]}</b></span>
    </div>))}</div>;
}

export interface PadBordProps {
  zicht: PadZicht; ik: number; namen: string[]; bots: (Bot | null)[]; kleuter: boolean;
  magZetten: boolean; onZet: (z: PadZet) => void; extra?: ReactNode;
}

const vakPlus = (z: PadZicht) => (v: VakSoort) => v === "blauw" ? "+3" : v === "rood" ? (z.groep === "3-5" ? "−1" : "−3") : v === "lina" ? "+5" : "";

export default function PadBord({ zicht: z, ik, namen, bots, kleuter, magZetten, onZet, extra }: PadBordProps) {
  const aanBeurt = z.fase === "gooi" && z.beurt === ik;
  const laatste = z.log[z.log.length - 1];
  const [gezien, setGezien] = useState(-1);
  const vorigeBeurt = useRef<number | null>(null);
  const toonUitslag = z.vorige && z.vorige.ronde > gezien && z.fase !== "mini";

  useEffect(() => {
    if (aanBeurt && vorigeBeurt.current !== z.teller) {
      toon(660, 120); toon(880, 160, 120);
      if (kleuter) lees(ui("ui.kind.games.pad.jij_bent_aan_de_beurt"));
    }
    vorigeBeurt.current = aanBeurt ? z.teller : null;
  }, [aanBeurt, z.teller, kleuter]);

  // Geluidje bij een gouden eitje.
  const eiTeller = useRef(laatste?.n ?? 0);
  useEffect(() => {
    if (laatste && laatste.n !== eiTeller.current) {
      eiTeller.current = laatste.n;
      if (laatste.ei) [659, 784, 988, 1319].forEach((f, j) => toon(f, 160, j * 110));
      else toon(300 + laatste.worp * 60, 90);
    }
  }, [laatste]);

  const midden = <>
    <small className="pd-ronde">{uiv("ui.kind.games.pad.ronde_a_van_b", { a: Math.min(z.ronde + 1, z.rondes), b: z.rondes })}</small>
    {laatste ? <Dobbel n={laatste.worp} kleur={SPELER_KLEUREN[laatste.wie]} size={84} /> : <Dobbel n={6} size={84} />}
    <div className="vt-log" role="status">
      {z.fase === "gooi" && (aanBeurt
        ? <b>{ui("ui.kind.games.pad.jij_bent_aan_de_beurt")}</b>
        : <span>{uiv("ui.kind.games.pad.naam_is_aan_de_beurt", { naam: namen[z.beurt] ?? "" })}</span>)}
      {laatste && <small>{gooiZin(laatste, namen, bots)}</small>}
    </div>
    {aanBeurt && magZetten && <button className="fe-go pd-gooi" onClick={() => { toon(400, 60); onZet({ gooi: true }); }}>🎲 {ui("ui.kind.games.pad.gooi")}</button>}
    {extra}
  </>;

  return <div className="pd-scherm">
    <Bord z={z} kind={midden} plus={vakPlus(z)} />
    <div className="pd-zij">
      <Stand z={z} namen={namen} bots={bots} />
      <p className="pd-prijs"><GoudenEi size={22} /> = {z.prijs} <Besjes size={22} /></p>
    </div>
    {z.fase === "mini" && z.mini && <Mini z={z} ik={ik} namen={namen} bots={bots} onZet={magZetten ? onZet : undefined} kleuter={kleuter} />}
    {toonUitslag && <MiniUitslag u={z.vorige!} namen={namen} bots={bots} onVerder={() => setGezien(z.vorige!.ronde)} />}
  </div>;
}

// Het bord op de tv: groot, met de stand ernaast. De uitslag van het minispel blijft staan tot de eerste worp.
export function TvPad({ zicht: z, namen, bots }: { zicht: PadZicht; namen: string[]; bots: (Bot | null)[] }) {
  const laatste = z.log[z.log.length - 1];
  // De uitslag van het minispel staat even groot in beeld (de computerspelers gooien soms meteen door).
  const [uitslagTot, setUitslagTot] = useState<{ ronde: number; tot: number } | null>(null);
  const [, setTik] = useState(0);
  useEffect(() => {
    if (!z.vorige || uitslagTot?.ronde === z.vorige.ronde) return;
    setUitslagTot({ ronde: z.vorige.ronde, tot: Date.now() + 7000 });
    const t = window.setTimeout(() => setTik((x) => x + 1), 7100);
    return () => window.clearTimeout(t);
  }, [z.vorige]); // eslint-disable-line react-hooks/exhaustive-deps
  const uitslag = z.vorige && z.fase !== "mini" && uitslagTot && uitslagTot.ronde === z.vorige.ronde && Date.now() < uitslagTot.tot;
  return <div className="pd-scherm pd-tv">
    <Bord z={z} plus={vakPlus(z)} kind={<>
      <small className="pd-ronde">{uiv("ui.kind.games.pad.ronde_a_van_b", { a: Math.min(z.ronde + 1, z.rondes), b: z.rondes })}</small>
      {laatste ? <Dobbel n={laatste.worp} kleur={SPELER_KLEUREN[laatste.wie]} size={120} /> : <Dobbel n={6} size={120} />}
      <div className="vt-log">
        {z.fase === "gooi" && <b>{uiv("ui.kind.games.pad.naam_is_aan_de_beurt", { naam: namen[z.beurt] ?? "" })}</b>}
        {laatste && <span>{gooiZin(laatste, namen, bots)}</span>}
      </div>
    </>} />
    <div className="pd-zij">
      <Stand z={z} namen={namen} bots={bots} groot />
      <p className="pd-prijs"><GoudenEi size={36} /> = {z.prijs} <Besjes size={36} /></p>
    </div>
    {z.fase === "mini" && z.mini && <Mini z={z} ik={-1} namen={namen} bots={bots} kleuter={false} />}
    {uitslag && <MiniUitslag u={z.vorige!} namen={namen} bots={bots} />}
  </div>;
}
