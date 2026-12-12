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
import { ui, uiv } from "../../lib/taalpakket";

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

  if (!api || !member) return <><TopBar /><div className="wrap"><p className="muted">{ui("ui.ouder.inspreken.even_laden")}</p></div></>;
  return (
    <>
      <TopBar />
      <InspreekStudio api={api} ik={{ member_id: member.id, naam: member.display_name, avatar: member.avatar }}
        anderen={(boek) => stemmenVoor(alle, boek, leden).filter((s) => s.member_id !== member.id).map((s) => `${s.avatar} ${s.naam}`)}
        boven={<>
          <p><Link to="/">{ui("ui.ouder.inspreken.terug")}</Link></p>
          <h1>{ui("ui.ouder.inspreken.voorlezen_inspreken")}</h1>
          <div className="card">
            <p style={{ marginTop: 0 }}>{ui("ui.ouder.inspreken.lees_een_boekje_voor_met")}</p>
            <p className="muted" style={{ marginBottom: 0 }}>{ui("ui.ouder.inspreken.tip_zoek_een_stille_plek")}</p>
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
    + ui("ui.ouder.inspreken.de_kinderen_horen_jouw_stem");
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
    if (error) { setFout(error.message.includes("naam") ? ui("ui.ouder.inspreken.vul_een_naam_in") : error.message.includes("genoeg") ? ui("ui.ouder.inspreken.je_hebt_vandaag_al_genoeg") : ui("ui.ouder.inspreken.de_link_maken_lukte_niet")); return; }
    const token = (data as { token: string }).token;
    setGemaakt({ naam: wie ?? naam.trim(), url: `${webOrigin}/opname/${token}` });
    setNaam(""); setOpen(false);
    laad();
  }

  async function intrekken(id: string) {
    const { error } = await supabase.rpc("trek_voorlees_gastlink_in", { p_id: id });
    if (error) setFout(ui("ui.ouder.inspreken.intrekken_lukte_niet")); else { setGemaakt(null); laad(); }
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
    } catch { setFout(ui("ui.ouder.inspreken.verwijderen_lukte_niet_probeer_het")); }
    finally { setBezig(false); }
  }

  async function kopieer(url: string) {
    try { await navigator.clipboard.writeText(url); setGekopieerd(true); } catch { setFout(ui("ui.ouder.inspreken.kopieren_lukte_niet_houd_de")); }
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>{ui("ui.ouder.inspreken.opa_of_oma_laten_inspreken")}</h2>
      <p className="muted" style={{ marginTop: 0 }}>{ui("ui.ouder.inspreken.stuur_opa_of_oma_een")}{" "}<Link to="/opa-oma">{ui("ui.ouder.inspreken.familie_en_vrienden")}</Link>{" "}{ui("ui.ouder.inspreken.bellen_of_meekijken_aanzet_de")}</p>

      {gemaakt && <div className="ok" style={{ color: "var(--ink)" }}>
        <p style={{ marginTop: 0 }}><strong>{uiv("ui.ouder.inspreken.de_link_voor_naam_staat", { naam: gemaakt.naam })}</strong>{" "}{ui("ui.ouder.inspreken.stuur_hem_nu_door_hij")}</p>
        <p style={{ wordBreak: "break-all", fontSize: ".85rem" }}>{gemaakt.url}</p>
        <div className="insp-knoppen">
          <a className="btn" style={{ background: "#25d366", textAlign: "center" }} target="_blank" rel="noreferrer"
            href={`https://wa.me/?text=${encodeURIComponent(gastLinkTekst(gemaakt.naam, gemaakt.url))}`}>{ui("ui.ouder.inspreken.stuur_via_whatsapp")}</a>
          {"share" in navigator && <button className="secondary" onClick={() => navigator.share({ text: gastLinkTekst(gemaakt.naam, gemaakt.url) }).catch(() => {})}>{ui("ui.ouder.inspreken.delen")}</button>}
          <button className="secondary" onClick={() => kopieer(gemaakt.url)}>{gekopieerd ? "✓ Gekopieerd" : "📋 Kopiëren"}</button>
        </div>
      </div>}

      {gasten.map((g) => {
        const l = links.find((x) => x.member_id === g.id && !x.ingetrokken_at && new Date(x.verloopt_at) > new Date());
        return (
          <div key={g.id} className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--lijn)", padding: ".6rem 0", gap: ".4rem" }}>
            <span><strong>{g.avatar} {g.display_name}</strong><br />
              <span className="muted">{l ? uiv("ui.ouder.inspreken.link_werkt_tot_ab", { a: datum(l.verloopt_at), b: l.laatst_gebruikt_at ? ` · laatst gebruikt ${datum(l.laatst_gebruikt_at)}` : " · nog niet gebruikt" }) : ui("ui.ouder.inspreken.geen_werkende_link")}</span>
            </span>
            <span className="row" style={{ gap: ".4rem" }}>
              <button className="secondary" disabled={bezig} onClick={() => maak(g.id, g.display_name)}>{l ? ui("ui.ouder.inspreken.nieuwe_link") : ui("ui.ouder.inspreken.link_maken")}</button>
              {l && <button className="secondary" onClick={() => intrekken(l.id)}>{ui("ui.ouder.inspreken.intrekken")}</button>}
              {weg === g.id
                ? <button className="secondary" style={{ color: "var(--rood)" }} disabled={bezig} onClick={() => verwijder(g)}>{ui("ui.ouder.inspreken.ja_alles_weg")}</button>
                : <button className="secondary" onClick={() => setWeg(g.id)} aria-label={`${g.display_name} verwijderen`}>🗑️</button>}
            </span>
            {weg === g.id && <p className="muted" style={{ width: "100%", margin: 0 }}>{uiv("ui.ouder.inspreken.display_name_en_alle_opnames", { display_name: g.display_name, display_name2: g.display_name })}</p>}
          </div>
        );
      })}

      {open ? <div style={{ borderTop: gasten.length ? "1px solid var(--lijn)" : undefined, paddingTop: ".6rem" }}>
        <label>{ui("ui.ouder.inspreken.naam_zo_ziet_het_kind")}<input type="text" value={naam} maxLength={40} placeholder={ui("ui.ouder.inspreken.bijvoorbeeld_oma_ria")} onChange={(e) => setNaam(e.target.value)} /></label>
        <div className="row" style={{ gap: ".4rem", margin: ".5rem 0" }}>
          {AVATARS.map((a) => <button key={a} className={`chip ${avatar === a ? "on" : ""}`} style={{ fontSize: "1.4rem" }} onClick={() => setAvatar(a)}>{a}</button>)}
        </div>
        <div className="row" style={{ gap: ".4rem" }}>
          <button disabled={bezig || !naam.trim()} onClick={() => maak()}>{ui("ui.ouder.inspreken.link_maken")}</button>
          <button className="secondary" onClick={() => setOpen(false)}>{ui("ui.ouder.inspreken.annuleren")}</button>
        </div>
      </div> : <button onClick={() => { setOpen(true); setGemaakt(null); }}>{ui("ui.ouder.inspreken.link_voor_opa_of_oma")}</button>}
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
    catch (e) { setFout(e instanceof Error ? e.message : ui("ui.ouder.inspreken.bewaren_lukte_niet")); }
    finally { setBezig(""); }
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>{ui("ui.ouder.inspreken.stemmen_bewaren")}</h2>
      <p className="muted" style={{ marginTop: 0 }}>{ui("ui.ouder.inspreken.bewaar_een_ingesproken_boekje_als")}</p>
      {rijen.map(({ b, s, n }) => {
        const k = `${b.id}-${s.member_id}`;
        return (
          <div key={k} className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--lijn)", padding: ".5rem 0", gap: ".4rem" }}>
            <span>{s.avatar} <strong>{s.naam}</strong> · {b.titel}<br /><span className="muted">{uiv("ui.ouder.inspreken.n_van_length_bladzijden", { n, length: b.bladzijden.length })}</span></span>
            <button className="secondary" disabled={!!bezig} onClick={() => bewaar(k, b.titel, s.naam, Object.values(s.paginas))}>
              {bezig === k ? ui("ui.ouder.inspreken.even_geduld") : "💾 Bewaren"}</button>
          </div>
        );
      })}
      {fout && <div className="error">{fout}</div>}
    </div>
  );
}
