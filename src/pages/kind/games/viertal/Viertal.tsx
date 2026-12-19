// Viertal online: één wachtruimte voor alle spellen met 2 tot 4 spelers (eerst Kleurenstapel).
// Een kind nodigt broertjes, zusjes en goedgekeurde vriendjes uit (maximaal drie), wacht tot ze binnen zijn en start.
// Wie er niet is, wordt aangevuld door Nesto, Lina en Kiko. Geen chat: alleen uitnodigen, meedoen en zetten.
import { useEffect, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import type { KaartZicht, PadZicht, TegelZicht } from "../../../../../supabase/functions/_shared/viertal/index.ts";
import { KARAKTERS } from "../../../../huisstijl/karakters";
import Figuurtje from "../../../../huisstijl/Figuurtje";
import { SpelKop, SpelUitleg } from "../../../../huisstijl/Spel";
import { supabase } from "../../../../lib/supabase";
import { useOnline } from "../../../../lib/online";
import { huidigeLeesTaal, ui, uiv } from "../../../../lib/taalpakket";
import { speak } from "../../../../lib/words";
import { tegenIcoon, tegenNaam, type Tegenstander } from "../../../../lib/samen";
import { gastheerNaam, meedoenLink, spelerNaam, useViertalKamer, useViertalKamers, viertalActie, type KamerRij, type ViertalSpelId } from "../../../../lib/viertal";
import { webOrigin } from "../../../../lib/webadres";
import QrCode from "../../../../components/QrCode";
import { Vogel } from "../feest/tekeningen";
import KaartBord, { SPELER_KLEUREN } from "./KaartBord";
import PadBord from "./PadBord";
import TegelBord from "./TegelBord";
import { Uitslag } from "./Kleurenstapel";
import "../feest/feest.css";
import "./viertal.css";

const lees = (t: string) => speak(t, huidigeLeesTaal());
const WACHT_MS = 40_000;
export const VIERTAL_NAAM: Record<ViertalSpelId, () => string> = { kaart: () => ui("ui.lib.games.kleurenstapel"), pad: () => ui("ui.lib.games.eierpad"), tegel: () => ui("ui.lib.games.cijferstenen") };
export const VIERTAL_TEGEL: Record<ViertalSpelId, string> = { kaart: "kleurenstapel", pad: "eierpad", tegel: "cijferstenen" };

export default function ViertalOnline({ memberId, band, taal, spel, open: startOpen, onSluit }: {
  memberId?: string; band: AgeLevel; taal: string; spel: ViertalSpelId; open?: string | null; onSluit: () => void;
}) {
  const online = useOnline();
  const { kamers, laad } = useViertalKamers(memberId, online);
  const [open, setOpen] = useState<string | null>(startOpen ?? null);
  const [tegen, setTegen] = useState<Tegenstander[] | null>(null);
  const [gekozen, setGekozen] = useState<string[]>([]);
  const [aanvullen, setAanvullen] = useState(true);
  const [fout, setFout] = useState("");
  const [bezig, setBezig] = useState(false);

  useEffect(() => {
    if (!memberId || !online) return;
    supabase.rpc("samen_tegenstanders", { p_member: memberId }).then(({ data }) => setTegen((data as Tegenstander[]) ?? []));
  }, [memberId, online]);

  async function nieuw(gasten: string[], metBots = aanvullen, vorige?: string) {
    setBezig(true); setFout("");
    try {
      const a = await viertalActie({ actie: "nieuw", ik: memberId, spel, gasten, groep: band, aanvullen: metBots, vorige });
      setOpen(a.kamer.id); setGekozen([]);
    } catch (e) { setFout((e as Error).message); }
    setBezig(false);
  }

  if (!online) return <div className="fe-menu"><SpelUitleg>{ui("ui.kind.games.samen.samen.online_spelen_kan_alleen_met")}</SpelUitleg>
    <button className="secondary" onClick={onSluit}>{ui("ui.kind.games.sluiten")}</button></div>;
  if (open && memberId) return <Kamer kamerId={open} memberId={memberId} taal={taal} band={band}
    onTerug={() => { setOpen(null); laad(); }} onNogEens={(gasten, metBots) => nieuw(gasten, metBots, open)} />;

  const uitnodigingen = (kamers ?? []).filter((k) => k.mijn_status === "uitgenodigd" && k.status === "wachten");
  const lopend = (kamers ?? []).filter((k) => k.mijn_status === "binnen");
  const uitleg = ui("ui.kind.games.viertal.online_uitleg");
  const antwoord = async (k: KamerRij, ja: boolean) => {
    try { await viertalActie({ actie: "antwoord", ik: memberId, kamer: k.id, ja }); if (ja) setOpen(k.id); else laad(); }
    catch (e) { setFout((e as Error).message); }
  };

  return <div className="fe-menu vt-hub">
    <SpelKop id={VIERTAL_TEGEL[spel]} titel={VIERTAL_NAAM[spel]()} links={<button className="nest-terug sm-terug" onClick={onSluit}>←</button>} />
    <SpelUitleg voorlezen={() => lees(uitleg)}>{uitleg}</SpelUitleg>
    {fout && <p className="error">{fout}</p>}

    {uitnodigingen.map((k) => <div key={k.id} className="card vt-uitnodiging">
      <span>{uiv("ui.kind.games.viertal.naam_nodigt_je_uit", { naam: gastheerNaam(k, taal), spel: VIERTAL_NAAM[k.spel]?.() ?? "" })}</span>
      <div className="row"><button onClick={() => antwoord(k, true)}>{ui("ui.kind.games.viertal.doe_mee")}</button>
        <button className="secondary" onClick={() => antwoord(k, false)}>{ui("ui.kind.games.viertal.nee_dank_je")}</button></div>
    </div>)}
    {lopend.length > 0 && <>
      <h3>{ui("ui.kind.games.viertal.jouw_spellen")}</h3>
      {lopend.map((k) => <button key={k.id} className="card vt-lopend" onClick={() => setOpen(k.id)}>
        {VIERTAL_NAAM[k.spel]?.()} · {k.status === "wachten" ? ui("ui.kind.games.viertal.wachtruimte") : ui("ui.kind.games.viertal.bezig")}
      </button>)}
    </>}

    <h3>{ui("ui.kind.games.viertal.met_wie")}</h3>
    {tegen === null ? <p className="muted">…</p> : tegen.length === 0
      ? <p className="fe-noot">{ui("ui.kind.games.viertal.nog_niemand")}</p>
      : <div className="vt-kies">{tegen.map((t) => {
        const aan = gekozen.includes(t.member_id);
        return <button key={t.member_id} className={`fe-chip klein ${aan ? "aan" : ""}`} aria-pressed={aan}
          disabled={!aan && gekozen.length >= 3}
          onClick={() => setGekozen(aan ? gekozen.filter((x) => x !== t.member_id) : [...gekozen, t.member_id])}>
          <span className="vt-icoon">{tegenIcoon(t)}</span>{tegenNaam(t, taal)}
        </button>;
      })}</div>}
    <p className="fe-noot">{ui("ui.kind.games.viertal.kies_tot_drie")}</p>
    <label className="fe-vink"><input type="checkbox" checked={aanvullen} onChange={(e) => setAanvullen(e.target.checked)} />
      {ui("ui.kind.games.viertal.aanvullen_uitleg")}</label>
    <div><button className="fe-go" disabled={!gekozen.length || bezig} onClick={() => nieuw(gekozen)}>{ui("ui.kind.games.viertal.uitnodigen")}</button></div>
  </div>;
}

// "Op tv zetten": de code van 6 cijfers invullen die op de tv staat (nestmundo.com/tv).
function OpTv({ doe }: { doe: (b: Record<string, unknown>) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [klaar, setKlaar] = useState(false);
  if (klaar) return <p className="vt-tv-ok">📺 {ui("ui.kind.games.viertal.tv.staat_op_tv")}</p>;
  if (!open) return <button className="secondary" onClick={() => setOpen(true)}>📺 {ui("ui.kind.games.viertal.tv.op_tv_zetten")}</button>;
  return <form className="vt-tv-form" onSubmit={async (e) => { e.preventDefault(); await doe({ actie: "tv_koppel", code }); setKlaar(true); }}>
    <label>{ui("ui.kind.games.viertal.tv.vul_code_in")}
      <input inputMode="numeric" autoComplete="off" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="123456" /></label>
    <small>{ui("ui.kind.games.viertal.tv.hoe")}</small>
    <button disabled={code.length !== 6}>{ui("ui.kind.games.viertal.tv.koppel")}</button>
  </form>;
}

export function Kamer({ kamerId, memberId, taal, band, onTerug, onNogEens }: {
  kamerId: string; memberId: string; taal: string; band?: AgeLevel; onTerug: () => void; onNogEens: (gasten: string[], metBots: boolean) => void | Promise<void>;
}) {
  const { data, fout, doe } = useViertalKamer(kamerId, memberId);
  const [nu, setNu] = useState(Date.now());
  useEffect(() => { const t = window.setInterval(() => setNu(Date.now()), 5000); return () => window.clearInterval(t); }, []);
  if (!data) return <div className="fe-menu"><p>{fout || "…"}</p><button className="secondary" onClick={onTerug}>{ui("ui.kind.games.terug")}</button></div>;
  const { kamer, spelers } = data;
  const ikGastheer = kamer.gastheer === memberId;
  const gastheer = spelers.find((s) => s.member_id === kamer.gastheer);
  const kleuter = (band ?? kamer.groep) === "3-5";
  const link = meedoenLink(kamer, webOrigin);

  if (kamer.status === "wachten") {
    const binnen = spelers.filter((s) => s.status === "binnen");
    const wachtend = spelers.filter((s) => s.status === "uitgenodigd");
    const bots = kamer.aanvullen ? Math.max(0, 4 - binnen.length - wachtend.length) : 0;
    return <div className="fe-menu vt-wacht">
      <SpelKop id={VIERTAL_TEGEL[kamer.spel]} titel={ui("ui.kind.games.viertal.wachtruimte")} links={<button className="nest-terug sm-terug" onClick={onTerug}>←</button>} />
      <div className="vt-nesto"><Figuurtje naam="nesto" size={80} taal={huidigeLeesTaal()} />
        <p>{ikGastheer ? ui("ui.kind.games.viertal.start_als_iedereen_er_is") : uiv("ui.kind.games.viertal.wacht_tot_naam_start", { naam: gastheer ? spelerNaam(gastheer, taal) : "" })}</p></div>
      <div className="fe-tabel">
        {spelers.filter((s) => s.status === "binnen" || s.status === "uitgenodigd").map((s, i) => <div key={s.member_id} className={`fe-rij ${s.status}`} style={{ borderColor: SPELER_KLEUREN[i % 4] }}>
          <Vogel kleur={SPELER_KLEUREN[i % 4]} size={34} />
          <span className="fe-n">{s.member_id === memberId ? ui("ui.kind.games.viertal.jij") : spelerNaam(s, taal)}</span>
          <b>{s.status === "binnen" ? ui("ui.kind.games.viertal.is_er") : ui("ui.kind.games.viertal.komt_eraan")}</b>
        </div>)}
        {Array.from({ length: bots }, (_, i) => { const b = (["nesto", "lina", "kiko"] as const)[i]; return <div key={b} className="fe-rij bot" style={{ borderColor: "#d9e3ec" }}>
          <Figuurtje naam={b} size={36} taal={huidigeLeesTaal()} /><span className="fe-n">{KARAKTERS[b].naam}</span><b>{ui("ui.kind.games.viertal.speelt_mee")}</b>
        </div>; })}
      </div>
      {link && binnen.length < 4 && <div className="vt-qr">
        <QrCode tekst={link} size={150} label={ui("ui.kind.games.viertal.tv.scan_om_mee_te_doen")} />
        <p>{ui("ui.kind.games.viertal.tv.scan_om_mee_te_doen")}<small>{ui("ui.kind.games.viertal.tv.scan_uitleg")}</small></p>
      </div>}
      <OpTv doe={doe} />
      {fout && <p className="error">{fout}</p>}
      {ikGastheer && <button className="fe-go" onClick={() => doe({ actie: "start" })}>{ui("ui.kind.games.feest.start")}</button>}
      <p><button className="secondary" onClick={() => { doe({ actie: "weg" }); onTerug(); }}>
        {ikGastheer ? ui("ui.kind.games.viertal.niet_spelen") : ui("ui.kind.games.viertal.weggaan")}</button></p>
    </div>;
  }

  if (kamer.status === "gestopt" || kamer.status === "verlopen" || !data.deelnemers || data.stoel === null) {
    return <div className="fe-menu"><SpelUitleg>{ui("ui.kind.games.viertal.spel_is_gestopt")}</SpelUitleg>
      <button className="secondary" onClick={onTerug}>{ui("ui.kind.games.terug")}</button></div>;
  }

  const namen = data.deelnemers.map((d) => {
    if (d.bot && !d.member) return KARAKTERS[d.bot].naam;
    const s = spelers.find((x) => x.member_id === d.member);
    return d.member === memberId ? ui("ui.kind.games.viertal.jij") : s ? spelerNaam(s, taal) : "?";
  });
  const bots = data.deelnemers.map((d) => (d.member ? null : d.bot));
  const mensen = data.deelnemers.map((d, i) => (d.member && !d.bot ? i : -1)).filter((i) => i >= 0);

  if (data.uitslag) {
    const gasten = spelers.filter((s) => s.member_id !== memberId && s.stoel !== null).map((s) => s.member_id);
    return <div className="fe-scherm fe-eind">
      <Uitslag rang={data.uitslag} namen={namen} bots={bots} ik={[data.stoel]} knoppen={<>
        {gasten.length > 0 && <button className="opnieuw" onClick={() => onNogEens(gasten, kamer.aanvullen)}>{ui("ui.kind.games.nog_een_keer")}</button>}
        <button className="secondary" onClick={onTerug}>{ui("ui.kind.games.terug")}</button>
      </>} />
    </div>;
  }

  // Blijft iemand anders lang weg? Dan mag je verder: de computer zet dan één keer voor die speler.
  const wachtOpAnder = data.wacht.length > 0 && !data.wacht.includes(data.stoel) && mensen.some((i) => data.wacht.includes(i));
  const lang = nu - new Date(kamer.updated_at).getTime() > WACHT_MS;
  const extra = wachtOpAnder && lang
    ? <button className="secondary vt-verder" onClick={() => doe({ actie: "verder" })}>{uiv("ui.kind.games.viertal.verder_zonder", { naam: namen[data.wacht[0]] })}</button>
    : null;

  return <div className="vt-scherm">
    <div className="vt-kop">
      <button className="nest-terug sm-terug" onClick={onTerug} aria-label={ui("ui.kind.games.terug")}>←</button>
      <span>{VIERTAL_NAAM[kamer.spel]?.()}</span>
      <OpTv doe={doe} />
      <button className="link" onClick={() => { doe({ actie: "weg" }); onTerug(); }}>{ui("ui.kind.games.viertal.stoppen")}</button>
    </div>
    {fout && <p className="error">{fout}</p>}
    {kamer.spel === "tegel" && <TegelBord zicht={data.zicht as TegelZicht} ik={data.stoel} namen={namen} bots={bots} kleuter={kleuter}
      magZetten onZet={(z) => doe({ actie: "zet", zet: z, versie: kamer.versie })} extra={extra} />}
    {kamer.spel === "tegel" ? null : kamer.spel === "pad"
      ? <PadBord zicht={data.zicht as PadZicht} ik={data.stoel} namen={namen} bots={bots} kleuter={kleuter}
        magZetten onZet={(z) => doe({ actie: "zet", zet: z, versie: "gooi" in z ? kamer.versie : undefined })} extra={extra} />
      : <KaartBord zicht={data.zicht as KaartZicht} ik={data.stoel} namen={namen} bots={bots} kleuter={kleuter}
        magZetten onZet={(z) => doe({ actie: "zet", zet: z, versie: kamer.versie })} extra={extra} />}
  </div>;
}
