import "./kind/tekenen/tekenen.css";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TopBar from "../components/TopBar";
import { useSession } from "../lib/session";
import { isParent, supabase } from "../lib/supabase";
import { deelTekening, kanDelen, tekeningLinks, type Tekening } from "../lib/tekeningen";
import { lesById, type Les } from "./kind/tekenen/lessen";
import Scene from "./kind/tekenen/Scene";
import { knipUit, laadCanvas } from "./kind/tekenen/uitknippen";
import { ui, uiv, datumTaal } from "../lib/taalpakket";

interface Lid { id: string; display_name: string; avatar: string }

// Het tekenboek van het gezin: alle tekeningen die papa of mama heeft bekeken. Alleen gezinsleden zien het
// (kinderen, ouders, opa en oma). Naar buiten delen kan alleen een ouder, bewust, met de deelknop.
export default function TekenBoek({ kind = false }: { kind?: boolean }) {
  const { family, member } = useSession();
  const [lijst, setLijst] = useState<Tekening[]>([]);
  const [leden, setLeden] = useState<Record<string, Lid>>({});
  const [links, setLinks] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<string>("");
  const [open, setOpen] = useState<{ t: Tekening; les: Les; src: string } | null>(null);
  const [fout, setFout] = useState("");
  const ouder = !kind && isParent(member?.role);

  useEffect(() => {
    if (!family) return;
    (async () => {
      const [{ data }, { data: l }] = await Promise.all([
        supabase.from("tekeningen").select("*").eq("family_id", family.id).eq("in_boek", true)
          .order("created_at", { ascending: false }).limit(200),
        supabase.from("family_members").select("id, display_name, avatar").eq("family_id", family.id),
      ]);
      const t = (data as Tekening[]) ?? [];
      setLijst(t);
      setLeden(Object.fromEntries(((l as Lid[]) ?? []).map((x) => [x.id, x])));
      setLinks(await tekeningLinks(t.map((x) => x.bestand)));
    })();
  }, [family]);

  async function openen(t: Tekening) {
    const les = lesById(t.les);
    const url = links[t.bestand];
    if (!les || !url) return;
    setFout("");
    try {
      const c = await laadCanvas(url);
      setOpen({ t, les, src: les.uitknippen ? knipUit(c) : url });
    } catch { setFout(ui("ui.tekenboek.deze_tekening_kon_niet_worden")); }
  }

  async function delen(t: Tekening) {
    const les = lesById(t.les);
    try { await deelTekening(links[t.bestand], `${leden[t.member_id]?.display_name ?? ui("ui.tekenboek.tekening")} - ${les?.naam ?? "tekening"}`); }
    catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) setFout(ui("ui.tekenboek.delen_lukte_niet")); }
  }

  const kinderen = [...new Set(lijst.map((t) => t.member_id))];
  const zichtbaar = filter ? lijst.filter((t) => t.member_id === filter) : lijst;
  const datum = (s: string) => new Date(s).toLocaleDateString(datumTaal(), { day: "numeric", month: "long" });

  const inhoud = (
    <div className="wrap">
      <p><Link to={kind ? "/kind/leren/tekenen" : "/"}>{ui("ui.tekenboek.terug")}</Link></p>
      <h1>{ui("ui.tekenboek.ons_tekenboek")}</h1>
      <p className="muted">{uiv("ui.tekenboek.alle_tekeningen_van_a_alleen", { a: family?.name ?? ui("ui.tekenboek.het_gezin") })}</p>
      {fout && <div className="error">{fout}</div>}
      {open ? <div className="card" style={{ textAlign: "center" }}>
        <h2>{uiv("ui.tekenboek.emoji_naam_van_display_name", { emoji: open.les.emoji, naam: open.les.naam, display_name: leden[open.t.member_id]?.display_name })}</h2>
        <Scene soort={open.les.scene} src={open.src} lesId={open.les.id} />
        {open.t.bericht && <p style={{ marginTop: ".75rem", fontSize: "1.1rem" }}>💬 “{open.t.bericht}”</p>}
        <div className="les-knoppen">
          <button className="secondary" onClick={() => setOpen(null)}>{ui("ui.tekenboek.terug_naar_het_boek")}</button>
          {ouder && kanDelen() && <button onClick={() => delen(open.t)}>{ui("ui.tekenboek.delen")}</button>}
        </div>
      </div> : <>
        {kinderen.length > 1 && <div className="row" style={{ marginBottom: ".75rem" }}>
          <button className={`chip${filter === "" ? " on" : ""}`} onClick={() => setFilter("")}>{ui("ui.tekenboek.iedereen")}</button>
          {kinderen.map((id) => <button key={id} className={`chip${filter === id ? " on" : ""}`} onClick={() => setFilter(id)}>
            {leden[id]?.avatar} {leden[id]?.display_name}</button>)}
        </div>}
        {!zichtbaar.length && <p className="muted">{ui("ui.tekenboek.er_staan_nog_geen_tekeningen")}</p>}
        <div className="tekening-grid">
          {zichtbaar.map((t) => (
            <button key={t.id} className="tekening-kaart" onClick={() => openen(t)}>
              {links[t.bestand] ? <img src={links[t.bestand]} alt={lesById(t.les)?.naam ?? ui("ui.tekenboek.tekening")} /> : <span className="big-emoji">{lesById(t.les)?.emoji}</span>}
              <strong>{leden[t.member_id]?.avatar} {leden[t.member_id]?.display_name}</strong>
              <span className="tekening-status">{lesById(t.les)?.emoji} {lesById(t.les)?.naam} · {datum(t.created_at)}</span>
            </button>
          ))}
        </div>
        {ouder && <p className="muted" style={{ marginTop: "1rem" }}>{ui("ui.tekenboek.een_tekening_uit_het_boek")}{" "}<Link to="/tekeningen">{ui("ui.tekenboek.tekeningen_beoordelen")}</Link>.</p>}
      </>}
    </div>
  );
  return kind ? inhoud : <><TopBar />{inhoud}</>;
}
