import { useEffect, useRef } from "react";
import Nesto from "./Nesto";
import { K, type TegelKleur } from "./kleuren";
import { AANTAL_STOPS, STOPS, STUKKEN, volgendeBijzonder, type Afloop, type Stop, type StopSoort } from "../lib/leerpad";
import "./leerpad.css";
import { ui, uiv } from "../lib/taalpakket";

// Het leerpad: een slingerend pad van het nest naar de bergtop, met de lessen als stapstenen.
// Nesto zit in zijn nest bij de les waar je nu bent. Vooruit zie je al de snelle ronde en de kroonronde liggen.
// Ontwerp: docs/huisstijl.md (logokleuren, dikke indrukbare vormen, alles met code getekend).

const RIJ = 136, BORD = 100, BOVEN = 30;
const xVan = (nr: number) => 50 + 27 * Math.sin(nr * 1.05 + 0.4);

export function SoortIcoon({ soort, kleur = K.diep, size = 34 }: { soort: StopSoort | "klaar" | "slot"; kleur?: string; size?: number }) {
  const S = { stroke: kleur, strokeWidth: 6, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
  return <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
    {soort === "snel" && <path d="M27 4L10 27h12l-3 17 19-25H26z" fill={kleur} strokeLinejoin="round" stroke={kleur} strokeWidth="2" />}
    {soort === "kroon" && <path d="M6 16l9 8 9-14 9 14 9-8-4 22H10z" fill={kleur} stroke={kleur} strokeWidth="3" strokeLinejoin="round" />}
    {soort === "herhaal" && <><path d="M38 20a15 15 0 0 0-27-4M10 28a15 15 0 0 0 27 4" {...S} /><path d="M12 7v10h10M36 41V31H26" {...S} /></>}
    {soort === "klaar" && <path d="M11 25l9 9 17-19" {...S} strokeWidth={7} />}
    {soort === "slot" && <><rect x="11" y="21" width="26" height="20" rx="5" fill={kleur} /><path d="M17 21v-5a7 7 0 0 1 14 0v5" {...S} /></>}
    {soort === "les" && <path d="M8 12c6-3 11-3 16 1 5-4 10-4 16-1v26c-6-3-11-3-16 1-5-4-10-4-16-1z M24 13v26" {...S} strokeWidth={4.5} />}
  </svg>;
}

function Decor({ soort }: { soort: string }) {
  return <svg viewBox="0 0 64 64" className="lp-decor-svg" aria-hidden="true">
    {soort === "nest" && <><ellipse cx="32" cy="44" rx="24" ry="11" fill={K.terra} /><path d="M14 42c12 5 24 5 36 0" stroke={K.perzik} strokeWidth="4" strokeLinecap="round" fill="none" />
      <ellipse cx="26" cy="35" rx="7" ry="9" fill="#fff" /><ellipse cx="38" cy="36" rx="6" ry="8" fill={K.luchtLicht} /></>}
    {soort === "bloem" && <><path d="M32 60V34" stroke={K.blad} strokeWidth="5" strokeLinecap="round" /><path d="M32 48c-8-2-12-8-12-12 6 0 11 4 12 12z" fill={K.blad} />
      {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={32 + 9 * Math.cos(a * Math.PI / 180)} cy={24 + 9 * Math.sin(a * Math.PI / 180)} r="7" fill={K.perzik} />)}
      <circle cx="32" cy="24" r="6" fill={K.honing} /></>}
    {soort === "golf" && <><path d="M4 36c7-8 14-8 21 0s14 8 21 0 14-8 18-4" stroke={K.lucht} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M10 50c7-6 14-6 21 0s14 6 21 0" stroke={K.luchtLicht} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M38 22l8-6 2 12z" fill={K.honing} /><path d="M20 26c4-4 10-4 14 0" stroke={K.navy} strokeWidth="4" strokeLinecap="round" fill="none" /></>}
    {soort === "boom" && <><rect x="28" y="40" width="8" height="20" rx="3" fill={K.terraDonker} /><circle cx="32" cy="28" r="18" fill={K.blad} />
      <circle cx="24" cy="22" r="8" fill="#5cbd86" /><circle cx="40" cy="30" r="3" fill={K.terra} /><circle cx="28" cy="34" r="3" fill={K.terra} /></>}
    {soort === "berg" && <><path d="M2 60L26 16l24 44z" fill={K.navy} /><path d="M26 16l8 15-5-2-3 5-3-5-5 2z" fill="#fff" />
      <path d="M30 60l16-28 16 28z" fill={K.lucht} /><path d="M46 32l5 9-5-2-5 2z" fill="#fff" /></>}
  </svg>;
}

export default function Leerpad({ klaar, kleur, onKies, onDicht, netKlaar }: {
  klaar: number; kleur: TegelKleur;
  onKies: (s: Stop) => void; onDicht?: (s: Stop) => void;
  netKlaar?: number;   // stops die zojuist zijn gehaald (vanaf dit nummer) krijgen een feestje
}) {
  const nu = useRef<HTMLButtonElement>(null);
  useEffect(() => { nu.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [klaar]);

  // Posities: per stuk eerst een bordje, dan de stops van dat stuk.
  const pos: { x: number; y: number }[] = [];
  const borden: { y: number; stuk: number }[] = [];
  let y = BOVEN;
  STOPS.forEach((s, i) => {
    if (i === 0 || STOPS[i - 1].stuk !== s.stuk) { borden.push({ y, stuk: s.stuk }); y += BORD; }
    pos.push({ x: xVan(s.nr), y: y + RIJ / 2 });
    y += RIJ;
  });
  const hoogte = y + 40;
  const lijn = (tot: number) => pos.slice(0, tot + 1).map((p, i) => {
    if (i === 0) return `M${p.x} ${p.y - 60}L${p.x} ${p.y}`;
    const v = pos[i - 1], dy = (p.y - v.y) / 2;
    return `C${v.x} ${v.y + dy} ${p.x} ${p.y - dy} ${p.x} ${p.y}`;
  }).join("");
  const kroonen = STOPS.filter((s) => s.soort === "kroon" && s.nr < klaar).length;
  const vooruit = volgendeBijzonder(klaar);
  const alles = klaar >= AANTAL_STOPS;

  return (
    <div className={`leerpad vt-${kleur}`}>
      <div className="lp-stand">
        <div className="lp-kroontjes" aria-label={uiv("ui.huisstijl.leerpad.a_van_de_5_kroontjes", { a: kroonen })}>
          {STUKKEN.map((_, i) => <span key={i} className={i < kroonen ? "aan" : ""}><SoortIcoon soort="kroon" kleur={i < kroonen ? K.honing : "#d8d3cc"} size={30} /></span>)}
        </div>
        <div className="lp-vooruit">
          {alles ? <strong>{ui("ui.huisstijl.leerpad.je_hebt_het_hele_pad")}</strong>
            : vooruit && vooruit.lessenTussen > 0 ? <><SoortIcoon soort={vooruit.stop.soort} kleur={vooruit.stop.soort === "kroon" ? K.honingDonker : K.honingDonker} size={28} />
              <span>{ui("ui.huisstijl.leerpad.nog")}{" "}<strong>{vooruit.lessenTussen} {vooruit.lessenTussen === 1 ? "les" : "lessen"}</strong>{" "}{ui("ui.huisstijl.leerpad.tot_de")}{" "}<strong>{vooruit.stop.titel.toLowerCase()}</strong>!</span></>
            : vooruit ? <><SoortIcoon soort={vooruit.stop.soort} kleur={K.honingDonker} size={28} /><span>{ui("ui.huisstijl.leerpad.nu_de")}{" "}<strong>{vooruit.stop.titel.toLowerCase()}</strong>!</span></>
            : null}
        </div>
      </div>

      <div className="lp-veld" style={{ height: hoogte }}>
        <svg className="lp-spoor" viewBox={`0 0 100 ${hoogte}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={lijn(AANTAL_STOPS - 1)} className="lp-spoor-rand" />
          <path d={lijn(AANTAL_STOPS - 1)} className="lp-spoor-zand" />
          {klaar > 0 && <path d={lijn(Math.min(klaar, AANTAL_STOPS - 1))} className="lp-spoor-klaar" />}
          <path d={lijn(AANTAL_STOPS - 1)} className="lp-spoor-stip" />
        </svg>

        {borden.map((b) => {
          const st = STUKKEN[b.stuk - 1];
          return <div key={b.stuk} className="lp-bord" style={{ top: b.y }}>
            <span className="lp-bord-decor"><Decor soort={st.decor} /></span>
            <span><small>{uiv("ui.huisstijl.leerpad.stuk_stuk", { stuk: b.stuk })}</small>{st.naam}</span>
          </div>;
        })}

        {STOPS.map((s, i) => {
          const p = pos[i];
          const status = s.nr < klaar ? "klaar" : s.nr === klaar ? "nu" : "dicht";
          const net = netKlaar != null && s.nr >= netKlaar && s.nr < klaar;
          const icoon = status === "klaar" ? (s.soort === "kroon" ? "kroon" : "klaar") : s.soort;
          const ik = status === "klaar" ? (s.soort === "kroon" ? K.honing : "#fff") : status === "nu" ? (s.soort === "les" ? "var(--kd)" : K.honingDonker) : "#b9b2a8";
          const links = p.x < 50; // Nesto en het decor aan de buitenkant van de bocht
          return <div key={s.nr} className={`lp-stop lp-${status} lp-${s.soort}${net ? " lp-net" : ""}`} style={{ left: `${p.x}%`, top: p.y }}>
            <button ref={status === "nu" ? nu : undefined} type="button" className="lp-steen"
              aria-label={`${s.titel}${status === "klaar" ? ui("ui.huisstijl.leerpad.klaar_aria") : status === "dicht" ? ui("ui.huisstijl.leerpad.nog_dicht") : ui("ui.huisstijl.leerpad.hier_ben_je")}`}
              onClick={() => (status === "dicht" ? onDicht?.(s) : onKies(s))}>
              <SoortIcoon soort={icoon} kleur={ik} size={s.soort === "les" ? 36 : 42} />
              {status === "dicht" && s.soort === "les" && <span className="lp-slotje"><SoortIcoon soort="slot" kleur="#b9b2a8" size={18} /></span>}
            </button>
            <span className="lp-naam">{s.titel}</span>
            {status === "nu" && <span className={`lp-pip ${links ? "links" : "rechts"}`}><Nesto size={84} stemming="zwaai" onClick={() => onKies(s)} />
              <span className="lp-start">{ui("ui.huisstijl.leerpad.start")}</span></span>}
            {status !== "nu" && i % 2 === 1 && <span className={`lp-decor ${links ? "links" : "rechts"}`}><Decor soort={STUKKEN[s.stuk - 1].decor} /></span>}
          </div>;
        })}
      </div>
    </div>
  );
}

// Honingbalk voor de snelle ronde. Is hij op, dan roept hij onOp (telt als fout, het goede antwoord komt in beeld).
// `stil`: na een antwoord staat de balk stil. Geef per vraag een andere key, dan begint hij opnieuw.
export function Tijdbalk({ seconden, stil, onOp }: { seconden: number; stil: boolean; onOp: () => void }) {
  const op = useRef(onOp);
  op.current = onOp;
  useEffect(() => {
    if (stil) return;
    const t = window.setTimeout(() => op.current(), seconden * 1000);
    return () => window.clearTimeout(t);
  }, [seconden, stil]);
  return <div className={`lp-tijd${stil ? " stil" : ""}`} role="timer" aria-label={`${seconden} seconden`}>
    <i style={{ animationDuration: `${seconden}s` }} />
  </div>;
}

export function RondeTitel({ stop }: { stop: Stop }) {
  if (stop.soort === "les") return null;
  return <p className="lp-ronde-titel"><SoortIcoon soort={stop.soort} kleur={K.honingDonker} size={26} />{stop.titel}</p>;
}

// Wat er na een les op het pad gebeurde, in één zinnetje.
export function PadAfloop({ afloop }: { afloop: Afloop }) {
  const volgende = STOPS[afloop.klaarNa];
  const tekst = afloop.kroon ? ui("ui.huisstijl.leerpad.je_hebt_een_kroon_verdiend")
    : afloop.sprong ? ui("ui.huisstijl.leerpad.alles_goed_je_mag_een")
    : afloop.klaarNa > afloop.klaarVoor ? (volgende ? uiv("ui.huisstijl.leerpad.op_naar_a", { a: volgende.titel.toLowerCase() }) : ui("ui.huisstijl.leerpad.je_hebt_het_hele_pad_2"))
    : afloop.gehaald ? ui("ui.huisstijl.leerpad.goed_geoefend")
    : afloop.makkelijker ? ui("ui.huisstijl.leerpad.deze_les_doen_we_nog") : ui("ui.huisstijl.leerpad.nog_een_keer_dan_lukt");
  const icoon = afloop.kroon ? "kroon" : afloop.sprong ? "snel" : afloop.klaarNa > afloop.klaarVoor ? "klaar" : "les";
  return <p className="lp-afloop"><SoortIcoon soort={icoon} kleur={afloop.kroon ? K.honingDonker : K.blad} size={28} />{tekst}</p>;
}
