// Kleurenstapel: het speelveld. Wordt gebruikt voor online (elk op een eigen tablet), offline tegen Nesto, Lina
// en Kiko, en samen op één tablet. Jouw kaarten staan onderaan, de anderen bovenaan (alleen hoeveel kaarten ze hebben).
// Alles met code getekend in de logokleuren (docs/huisstijl.md).
import { useEffect, useRef, useState } from "react";
import type { Bot, Kaart, KaartLog, KaartZet, KaartZicht } from "../../../../../supabase/functions/_shared/viertal/index.ts";
import { pastOp } from "../../../../../supabase/functions/_shared/viertal/index.ts";
import { K } from "../../../../huisstijl/kleuren";
import Figuurtje from "../../../../huisstijl/Figuurtje";
import { Vogel } from "../feest/tekeningen";
import { huidigeLeesTaal, ui, uiv } from "../../../../lib/taalpakket";
import { speak } from "../../../../lib/words";
import { toon } from "../actie/basis";

export const KAART_KLEUREN = [K.terra, K.lucht, K.honing, K.blad];
export const KLEUR_SLEUTEL = ["rood", "blauw", "geel", "groen"];
export const SPELER_KLEUREN = [K.terra, K.lucht, K.honing, K.blad];
export const kleurNaam = (k: number) => ui(`ui.kind.games.feest.kleur.${KLEUR_SLEUTEL[k] ?? "rood"}`);
const lees = (t: string) => speak(t, huidigeLeesTaal());

function Stippen({ n }: { n: number }) {
  const P: Record<number, [number, number][]> = {
    1: [[50, 50]], 2: [[32, 32], [68, 68]], 3: [[30, 30], [50, 50], [70, 70]],
    4: [[32, 32], [68, 32], [32, 68], [68, 68]], 5: [[30, 30], [70, 30], [50, 50], [30, 70], [70, 70]],
  };
  return <svg viewBox="0 0 100 100" className="vt-stippen" aria-hidden="true">
    {(P[n] ?? []).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="10" fill="#fff" />)}
  </svg>;
}

function Teken({ k }: { k: Kaart }) {
  if (k.soort === "over") return <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="30" stroke="#fff" strokeWidth="10" fill="none" /><path d="M29 71L71 29" stroke="#fff" strokeWidth="10" strokeLinecap="round" /></svg>;
  if (k.soort === "keer") return <svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M24 42a28 28 0 0 1 48-12" /><path d="M74 18v14H60" /><path d="M76 58a28 28 0 0 1-48 12" /><path d="M26 82V68h14" /></svg>;
  if (k.soort === "plus2") return <span className="vt-groot">+2</span>;
  if (k.soort === "veer") return <svg viewBox="0 0 100 100" aria-hidden="true">
    {KAART_KLEUREN.map((c, i) => <path key={i} d={`M${30 + i * 8} ${82 - i * 4}C${40 + i * 6} ${50 - i * 6} ${58 + i * 4} ${26 - i * 2} ${78} 14`} stroke={c} strokeWidth="9" fill="none" strokeLinecap="round" />)}
    <path d="M24 88L78 14" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></svg>;
  return <span className="vt-groot">{k.getal}</span>;
}

export function KaartVlak({ k, klein, kleur, stippen }: { k: Kaart; klein?: boolean; kleur?: number; stippen?: boolean }) {
  const c = k.soort === "veer" && (kleur ?? k.kleur) < 0 ? K.navy : KAART_KLEUREN[kleur ?? k.kleur] ?? K.navy;
  return <span className={`vt-kaart ${klein ? "klein" : ""} ${k.soort}`} style={{ background: c }}>
    <span className="vt-hoek">{k.soort === "getal" ? k.getal : ""}</span>
    <span className="vt-midden">{stippen && k.soort === "getal" ? <Stippen n={k.getal ?? 0} /> : <Teken k={k} />}</span>
  </span>;
}

export const kaartLabel = (k: Kaart) => k.soort === "getal"
  ? uiv("ui.kind.games.kaart.label_getal", { kleur: kleurNaam(k.kleur), getal: k.getal ?? 0 })
  : k.soort === "veer" ? ui("ui.kind.games.kaart.soort.veer") : `${kleurNaam(k.kleur)} ${ui(`ui.kind.games.kaart.soort.${k.soort}`)}`;

function Rug({ n }: { n: number }) {
  const toon = Math.min(n, 7);
  return <span className="vt-ruggen" aria-label={uiv("ui.kind.games.kaart.n_kaarten", { n })}>
    {Array.from({ length: toon }, (_, i) => <span key={i} className="vt-rug" style={{ marginLeft: i ? -22 : 0 }} />)}
    <b>{n}</b>
  </span>;
}

// Wat er net gebeurde, in een korte zin. Kiko blaft er altijd bij.
export function logZin(l: KaartLog, namen: string[], bots: (Bot | null)[]): string {
  const naam = namen[l.wie] ?? "";
  let z = "";
  if (l.wat === "pak") z = uiv("ui.kind.games.kaart.log.pak", { naam });
  else if (l.wat === "pas") z = uiv("ui.kind.games.kaart.log.pas", { naam });
  else if (l.wat === "straf") z = uiv("ui.kind.games.kaart.log.straf", { naam, n: l.aantal ?? 2 });
  else if (l.kaart?.soort === "veer") z = uiv("ui.kind.games.kaart.log.veer", { naam, kleur: kleurNaam(l.kleur ?? 0) });
  else if (l.kaart && l.kaart.soort !== "getal") z = uiv(`ui.kind.games.kaart.log.${l.kaart.soort}`, { naam });
  else z = uiv("ui.kind.games.kaart.log.leg", { naam });
  return bots[l.wie] === "kiko" ? `${ui("ui.kind.games.viertal.waf")} ${z}` : z;
}

export interface KaartBordProps {
  zicht: KaartZicht; ik: number; namen: string[]; bots: (Bot | null)[]; kleuter: boolean;
  magZetten: boolean; onZet: (z: KaartZet) => void; extra?: React.ReactNode;
}

export default function KaartBord({ zicht: z, ik, namen, bots, kleuter, magZetten, onZet, extra }: KaartBordProps) {
  const [kiesKleur, setKiesKleur] = useState<number | null>(null);
  const aanBeurt = z.beurt === ik && z.winnaar === null;
  const n = z.aantallen.length;
  const anderen = Array.from({ length: n - 1 }, (_, j) => (ik + 1 + j) % n);
  const laatste = z.log[z.log.length - 1];
  const vorigeBeurt = useRef<number | null>(null);

  // Geluidje en (voor kleuters) voorlezen als jij aan de beurt bent.
  useEffect(() => {
    if (aanBeurt && vorigeBeurt.current !== z.teller) {
      toon(660, 120); toon(880, 160, 120);
      if (kleuter) lees(ui("ui.kind.games.kaart.jij_bent_aan_de_beurt"));
    }
    vorigeBeurt.current = aanBeurt ? z.teller : null;
  }, [aanBeurt, z.teller, kleuter]);

  const legBaar = (k: Kaart) => aanBeurt && magZetten && pastOp(k, z.boven, z.kleur) && (z.getrokken === null || z.getrokken === k.id);
  const leg = (k: Kaart) => {
    if (!legBaar(k)) { toon(160, 120, 0, "sawtooth", 0.06); return; }
    if (k.soort === "veer") { setKiesKleur(k.id); return; }
    toon(520, 80);
    onZet({ leg: k.id });
  };
  const hand = [...z.hand].sort((a, b) => (a.kleur - b.kleur) || ((a.getal ?? 20) - (b.getal ?? 20)));

  return <div className="vt-bord">
    <div className="vt-anderen">
      {anderen.map((i) => <div key={i} className={`vt-ander ${z.beurt === i && z.winnaar === null ? "beurt" : ""}`} style={{ borderColor: SPELER_KLEUREN[i] }}>
        {bots[i] ? <Figuurtje naam={bots[i]!} size={44} taal={huidigeLeesTaal()} /> : <Vogel kleur={SPELER_KLEUREN[i]} size={40} />}
        <span className="vt-naam">{namen[i]}</span>
        <Rug n={z.aantallen[i]} />
      </div>)}
    </div>

    <div className="vt-tafel">
      <button className="vt-trek" disabled={!aanBeurt || !magZetten || z.getrokken !== null}
        onClick={() => { toon(300, 80); onZet({ pak: true }); }} aria-label={ui("ui.kind.games.kaart.pak_een_kaart")}>
        <span className="vt-rug groot" /><small>{ui("ui.kind.games.kaart.pak")}</small>
      </button>
      <div className="vt-stapel" style={{ boxShadow: `0 0 0 8px ${KAART_KLEUREN[z.kleur] ?? K.navy}55` }} aria-label={kaartLabel(z.boven)}>
        <KaartVlak k={z.boven} kleur={z.kleur} stippen={kleuter} />
      </div>
      <div className={`vt-richting ${z.richting === 1 ? "" : "om"}`} aria-hidden="true">
        <svg viewBox="0 0 60 60"><path d="M12 30a18 18 0 1 1 6 13" stroke={K.navy} strokeWidth="6" fill="none" strokeLinecap="round" /><path d="M8 36l10 8 4-12" fill={K.navy} /></svg>
      </div>
    </div>

    <div className="vt-log" role="status">
      {z.winnaar === null && (aanBeurt
        ? <b>{z.getrokken !== null ? ui("ui.kind.games.kaart.past_hij") : ui("ui.kind.games.kaart.jij_bent_aan_de_beurt")}</b>
        : <span>{uiv("ui.kind.games.kaart.naam_is_aan_de_beurt", { naam: namen[z.beurt] ?? "" })}</span>)}
      {laatste && <small>{logZin(laatste, namen, bots)}</small>}
      {extra}
    </div>

    <div className={`vt-hand ${aanBeurt ? "beurt" : ""}`} style={{ borderColor: SPELER_KLEUREN[ik] }}>
      {hand.map((k) => <button key={k.id} className={`vt-handkaart ${legBaar(k) ? "mag" : ""}`} onClick={() => leg(k)} aria-label={kaartLabel(k)}>
        <KaartVlak k={k} stippen={kleuter} />
      </button>)}
      {aanBeurt && z.getrokken !== null && magZetten && <button className="vt-pas" onClick={() => onZet({ pas: true })}>{ui("ui.kind.games.kaart.pas")}</button>}
    </div>

    {kiesKleur !== null && <div className="vt-kleurkeuze" role="dialog" aria-label={ui("ui.kind.games.kaart.kies_een_kleur")}>
      <b>{ui("ui.kind.games.kaart.kies_een_kleur")}</b>
      <div>{KAART_KLEUREN.map((c, i) => <button key={i} style={{ background: c }} aria-label={kleurNaam(i)}
        onClick={() => { onZet({ leg: kiesKleur, kleur: i }); setKiesKleur(null); }}>{kleurNaam(i)}</button>)}</div>
      <button className="secondary" onClick={() => setKiesKleur(null)}>{ui("ui.kind.games.kaart.toch_niet")}</button>
    </div>}
  </div>;
}

// Het speelveld op de tv: iedereen met het aantal kaarten, de stapel groot in het midden, wat er net gebeurde.
// Nooit iemands kaarten (die ziet de tv ook niet: de server stuurt ze niet mee).
export function TvKaart({ zicht: z, namen, bots }: { zicht: KaartZicht; namen: string[]; bots: (Bot | null)[] }) {
  const laatste = z.log[z.log.length - 1];
  return <div className="vt-tv-kaart">
    <div className="vt-tv-spelers">
      {z.aantallen.map((n, i) => <div key={i} className={`vt-ander ${z.beurt === i && z.winnaar === null ? "beurt" : ""}`} style={{ borderColor: SPELER_KLEUREN[i] }}>
        {bots[i] ? <Figuurtje naam={bots[i]!} size={64} taal={huidigeLeesTaal()} /> : <Vogel kleur={SPELER_KLEUREN[i]} size={60} />}
        <span className="vt-naam">{namen[i]}</span>
        <Rug n={n} />
      </div>)}
    </div>
    <div className="vt-tafel">
      <span className="vt-rug groot" />
      <div className="vt-stapel" style={{ boxShadow: `0 0 0 12px ${KAART_KLEUREN[z.kleur] ?? K.navy}55` }}>
        <KaartVlak k={z.boven} kleur={z.kleur} stippen={z.groep === "3-5"} />
      </div>
      <div className={`vt-richting ${z.richting === 1 ? "" : "om"}`} aria-hidden="true">
        <svg viewBox="0 0 60 60"><path d="M12 30a18 18 0 1 1 6 13" stroke={K.navy} strokeWidth="6" fill="none" strokeLinecap="round" /><path d="M8 36l10 8 4-12" fill={K.navy} /></svg>
      </div>
    </div>
    <div className="vt-log">
      {z.winnaar === null && <b>{uiv("ui.kind.games.kaart.naam_is_aan_de_beurt", { naam: namen[z.beurt] ?? "" })}</b>}
      {laatste && <span>{logZin(laatste, namen, bots)}</span>}
    </div>
  </div>;
}
