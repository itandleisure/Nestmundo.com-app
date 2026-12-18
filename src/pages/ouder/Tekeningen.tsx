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
import { ui, uiv, datumTaal, huidigeLeesTaal } from "../../lib/taalpakket";
import Figuurtje from "../../huisstijl/Figuurtje";

interface Kind { id: string; display_name: string; avatar: string }

const MINUTEN = [0, 5, 10, 15];
const STERREN = [0, 3, 5, 10];
const COMPLIMENTEN = [ui("ui.ouder.tekeningen.wat_mooi"), ui("ui.ouder.tekeningen.super_goed_nagetekend"), ui("ui.ouder.tekeningen.wat_een_mooie_kleuren"), ui("ui.ouder.tekeningen.knap_gedaan_ik_ben_trots")];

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
        <p><Link to="/">{ui("ui.ouder.tekeningen.terug")}</Link></p>
        <h1>{ui("ui.ouder.tekeningen.tekeningen")}</h1>
        <p className="muted">{ui("ui.ouder.tekeningen.links_de_foto_van_je")}{" "}<Link to="/tekenboek">{ui("ui.ouder.tekeningen.het_tekenboek")}</Link>{" "}{ui("ui.ouder.tekeningen.van_het_gezin")}</p>
        {fout && <div className="error">{fout}</div>}
        {!lijst.length && <p className="muted">{ui("ui.ouder.tekeningen.nog_geen_tekeningen_kinderen_vinden")}</p>}
        {nieuw.map((t) => <Beoordeel key={t.id} t={t} kind={kinderen[t.member_id]} url={links[t.bestand]} klaar={laad} />)}
        {klaar.length > 0 && <>
          <h2 style={{ marginTop: "1.5rem" }}>{ui("ui.ouder.tekeningen.eerder_bekeken")}</h2>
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
    <p style={{ textAlign: "center" }}><button className="link" onClick={() => setLevend(null)}>{ui("ui.ouder.tekeningen.terug_naar_de_vergelijking")}</button></p>
  </>;
  return <>
    <div className="vergelijk">
      <figure>{url ? <img src={url} alt={ui("ui.ouder.tekeningen.tekening_van_je_kind")} /> : <p className="muted">{ui("ui.ouder.tekeningen.foto_laden")}</p>}<figcaption>{ui("ui.ouder.tekeningen.getekend")}</figcaption></figure>
      <figure>{les ? <LesTekening les={les} band={t.leeftijd} klein /> : null}<figcaption>{ui("ui.ouder.tekeningen.voorbeeld")}</figcaption></figure>
    </div>
    {les && <p style={{ textAlign: "center" }}><button className="link" onClick={beweeg}>{ui("ui.ouder.tekeningen.bekijk_hoe_het_kind_hem")}</button></p>}
  </>;
}

function Kop({ t, kind }: { t: Tekening; kind?: Kind }) {
  const les = lesById(t.les);
  const wanneer = new Date(t.created_at).toLocaleString(datumTaal(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return <h3>{kind?.avatar} {kind?.display_name ?? ui("ui.ouder.tekeningen.kind")} · {les?.emoji} {les?.naam ?? t.les} <span className="muted" style={{ fontWeight: 400 }}>· {wanneer}</span></h3>;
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
      <label>{ui("ui.ouder.tekeningen.extra_speeltijd_vandaag")}</label>
      <div className="row">{MINUTEN.map((m) => <button key={m} className={`chip${minuten === m ? " on" : ""}`} onClick={() => setMinuten(m)}>{m ? `+${m} min` : ui("ui.ouder.tekeningen.geen")}</button>)}</div>
      <label>{ui("ui.ouder.tekeningen.sterren")}</label>
      <div className="row">{STERREN.map((s) => <button key={s} className={`chip${sterren === s ? " on" : ""}`} onClick={() => setSterren(s)}>{s ? `+${s} ⭐` : ui("ui.ouder.tekeningen.geen")}</button>)}</div>
      <label>{ui("ui.ouder.tekeningen.berichtje_voor_je_kind")}</label>
      <div className="row" style={{ marginBottom: ".5rem" }}>{COMPLIMENTEN.map((c) => <button key={c} className={`chip${bericht === c ? " on" : ""}`} onClick={() => setBericht(c)}>{c}</button>)}</div>
      <input type="text" maxLength={200} value={bericht} onChange={(e) => setBericht(e.target.value)} aria-label={ui("ui.ouder.tekeningen.eigen_berichtje")} />
      <label style={{ fontWeight: 400 }}><input type="checkbox" checked={inBoek} onChange={(e) => setInBoek(e.target.checked)} />{" "}{ui("ui.ouder.tekeningen.in_het_tekenboek_van_het")}</label>
      {fout && <div className="error">{fout}</div>}
      <button className="terra" disabled={bezig} onClick={geef} style={{ marginTop: ".5rem" }}>{ui("ui.ouder.tekeningen.geef_beloning")}</button>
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
    if (!window.confirm(ui("ui.ouder.tekeningen.definitief_verwijderen"))) return;
    try { await verwijderTekening(t); klaar(); } catch (e) { fout(errText(e)); }
  }
  async function delen() {
    if (!url) return;
    try { await deelTekening(url, `${kind?.display_name ?? ui("ui.ouder.tekeningen.tekening")} - ${lesById(t.les)?.naam ?? "tekening"}`); }
    catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) fout(ui("ui.ouder.tekeningen.delen_lukte_niet")); }
  }
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <Kop t={t} kind={kind} />
        <button className="link" onClick={() => setOpen(!open)}>{open ? ui("ui.ouder.tekeningen.dicht") : ui("ui.ouder.tekeningen.bekijk")}</button>
      </div>
      <p className="muted" style={{ margin: 0 }}>
        {[t.minuten ? `+${t.minuten} min` : "", t.sterren ? `+${t.sterren} ⭐` : "", t.bericht ? `“${t.bericht}”` : ""].filter(Boolean).join(" · ") || ui("ui.ouder.tekeningen.bekeken")}
        {" · "}{t.in_boek ? ui("ui.ouder.tekeningen.in_het_tekenboek") : ui("ui.ouder.tekeningen.niet_in_het_tekenboek")}</p>
      {open && <>
        <Vergelijk t={t} url={url} />
        <div className="row">
          <button className="secondary" onClick={() => boek(!t.in_boek)}>{t.in_boek ? ui("ui.ouder.tekeningen.uit_het_tekenboek_halen") : ui("ui.ouder.tekeningen.in_het_tekenboek_zetten")}</button>
          {kanDelen() && url && <button className="secondary" onClick={delen}>{ui("ui.ouder.tekeningen.delen")}</button>}
          <button className="secondary" style={{ color: "var(--rood)", borderColor: "var(--rood)" }} onClick={weg}>{ui("ui.ouder.tekeningen.verwijderen")}</button>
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
    <Link to="/tekeningen" className="card cm-melding melding-wacht">
      <Figuurtje naam="teo" size={56} taal={huidigeLeesTaal()} />
      <span>
        <strong>{ui("ui.ouder.tekeningen.er_staat_een_nieuwe_tekening")}</strong>
        <p style={{ margin: ".25rem 0 0" }}>{uiv("ui.ouder.tekeningen.van_a_bekijk_hem_en", { a: namen.join(ui("ui.push.en")) })}</p>
      </span>
    </Link>
  );
}
