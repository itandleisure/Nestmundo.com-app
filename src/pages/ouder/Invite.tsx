import { webOrigin } from "../../lib/webadres";
import { useState } from "react";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";

export default function Invite({ embedded = false }: { embedded?: boolean }) {
  const { family } = useSession();
  const [role, setRole] = useState<"parent" | "grandparent">("grandparent");
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [err, setErr] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!name.trim()) return setErr("Vul een naam in.");
    const { data, error } = await supabase.rpc("create_invite", { p_family_id: family!.id, p_role: role, p_name: name.trim() });
    if (error) return setErr(errText(error));
    setLink(`${webOrigin}/uitnodiging/${data}`);
  }

  return (
    <>
      {!embedded && <TopBar />}
      <div className={embedded ? "" : "wrap"} style={{ maxWidth: 620 }}>
        <form className="card" onSubmit={create}>
          <h1>Iemand uitnodigen</h1>
          <label>Wie nodig je uit?</label>
          <div className="row">
            <button type="button" className={`chip ${role === "grandparent" ? "on" : ""}`} onClick={() => setRole("grandparent")}>👵 Opa, oma of familie</button>
            <button type="button" className={`chip ${role === "parent" ? "on" : ""}`} onClick={() => setRole("parent")}>🧑 Andere ouder</button>
          </div>
          <label htmlFor="n">Naam</label>
          <input id="n" type="text" placeholder="Bijvoorbeeld: Oma Ria of Tante Ans" value={name} onChange={(e) => setName(e.target.value)} />
          {err && <div className="error">{err}</div>}
          <button style={{ marginTop: "1rem" }}>Uitnodigingslink maken</button>
          {link && <div className="ok" style={{ wordBreak: "break-all" }}>
            Stuur deze link via WhatsApp of mail. Hij is 14 dagen geldig en werkt één keer:<br /><strong>{link}</strong>
            <div><button type="button" className="link" onClick={() => navigator.clipboard.writeText(link)}>Kopiëren</button></div>
          </div>}
          <p className="muted" style={{ marginTop: ".75rem" }}>
            {role === "parent" ? "Een ouder kan kinderen en instellingen beheren." : "Opa, oma en andere familie kunnen meekijken, maar geen instellingen wijzigen."}</p>
        </form>
      </div>
    </>
  );
}
