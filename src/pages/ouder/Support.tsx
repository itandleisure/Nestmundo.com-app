import { useEffect, useState } from "react";
import TopBar from "../../components/TopBar";
import { errText, supabase } from "../../lib/supabase";

interface Ticket { id: string; subject: string; status: string; updated_at: string }
interface Msg { id: string; body: string; from_staff: boolean; created_at: string }
const STATUS: Record<string, string> = { open: "Wacht op antwoord", answered: "Beantwoord", closed: "Gesloten" };

export default function Support({ embedded = false }: { embedded?: boolean }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [open, setOpen] = useState<Ticket | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [reply, setReply] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    const { data } = await supabase.from("support_tickets").select("id, subject, status, updated_at").order("updated_at", { ascending: false });
    setTickets((data as Ticket[]) ?? []);
  }
  async function openTicket(t: Ticket) {
    setOpen(t);
    const { data } = await supabase.from("support_messages").select("id, body, from_staff, created_at").eq("ticket_id", t.id).order("created_at");
    setMsgs((data as Msg[]) ?? []);
  }
  useEffect(() => { load(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!subject.trim() || !body.trim()) return setErr("Vul een onderwerp en je vraag in.");
    const { error } = await supabase.rpc("create_ticket", { p_subject: subject.trim(), p_body: body.trim() });
    if (error) return setErr(errText(error));
    setSubject(""); setBody(""); load();
  }
  async function send() {
    if (!open || !reply.trim()) return;
    const { error } = await supabase.rpc("reply_ticket", { p_ticket_id: open.id, p_body: reply.trim(), p_status: null });
    if (error) return setErr(errText(error));
    setReply(""); openTicket(open); load();
  }

  return (
    <>
      {!embedded && <TopBar />}
      <div className={embedded ? "" : "wrap"} style={{ maxWidth: 700 }}>
        <h1>Hulp en vragen</h1>
        {open ? <div className="card">
          <button className="link" onClick={() => setOpen(null)}>← Alle vragen</button>
          <h2 style={{ marginTop: ".5rem" }}>{open.subject}</h2>
          {msgs.map((m) => (
            <div key={m.id} className="card" style={{ background: m.from_staff ? "var(--groenbg)" : "#fff" }}>
              <div className="muted">{m.from_staff ? "Nestmundo" : "Jij"} · {new Date(m.created_at).toLocaleString("nl-NL")}</div>
              <p style={{ whiteSpace: "pre-wrap" }}>{m.body}</p>
            </div>
          ))}
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Je reactie" />
          {err && <div className="error">{err}</div>}
          <button style={{ marginTop: ".5rem" }} onClick={send}>Versturen</button>
        </div> : <>
          <form className="card" onSubmit={create}>
            <h2>Nieuwe vraag</h2>
            <label htmlFor="s">Onderwerp</label>
            <input id="s" type="text" maxLength={140} value={subject} onChange={(e) => setSubject(e.target.value)} />
            <label htmlFor="b">Je vraag</label>
            <textarea id="b" value={body} onChange={(e) => setBody(e.target.value)} />
            {err && <div className="error">{err}</div>}
            <button style={{ marginTop: ".75rem" }}>Versturen</button>
          </form>
          {tickets.map((t) => (
            <div key={t.id} className="card" style={{ cursor: "pointer" }} onClick={() => openTicket(t)}>
              <strong>{t.subject}</strong>
              <div className="muted">{STATUS[t.status] ?? t.status} · {new Date(t.updated_at).toLocaleDateString("nl-NL")}</div>
            </div>
          ))}
        </>}
      </div>
    </>
  );
}
