// Cijferstenen: de tafel met rijtjes en jouw rekje. Wordt gebruikt voor online (elk op een eigen tablet), offline (tegen
// Nesto, Lina en Kiko of samen op één tablet) en op de tv (alleen de tafel). Bediening met tikken, geen slepen:
// tik op een steen (in je rekje of op tafel) en dan op een rijtje, op "Nieuw rijtje" of terug op je rekje.
// Alles met code getekend in de logokleuren (docs/huisstijl.md). Alle teksten uit de taalpakketten.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Bot, Steen, TegelLog, TegelZet, TegelZicht } from "../../../../../supabase/functions/_shared/viertal/index.ts";
import { rijWaarde, sorteerRij } from "../../../../../supabase/functions/_shared/viertal/index.ts";
import { K } from "../../../../huisstijl/kleuren";
import Figuurtje from "../../../../huisstijl/Figuurtje";
import { Vogel } from "../feest/tekeningen";
import { huidigeLeesTaal, ui, uiv } from "../../../../lib/taalpakket";
import { speak } from "../../../../lib/words";
import { toon } from "../actie/basis";
import { SPELER_KLEUREN } from "./KaartBord";

const lees = (t: string) => speak(t, huidigeLeesTaal());
const STEEN_KLEUREN = [K.terra, K.lucht, K.honingDonker, K.bladDonker];
const MAX = (g: string) => (g === "3-5" ? 5 : g === "6-7" ? 10 : 13);

export function SteenVlak({ s, klein, stippen, gekozen, nieuw }: { s: Steen; klein?: boolean; stippen?: boolean; gekozen?: boolean; nieuw?: boolean }) {
  return <span className={`tg-steen ${klein ? "klein" : ""} ${gekozen ? "gekozen" : ""} ${nieuw ? "nieuw" : ""}`}
    style={{ color: STEEN_KLEUREN[s.kleur] ?? K.navy }}>
    {s.joker ? <Figuurtje naam="kiko" size={klein ? 26 : 38} taal={huidigeLeesTaal()} /> : <b>{s.getal}</b>}
    {stippen && !s.joker && <i className="tg-stip">{Array.from({ length: s.getal }, (_, i) => <span key={i} style={{ background: STEEN_KLEUREN[s.kleur] }} />)}</i>}
  </span>;
}

const steenLabel = (s: Steen) => (s.joker ? ui("ui.kind.games.tegel.joker") : String(s.getal));

export function tegelZin(l: TegelLog, namen: string[], bots: (Bot | null)[]): string {
  const naam = namen[l.wie] ?? "";
  const z = uiv(`ui.kind.games.tegel.log.${l.wat}`, { naam, n: l.aantal });
  return bots[l.wie] === "kiko" ? `${ui("ui.kind.games.viertal.waf")} ${z}` : z;
}

function Anderen({ z, ik, namen, bots, groot }: { z: TegelZicht; ik: number; namen: string[]; bots: (Bot | null)[]; groot?: boolean }) {
  return <div className="vt-anderen">
    {z.aantallen.map((n, i) => i === ik ? null : <div key={i} className={`vt-ander ${z.beurt === i && !z.klaar ? "beurt" : ""}`} style={{ borderColor: SPELER_KLEUREN[i] }}>
      {bots[i] ? <Figuurtje naam={bots[i]!} size={groot ? 64 : 40} taal={huidigeLeesTaal()} /> : <Vogel kleur={SPELER_KLEUREN[i]} size={groot ? 60 : 36} />}
      <span className="vt-naam">{namen[i]}</span>
      <span className="tg-aantal" aria-label={uiv("ui.kind.games.tegel.n_stenen", { n })}><span className="tg-mini" />{n}</span>
    </div>)}
    <div className="vt-ander tg-pot" aria-label={uiv("ui.kind.games.tegel.pot", { n: z.pot })}><span className="tg-mini" /><span className="tg-mini" />{z.pot}</div>
  </div>;
}

export interface TegelBordProps {
  zicht: TegelZicht; ik: number; namen: string[]; bots: (Bot | null)[]; kleuter: boolean;
  magZetten: boolean; onZet: (z: TegelZet) => void; extra?: ReactNode;
}

type Keuze = { id: number; rij: number | null };

export default function TegelBord({ zicht: z, ik, namen, bots, kleuter, magZetten, onZet, extra }: TegelBordProps) {
  const aanBeurt = z.beurt === ik && !z.klaar && magZetten;
  const max = MAX(z.groep);
  // Jouw werk tijdens je beurt: de tafel zoals jij hem ombouwt. Begint steeds opnieuw bij een nieuwe stand.
  const [werk, setWerk] = useState<Steen[][]>(z.tafel);
  const [keuze, setKeuze] = useState<Keuze | null>(null);
  useEffect(() => { setWerk(z.tafel); setKeuze(null); }, [z.teller]); // eslint-disable-line react-hooks/exhaustive-deps
  const vorigeBeurt = useRef<number | null>(null);
  useEffect(() => {
    if (aanBeurt && vorigeBeurt.current !== z.teller) {
      toon(660, 120); toon(880, 160, 120);
      if (kleuter) lees(ui("ui.kind.games.tegel.jij_bent_aan_de_beurt"));
    }
    vorigeBeurt.current = aanBeurt ? z.teller : null;
  }, [aanBeurt, z.teller, kleuter]);

  const opTafelOud = useMemo(() => new Set(z.tafel.flat().map((s) => s.id)), [z.tafel]);
  const opWerk = new Set(werk.flat().map((s) => s.id));
  const rek = z.rek.filter((s) => !opWerk.has(s.id)).sort((a, b) => (a.joker ? 1 : 0) - (b.joker ? 1 : 0) || a.kleur - b.kleur || a.getal - b.getal);
  const gelegd = z.rek.length - rek.length;
  const geldig = werk.every((r) => rijWaarde(r, max) !== null);
  const eersteKeer = !z.uit[ik];
  const eigenWaarde = werk.filter((r) => r.every((s) => !opTafelOud.has(s.id))).reduce((t, r) => t + (rijWaarde(r, max) ?? 0), 0);
  const tafelGewijzigd = eersteKeer && z.tafel.some((r) => !werk.some((w) => w.length === r.length && r.every((s) => w.includes(s))));
  const kanKlaar = aanBeurt && gelegd > 0 && geldig && !(eersteKeer && (eigenWaarde < z.eersteMin || tafelGewijzigd));

  const pak = (id: number, rij: number | null) => {
    if (!aanBeurt) return;
    // Stenen die al op tafel lagen mag je pas verplaatsen na je eerste keer.
    if (rij !== null && eersteKeer && opTafelOud.has(id)) { toon(160, 120, 0, "sawtooth", 0.06); return; }
    toon(520, 50);
    setKeuze((k) => (k?.id === id ? null : { id, rij }));
  };
  const steen = (id: number) => z.rek.find((s) => s.id === id) ?? z.tafel.flat().find((s) => s.id === id)!;
  const zetIn = (doel: number | "nieuw" | "rek") => {
    if (!keuze) return;
    const st = steen(keuze.id);
    if (doel === "rek" && opTafelOud.has(st.id)) { toon(160, 120, 0, "sawtooth", 0.06); return; }
    let w = werk.map((r) => r.filter((s) => s.id !== st.id));
    if (doel === "nieuw") w.push([st]);
    else if (doel !== "rek") w[doel] = sorteerRij([...w[doel], st], max);
    w = w.filter((r) => r.length);
    toon(620, 60);
    setWerk(w); setKeuze(null);
  };

  const laatste = z.log[z.log.length - 1];
  return <div className="vt-bord tg-bord">
    <Anderen z={z} ik={ik} namen={namen} bots={bots} />

    <div className="tg-tafel">
      {werk.map((r, i) => {
        const ok = rijWaarde(r, max) !== null;
        return <div key={i} className={`tg-rij ${ok ? "ok" : "fout"} ${keuze ? "doel" : ""}`}
          onClick={() => { if (keuze && keuze.rij !== i) zetIn(i); }}>
          {r.map((s) => <button key={s.id} className="tg-knop" aria-label={steenLabel(s)}
            onClick={(e) => { if (keuze && keuze.id !== s.id) return; e.stopPropagation(); pak(s.id, i); }}>
            <SteenVlak s={s} stippen={kleuter} gekozen={keuze?.id === s.id} nieuw={!opTafelOud.has(s.id)} />
          </button>)}
        </div>;
      })}
      {aanBeurt && keuze && <button className="tg-rij tg-nieuw" onClick={() => zetIn("nieuw")}>＋ {ui("ui.kind.games.tegel.nieuw_rijtje")}</button>}
      {!werk.length && !keuze && <p className="tg-leeg">{ui("ui.kind.games.tegel.tafel_leeg")}</p>}
    </div>

    <div className="vt-log" role="status">
      {!z.klaar && (aanBeurt
        ? <b>{keuze ? ui("ui.kind.games.tegel.tik_op_rijtje") : ui("ui.kind.games.tegel.jij_bent_aan_de_beurt")}</b>
        : <span>{uiv("ui.kind.games.tegel.naam_is_aan_de_beurt", { naam: namen[z.beurt] ?? "" })}</span>)}
      {aanBeurt && eersteKeer && z.eersteMin > 0 && <small>{uiv("ui.kind.games.tegel.eerste", { n: z.eersteMin, nu: eigenWaarde })}</small>}
      {aanBeurt && gelegd > 0 && !geldig && <small className="tg-let">{ui("ui.kind.games.tegel.klopt_niet")}</small>}
      {laatste && <small>{tegelZin(laatste, namen, bots)}</small>}
      {extra}
    </div>

    <div className={`vt-hand tg-rek ${aanBeurt ? "beurt" : ""} ${keuze && keuze.rij !== null && !opTafelOud.has(keuze.id) ? "doel" : ""}`}
      style={{ borderColor: SPELER_KLEUREN[ik] ?? K.navy }} onClick={() => { if (keuze && keuze.rij !== null) zetIn("rek"); }}>
      {rek.map((s) => <button key={s.id} className="tg-knop" aria-label={steenLabel(s)}
        onClick={(e) => { e.stopPropagation(); if (keuze && keuze.rij !== null) { zetIn("rek"); return; } pak(s.id, null); }}>
        <SteenVlak s={s} stippen={kleuter} gekozen={keuze?.id === s.id} />
      </button>)}
    </div>
    {aanBeurt && <div className="tg-knoppen">
      {gelegd > 0 || werk !== z.tafel
        ? <>
          <button className="secondary" onClick={() => { setWerk(z.tafel); setKeuze(null); }}>{ui("ui.kind.games.tegel.opnieuw")}</button>
          <button className="fe-go" disabled={!kanKlaar} onClick={() => { toon(880, 120); onZet({ leg: werk.map((r) => r.map((s) => s.id)) }); }}>{ui("ui.kind.games.tegel.klaar")}</button>
        </>
        : null}
      {gelegd === 0 && <button className="fe-go" onClick={() => { toon(300, 80); onZet({ pak: true }); }}>{z.pot ? ui("ui.kind.games.tegel.pak") : ui("ui.kind.games.tegel.pas")}</button>}
    </div>}
  </div>;
}

// De tafel op de tv: alle rijtjes groot, met hoeveel stenen iedereen nog heeft. Nooit iemands rekje.
export function TvTegel({ zicht: z, namen, bots }: { zicht: TegelZicht; namen: string[]; bots: (Bot | null)[] }) {
  const laatste = z.log[z.log.length - 1];
  return <div className="vt-tv-kaart tg-tv">
    <div className="vt-tv-spelers"><Anderen z={z} ik={-1} namen={namen} bots={bots} groot /></div>
    <div className="tg-tafel">
      {z.tafel.map((r, i) => <div key={i} className="tg-rij ok">{r.map((s) => <SteenVlak key={s.id} s={s} stippen={z.groep === "3-5"} />)}</div>)}
      {!z.tafel.length && <p className="tg-leeg">{ui("ui.kind.games.tegel.tafel_leeg")}</p>}
    </div>
    <div className="vt-log">
      {!z.klaar && <b>{uiv("ui.kind.games.tegel.naam_is_aan_de_beurt", { naam: namen[z.beurt] ?? "" })}</b>}
      {laatste && <span>{tegelZin(laatste, namen, bots)}</span>}
    </div>
  </div>;
}
