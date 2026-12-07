import "../kind/tekenen/tekenen.css";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { deelTekening, kanDelen, tekeningLinks, verwijderTekening, type Tekening } from "../../lib/tekeningen";
import { lesById } from "../kind/tekenen/lessen";
import LesTekening from "../kind/tekenen/LesTekening";
import Scene from "../kind/tekenen/Scene";
import { knipUit, laadCanvas } from "../kind/tekenen/uitknippen";

interface Kind { id: string; display_name: string; avatar: string }

const MINUTEN = [0, 5, 10, 15];
const STERREN = [0, 3, 5, 10];
const COMPLIMENTEN = ["Wat mooi! 😍", "Super goed nagetekend!", "Wat een mooie kleuren! 🌈", "Knap gedaan, ik ben trots op je!"];

// Voor ouders: nieuwe tekeningen bekijken naast het voorbeeld, en extra speeltijd of sterren geven.
export default function Tekeningen() {
  const { family } = useSession();
  const [lijst, setLijst] = useState<Tekening[]>([]);
  const [kinderen, setKinderen] = useState<Record<string, Kind>>({});
  const [links, setLinks] = useState<Record<string, string>>({});
  const [fout, setFout] = useState("");

  const laad = useCallback(async () => {
    if (!family) return;
    const [{ data }, { data: k }] = await Promise.all([
      supabase.from("tekeningen").select("*").eq("family_id", family.id).order("created_at", { ascending: false }).limit(60),
      supabase.from("family_members").select("id, display_name, avatar").eq("family_id", family.id).eq("role", "child"),
    ]);
    const t = (data as Tekening[]) ?? [];
    setLijst(t);
    setKinderen(Object.fromEntries(((k as Kind[]) ?? []).map((x) => [x.id, x])));
    setLinks(await tekeningLinks(t.map((x) => x.bestand)));
  }, [family]);

  useEffect(() => { laad(); }, [laad]);

  const nieuw = lijst.filter((t) => t.status === "nieuw");
  const klaar = lijst.filter((t) => t.status !== "nieuw");

  return (
    <>
      <TopBar />
      <div className="wrap">
        <p><Link to="/">← Terug</Link></p>
        <h1>🎨 Tekeningen</h1>
        <p className="muted">Links de foto van je kind, rechts het voorbeeld. Geef extra speeltijd en/of sterren
          (sterren tellen mee voor stickers). Na het beoordelen komt de tekening in <Link to="/tekenboek">het tekenboek</Link> van het gezin.</p>
        {fout && <div className="error">{fout}</div>}
        {!lijst.length && <p className="muted">Nog geen tekeningen. Kinderen vinden het tekenen onder Leren → 🎨 Tekenen.</p>}
        {nieuw.map((t) => <Beoordeel key={t.id} t={t} kind={kinderen[t.member_id]} url={links[t.bestand]} klaar={laad} />)}
        {klaar.length > 0 && <>
          <h2 style={{ marginTop: "1.5rem" }}>Eerder bekeken</h2>
          {klaar.map((t) => <Bekeken key={t.id} t={t} kind={kinderen[t.member_id]} url={links[t.bestand]}
            klaar={laad} fout={setFout} />)}
        </>}
      </div>
    </>
  );
}

function Vergelijk({ t, url }: { t: Tekening; url?: string }) {
  const les = lesById(t.les);
  const [levend, setLevend] = useState<string | null>(null);
  async function beweeg() {
    if (!url || !les) return;
    try { const c = await laadCanvas(url); setLevend(les.uitknippen ? knipUit(c) : url); } catch { /* foto niet te laden */ }
  }
  if (levend && les) return <>
    <Scene soort={les.scene} src={levend} lesId={les.id} />
    <p style={{ textAlign: "center" }}><button className="link" onClick={() => setLevend(null)}>Terug naar de vergelijking</button></p>
  </>;
  return <>
    <div className="vergelijk">
      <figure>{url ? <img src={url} alt="Tekening van je kind" /> : <p className="muted">Foto laden…</p>}<figcaption>Getekend</figcaption></figure>
      <figure>{les ? <LesTekening les={les} band={t.leeftijd} klein /> : null}<figcaption>Voorbeeld</figcaption></figure>
    </div>
    {les && <p style={{ textAlign: "center" }}><button className="link" onClick={beweeg}>▶️ Bekijk hoe het kind hem ziet bewegen</button></p>}
  </>;
}

function Kop({ t, kind }: { t: Tekening; kind?: Kind }) {
  const les = lesById(t.les);
  const wanneer = new Date(t.created_at).toLocaleString("nl-NL", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return <h3>{kind?.avatar} {kind?.display_name ?? "Kind"} · {les?.emoji} {les?.naam ?? t.les} <span className="muted" style={{ fontWeight: 400 }}>· {wanneer}</span></h3>;
}

function Beoordeel({ t, kind, url, klaar }: { t: Tekening; kind?: Kind; url?: string; klaar: () => void }) {
  const [minuten, setMinuten] = useState(10);
  const [sterren, setSterren] = useState(5);
  const [bericht, setBericht] = useState(COMPLIMENTEN[0]);
  const [inBoek, setInBoek] = useState(true);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");

  async function geef() {
    setBezig(true); setFout("");
    const { error } = await supabase.rpc("beoordeel_tekening", { p_id: t.id, p_minuten: minuten, p_sterren: sterren, p_bericht: bericht, p_in_boek: inBoek });
    setBezig(false);
    if (error) setFout(errText(error)); else klaar();
  }

  return (
    <div className="card" style={{ borderColor: "var(--terra)" }}>
      <Kop t={t} kind={kind} />
      <Vergelijk t={t} url={url} />
      <label>Extra speeltijd (vandaag)</label>
      <div className="row">{MINUTEN.map((m) => <button key={m} className={`chip${minuten === m ? " on" : ""}`} onClick={() => setMinuten(m)}>{m ? `+${m} min` : "Geen"}</button>)}</div>
      <label>Sterren</label>
      <div className="row">{STERREN.map((s) => <button key={s} className={`chip${sterren === s ? " on" : ""}`} onClick={() => setSterren(s)}>{s ? `+${s} ⭐` : "Geen"}</button>)}</div>
      <label>Berichtje voor je kind</label>
      <div className="row" style={{ marginBottom: ".5rem" }}>{COMPLIMENTEN.map((c) => <button key={c} className={`chip${bericht === c ? " on" : ""}`} onClick={() => setBericht(c)}>{c}</button>)}</div>
      <input type="text" maxLength={200} value={bericht} onChange={(e) => setBericht(e.target.value)} aria-label="Eigen berichtje" />
      <label style={{ fontWeight: 400 }}><input type="checkbox" checked={inBoek} onChange={(e) => setInBoek(e.target.checked)} /> In het tekenboek van het gezin zetten</label>
      {fout && <div className="error">{fout}</div>}
      <button className="terra" disabled={bezig} onClick={geef} style={{ marginTop: ".5rem" }}>🎁 Geef beloning</button>
    </div>
  );
}

function Bekeken({ t, kind, url, klaar, fout }: { t: Tekening; kind?: Kind; url?: string; klaar: () => void; fout: (s: string) => void }) {
  const [open, setOpen] = useState(false);
  async function boek(v: boolean) {
    const { error } = await supabase.rpc("tekening_in_boek", { p_id: t.id, p_in_boek: v });
    if (error) fout(errText(error)); else klaar();
  }
  async function weg() {
    if (!window.confirm("Deze tekening definitief verwijderen?")) return;
    try { await verwijderTekening(t); klaar(); } catch (e) { fout(errText(e)); }
  }
  async function delen() {
    if (!url) return;
    try { await deelTekening(url, `${kind?.display_name ?? "Tekening"} - ${lesById(t.les)?.naam ?? "tekening"}`); }
    catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) fout("Delen lukte niet."); }
  }
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <Kop t={t} kind={kind} />
        <button className="link" onClick={() => setOpen(!open)}>{open ? "Dicht" : "Bekijk"}</button>
      </div>
      <p className="muted" style={{ margin: 0 }}>
        {[t.minuten ? `+${t.minuten} min` : "", t.sterren ? `+${t.sterren} ⭐` : "", t.bericht ? `“${t.bericht}”` : ""].filter(Boolean).join(" · ") || "Bekeken"}
        {" · "}{t.in_boek ? "📒 in het tekenboek" : "niet in het tekenboek"}</p>
      {open && <>
        <Vergelijk t={t} url={url} />
        <div className="row">
          <button className="secondary" onClick={() => boek(!t.in_boek)}>{t.in_boek ? "Uit het tekenboek halen" : "In het tekenboek zetten"}</button>
          {kanDelen() && url && <button className="secondary" onClick={delen}>📤 Delen</button>}
          <button className="secondary" style={{ color: "var(--rood)", borderColor: "var(--rood)" }} onClick={weg}>Verwijderen</button>
        </div>
      </>}
    </div>
  );
}

// Melding op het ouderscherm als er een nieuwe tekening klaarstaat.
export function NieuweTekeningenMelding() {
  const { family, member } = useSession();
  const [namen, setNamen] = useState<string[]>([]);
  useEffect(() => {
    if (!family || !member) return;
    supabase.from("tekeningen").select("member_id").eq("family_id", family.id).eq("status", "nieuw").then(async ({ data }) => {
      const ids = [...new Set(((data as { member_id: string }[]) ?? []).map((x) => x.member_id))];
      if (!ids.length) { setNamen([]); return; }
      const { data: k } = await supabase.from("family_members").select("display_name").in("id", ids);
      setNamen(((k as { display_name: string }[]) ?? []).map((x) => x.display_name));
    });
  }, [family, member]);
  if (!namen.length) return null;
  return (
    <Link to="/tekeningen" className="card" style={{ display: "block", textDecoration: "none", color: "inherit", borderColor: "var(--terra)", background: "var(--terrabg)" }}>
      <strong>🎨 Er staat een nieuwe tekening klaar om te beoordelen</strong>
      <p style={{ margin: ".25rem 0 0" }}>Van {namen.join(" en ")}. Bekijk hem en geef extra speeltijd of sterren →</p>
    </Link>
  );
}
