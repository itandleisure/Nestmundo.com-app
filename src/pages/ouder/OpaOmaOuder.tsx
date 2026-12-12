// Ouders: bepalen wat opa en oma per kleinkind mogen (bellen, zien wat het kind leert en iets sturen),
// hoeveel extra speeltijd opa en oma per dag mogen geven, en zien wie wanneer heeft gebeld. Mobile first.
import { webOrigin } from "../../lib/webadres";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { groetTeken, uren, type Groet, type Tegoed } from "../../lib/opaOma";
import { errText, supabase } from "../../lib/supabase";
import "../../components/belscherm.css";

interface Beheer {
  opas: { id: string; naam: string; avatar: string; account: boolean; link: boolean }[];
  kinderen: { id: string; naam: string; avatar: string; speeltijd: number }[];
  toegang: { opa: string; kind: string; bellen: boolean; leren: boolean }[];
  tegoed: Tegoed;
  gesprekken: { id: string; status: string; created_at: string; duur: number; geluid_sec: number; kind: string; kind_avatar: string; opa: string; opa_avatar: string; kind_belde: boolean }[];
  groeten: { soort: Groet; minuten: number | null; created_at: string; kind: string; opa: string; opa_avatar: string }[];
}

const AVATARS = ["👵", "👴", "🧓", "👩", "👨", "👩‍🦰", "👨‍🦱", "🧔", "👱‍♀️", "🧑"];
const wanneer = (s: string) => new Date(s).toLocaleString("nl-NL", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function opaLinkTekst(naam: string, url: string) {
  return `Hoi ${naam}! Met deze link kun je met de kinderen bellen (met een spelletje erbij), zien wat ze leren en ze een duimpje sturen. `
    + `Ook kun je een verhaaltje voorlezen:\n${url}\n\n`
    + "Je hebt geen account nodig. De eerste keer bellen vraagt je telefoon of de camera en microfoon aan mogen: kies Toestaan. "
    + "Deze link is alleen voor jou, stuur hem niet door.";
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

  const toegang = (opa: string, kind: string) => b?.toegang.find((t) => t.opa === opa && t.kind === kind) ?? { opa, kind, bellen: false, leren: false };

  async function zet(opa: string, kind: string, wijz: { bellen?: boolean; leren?: boolean }) {
    const t = { ...toegang(opa, kind), ...wijz };
    setB((x) => x && { ...x, toegang: [...x.toegang.filter((y) => !(y.opa === opa && y.kind === kind)), t] });
    const { error } = await supabase.rpc("zet_opa_oma_toegang", { p_opa: opa, p_kind: kind, p_bellen: t.bellen, p_leren: t.leren });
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
    if (error) { setFout(error.message.includes("naam") ? "Vul een naam in." : error.message.includes("genoeg") ? "Je hebt vandaag al genoeg links gemaakt." : "De link maken lukte niet."); return; }
    setLink({ naam: wie, url: `${webOrigin}/opa/${(data as { token: string }).token}` });
    setNieuw(false); setNaam("");
    laad();
  }

  if (!b) return <><TopBar /><div className="wrap">{fout ? <div className="error">{fout}</div> : <p className="muted">Even laden…</p>}</div></>;
  const pct = Math.min(100, Math.round((b.tegoed.gebruikt / b.tegoed.max) * 100));

  return <>
    <TopBar />
    <div className="wrap">
      <p><Link to="/">← Terug</Link></p>
      <h1>👵 Familie en vrienden</h1>
      <div className="card">
        <p style={{ marginTop: 0 }}>Opa en oma, maar ook een oom, tante, peetoom of een vriend van de familie kunnen met de kinderen <strong>videobellen en tijdens het bellen samen een spelletje doen</strong>,
          zien wat de kinderen deze week hebben geleerd en ze een <strong>duimpje, hartje, ster of knuffel</strong> sturen, of wat extra speeltijd.</p>
        <p className="muted" style={{ marginBottom: 0 }}>Jij bepaalt per kind wat mag; alles staat eerst uit. Zij zien alleen welke vakken
          er geoefend zijn en hoe vaak, geen antwoorden of fouten. Er wordt niets opgenomen en er is geen chat. Jij ziet hieronder wie wanneer belde.</p>
      </div>

      {fout && <div className="error">{fout}</div>}

      {link && <div className="ok" style={{ color: "var(--ink)" }}>
        <p style={{ marginTop: 0 }}><strong>De link voor {link.naam} staat klaar.</strong> Stuur hem nu door: hij is alleen nu te zien.
          Een eerdere link van {link.naam} werkt niet meer.</p>
        <p style={{ wordBreak: "break-all", fontSize: ".85rem" }}>{link.url}</p>
        <div className="row" style={{ gap: ".4rem" }}>
          <a className="btn" style={{ background: "#25d366" }} target="_blank" rel="noreferrer"
            href={`https://wa.me/?text=${encodeURIComponent(opaLinkTekst(link.naam, link.url))}`}>💬 Stuur via WhatsApp</a>
          {"share" in navigator && <button className="secondary" onClick={() => navigator.share({ text: opaLinkTekst(link.naam, link.url) }).catch(() => {})}>📤 Delen</button>}
        </div>
      </div>}

      {!b.kinderen.length && <div className="card"><p style={{ margin: 0 }}>Voeg eerst een kind toe.</p></div>}

      {b.opas.map((o) => <div key={o.id} className="card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>{o.avatar} {o.naam}</h2>
          <span className="muted">{o.account ? "Logt in met een account" : o.link ? "Heeft een werkende link" : "Nog geen werkende link"}</span>
        </div>
        {b.kinderen.map((k) => {
          const t = toegang(o.id, k.id);
          return <div key={k.id} style={{ borderTop: "1px solid var(--lijn)", marginTop: ".5rem", paddingTop: ".4rem" }}>
            <strong>{k.avatar} {k.naam}</strong>
            <label className="oo-schakel"><input type="checkbox" checked={t.bellen} onChange={(e) => zet(o.id, k.id, { bellen: e.target.checked })} />
              📞 Bellen met {o.naam} (met spelletjes)</label>
            <label className="oo-schakel"><input type="checkbox" checked={t.leren} onChange={(e) => zet(o.id, k.id, { leren: e.target.checked })} />
              ⭐ {o.naam} ziet wat {k.naam} leert en mag iets sturen</label>
          </div>;
        })}
        {!o.account && <button className="secondary" style={{ marginTop: ".6rem" }} disabled={bezig} onClick={() => maakLink(o.id, o.naam)}>
          🔗 {o.link ? "Nieuwe link sturen" : "Link maken"}</button>}
      </div>)}

      <div className="card">
        {nieuw ? <>
          <label>Naam (zo ziet het kind het)<input type="text" value={naam} maxLength={40} placeholder="Bijvoorbeeld Oma Ria of Tante Ans" onChange={(e) => setNaam(e.target.value)} /></label>
          <div className="row" style={{ gap: ".4rem", margin: ".5rem 0" }}>
            {AVATARS.map((a) => <button key={a} className={`chip ${avatar === a ? "on" : ""}`} style={{ fontSize: "1.4rem" }} onClick={() => setAvatar(a)}>{a}</button>)}
          </div>
          <div className="row" style={{ gap: ".4rem" }}>
            <button disabled={bezig || !naam.trim()} onClick={() => maakLink(null, naam.trim())}>Link maken</button>
            <button className="secondary" onClick={() => setNieuw(false)}>Annuleren</button>
          </div>
        </> : <>
          <button onClick={() => { setNieuw(true); setLink(null); }}>➕ Iemand toevoegen (met een link)</button>
          <p className="muted" style={{ marginBottom: 0 }}>Met een link is geen account nodig. Liever met een eigen account?
            Gebruik <Link to="/uitnodigen">Uitnodigen</Link>.</p>
        </>}
      </div>

      {b.kinderen.length > 0 && <div className="card">
        <h2 style={{ marginTop: 0 }}>⏰ Extra speeltijd van familie en vrienden</h2>
        <p className="muted" style={{ marginTop: 0 }}>Hoeveel minuten zij samen per dag extra mogen geven.</p>
        {b.kinderen.map((k) => <label key={k.id} className="row" style={{ justifyContent: "space-between", fontWeight: 500 }}>
          <span>{k.avatar} {k.naam}</span>
          <select style={{ width: "auto" }} value={k.speeltijd} onChange={(e) => speeltijd(k.id, Number(e.target.value))}>
            {[0, 5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m === 0 ? "Niet" : `Tot ${m} min per dag`}</option>)}
          </select>
        </label>)}
      </div>}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>🎥 Videobellen deze maand</h2>
        <div className="oo-balk"><span style={{ width: `${pct}%` }} /></div>
        <p className="muted" style={{ marginBottom: 0 }}>{uren(b.tegoed.gebruikt)} van {uren(b.tegoed.max)} video gebruikt. Bij jullie abonnement hoort tot
          5 uur video per maand; daarna gaat bellen gewoon door met alleen geluid.</p>
      </div>

      {(b.gesprekken.length > 0 || b.groeten.length > 0) && <div className="card">
        <h2 style={{ marginTop: 0 }}>Laatste gesprekken en groetjes</h2>
        <table className="oo-tabel"><tbody>
          {b.gesprekken.map((x) => <tr key={x.id}>
            <td>📞 {x.kind_belde ? `${x.kind} belde ${x.opa}` : `${x.opa} belde ${x.kind}`}<br /><span className="muted">{wanneer(x.created_at)}</span></td>
            <td style={{ textAlign: "right" }} className="muted">{x.status === "klaar" ? uren(x.duur) : x.status === "bezig" ? "nu bezig" : x.status === "belt" ? "belt nu" : "niet opgenomen"}</td>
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
