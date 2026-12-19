import "./support.css";
import { useEffect, useMemo, useState } from "react";
import { Capacitor } from "@capacitor/core";
import TopBar from "../../components/TopBar";
import { errText, supabase } from "../../lib/supabase";
import { useSession } from "../../lib/session";
import { maakSupportFoto, supportFotoLinks, uploadSupportFoto } from "../../lib/supportFoto";
import { SPELLEN } from "../../lib/games";
import { LEARN_SUBJECTS } from "../../lib/sections";
import { APP_VERSIE } from "../../version";
import { ui, uiv, datumTaal, huidigeLeesTaal } from "../../lib/taalpakket";
import { FamilieGroet } from "../../huisstijl/Maatje";

// Hulp en vragen (mobiel eerst). Een nieuwe vraag gaat stap voor stap, met Nesto erbij:
// 1. Over welk onderdeel gaat het?  2. Voor welke kinderen?  3. Welk spelletje of vak?
// 4. Wat gaat er mis?  5. Vertel het, voeg een foto of schermafbeelding toe en kies op welk toestel het gebeurt.
// De keuzes gaan als `details` mee naar het beheer, zodat we meteen weten waar we moeten kijken.

const MAX_FOTOS = 3;

// Foto's kiezen of maken (bijvoorbeeld van een foutmelding). Worden op het toestel verkleind, zonder locatiegegevens.
function FotoKiezer({ fotos, onChange, max = 1 }: { fotos: Blob[]; onChange: (b: Blob[]) => void; max?: number }) {
  const [urls, setUrls] = useState<string[]>([]);
  const [fout, setFout] = useState("");
  useEffect(() => {
    const u = fotos.map((f) => URL.createObjectURL(f)); setUrls(u);
    return () => u.forEach((x) => URL.revokeObjectURL(x));
  }, [fotos]);
  return (
    <div style={{ marginTop: ".75rem" }}>
      {urls.length > 0 && <div className="row" style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
        {urls.map((url, i) => <div key={url} className="sp-foto">
          <img src={url} alt={ui("ui.ouder.support.gekozen_foto")} />
          <button type="button" className="link" onClick={() => onChange(fotos.filter((_, j) => j !== i))}>{ui("ui.ouder.support.foto_weghalen")}</button>
        </div>)}
      </div>}
      {fotos.length < max && <label className="btn secondary" style={{ display: "inline-block", cursor: "pointer" }}>
        {fotos.length ? ui("ui.ouder.support.nog_een_foto") : ui("ui.ouder.support.foto_of_schermafbeelding_toevoegen")}
        <input type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = "";
          if (!f) return;
          setFout("");
          try { onChange([...fotos, await maakSupportFoto(f)]); } catch (x) { setFout((x as Error).message); }
        }} />
      </label>}
      {fout && <div className="error">{fout}</div>}
      <p className="muted" style={{ fontSize: ".85rem" }}>{ui("ui.ouder.support.alleen_jij_en_nestmundo_support")}</p>
    </div>
  );
}

// ---------------------------------------------------------------- keuzes

type OnderdeelId = "spelen" | "leren" | "filmpjes" | "profielen" | "speeltijd" | "klusjes" | "uitjes" | "tablet" | "abonnement" | "anders";
const ONDERDELEN: { id: OnderdeelId; icoon: string; kleur: string; wie: boolean }[] = [
  { id: "spelen", icoon: "🎮", kleur: "#e4e2f5", wie: true },
  { id: "leren", icoon: "📚", kleur: "#e3ebdc", wie: true },
  { id: "filmpjes", icoon: "📺", kleur: "#fde2cf", wie: true },
  { id: "profielen", icoon: "👤", kleur: "#f7ebc8", wie: true },
  { id: "speeltijd", icoon: "⏱️", kleur: "#dcefe6", wie: true },
  { id: "klusjes", icoon: "🧹", kleur: "#f6dbe6", wie: true },
  { id: "uitjes", icoon: "🗺️", kleur: "#dcefe6", wie: false },
  { id: "tablet", icoon: "📱", kleur: "#e4e2f5", wie: true },
  { id: "abonnement", icoon: "⭐", kleur: "#fbe7a8", wie: false },
  { id: "anders", icoon: "💬", kleur: "#eceae4", wie: false },
];
const onderdeelNaam = (id: string) => ui(`ui.ouder.support.onderdeel_${id}`);

type SoortId = "foutmelding" | "werkt_niet" | "ziet_er_raar_uit" | "niveau" | "vraag" | "idee";
const SOORTEN: { id: SoortId; icoon: string }[] = [
  { id: "foutmelding", icoon: "⚠️" },
  { id: "werkt_niet", icoon: "🐞" },
  { id: "ziet_er_raar_uit", icoon: "🎨" },
  { id: "niveau", icoon: "📈" },
  { id: "vraag", icoon: "❓" },
  { id: "idee", icoon: "💡" },
];
const soortNaam = (id: string) => ui(`ui.ouder.support.soort_${id}`);
// Te moeilijk of te makkelijk past alleen bij spelletjes en leren.
const soortenVoor = (o: OnderdeelId | null) => SOORTEN.filter((s) => s.id !== "niveau" || o === "spelen" || o === "leren");

type ToestelSoort = "dit" | "tablet" | "ander";

interface Kind { id: string; display_name: string; avatar: string }
type Wie = "alle" | "kinderen" | "onbekend" | "ouder";

/** Wat we over dit toestel meesturen: geen naam of nummer van het toestel, alleen wat nodig is om het na te doen. */
function toestelInfo() {
  const ua = navigator.userAgent;
  const android = ua.match(/Android ([\d.]+)/)?.[1];
  const systeem = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad"
    : /iPhone/.test(ua) ? "iPhone"
    : /Android/.test(ua) ? `Android${/Mobile/.test(ua) ? "" : " tablet"}${android ? " " + android : ""}`
    : /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "Chromebook" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "?";
  const browser = /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Edg\//.test(ua) ? "Edge" : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /CriOS|Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "?";
  return {
    app: String(APP_VERSIE),
    app_of_web: Capacitor.isNativePlatform() ? "app" : "web",
    systeem, browser,
    scherm: `${screen.width}×${screen.height}`,
    venster: `${window.innerWidth}×${window.innerHeight}`,
    taal: huidigeLeesTaal(),
  };
}

// ---------------------------------------------------------------- nieuwe vraag

type Stap = "onderdeel" | "wie" | "wat" | "soort" | "vertel";

function NieuweVraag({ onVerstuurd }: { onVerstuurd: () => void }) {
  const { family } = useSession();
  const [kinderen, setKinderen] = useState<Kind[]>([]);
  const [stap, setStap] = useState<Stap>("onderdeel");
  const [onderdeel, setOnderdeel] = useState<OnderdeelId | null>(null);
  const [wie, setWie] = useState<Wie | null>(null);
  const [profielen, setProfielen] = useState<string[]>([]);
  const [wat, setWat] = useState<string | null>(null);
  const [soort, setSoort] = useState<SoortId | null>(null);
  const [toestel, setToestel] = useState<ToestelSoort | null>(null);
  const [body, setBody] = useState("");
  const [fotos, setFotos] = useState<Blob[]>([]);
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);
  const [klaar, setKlaar] = useState(false);

  useEffect(() => {
    if (!family) return;
    supabase.from("family_members").select("id, display_name, avatar").eq("family_id", family.id).eq("role", "child")
      .order("created_at").then(({ data }) => setKinderen((data as Kind[]) ?? []));
  }, [family]);

  const spellen = useMemo(() => [...SPELLEN].sort((a, b) => a.naam.localeCompare(b.naam, datumTaal())), []);
  const info = useMemo(toestelInfo, []);

  const def = ONDERDELEN.find((o) => o.id === onderdeel);
  const heeftWat = onderdeel === "spelen" || onderdeel === "leren";
  // De stappen voor dit onderdeel. Zonder kinderen slaan we "voor wie" over (behalve bij profielen: dan gaat het om jezelf).
  // Nog niets gekozen: tel alle stappen mee die er kunnen komen.
  const stappen: Stap[] = ["onderdeel",
    ...((def ? def.wie : true) && kinderen.length > 0 ? ["wie" as Stap] : []),
    ...(heeftWat || !def ? ["wat" as Stap] : []),
    "soort", "vertel"];
  const nr = stappen.indexOf(stap);
  const verder = () => setStap(stappen[Math.min(nr + 1, stappen.length - 1)]);
  const terug = () => setStap(stappen[Math.max(nr - 1, 0)]);

  function kiesOnderdeel(id: OnderdeelId) {
    setOnderdeel(id);
    if (id !== onderdeel) { setWat(null); setWie(null); setProfielen([]); if (soort === "niveau") setSoort(null); }
    const o = ONDERDELEN.find((x) => x.id === id)!;
    setStap(o.wie && kinderen.length > 0 ? "wie" : id === "spelen" || id === "leren" ? "wat" : "soort");
  }

  const watNaam = (id: string | null, metEmoji = true) => {
    if (!id || id === "onbekend") return null;
    if (onderdeel === "spelen") { const s = SPELLEN.find((x) => x.id === id); return s ? (metEmoji ? `${s.emoji} ${s.naam}` : s.naam) : null; }
    return LEARN_SUBJECTS.find((x) => x.id === id)?.label ?? null;
  };
  const wieTekst = () => {
    if (wie === "alle") return ui("ui.ouder.support.wie_alle");
    if (wie === "onbekend") return ui("ui.ouder.support.wie_onbekend");
    if (wie === "ouder") return ui("ui.ouder.support.wie_ouder");
    if (wie === "kinderen") return kinderen.filter((k) => profielen.includes(k.id)).map((k) => k.display_name).join(", ");
    return null;
  };

  async function versturen(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!onderdeel || !soort) return;
    if (!body.trim()) return setErr(ui("ui.ouder.support.vertel_eerst"));
    setBezig(true);
    const onderwerp = [onderdeelNaam(onderdeel), watNaam(wat, false), soortNaam(soort)].filter(Boolean).join(" · ").slice(0, 140);
    const details = {
      onderdeel, soort, wat: wat ?? undefined, wie: wie ?? undefined,
      profielen: wie === "kinderen" ? profielen : undefined,
      toestel_soort: toestel ?? undefined,
      // Alleen als het op dit toestel gebeurt: dan helpt het om te weten wat voor toestel het is.
      toestel: toestel === "dit" ? info : undefined,
    };
    let { data: id, error } = await supabase.rpc("create_ticket", { p_subject: onderwerp, p_body: body.trim(), p_details: details });
    // Kent de server de keuzes nog niet (oudere database), stuur dan alleen onderwerp en vraag.
    if (error?.code === "PGRST202") ({ data: id, error } = await supabase.rpc("create_ticket", { p_subject: onderwerp, p_body: body.trim() }));
    if (error) { setBezig(false); return setErr(errText(error)); }
    for (const f of fotos) { try { await uploadSupportFoto(id as string, f); } catch (x) { setErr((x as Error).message); } }
    setBezig(false);
    setKlaar(true);
    onVerstuurd();
  }

  function opnieuw() {
    setStap("onderdeel"); setOnderdeel(null); setWie(null); setProfielen([]); setWat(null); setSoort(null);
    setToestel(null); setBody(""); setFotos([]); setErr(""); setKlaar(false);
  }

  if (klaar) return <div className="card">
    <FamilieGroet naam="nesto" tekst={ui("ui.ouder.support.nesto_bedankt")} />
    <p>{ui("ui.ouder.support.verstuurd_uitleg")}</p>
    <button className="secondary" onClick={opnieuw}>{ui("ui.ouder.support.nog_een_vraag")}</button>
  </div>;

  const nestoTekst = stap === "onderdeel" ? ui("ui.ouder.support.nesto_onderdeel")
    : stap === "wie" ? ui("ui.ouder.support.nesto_wie")
    : stap === "wat" ? (onderdeel === "spelen" ? ui("ui.ouder.support.nesto_welk_spel") : ui("ui.ouder.support.nesto_welk_vak"))
    : stap === "soort" ? ui("ui.ouder.support.nesto_soort")
    : ui(`ui.ouder.support.tip_${soort ?? "vraag"}`);

  return (
    <div className="card sp-stappen">
      <h2>{ui("ui.ouder.support.nieuwe_vraag")}</h2>
      <div className="sp-voortgang" aria-label={uiv("ui.ouder.support.stap_van", { n: nr + 1, totaal: stappen.length })}>
        {stappen.map((s, i) => <span key={s} className={i <= nr ? "aan" : ""} />)}
        <small className="muted">{uiv("ui.ouder.support.stap_van", { n: nr + 1, totaal: stappen.length })}</small>
      </div>
      <FamilieGroet key={stap} naam="nesto" tekst={nestoTekst} />

      {/* Wat er al gekozen is: tik erop om het te veranderen. */}
      {nr > 0 && <div className="sp-gekozen">
        {onderdeel && <button type="button" className="chip on" onClick={() => setStap("onderdeel")}>{def?.icoon} {onderdeelNaam(onderdeel)}</button>}
        {stappen.includes("wie") && nr > stappen.indexOf("wie") && wieTekst() && <button type="button" className="chip on" onClick={() => setStap("wie")}>👥 {wieTekst()}</button>}
        {heeftWat && nr > stappen.indexOf("wat") && wat && <button type="button" className="chip on" onClick={() => setStap("wat")}>{watNaam(wat) ?? ui("ui.ouder.support.weet_ik_niet")}</button>}
        {stap === "vertel" && soort && <button type="button" className="chip on" onClick={() => setStap("soort")}>{SOORTEN.find((s) => s.id === soort)?.icoon} {soortNaam(soort)}</button>}
      </div>}

      {stap === "onderdeel" && <div className="sp-tegels" role="list">
        {ONDERDELEN.map((o) => (
          <button key={o.id} type="button" role="listitem" aria-pressed={onderdeel === o.id} style={{ background: o.kleur }} onClick={() => kiesOnderdeel(o.id)}>
            <span className="icon">{o.icoon}</span>{onderdeelNaam(o.id)}
          </button>
        ))}
      </div>}

      {stap === "wie" && <>
        <div className="sp-keuzes">
          {onderdeel === "profielen" && <button type="button" className={`chip ${wie === "ouder" ? "on" : ""}`} onClick={() => { setWie("ouder"); setProfielen([]); }}>🙋 {ui("ui.ouder.support.wie_ouder")}</button>}
          {kinderen.length > 1 && <button type="button" className={`chip ${wie === "alle" ? "on" : ""}`} onClick={() => { setWie("alle"); setProfielen([]); }}>👨‍👩‍👧 {ui("ui.ouder.support.wie_alle")}</button>}
          {kinderen.map((k) => {
            const aan = wie === "kinderen" && profielen.includes(k.id);
            return <button key={k.id} type="button" className={`chip ${aan ? "on" : ""}`} aria-pressed={aan} onClick={() => {
              const nieuw = aan ? profielen.filter((p) => p !== k.id) : [...(wie === "kinderen" ? profielen : []), k.id];
              setProfielen(nieuw); setWie(nieuw.length ? "kinderen" : null);
            }}>{k.avatar} {k.display_name}</button>;
          })}
          <button type="button" className={`chip ${wie === "onbekend" ? "on" : ""}`} onClick={() => { setWie("onbekend"); setProfielen([]); }}>🤷 {ui("ui.ouder.support.wie_onbekend")}</button>
        </div>
        {kinderen.length > 1 && <p className="muted" style={{ fontSize: ".85rem" }}>{ui("ui.ouder.support.wie_meer_kiezen")}</p>}
      </>}

      {stap === "wat" && onderdeel === "spelen" && <>
        <label htmlFor="sp-spel">{ui("ui.ouder.support.welk_spel")}</label>
        <select id="sp-spel" value={wat ?? ""} onChange={(e) => setWat(e.target.value || null)}>
          <option value="">{ui("ui.ouder.support.kies_een_spel")}</option>
          <option value="onbekend">{ui("ui.ouder.support.meerdere_of_weet_niet")}</option>
          {spellen.map((s) => <option key={s.id} value={s.id}>{s.emoji} {s.naam}</option>)}
        </select>
      </>}

      {stap === "wat" && onderdeel === "leren" && <div className="sp-keuzes">
        {LEARN_SUBJECTS.map((v) => <button key={v.id} type="button" className={`chip ${wat === v.id ? "on" : ""}`} onClick={() => setWat(v.id)}>{v.label}</button>)}
        <button type="button" className={`chip ${wat === "onbekend" ? "on" : ""}`} onClick={() => setWat("onbekend")}>🤷 {ui("ui.ouder.support.meerdere_of_weet_niet")}</button>
      </div>}

      {stap === "soort" && <div className="sp-tegels sp-soorten" role="list">
        {soortenVoor(onderdeel).map((s) => (
          <button key={s.id} type="button" role="listitem" aria-pressed={soort === s.id} onClick={() => { setSoort(s.id); setStap("vertel"); }}>
            <span className="icon">{s.icoon}</span>{soortNaam(s.id)}
          </button>
        ))}
      </div>}

      {stap === "vertel" && <form onSubmit={versturen}>
        <label htmlFor="sp-vertel">{ui("ui.ouder.support.vertel_wat_er_gebeurt")}</label>
        <textarea id="sp-vertel" value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} placeholder={ui(`ui.ouder.support.voorbeeld_${soort ?? "vraag"}`)} />
        <FotoKiezer fotos={fotos} onChange={setFotos} max={MAX_FOTOS} />
        {soort !== "idee" && soort !== "vraag" && <>
          <label>{ui("ui.ouder.support.op_welk_toestel")}</label>
          <div className="sp-keuzes">
            {(["dit", "tablet", "ander"] as const).map((t) => <button key={t} type="button" className={`chip ${toestel === t ? "on" : ""}`} onClick={() => setToestel(toestel === t ? null : t)}>{ui(`ui.ouder.support.toestel_${t}`)}</button>)}
          </div>
          {toestel === "dit" && <p className="muted" style={{ fontSize: ".85rem" }}>{uiv("ui.ouder.support.toestel_mee", { app: info.app, systeem: info.systeem, scherm: info.venster })}</p>}
        </>}
        {err && <div className="error">{err}</div>}
        <button style={{ marginTop: ".75rem" }} disabled={bezig}>{bezig ? ui("ui.ouder.support.bezig") : ui("ui.ouder.support.versturen")}</button>
      </form>}

      {nr > 0 && <div className="row sp-knoppen">
        <button type="button" className="link" onClick={terug}>{ui("ui.ouder.support.vorige")}</button>
        {(stap === "wie" || stap === "wat") && <button type="button" onClick={verder}
          disabled={stap === "wie" ? !wie : !wat}>{ui("ui.ouder.support.volgende")}</button>}
      </div>}
    </div>
  );
}

// ---------------------------------------------------------------- vragen en gesprek

interface Ticket { id: string; subject: string; status: string; updated_at: string }
interface Msg { id: string; body: string; from_staff: boolean; created_at: string }
const STATUS: Record<string, string> = { open: ui("ui.ouder.support.wacht_op_antwoord"), answered: ui("ui.ouder.support.beantwoord"), closed: ui("ui.ouder.support.gesloten") };

export default function Support({ embedded = false }: { embedded?: boolean }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [open, setOpen] = useState<Ticket | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [reply, setReply] = useState("");
  const [err, setErr] = useState("");
  const [foto, setFoto] = useState<Blob[]>([]);
  const [fotos, setFotos] = useState<string[]>([]);
  const [bezig, setBezig] = useState(false);

  async function load() {
    const { data } = await supabase.from("support_tickets").select("id, subject, status, updated_at").order("updated_at", { ascending: false });
    setTickets((data as Ticket[]) ?? []);
  }
  async function openTicket(t: Ticket) {
    setOpen(t);
    const { data } = await supabase.from("support_messages").select("id, body, from_staff, created_at").eq("ticket_id", t.id).order("created_at");
    setMsgs((data as Msg[]) ?? []);
    setFotos(await supportFotoLinks(t.id));
  }
  useEffect(() => { load(); }, []);

  async function send() {
    if (!open || !reply.trim()) return;
    setBezig(true);
    const { error } = await supabase.rpc("reply_ticket", { p_ticket_id: open.id, p_body: reply.trim(), p_status: null });
    if (error) { setBezig(false); return setErr(errText(error)); }
    for (const f of foto) { try { await uploadSupportFoto(open.id, f); } catch (x) { setErr((x as Error).message); } }
    setBezig(false);
    setReply(""); setFoto([]); openTicket(open); load();
  }

  return (
    <>
      {!embedded && <TopBar />}
      <div className={embedded ? "" : "wrap"} style={{ maxWidth: 700 }}>
        <h1>{ui("ui.ouder.support.hulp_en_vragen")}</h1>
        {open ? <div className="card">
          <button className="link" onClick={() => { setOpen(null); setFoto([]); }}>{ui("ui.ouder.support.alle_vragen")}</button>
          <h2 style={{ marginTop: ".5rem" }}>{open.subject}</h2>
          {msgs.map((m) => (
            <div key={m.id} className="card" style={{ background: m.from_staff ? "var(--groenbg)" : "#fff" }}>
              <div className="muted">{m.from_staff ? "Nestmundo" : ui("ui.ouder.support.jij")} · {new Date(m.created_at).toLocaleString(datumTaal())}</div>
              <p style={{ whiteSpace: "pre-wrap" }}>{m.body}</p>
            </div>
          ))}
          {fotos.length > 0 && <div className="row" style={{ flexWrap: "wrap", margin: ".5rem 0" }}>
            {fotos.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt={ui("ui.ouder.support.bijgevoegde_foto")} style={{ maxWidth: 140, maxHeight: 140, borderRadius: 10 }} /></a>)}
          </div>}
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder={ui("ui.ouder.support.je_reactie")} />
          <FotoKiezer fotos={foto} onChange={setFoto} />
          {err && <div className="error">{err}</div>}
          <button style={{ marginTop: ".5rem" }} onClick={send} disabled={bezig}>{bezig ? ui("ui.ouder.support.bezig") : ui("ui.ouder.support.versturen")}</button>
        </div> : <>
          <NieuweVraag onVerstuurd={load} />
          {tickets.length > 0 && <h2 style={{ marginTop: "1.25rem" }}>{ui("ui.ouder.support.je_vragen")}</h2>}
          {tickets.map((t) => (
            <div key={t.id} className="card" style={{ cursor: "pointer" }} onClick={() => openTicket(t)}>
              <strong>{t.subject}</strong>
              <div className="muted">{STATUS[t.status] ?? t.status} · {new Date(t.updated_at).toLocaleDateString(datumTaal())}</div>
            </div>
          ))}
        </>}
      </div>
    </>
  );
}
