import { webOrigin } from "../../lib/webadres";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { isParent, supabase } from "../../lib/supabase";
import { accountApi, laadOpnames, stemmenVoor, type Opname } from "../../lib/voorlezen";
import { laadLeden, type Lid } from "../kind/voorlezen/Voorlezen";
import InspreekStudio from "./InspreekStudio";
import { BOEKJES } from "../kind/voorlezen/boekjes";
import { deelOfDownload, maakGeluidsbestand } from "../../lib/herinnering";

// Voorlezen inspreken met een account (ouders en opa/oma). Ouders kunnen hier ook een inspreeklink maken
// voor opa of oma zonder account.
export default function Inspreken() {
  const { member, session } = useSession();
  const uid = session?.user.id;
  const [alle, setAlle] = useState<Opname[]>([]);
  const [leden, setLeden] = useState<Lid[]>([]);
  const api = useMemo(() => (uid && member ? accountApi(uid, member.family_id, member.id) : null), [uid, member]);

  useEffect(() => {
    if (!uid || !member) return;
    laadOpnames(uid, member.family_id).then(setAlle);
    laadLeden(uid, member.family_id).then(setLeden);
  }, [uid, member]);

  if (!api || !member) return <><TopBar /><div className="wrap"><p className="muted">Even laden…</p></div></>;
  return (
    <>
      <TopBar />
      <InspreekStudio api={api} ik={{ member_id: member.id, naam: member.display_name, avatar: member.avatar }}
        anderen={(boek) => stemmenVoor(alle, boek, leden).filter((s) => s.member_id !== member.id).map((s) => `${s.avatar} ${s.naam}`)}
        boven={<>
          <p><Link to="/">← Terug</Link></p>
          <h1>🎙️ Voorlezen inspreken</h1>
          <div className="card">
            <p style={{ marginTop: 0 }}>Lees een boekje voor met je eigen stem, of vertel het op je eigen manier. Op de tablet kiest het
              kind daarna wie er voorleest, en de bladzijden slaan vanzelf om als jouw stem klaar is.</p>
            <p className="muted" style={{ marginBottom: 0 }}>Tip: zoek een stille plek, houd de telefoon op een hand afstand en wacht na
              het drukken een tel voor je begint. Alleen jullie gezin hoort de opnames.</p>
          </div>
          {isParent(member.role) && <Gastlinks familyId={member.family_id} />}
          {isParent(member.role) && <Herinneringen opnames={alle} leden={leden} />}
        </>} />
    </>
  );
}

interface Gast { id: string; display_name: string; avatar: string }
interface GastLink { id: string; member_id: string; verloopt_at: string; ingetrokken_at: string | null; laatst_gebruikt_at: string | null }

const AVATARS = ["👵", "👴", "🧓", "👩", "👨"];
const datum = (s: string) => new Date(s).toLocaleDateString("nl-NL", { day: "numeric", month: "long" });

export function gastLinkTekst(naam: string, url: string) {
  return `Hoi ${naam}! Wil je een verhaaltje voorlezen voor de kinderen? Tik op deze link:\n${url}\n\n`
    + "1. Kies een boekje.\n2. Druk op 🎙️ Opnemen en lees de tekst voor. Druk daarna op Stop.\n"
    + "3. Druk op ✅ Bewaren. Dan ga je vanzelf naar de volgende bladzijde.\n\n"
    + "Je hebt geen account nodig. Je telefoon vraagt één keer of de microfoon aan mag: kies Toestaan. "
    + "De kinderen horen jouw stem op hun tablet. Deze link is alleen voor jou, stuur hem niet door.";
}

// Opa of oma laten inspreken met alleen een link (geen account). De link werkt alleen voor de inspreekpagina.
function Gastlinks({ familyId }: { familyId: string }) {
  const [gasten, setGasten] = useState<Gast[]>([]);
  const [links, setLinks] = useState<GastLink[]>([]);
  const [open, setOpen] = useState(false);
  const [naam, setNaam] = useState("");
  const [avatar, setAvatar] = useState("👵");
  const [gemaakt, setGemaakt] = useState<{ naam: string; url: string } | null>(null);
  const [weg, setWeg] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const [gekopieerd, setGekopieerd] = useState(false);

  async function laad() {
    const [g, l] = await Promise.all([
      supabase.from("family_members").select("id, display_name, avatar").eq("family_id", familyId).eq("role", "grandparent").is("user_id", null),
      supabase.from("voorlees_gastlinks").select("id, member_id, verloopt_at, ingetrokken_at, laatst_gebruikt_at").eq("family_id", familyId).order("created_at", { ascending: false }),
    ]);
    setGasten((g.data as Gast[]) ?? []);
    setLinks((l.data as GastLink[]) ?? []);
  }
  useEffect(() => { laad(); }, [familyId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function maak(memberId?: string, wie?: string) {
    setBezig(true); setFout(""); setGekopieerd(false);
    const { data, error } = await supabase.rpc("maak_voorlees_gastlink", { p_naam: naam.trim(), p_avatar: avatar, p_member_id: memberId ?? null });
    setBezig(false);
    if (error) { setFout(error.message.includes("naam") ? "Vul een naam in." : error.message.includes("genoeg") ? "Je hebt vandaag al genoeg links gemaakt." : "De link maken lukte niet."); return; }
    const token = (data as { token: string }).token;
    setGemaakt({ naam: wie ?? naam.trim(), url: `${webOrigin}/opname/${token}` });
    setNaam(""); setOpen(false);
    laad();
  }

  async function intrekken(id: string) {
    const { error } = await supabase.rpc("trek_voorlees_gastlink_in", { p_id: id });
    if (error) setFout("Intrekken lukte niet."); else { setGemaakt(null); laad(); }
  }

  // Opa/oma helemaal weghalen: eerst alle opnames uit de opslag, dan het gezinslid (opnames en links gaan dan mee).
  async function verwijder(g: Gast) {
    setBezig(true); setFout("");
    try {
      const map = `${familyId}/${g.id}`;
      const { data } = await supabase.storage.from("voorlezen").list(map, { limit: 1000 });
      const paden = (data ?? []).map((f) => `${map}/${f.name}`);
      if (paden.length) {
        const { error } = await supabase.storage.from("voorlezen").remove(paden);
        if (error) throw error;
      }
      const { error } = await supabase.from("family_members").delete().eq("id", g.id);
      if (error) throw error;
      setWeg(null); setGemaakt(null); laad();
    } catch { setFout("Verwijderen lukte niet. Probeer het nog eens."); }
    finally { setBezig(false); }
  }

  async function kopieer(url: string) {
    try { await navigator.clipboard.writeText(url); setGekopieerd(true); } catch { setFout("Kopiëren lukte niet. Houd de link ingedrukt om hem te kopiëren."); }
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>👵 Opa of oma laten inspreken</h2>
      <p className="muted" style={{ marginTop: 0 }}>Stuur opa of oma een link via WhatsApp. Ze hoeven geen account te maken: ze openen de link,
        kiezen een boekje en spreken het in, ook op hun eigen manier. Met de link zien ze verder niets van jullie gezin, tenzij je bij <Link to="/opa-oma">Familie en vrienden</Link> bellen of meekijken aanzet.
        De link blijft werken zolang hij gebruikt wordt (tot 90 dagen na de laatste keer). Je kunt hem altijd intrekken.</p>

      {gemaakt && <div className="ok" style={{ color: "var(--ink)" }}>
        <p style={{ marginTop: 0 }}><strong>De link voor {gemaakt.naam} staat klaar.</strong> Stuur hem nu door: hij is alleen nu te zien.</p>
        <p style={{ wordBreak: "break-all", fontSize: ".85rem" }}>{gemaakt.url}</p>
        <div className="insp-knoppen">
          <a className="btn" style={{ background: "#25d366", textAlign: "center" }} target="_blank" rel="noreferrer"
            href={`https://wa.me/?text=${encodeURIComponent(gastLinkTekst(gemaakt.naam, gemaakt.url))}`}>💬 Stuur via WhatsApp</a>
          {"share" in navigator && <button className="secondary" onClick={() => navigator.share({ text: gastLinkTekst(gemaakt.naam, gemaakt.url) }).catch(() => {})}>📤 Delen</button>}
          <button className="secondary" onClick={() => kopieer(gemaakt.url)}>{gekopieerd ? "✓ Gekopieerd" : "📋 Kopiëren"}</button>
        </div>
      </div>}

      {gasten.map((g) => {
        const l = links.find((x) => x.member_id === g.id && !x.ingetrokken_at && new Date(x.verloopt_at) > new Date());
        return (
          <div key={g.id} className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--lijn)", padding: ".6rem 0", gap: ".4rem" }}>
            <span><strong>{g.avatar} {g.display_name}</strong><br />
              <span className="muted">{l ? `Link werkt tot ${datum(l.verloopt_at)}${l.laatst_gebruikt_at ? ` · laatst gebruikt ${datum(l.laatst_gebruikt_at)}` : " · nog niet gebruikt"}` : "Geen werkende link"}</span>
            </span>
            <span className="row" style={{ gap: ".4rem" }}>
              <button className="secondary" disabled={bezig} onClick={() => maak(g.id, g.display_name)}>{l ? "Nieuwe link" : "Link maken"}</button>
              {l && <button className="secondary" onClick={() => intrekken(l.id)}>Intrekken</button>}
              {weg === g.id
                ? <button className="secondary" style={{ color: "var(--rood)" }} disabled={bezig} onClick={() => verwijder(g)}>Ja, alles weg</button>
                : <button className="secondary" onClick={() => setWeg(g.id)} aria-label={`${g.display_name} verwijderen`}>🗑️</button>}
            </span>
            {weg === g.id && <p className="muted" style={{ width: "100%", margin: 0 }}>{g.display_name} en alle opnames van {g.display_name} worden verwijderd.</p>}
          </div>
        );
      })}

      {open ? <div style={{ borderTop: gasten.length ? "1px solid var(--lijn)" : undefined, paddingTop: ".6rem" }}>
        <label>Naam (zo ziet het kind het)<input type="text" value={naam} maxLength={40} placeholder="Bijvoorbeeld Oma Ria" onChange={(e) => setNaam(e.target.value)} /></label>
        <div className="row" style={{ gap: ".4rem", margin: ".5rem 0" }}>
          {AVATARS.map((a) => <button key={a} className={`chip ${avatar === a ? "on" : ""}`} style={{ fontSize: "1.4rem" }} onClick={() => setAvatar(a)}>{a}</button>)}
        </div>
        <div className="row" style={{ gap: ".4rem" }}>
          <button disabled={bezig || !naam.trim()} onClick={() => maak()}>Link maken</button>
          <button className="secondary" onClick={() => setOpen(false)}>Annuleren</button>
        </div>
      </div> : <button onClick={() => { setOpen(true); setGemaakt(null); }}>➕ Link voor opa of oma</button>}
      {fout && <div className="error">{fout}</div>}
    </div>
  );
}

// Een ingesproken boekje bewaren als één geluidsbestand, bijvoorbeeld als herinnering aan de stem van opa of oma.
// Alleen voor ouders; het bestand wordt op de telefoon gemaakt en gaat via de deelknop of als download.
function Herinneringen({ opnames, leden }: { opnames: Opname[]; leden: Lid[] }) {
  const [bezig, setBezig] = useState("");
  const [fout, setFout] = useState("");
  const rijen = BOEKJES.flatMap((b) => stemmenVoor(opnames, b.id, leden).map((s) => ({ b, s, n: Object.keys(s.paginas).length })));
  if (!rijen.length) return null;

  async function bewaar(sleutel: string, titel: string, naam: string, lijst: Opname[]) {
    setBezig(sleutel); setFout("");
    try { await deelOfDownload(await maakGeluidsbestand(lijst), `${titel} - voorgelezen door ${naam}.wav`); }
    catch (e) { setFout(e instanceof Error ? e.message : "Bewaren lukte niet."); }
    finally { setBezig(""); }
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>💾 Stemmen bewaren</h2>
      <p className="muted" style={{ marginTop: 0 }}>Bewaar een ingesproken boekje als één geluidsbestand op je telefoon of computer.
        Een mooie herinnering aan de stem van opa of oma, ook als jullie ooit stoppen met Nestmundo.</p>
      {rijen.map(({ b, s, n }) => {
        const k = `${b.id}-${s.member_id}`;
        return (
          <div key={k} className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--lijn)", padding: ".5rem 0", gap: ".4rem" }}>
            <span>{s.avatar} <strong>{s.naam}</strong> · {b.titel}<br /><span className="muted">{n} van {b.bladzijden.length} bladzijden</span></span>
            <button className="secondary" disabled={!!bezig} onClick={() => bewaar(k, b.titel, s.naam, Object.values(s.paginas))}>
              {bezig === k ? "Even geduld…" : "💾 Bewaren"}</button>
          </div>
        );
      })}
      {fout && <div className="error">{fout}</div>}
    </div>
  );
}
