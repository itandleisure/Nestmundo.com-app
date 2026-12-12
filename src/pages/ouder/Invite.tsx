import { webOrigin } from "../../lib/webadres";
import { useState } from "react";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { ui } from "../../lib/taalpakket";

export default function Invite({ embedded = false }: { embedded?: boolean }) {
  const { family } = useSession();
  const [role, setRole] = useState<"parent" | "grandparent">("grandparent");
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [err, setErr] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!name.trim()) return setErr(ui("ui.ouder.invite.vul_een_naam_in"));
    const { data, error } = await supabase.rpc("create_invite", { p_family_id: family!.id, p_role: role, p_name: name.trim() });
    if (error) return setErr(errText(error));
    setLink(`${webOrigin}/uitnodiging/${data}`);
  }

  return (
    <>
      {!embedded && <TopBar />}
      <div className={embedded ? "" : "wrap"} style={{ maxWidth: 620 }}>
        <form className="card" onSubmit={create}>
          <h1>{ui("ui.ouder.invite.iemand_uitnodigen")}</h1>
          <label>{ui("ui.ouder.invite.wie_nodig_je_uit")}</label>
          <div className="row">
            <button type="button" className={`chip ${role === "grandparent" ? "on" : ""}`} onClick={() => setRole("grandparent")}>{ui("ui.ouder.invite.opa_oma_of_familie")}</button>
            <button type="button" className={`chip ${role === "parent" ? "on" : ""}`} onClick={() => setRole("parent")}>{ui("ui.ouder.invite.andere_ouder")}</button>
          </div>
          <label htmlFor="n">{ui("ui.ouder.invite.naam")}</label>
          <input id="n" type="text" placeholder={ui("ui.ouder.invite.bijvoorbeeld_oma_ria_of_tante")} value={name} onChange={(e) => setName(e.target.value)} />
          {err && <div className="error">{err}</div>}
          <button style={{ marginTop: "1rem" }}>{ui("ui.ouder.invite.uitnodigingslink_maken")}</button>
          {link && <div className="ok" style={{ wordBreak: "break-all" }}>{ui("ui.ouder.invite.stuur_deze_link_via_whatsapp")}<br /><strong>{link}</strong>
            <div><button type="button" className="link" onClick={() => navigator.clipboard.writeText(link)}>{ui("ui.ouder.invite.kopieren")}</button></div>
          </div>}
          <p className="muted" style={{ marginTop: ".75rem" }}>
            {role === "parent" ? ui("ui.ouder.invite.een_ouder_kan_kinderen_en") : ui("ui.ouder.invite.opa_oma_en_andere_familie")}</p>
        </form>
      </div>
    </>
  );
}
