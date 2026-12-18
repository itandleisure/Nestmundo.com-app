import { useEffect, useState } from "react";
import { useSession } from "../lib/session";
import { errText, supabase, type Member } from "../lib/supabase";
import { ui, uiv } from "../lib/taalpakket";

interface Channel { id: string; channel_id: string; title: string; thumbnail_url: string | null; member_ids: string[] }
interface Gevonden { channel_id: string; title: string | null; thumbnail_url: string | null; made_for_kids: boolean | null; subscribers?: number | null }

const aantal = (n: number) => n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")} mln` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n);

// Filmpjes in het profiel van één gezinslid: welke YouTube-kanalen deze persoon mag zien.
// Zoeken op naam gaat via onze eigen serverfunctie; alleen de zoektekst gaat naar YouTube, niets over het kind.
// Een kanaal hoort bij het gezin (één rij), met daarin voor wie het aan staat (member_ids).
export default function ProfielFilmpjes({ member }: { member: Member }) {
  const { family, session } = useSession();
  const [list, setList] = useState<Channel[]>([]);
  const [zoek, setZoek] = useState("");
  const [gevonden, setGevonden] = useState<Gevonden[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    if (!family) return;
    const { data } = await supabase.from("youtube_channels").select("id, channel_id, title, thumbnail_url, member_ids").eq("family_id", family.id).order("title");
    setList((data as Channel[]) ?? []);
  }
  useEffect(() => { load(); }, [family?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const mijn = list.filter((c) => c.member_ids.includes(member.id));
  const anderen = list.filter((c) => !c.member_ids.includes(member.id));

  async function zoeken(e: React.FormEvent) {
    e.preventDefault();
    const q = zoek.trim();
    if (q.length < 2) return;
    setErr(""); setMsg(""); setBusy(true);
    const { data, error } = await supabase.functions.invoke("youtube-lookup", { body: { zoek: q } });
    setBusy(false);
    if (error) {
      const status = (error as { context?: Response }).context?.status;
      setGevonden(null);
      return setErr(status === 503 ? ui("ui.ouder.channels.de_youtube_koppeling_is_nog") : ui("ui.ouder.filmpjes.zoeken_lukt_niet"));
    }
    setGevonden((data?.results as Gevonden[]) ?? []);
  }

  async function zetAan(c: Channel, aan: boolean) {
    setErr(""); setMsg("");
    const member_ids = aan ? [...new Set([...c.member_ids, member.id])] : c.member_ids.filter((x) => x !== member.id);
    setList((l) => l.map((x) => (x.id === c.id ? { ...x, member_ids } : x)));
    const { error } = await supabase.from("youtube_channels").update({ member_ids }).eq("id", c.id);
    if (error) setErr(errText(error));
    load();
  }

  async function voegToe(g: Gevonden) {
    setErr(""); setMsg("");
    const bestaand = list.find((c) => c.channel_id === g.channel_id);
    if (bestaand) await zetAan(bestaand, true);
    else {
      const { error } = await supabase.from("youtube_channels").insert({
        family_id: family!.id, channel_id: g.channel_id, title: g.title ?? "YouTube", thumbnail_url: g.thumbnail_url,
        added_by: session!.user.id, member_ids: [member.id],
      });
      if (error) return setErr(errText(error));
      load();
    }
    setMsg(uiv("ui.ouder.filmpjes.toegevoegd_voor", { kanaal: g.title ?? "", naam: member.display_name }));
  }

  async function verwijderUitGezin(c: Channel) {
    if (!confirm(uiv("ui.ouder.filmpjes.kanaal_helemaal_verwijderen_vraag", { kanaal: c.title }))) return;
    const { error } = await supabase.from("youtube_channels").delete().eq("id", c.id);
    if (error) return setErr(errText(error));
    load();
  }

  const isAan = (id: string) => mijn.some((c) => c.channel_id === id);

  return (
    <>
      <form className="card" onSubmit={zoeken}>
        <h2>{ui("ui.ouder.filmpjes.kanaal_zoeken")}</h2>
        <p className="muted">{uiv("ui.ouder.filmpjes.zoek_uitleg", { naam: member.display_name })}</p>
        <div className="filmpjes-zoek">
          <input type="search" enterKeyHint="search" aria-label={ui("ui.ouder.filmpjes.kanaal_zoeken")}
            placeholder={ui("ui.ouder.filmpjes.zoek_voorbeeld")} value={zoek} onChange={(e) => setZoek(e.target.value)} />
          <button disabled={busy || zoek.trim().length < 2}>{busy ? "…" : ui("ui.ouder.filmpjes.zoeken")}</button>
        </div>
        {err && <div className="error">{err}</div>}
        {msg && <div className="ok">{msg}</div>}
        {gevonden && gevonden.length === 0 && <p className="muted">{ui("ui.ouder.filmpjes.niets_gevonden")}</p>}
        {gevonden && gevonden.length > 0 && <ul className="kanaal-lijst">
          {gevonden.map((g) => (
            <li key={g.channel_id}>
              {g.thumbnail_url ? <img src={g.thumbnail_url} alt="" width={44} height={44} /> : <span className="kanaal-leeg">📺</span>}
              <div className="kanaal-info">
                <strong>{g.title}</strong>
                <span className="muted">
                  {g.subscribers ? uiv("ui.ouder.filmpjes.abonnees", { n: aantal(g.subscribers) }) : ""}
                  {g.made_for_kids ? <> {g.subscribers ? "· " : ""}{ui("ui.ouder.filmpjes.voor_kinderen")}</> : null}
                </span>
              </div>
              {isAan(g.channel_id)
                ? <span className="kanaal-aan">✓ {ui("ui.ouder.filmpjes.staat_aan")}</span>
                : <button className="secondary" onClick={() => voegToe(g)}>{ui("ui.ouder.filmpjes.toevoegen")}</button>}
            </li>
          ))}
        </ul>}
      </form>

      <div className="card">
        <h2>{uiv("ui.ouder.filmpjes.kanalen_van", { naam: member.display_name })}</h2>
        {mijn.length === 0 ? <p className="muted">{uiv("ui.ouder.filmpjes.nog_geen_kanalen", { naam: member.display_name })}</p> :
          <ul className="kanaal-lijst">
            {mijn.map((c) => (
              <li key={c.id}>
                {c.thumbnail_url ? <img src={c.thumbnail_url} alt="" width={44} height={44} /> : <span className="kanaal-leeg">📺</span>}
                <div className="kanaal-info"><strong>{c.title}</strong></div>
                <button className="link" onClick={() => zetAan(c, false)}>{ui("ui.ouder.filmpjes.uitzetten")}</button>
              </li>
            ))}
          </ul>}
        <p className="muted" style={{ marginBottom: 0 }}>{ui("ui.ouder.filmpjes.speler_uitleg")}</p>
      </div>

      {anderen.length > 0 && <div className="card">
        <h2>{ui("ui.ouder.filmpjes.andere_kanalen")}</h2>
        <p className="muted">{uiv("ui.ouder.filmpjes.andere_kanalen_uitleg", { naam: member.display_name })}</p>
        <ul className="kanaal-lijst">
          {anderen.map((c) => (
            <li key={c.id}>
              {c.thumbnail_url ? <img src={c.thumbnail_url} alt="" width={44} height={44} /> : <span className="kanaal-leeg">📺</span>}
              <div className="kanaal-info"><strong>{c.title}</strong></div>
              <button className="secondary" onClick={() => zetAan(c, true)}>{ui("ui.ouder.filmpjes.aanzetten")}</button>
              {c.member_ids.length === 0 && <button className="link" aria-label={ui("ui.ouder.channels.verwijderen")} onClick={() => verwijderUitGezin(c)}>🗑️</button>}
            </li>
          ))}
        </ul>
      </div>}
    </>
  );
}
