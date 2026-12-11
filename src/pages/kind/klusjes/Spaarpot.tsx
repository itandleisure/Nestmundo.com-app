import "./klusjes.css";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../../lib/session";
import { errText, supabase } from "../../../lib/supabase";
import { useOnline } from "../../../lib/online";
import { spreek } from "../../../lib/stem";
import Welkom from "../../../huisstijl/Welkom";
import { VakIcoon } from "../../../huisstijl/Iconen";
import { DOEL_PICTOS, KlusPicto, Munt } from "../../../huisstijl/KlusPicto";
import {
  DAG_LANG, euro, geldVoorKind, haalSpaarpot, POT_NAAM, weergave, wekenTotDoel, type Band, type Boeking, type Pot, type Spaarpot as Pot_,
} from "../../../lib/klusjes";

import { Beleggen, Wereldwonder } from "./Geldwijs";

const SOORT: Record<string, string> = { klus: "Klusje", zakgeld: "Zakgeld", extra: "Extra", uitgave: "Uitgegeven", verplaatst: "Verplaatst", rente: "Rente" };

// Muntjes om te tellen (3-7 jaar): één gouden munt per euro, een koperen munt voor de centen.
function Muntjes({ cent, band, max = 30 }: { cent: number; band: Band | null | undefined; max?: number }) {
  const e = Math.floor(cent / 100);
  const c = cent % 100;
  return <div className="sp-muntjes" aria-label={geldVoorKind(cent, band)}>
    {Array.from({ length: Math.min(e, max) }, (_, i) => <Munt key={i} size={40} label={band === "3-5" ? undefined : "1"} />)}
    {e > max && <span className="sp-meer">+{e - max}</span>}
    {c > 0 && <Munt size={34} cent label={band === "3-5" ? undefined : String(c)} />}
    {!cent && <span className="muted">Nog leeg</span>}
  </div>;
}

// Spaardoel: tot 20 euro als rondjes om te vullen (tellen tot 20), daarboven als balk.
function Doel({ pot, band, gespaard, perWeek }: { pot: Pot_; band: Band | null | undefined; gespaard: number; perWeek: number }) {
  const d = pot.doel!;
  const nog = Math.max(d.cent - gespaard, 0);
  const weken = wekenTotDoel(nog, perWeek);
  const rondjes = band !== "8-9" && band !== "10-12" && d.cent <= 2000;
  const pct = Math.min(100, Math.round((gespaard / d.cent) * 100));
  const zin = nog === 0 ? `Je hebt genoeg gespaard voor ${d.naam ?? "je spaardoel"}!`
    : `Je spaart voor ${d.naam ?? "iets moois"}. Nog ${geldVoorKind(nog, band)}.`
      + (weken ? ` Met je zakgeld ben je er over ${weken} ${weken === 1 ? "week" : "weken"}.` : "");
  return <button className="card sp-doel" onClick={() => spreek(zin, "nl", { toestel: true })}>
    <KlusPicto naam={d.picto ?? "ster"} size={72} />
    <div style={{ flex: 1, textAlign: "left" }}>
      <strong>{d.naam ?? "Mijn spaardoel"}</strong> <span className="muted">({geldVoorKind(d.cent, band)})</span>
      {rondjes
        ? <div className="sp-rondjes">{Array.from({ length: Math.ceil(d.cent / 100) }, (_, i) =>
            <span key={i} className={i < Math.floor(gespaard / 100) ? "vol" : ""} />)}</div>
        : <div className="sp-balk" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct}%` }} /></div>}
      <span>{nog === 0 ? "🎉 Gelukt! Vraag papa of mama of je het mag kopen." : `Nog ${geldVoorKind(nog, band)}`}
        {band === "10-12" && nog > 0 ? ` · ${pct}% gespaard` : ""}
        {weken && band !== "3-5" ? ` · nog ${weken} ${weken === 1 ? "week" : "weken"} sparen` : ""}</span>
    </div>
  </button>;
}

// Kinderscherm: mijn spaarpot. Per leeftijdsgroep anders:
// 3-5 muntjes tellen (voorgelezen), 6-7 hele euro's en een spaardoel met rondjes tot 20,
// 8-9 euro's met centen en hoeveel weken nog, 10-12 drie potjes (uitgeven, sparen, geven) en een eigen verdeling.
export default function Spaarpot() {
  const { member, preview } = useSession();
  const online = useOnline();
  const [pot, setPot] = useState<Pot_ | null>(null);
  const band = weergave(member?.age_band, pot?.vorm);
  const [fout, setFout] = useState("");
  const [doelOpen, setDoelOpen] = useState(false);

  const laad = useCallback(async () => { if (member) setPot(await haalSpaarpot(member.id)); }, [member]);
  useEffect(() => { if (online) laad(); }, [laad, online]);

  if (!online) return <div className="wrap"><p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind/klusjes">← Terug</Link></p>
    <div className="card"><p>De spaarpot werkt alleen met internet.</p></div></div>;
  if (!pot) return <div className="wrap"><p className="muted">Even laden…</p></div>;

  const groot = band === "10-12";
  const gespaard = groot ? pot.potjes.sparen : pot.totaal;
  const perWeek = groot ? Math.floor(pot.week_cent * pot.deel_sparen / 100) : pot.week_cent;
  const kop = band === "3-5" ? "Mijn spaarpot" : `In mijn spaarpot: ${geldVoorKind(pot.totaal, band)}`;
  const zakgeldZin = pot.week_cent > 0 ? `Elke ${DAG_LANG[pot.weekdag - 1]} krijg je ${geldVoorKind(pot.week_cent, band)} zakgeld.` : "";
  const renteBasis = groot ? "je potje Sparen" : "je spaarpot";
  const renteVb = Math.floor(gespaard * Number(pot.rente_pct) / 100);
  const renteZin = band === "3-5" || band === "6-7"
    ? `Elke maand doen papa en mama er een beetje bij, omdat je spaart. Hoe meer erin zit, hoe meer erbij komt!`
    : `Op de 1e van elke maand krijg je ${String(pot.rente_pct).replace(".", ",")} procent van wat er in ${renteBasis} zit. Nu zou dat ${euro(Math.min(renteVb, pot.rente_max_cent))} zijn. Volgende maand krijg je ook rente over die rente!`;
  const voorlees = `In je spaarpot zit ${geldVoorKind(pot.totaal, band)}. ${zakgeldZin}`;

  return (
    <div className="wrap">
      <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind/klusjes">← Terug</Link></p>
      <Welkom tekst={kop} sub={zakgeldZin || "Verdien geld met klusjes!"} stemming="blij"
        voorlezen={() => spreek(voorlees, "nl")} rechts={<VakIcoon naam="spaarpot" size={64} />} />
      {fout && <div className="error">{fout}</div>}

      {!groot && <div className="card sp-pot" onClick={() => spreek(voorlees, "nl")}>
        <Muntjes cent={pot.totaal} band={band} />
        {band !== "3-5" && <p className="sp-bedrag">{geldVoorKind(pot.totaal, band)}</p>}
      </div>}

      {groot && <Potjes pot={pot} memberId={member!.id} preview={!!preview} klaar={setPot} fout={setFout}
        tussen={pot.doel && <Doel pot={pot} band={band} gespaard={gespaard} perWeek={perWeek} />} />}

      {!groot && pot.doel && <Doel pot={pot} band={band} gespaard={gespaard} perWeek={perWeek} />}
      {(band === "8-9" || groot) && !preview && <>
        {!doelOpen && <p><button className="secondary" onClick={() => setDoelOpen(true)}>🎯 {pot.doel ? "Spaardoel aanpassen" : "Kies een spaardoel"}</button></p>}
        {doelOpen && <DoelKiezen pot={pot} memberId={member!.id} groot={groot} klaar={(p) => { setPot(p); setDoelOpen(false); }} fout={setFout} />}
      </>}

      {Number(pot.rente_pct) > 0 && pot.vorm !== "speeltijd" && <button className="card sp-rente" onClick={() => spreek(renteZin, "nl")}>
        <span style={{ fontSize: "2rem" }} aria-hidden="true">🏦</span><span><b>Ouderbank: {String(pot.rente_pct).replace(".", ",")}% rente per maand</b><br />
          <span className="muted">{renteZin}</span></span>
      </button>}

      {(member?.age_band === "8-9" || member?.age_band === "10-12") && pot.vorm !== "speeltijd" && pot.vorm !== "muntjes" && <>
        <Wereldwonder perWeekStart={pot.week_cent} groot={member?.age_band === "10-12"} />
        {member?.age_band === "10-12" && <Beleggen />}
      </>}

      {band !== "3-5" && pot.boekingen.length > 0 && <div className="card sp-lijst">
        <h3>{groot ? "Mijn afschrift" : "Wat erbij kwam"}</h3>
        {pot.boekingen.filter((b) => groot || b.soort !== "verplaatst").slice(0, groot ? 30 : 10).map((b) => <Regel key={b.id} b={b} band={band} groot={groot} />)}
      </div>}
    </div>
  );
}

function Regel({ b, band, groot }: { b: Boeking; band: Band | null | undefined; groot: boolean }) {
  const wanneer = new Date(b.created_at).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
  const tekst = b.soort === "verplaatst" ? `${b.bedrag_cent < 0 ? "Naar" : "Van"} ${POT_NAAM[(b.omschrijving ?? "").split(" ")[1] as Pot] ?? "ander potje"}`
    : b.soort === "rente" ? "🏦 Rente van de ouderbank" : b.omschrijving ?? SOORT[b.soort] ?? b.soort;
  return <div className="sp-regel">
    <span className="muted">{wanneer}</span>
    <span className="sp-oms">{tekst}{groot && <span className="sp-pot-label">{POT_NAAM[b.pot]}</span>}</span>
    <b className={b.bedrag_cent < 0 ? "min" : "plus"}>{b.bedrag_cent > 0 ? "+ " : band === "8-9" || band === "10-12" ? "" : "- "}{groot ? euro(b.bedrag_cent) : geldVoorKind(b.bedrag_cent, band)}</b>
  </div>;
}

// 10-12: drie potjes, geld verplaatsen en een eigen verdeling van wat binnenkomt.
function Potjes({ pot, memberId, preview, klaar, fout, tussen }: { pot: Pot_; memberId: string; preview: boolean; klaar: (p: Pot_) => void; fout: (s: string) => void; tussen?: React.ReactNode }) {
  const [van, setVan] = useState<Pot>("uitgeven");
  const [naar, setNaar] = useState<Pot>("sparen");
  const [bedrag, setBedrag] = useState("");
  const [sparen, setSparen] = useState(pot.deel_sparen);
  const [geven, setGeven] = useState(pot.deel_geven);
  const [bezig, setBezig] = useState(false);
  const potjes: Pot[] = ["uitgeven", "sparen", "geven"];
  const uitleg: Record<Pot, string> = { uitgeven: "Voor nu", sparen: "Voor later", geven: "Voor een ander" };

  async function verplaats() {
    const cent = Math.round(parseFloat(bedrag.replace(",", ".")) * 100);
    if (!cent || cent < 1) { fout("Vul een bedrag in."); return; }
    setBezig(true); fout("");
    const { data, error } = await supabase.rpc("zakgeld_verplaatsen", { p_member_id: memberId, p_van: van, p_naar: naar, p_cent: cent });
    setBezig(false);
    if (error) fout(errText(error)); else { klaar(data as Pot_); setBedrag(""); }
  }
  async function bewaarVerdeling() {
    setBezig(true); fout("");
    const d = pot.doel;
    const { data, error } = await supabase.rpc("zakgeld_plan", { p_member_id: memberId, p_doel_naam: d?.naam ?? null,
      p_doel_picto: d?.picto ?? null, p_doel_cent: d?.cent ?? null, p_deel_sparen: sparen, p_deel_geven: geven });
    setBezig(false);
    if (error) fout(errText(error)); else klaar(data as Pot_);
  }
  const uitgeven = 100 - sparen - geven;
  const voorbeeld = pot.week_cent || 1000;

  return <>
    <div className="sp-potjes">
      {potjes.map((p) => <div key={p} className={`card sp-potje sp-${p}`}>
        <span className="sp-potnaam">{POT_NAAM[p]}</span>
        <b>{euro(pot.potjes[p])}</b>
        <span className="muted">{uitleg[p]}</span>
      </div>)}
    </div>
    {tussen}
    {!preview && <div className="card">
      <h3>💸 Geld verplaatsen</h3>
      <div className="sp-verplaats">
        <select value={van} onChange={(e) => setVan(e.target.value as Pot)} aria-label="Van">{potjes.map((p) => <option key={p} value={p}>Van {POT_NAAM[p]}</option>)}</select>
        <select value={naar} onChange={(e) => setNaar(e.target.value as Pot)} aria-label="Naar">{potjes.map((p) => <option key={p} value={p}>Naar {POT_NAAM[p]}</option>)}</select>
        <input type="text" inputMode="decimal" placeholder="€ 0,00" value={bedrag} onChange={(e) => setBedrag(e.target.value)} aria-label="Bedrag" />
        <button disabled={bezig || van === naar} onClick={verplaats}>Verplaats</button>
      </div>
    </div>}
    {!preview && <div className="card">
      <h3>📊 Mijn verdeling</h3>
      <p className="muted" style={{ marginTop: 0 }}>Hoe wil je geld dat erbij komt verdelen? Dit gaat vanzelf bij zakgeld en klusjes.</p>
      <label>Sparen: {sparen}%</label>
      <input type="range" className="sp-bereik" min={0} max={100 - geven} step={5} value={sparen} onChange={(e) => setSparen(+e.target.value)} />
      <label>Geven: {geven}%</label>
      <input type="range" className="sp-bereik" min={0} max={100 - sparen} step={5} value={geven} onChange={(e) => setGeven(+e.target.value)} />
      <p>Uitgeven: <b>{uitgeven}%</b></p>
      <p className="muted">Bij {euro(voorbeeld)} gaat er {euro(Math.floor(voorbeeld * sparen / 100))} naar sparen,
        {" "}{euro(Math.floor(voorbeeld * geven / 100))} naar geven en {euro(voorbeeld - Math.floor(voorbeeld * sparen / 100) - Math.floor(voorbeeld * geven / 100))} naar uitgeven.</p>
      <button disabled={bezig || (sparen === pot.deel_sparen && geven === pot.deel_geven)} onClick={bewaarVerdeling}>Bewaar mijn verdeling</button>
    </div>}
  </>;
}

// 8-12: zelf een spaardoel kiezen (plaatje, naam en bedrag).
function DoelKiezen({ pot, memberId, groot, klaar, fout }: { pot: Pot_; memberId: string; groot: boolean; klaar: (p: Pot_) => void; fout: (s: string) => void }) {
  const [picto, setPicto] = useState(pot.doel?.picto ?? "speelgoed");
  const [naam, setNaam] = useState(pot.doel?.naam ?? "");
  const [bedrag, setBedrag] = useState(pot.doel ? (pot.doel.cent / 100).toFixed(2).replace(".", ",") : "");
  const [bezig, setBezig] = useState(false);
  async function bewaar(weg = false) {
    const cent = weg ? null : Math.round(parseFloat(bedrag.replace(",", ".")) * 100);
    if (!weg && (!cent || cent < 1)) { fout("Vul in hoeveel het kost."); return; }
    setBezig(true); fout("");
    const { data, error } = await supabase.rpc("zakgeld_plan", { p_member_id: memberId,
      p_doel_naam: weg ? null : (naam.trim() || DOEL_PICTOS.find((d) => d.id === picto)?.titel || null),
      p_doel_picto: weg ? null : picto, p_doel_cent: cent, p_deel_sparen: pot.deel_sparen, p_deel_geven: pot.deel_geven });
    setBezig(false);
    if (error) fout(errText(error)); else klaar(data as Pot_);
  }
  return <div className="card">
    <h3>🎯 Waar spaar je voor?</h3>
    <div className="sp-doelkeuze">{DOEL_PICTOS.map((d) => <button key={d.id} className={picto === d.id ? "on" : ""} onClick={() => setPicto(d.id)} aria-label={d.titel}>
      <KlusPicto naam={d.id} size={48} /></button>)}</div>
    <label>Naam</label>
    <input type="text" maxLength={40} value={naam} placeholder={DOEL_PICTOS.find((d) => d.id === picto)?.titel} onChange={(e) => setNaam(e.target.value)} />
    <label>Hoeveel kost het?</label>
    <input type="text" inputMode="decimal" placeholder="€ 0,00" value={bedrag} onChange={(e) => setBedrag(e.target.value)} />
    {groot && <p className="muted">Je spaardoel telt alleen het potje Sparen.</p>}
    <div className="row" style={{ marginTop: ".5rem" }}>
      <button disabled={bezig} onClick={() => bewaar()}>Bewaar</button>
      {pot.doel && <button className="secondary" disabled={bezig} onClick={() => bewaar(true)}>Geen spaardoel</button>}
    </div>
  </div>;
}
