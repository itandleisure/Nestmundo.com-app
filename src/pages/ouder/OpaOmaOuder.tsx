// Ouders: bepalen wat opa en oma per kleinkind mogen (bellen, zien wat het kind leert en iets sturen),
// hoeveel extra speeltijd opa en oma per dag mogen geven, en zien wie wanneer heeft gebeld. Mobile first.
import { webOrigin } from "../../lib/webadres";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { groetTeken, uren, type Groet, type Tegoed } from "../../lib/opaOma";
import { errText, supabase } from "../../lib/supabase";
import "../../components/belscherm.css";
import { ui, uiv, datumTaal } from "../../lib/taalpakket";

interface Beheer {
  opas: { id: string; naam: string; avatar: string; account: boolean; link: boolean }[];
  kinderen: { id: string; naam: string; avatar: string; speeltijd: number }[];
  toegang: { opa: string; kind: string; bellen: boolean; leren: boolean; online?: boolean }[];
  tegoed: Tegoed;
  gesprekken: { id: string; status: string; created_at: string; duur: number; geluid_sec: number; kind: string; kind_avatar: string; opa: string; opa_avatar: string; kind_belde: boolean }[];
  groeten: { soort: Groet; minuten: number | null; created_at: string; kind: string; opa: string; opa_avatar: string }[];
}

const AVATARS = ["👵", "👴", "🧓", "👩", "👨", "👩‍🦰", "👨‍🦱", "🧔", "👱‍♀️", "🧑"];
const wanneer = (s: string) => new Date(s).toLocaleString(datumTaal(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function opaLinkTekst(naam: string, url: string) {
  return `${uiv("ui.ouder.opaomaouder.opalink_hoi", { naam })}\n${url}\n\n`
    + ui("ui.ouder.opaomaouder.opalink_geen_account")
    + ui("ui.ouder.opaomaouder.deze_link_is_alleen_voor");
}

export default function OpaOmaOuder() {
  const [b, setB] = useState<Beheer | null>(null);
  const [fout, setFout] = useState("");
  const [link, setLink] = useState<{ naam: string; url: string } | null>(null);
  const [nieuw, setNieuw] = useState(false);
  const [naam, setNaam] = useState("");
  const [avatar, setAvatar] = useState("👵");
  const [bezig, setBezig] = useState(false);

  const laad = useCallback(async () => {
    const { data, error } = await supabase.rpc("opa_oma_beheer");
    if (error) setFout(errText(error)); else { setB(data as Beheer); setFout(""); }
  }, []);
  useEffect(() => { laad(); }, [laad]);

  const toegang = (opa: string, kind: string) => b?.toegang.find((t) => t.opa === opa && t.kind === kind) ?? { opa, kind, bellen: false, leren: false, online: true };

  async function zet(opa: string, kind: string, wijz: { bellen?: boolean; leren?: boolean; online?: boolean }) {
    const t = { ...toegang(opa, kind), ...wijz };
    setB((x) => x && { ...x, toegang: [...x.toegang.filter((y) => !(y.opa === opa && y.kind === kind)), t] });
    // "Online zien" alleen meesturen als die verandert (zo blijft de rest werken, ook als de server nog niet bijgewerkt is).
    const { error } = await supabase.rpc("zet_opa_oma_toegang", { p_opa: opa, p_kind: kind, p_bellen: t.bellen, p_leren: t.leren,
      ...(wijz.online !== undefined ? { p_online: wijz.online } : {}) });
    if (error) { setFout(errText(error)); laad(); }
  }

  async function speeltijd(kind: string, min: number) {
    setB((x) => x && { ...x, kinderen: x.kinderen.map((k) => (k.id === kind ? { ...k, speeltijd: min } : k)) });
    const { error } = await supabase.rpc("zet_opa_oma_speeltijd", { p_kind: kind, p_minuten: min });
    if (error) { setFout(errText(error)); laad(); }
  }

  // Link voor opa/oma zonder account (dezelfde link als voor voorlezen; een eerdere link werkt daarna niet meer).
  async function maakLink(memberId: string | null, wie: string) {
    setBezig(true); setFout("");
    const { data, error } = await supabase.rpc("maak_voorlees_gastlink", { p_naam: wie, p_avatar: avatar, p_member_id: memberId });
    setBezig(false);
    if (error) { setFout(error.message.includes("naam") ? ui("ui.ouder.opaomaouder.vul_een_naam_in") : error.message.includes("genoeg") ? ui("ui.ouder.opaomaouder.je_hebt_vandaag_al_genoeg") : ui("ui.ouder.opaomaouder.de_link_maken_lukte_niet")); return; }
    setLink({ naam: wie, url: `${webOrigin}/opa/${(data as { token: string }).token}` });
    setNieuw(false); setNaam("");
    laad();
  }

  if (!b) return <><TopBar /><div className="wrap">{fout ? <div className="error">{fout}</div> : <p className="muted">{ui("ui.ouder.opaomaouder.even_laden")}</p>}</div></>;
  // "Online zien" pas tonen als de server het kent (staat bij elke regel in toegang).
  const onlineKan = b.toegang.some((t) => t.online !== undefined);
  const pct = Math.min(100, Math.round((b.tegoed.gebruikt / b.tegoed.max) * 100));

  return <>
    <TopBar />
    <div className="wrap">
      <p><Link to="/">{ui("ui.ouder.opaomaouder.terug")}</Link></p>
      <h1>{ui("ui.ouder.opaomaouder.familie_en_vrienden")}</h1>
      <div className="card">
        <p style={{ marginTop: 0 }}>{ui("ui.ouder.opaomaouder.opa_en_oma_maar_ook")}{" "}<strong>{ui("ui.ouder.opaomaouder.videobellen_en_tijdens_het_bellen")}</strong>{ui("ui.ouder.opaomaouder.zien_wat_de_kinderen_deze")}{" "}<strong>{ui("ui.ouder.opaomaouder.duimpje_hartje_ster_of_knuffel")}</strong>{" "}{ui("ui.ouder.opaomaouder.sturen_of_wat_extra_speeltijd")}</p>
        <p className="muted" style={{ marginBottom: 0 }}>{ui("ui.ouder.opaomaouder.jij_bepaalt_per_kind_wat")}</p>
        <p className="muted" style={{ marginBottom: 0 }}>{ui("ui.ouder.opaomaouder.online_zien_uitleg")}</p>
      </div>

      {fout && <div className="error">{fout}</div>}

      {link && <div className="ok" style={{ color: "var(--ink)" }}>
        <p style={{ marginTop: 0 }}><strong>{uiv("ui.ouder.opaomaouder.de_link_voor_naam_staat", { naam: link.naam })}</strong>{" "}{uiv("ui.ouder.opaomaouder.stuur_hem_nu_door_hij", { naam: link.naam })}</p>
        <p style={{ wordBreak: "break-all", fontSize: ".85rem" }}>{link.url}</p>
        <div className="row" style={{ gap: ".4rem" }}>
          <a className="btn" style={{ background: "#25d366" }} target="_blank" rel="noreferrer"
            href={`https://wa.me/?text=${encodeURIComponent(opaLinkTekst(link.naam, link.url))}`}>{ui("ui.ouder.opaomaouder.stuur_via_whatsapp")}</a>
          {"share" in navigator && <button className="secondary" onClick={() => navigator.share({ text: opaLinkTekst(link.naam, link.url) }).catch(() => {})}>{ui("ui.ouder.opaomaouder.delen")}</button>}
        </div>
      </div>}

      {!b.kinderen.length && <div className="card"><p style={{ margin: 0 }}>{ui("ui.ouder.opaomaouder.voeg_eerst_een_kind_toe")}</p></div>}

      {b.opas.map((o) => <div key={o.id} className="card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>{o.avatar} {o.naam}</h2>
          <span className="muted">{o.account ? ui("ui.ouder.opaomaouder.logt_in_met_een_account") : o.link ? ui("ui.ouder.opaomaouder.heeft_een_werkende_link") : ui("ui.ouder.opaomaouder.nog_geen_werkende_link")}</span>
        </div>
        {b.kinderen.map((k) => {
          const t = toegang(o.id, k.id);
          return <div key={k.id} style={{ borderTop: "1px solid var(--lijn)", marginTop: ".5rem", paddingTop: ".4rem" }}>
            <strong>{k.avatar} {k.naam}</strong>
            <label className="oo-schakel"><input type="checkbox" checked={t.bellen} onChange={(e) => zet(o.id, k.id, { bellen: e.target.checked })} />{uiv("ui.ouder.opaomaouder.bellen_met_naam_met_spelletjes", { naam: o.naam })}</label>
            {t.bellen && onlineKan && <label className="oo-schakel oo-schakel-sub"><input type="checkbox" checked={t.online !== false} onChange={(e) => zet(o.id, k.id, { online: e.target.checked })} />{uiv("ui.ouder.opaomaouder.online_zien", { naam: o.naam, naam2: k.naam })}</label>}
            <label className="oo-schakel"><input type="checkbox" checked={t.leren} onChange={(e) => zet(o.id, k.id, { leren: e.target.checked })} />{uiv("ui.ouder.opaomaouder.naam_ziet_wat_naam2_leert", { naam: o.naam, naam2: k.naam })}</label>
          </div>;
        })}
        {!o.account && <button className="secondary" style={{ marginTop: ".6rem" }} disabled={bezig} onClick={() => maakLink(o.id, o.naam)}>
          🔗 {o.link ? ui("ui.ouder.opaomaouder.nieuwe_link_sturen") : ui("ui.ouder.opaomaouder.link_maken")}</button>}
      </div>)}

      <div className="card">
        {nieuw ? <>
          <label>{ui("ui.ouder.opaomaouder.naam_zo_ziet_het_kind")}<input type="text" value={naam} maxLength={40} placeholder={ui("ui.ouder.opaomaouder.bijvoorbeeld_oma_ria_of_tante")} onChange={(e) => setNaam(e.target.value)} /></label>
          <div className="row" style={{ gap: ".4rem", margin: ".5rem 0" }}>
            {AVATARS.map((a) => <button key={a} className={`chip ${avatar === a ? "on" : ""}`} style={{ fontSize: "1.4rem" }} onClick={() => setAvatar(a)}>{a}</button>)}
          </div>
          <div className="row" style={{ gap: ".4rem" }}>
            <button disabled={bezig || !naam.trim()} onClick={() => maakLink(null, naam.trim())}>{ui("ui.ouder.opaomaouder.link_maken")}</button>
            <button className="secondary" onClick={() => setNieuw(false)}>{ui("ui.ouder.opaomaouder.annuleren")}</button>
          </div>
        </> : <>
          <button onClick={() => { setNieuw(true); setLink(null); }}>{ui("ui.ouder.opaomaouder.iemand_toevoegen_met_een_link")}</button>
          <p className="muted" style={{ marginBottom: 0 }}>{ui("ui.ouder.opaomaouder.met_een_link_is_geen")}{" "}<Link to="/uitnodigen">{ui("ui.ouder.opaomaouder.uitnodigen")}</Link>.</p>
        </>}
      </div>

      {b.kinderen.length > 0 && <div className="card">
        <h2 style={{ marginTop: 0 }}>{ui("ui.ouder.opaomaouder.extra_speeltijd_van_familie_en")}</h2>
        <p className="muted" style={{ marginTop: 0 }}>{ui("ui.ouder.opaomaouder.hoeveel_minuten_zij_samen_per")}</p>
        {b.kinderen.map((k) => <label key={k.id} className="row" style={{ justifyContent: "space-between", fontWeight: 500 }}>
          <span>{k.avatar} {k.naam}</span>
          <select style={{ width: "auto" }} value={k.speeltijd} onChange={(e) => speeltijd(k.id, Number(e.target.value))}>
            {[0, 5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m === 0 ? ui("ui.ouder.opaomaouder.niet") : uiv("ui.ouder.opaomaouder.tot_m_min_per_dag", { m })}</option>)}
          </select>
        </label>)}
      </div>}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{ui("ui.ouder.opaomaouder.videobellen_deze_maand")}</h2>
        <div className="oo-balk"><span style={{ width: `${pct}%` }} /></div>
        <p className="muted" style={{ marginBottom: 0 }}>{uiv("ui.ouder.opaomaouder.a_van_b_video_gebruikt", { a: uren(b.tegoed.gebruikt), b: uren(b.tegoed.max) })}</p>
      </div>

      {(b.gesprekken.length > 0 || b.groeten.length > 0) && <div className="card">
        <h2 style={{ marginTop: 0 }}>{ui("ui.ouder.opaomaouder.laatste_gesprekken_en_groetjes")}</h2>
        <table className="oo-tabel"><tbody>
          {b.gesprekken.map((x) => <tr key={x.id}>
            <td>📞 {x.kind_belde ? `${x.kind} belde ${x.opa}` : `${x.opa} belde ${x.kind}`}<br /><span className="muted">{wanneer(x.created_at)}</span></td>
            <td style={{ textAlign: "right" }} className="muted">{x.status === "klaar" ? uren(x.duur) : x.status === "bezig" ? ui("ui.ouder.opaomaouder.nu_bezig") : x.status === "belt" ? ui("ui.ouder.opaomaouder.belt_nu") : ui("ui.ouder.opaomaouder.niet_opgenomen")}</td>
          </tr>)}
          {b.groeten.map((x, i) => <tr key={`g${i}`}>
            <td>{groetTeken(x.soort)} {x.opa} → {x.kind}{x.soort === "speeltijd" ? ` (+${x.minuten} min speeltijd)` : ""}<br /><span className="muted">{wanneer(x.created_at)}</span></td>
            <td />
          </tr>)}
        </tbody></table>
      </div>}
    </div>
  </>;
}
