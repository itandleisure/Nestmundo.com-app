import { useEffect, useState } from "react";
import TopBar from "../../components/TopBar";
import { errText, supabase } from "../../lib/supabase";
import { maakSupportFoto, supportFotoLinks, uploadSupportFoto } from "../../lib/supportFoto";
import { ui, datumTaal } from "../../lib/taalpakket";

// Foto kiezen of maken (bijvoorbeeld van een foutmelding). Wordt op het toestel verkleind, zonder locatiegegevens.
function FotoKiezer({ foto, onChange }: { foto: Blob | null; onChange: (b: Blob | null) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [fout, setFout] = useState("");
  useEffect(() => {
    if (!foto) { setUrl(null); return; }
    const u = URL.createObjectURL(foto); setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [foto]);
  return (
    <div style={{ marginTop: ".75rem" }}>
      {url ? <div className="row" style={{ alignItems: "flex-start" }}>
        <img src={url} alt={ui("ui.ouder.support.gekozen_foto")} style={{ maxWidth: 160, maxHeight: 160, borderRadius: 10 }} />
        <button type="button" className="link" onClick={() => onChange(null)}>{ui("ui.ouder.support.foto_weghalen")}</button>
      </div> : <label className="btn secondary" style={{ display: "inline-block", cursor: "pointer" }}>{ui("ui.ouder.support.foto_of_schermafbeelding_toevoegen")}<input type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = "";
          if (!f) return;
          setFout("");
          try { onChange(await maakSupportFoto(f)); } catch (x) { setFout((x as Error).message); }
        }} />
      </label>}
      {fout && <div className="error">{fout}</div>}
      <p className="muted" style={{ fontSize: ".85rem" }}>{ui("ui.ouder.support.alleen_jij_en_nestmundo_support")}</p>
    </div>
  );
}

interface Ticket { id: string; subject: string; status: string; updated_at: string }
interface Msg { id: string; body: string; from_staff: boolean; created_at: string }
const STATUS: Record<string, string> = { open: ui("ui.ouder.support.wacht_op_antwoord"), answered: ui("ui.ouder.support.beantwoord"), closed: ui("ui.ouder.support.gesloten") };

export default function Support({ embedded = false }: { embedded?: boolean }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [open, setOpen] = useState<Ticket | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [reply, setReply] = useState("");
  const [err, setErr] = useState("");
  const [foto, setFoto] = useState<Blob | null>(null);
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

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!subject.trim() || !body.trim()) return setErr(ui("ui.ouder.support.vul_een_onderwerp_en_je"));
    setBezig(true);
    const { data: id, error } = await supabase.rpc("create_ticket", { p_subject: subject.trim(), p_body: body.trim() });
    if (error) { setBezig(false); return setErr(errText(error)); }
    if (foto) { try { await uploadSupportFoto(id as string, foto); } catch (x) { setErr((x as Error).message); } }
    setBezig(false);
    setSubject(""); setBody(""); setFoto(null); load();
  }
  async function send() {
    if (!open || !reply.trim()) return;
    setBezig(true);
    const { error } = await supabase.rpc("reply_ticket", { p_ticket_id: open.id, p_body: reply.trim(), p_status: null });
    if (error) { setBezig(false); return setErr(errText(error)); }
    if (foto) { try { await uploadSupportFoto(open.id, foto); } catch (x) { setErr((x as Error).message); } }
    setBezig(false);
    setReply(""); setFoto(null); openTicket(open); load();
  }

  return (
    <>
      {!embedded && <TopBar />}
      <div className={embedded ? "" : "wrap"} style={{ maxWidth: 700 }}>
        <h1>{ui("ui.ouder.support.hulp_en_vragen")}</h1>
        {open ? <div className="card">
          <button className="link" onClick={() => { setOpen(null); setFoto(null); }}>{ui("ui.ouder.support.alle_vragen")}</button>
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
          <FotoKiezer foto={foto} onChange={setFoto} />
          {err && <div className="error">{err}</div>}
          <button style={{ marginTop: ".5rem" }} onClick={send} disabled={bezig}>{bezig ? ui("ui.ouder.support.bezig") : ui("ui.ouder.support.versturen")}</button>
        </div> : <>
          <form className="card" onSubmit={create}>
            <h2>{ui("ui.ouder.support.nieuwe_vraag")}</h2>
            <label htmlFor="s">{ui("ui.ouder.support.onderwerp")}</label>
            <input id="s" type="text" maxLength={140} value={subject} onChange={(e) => setSubject(e.target.value)} />
            <label htmlFor="b">{ui("ui.ouder.support.je_vraag")}</label>
            <textarea id="b" value={body} onChange={(e) => setBody(e.target.value)} />
            <FotoKiezer foto={foto} onChange={setFoto} />
            {err && <div className="error">{err}</div>}
            <button style={{ marginTop: ".75rem" }} disabled={bezig}>{bezig ? ui("ui.ouder.support.bezig") : ui("ui.ouder.support.versturen")}</button>
          </form>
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
