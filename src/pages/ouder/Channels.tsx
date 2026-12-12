import { useEffect, useState } from "react";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase, type Member } from "../../lib/supabase";
import { ui } from "../../lib/taalpakket";

interface Channel { id: string; channel_id: string; title: string; thumbnail_url: string | null; member_ids: string[] }

export default function Channels({ embedded = false }: { embedded?: boolean }) {
  const { family, session } = useSession();
  const [list, setList] = useState<Channel[]>([]);
  const [people, setPeople] = useState<Member[]>([]);
  const [query, setQuery] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [needTitle, setNeedTitle] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!family) return;
    const [{ data }, { data: k }] = await Promise.all([
      supabase.from("youtube_channels").select("id, channel_id, title, thumbnail_url, member_ids").eq("family_id", family.id).order("created_at"),
      supabase.from("family_members").select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at, home_sections, learn_subjects, games, language, learn_language").eq("family_id", family.id).order("role").order("created_at"),
    ]);
    setList((data as Channel[]) ?? []);
    setPeople(((k as Member[]) ?? []).sort((a, b) => Number(a.role === "child") - Number(b.role === "child")));
  }
  useEffect(() => { load(); }, [family?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function insert(channel_id: string, title: string, thumbnail_url: string | null) {
    const { error } = await supabase.from("youtube_channels").insert({
      family_id: family!.id, channel_id, title, thumbnail_url, added_by: session!.user.id, member_ids: [],
    });
    if (error) throw error;
    setQuery(""); setManualTitle(""); setNeedTitle(null);
    load();
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      if (needTitle) {
        await insert(needTitle, manualTitle.trim() || "YouTube-kanaal", null);
        return;
      }
      const { data, error } = await supabase.functions.invoke("youtube-lookup", { body: { query } });
      if (!error && data?.channel_id) {
        await insert(data.channel_id, data.title, data.thumbnail_url);
        return;
      }
      // Opzoeken lukt niet (bijvoorbeeld nog geen YouTube-sleutel): kanaal-id direct gebruiken.
      const id = query.match(/(UC[A-Za-z0-9_-]{22})/)?.[1];
      if (id) { setNeedTitle(id); return; }
      const status = (error as { context?: Response } | null)?.context?.status;
      if (status === 503) { setErr(ui("ui.ouder.channels.de_youtube_koppeling_is_nog")); return; }
      setErr(ui("ui.ouder.channels.kanaal_niet_gevonden_plak_de"));
    } catch (e) {
      setErr(/duplicate/i.test(errText(e)) ? ui("ui.ouder.channels.dit_kanaal_staat_al_in") : errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(c: Channel, id: string) {
    const member_ids = c.member_ids.includes(id) ? c.member_ids.filter((x) => x !== id) : [...c.member_ids, id];
    setList((l) => l.map((x) => (x.id === c.id ? { ...x, member_ids } : x)));
    await supabase.from("youtube_channels").update({ member_ids }).eq("id", c.id);
    load();
  }

  async function remove(c: Channel) {
    await supabase.from("youtube_channels").delete().eq("id", c.id);
    load();
  }

  return (
    <>
      {!embedded && <TopBar />}
      <div className={embedded ? "" : "wrap"}>
        <h1>{ui("ui.ouder.channels.youtube_kanalen")}</h1>
        <p className="muted">{ui("ui.ouder.channels.een_nieuw_kanaal_staat_eerst")}</p>
        <form className="card" onSubmit={add}>
          <label htmlFor="q">{ui("ui.ouder.channels.link_of_naam_van_het")}</label>
          <input id="q" type="text" placeholder="https://www.youtube.com/@Kanaalnaam" value={query}
            onChange={(e) => { setQuery(e.target.value); setNeedTitle(null); }} />
          {needTitle && <>
            <label htmlFor="t">{ui("ui.ouder.channels.hoe_heet_dit_kanaal")}</label>
            <input id="t" type="text" value={manualTitle} onChange={(e) => setManualTitle(e.target.value)} />
          </>}
          {err && <div className="error">{err}</div>}
          <button style={{ marginTop: ".75rem" }} disabled={busy || !query.trim()}>{ui("ui.ouder.channels.kanaal_toevoegen")}</button>
        </form>

        {list.map((c) => (
          <div className="card" key={c.id}>
            <div className="row">
              {c.thumbnail_url && <img src={c.thumbnail_url} alt="" width={48} height={48} style={{ borderRadius: "50%" }} />}
              <h3 style={{ margin: 0, flex: 1 }}>{c.title}</h3>
              <button className="link" onClick={() => remove(c)}>{ui("ui.ouder.channels.verwijderen")}</button>
            </div>
            <div className="row" style={{ marginTop: ".5rem", flexWrap: "wrap" }}>
              <span className="muted">{ui("ui.ouder.channels.aan_voor")}</span>
              {people.map((p) => (
                <button key={p.id} className={`chip ${c.member_ids.includes(p.id) ? "on" : ""}`} aria-pressed={c.member_ids.includes(p.id)}
                  onClick={() => toggle(c, p.id)}>{p.avatar} {p.display_name}{p.user_id === session?.user.id ? " (ik)" : ""}</button>
              ))}
            </div>
            {c.member_ids.length === 0 && <p className="muted" style={{ margin: ".4rem 0 0" }}>{ui("ui.ouder.channels.staat_nog_voor_niemand_aan")}</p>}
          </div>
        ))}
      </div>
    </>
  );
}
