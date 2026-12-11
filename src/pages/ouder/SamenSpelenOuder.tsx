// Samen spelen voor ouders (mobile first): vriendjes toevoegen en goedkeuren, speelnaam, klassement aan of uit.
// Een vriendje komt er alleen bij als beide ouders het willen: jij vult de code van het andere kind in,
// de andere ouder keurt goed (of andersom).
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { bijnaamIcoon, bijnaamTekst, LANDEN, SAMEN_INFO, type Bijnaam, type SamenSpelId } from "../../lib/samen";
import { homeLang } from "../../lib/lang";

interface Vriend extends Bijnaam { id: string; label: string | null; gezin: string; status: "vriendjes" | "wacht_op_ander" | "wacht_op_jou" }
interface Kind extends Bijnaam {
  member_id: string; display_name: string; avatar: string; age_band: string | null;
  vriendcode: string; online: boolean; openbaar: boolean; land: string | null; vriendjes: Vriend[];
}
interface Gespeeld { spel: SamenSpelId; status: string; updated_at: string; uitslag: string | null; tegen_naam: string; tegen_a: string; tegen_b: string; tegen_nummer: number }

const FOUTEN: Record<string, string> = {
  code_onbekend: "Deze code kennen we niet. Kijk of hij goed is overgetypt.",
  eigen_gezin: "Dit is een kind uit je eigen gezin. Broertjes en zusjes kunnen al samen spelen.",
  te_vaak: "Je hebt vandaag te vaak een code geprobeerd. Probeer het morgen weer.",
  te_veel_open: "Er staan al veel verzoeken open. Wacht tot de andere ouders hebben gereageerd.",
  beide_gratis: "Dit vriendje heeft ook een gratis account. Samen spelen kan alleen als minstens één van jullie gezinnen een abonnement heeft.",
  alleen_abonnement: "Dit kan alleen met een Nestmundo-abonnement.",
  te_veel_links: "Je hebt vandaag al veel uitnodigingen gemaakt. Probeer het morgen weer.",
};
const fout = (e: unknown) => { const t = errText(e); return Object.entries(FOUTEN).find(([k]) => t.includes(k))?.[1] ?? t; };

export default function SamenSpelenOuder() {
  const { family, member } = useSession();
  const taal = homeLang(member, family);
  const gratis = family?.soort === "speelvriend";
  const [kinderen, setKinderen] = useState<Kind[] | null>(null);
  const [err, setErr] = useState("");
  const laad = useCallback(async () => {
    if (!family) return;
    const { data, error } = await supabase.rpc("samen_ouder_overzicht", { p_family: family.id });
    if (error) return setErr(fout(error));
    setKinderen((data as Kind[]) ?? []);
  }, [family]);
  useEffect(() => { laad(); }, [laad]);

  return <>
    <TopBar />
    <div className="wrap samen-ouder">
      <h1>🌍 Samen spelen</h1>
      <p>Je kinderen kunnen online spelletjes spelen tegen elkaar en tegen vriendjes, ook als die in een ander land wonen.
        Spellen: {Object.values(SAMEN_INFO).map((s) => s.naam).join(", ")}.</p>
      <details className="card">
        <summary><strong>🔒 Zo houden we het veilig</strong></summary>
        <ul>
          <li>Een vriendje komt er alleen bij als <b>beide ouders</b> het goedkeuren. Jij geeft de code van je kind aan de andere ouder (of andersom).</li>
          <li>Andere kinderen zien nooit de echte naam of foto, alleen een <b>speelnaam</b> van vaste woorden, zoals "Dappere Vos 17".</li>
          <li>Je kunt een vriendje een eigen naam geven ("Sam van voetbal"). Die zien alleen jullie.</li>
          <li><b>Geen chat en geen privéberichten</b>: kinderen kunnen elkaar alleen uitnodigen, zetten doen en na afloop één vast plaatje sturen (👍 🎉 👏 😄 🤝 😮). Zelf iets typen kan niet.</li>
          <li>Het klassement per land staat <b>standaard uit</b>. Zet je het aan, dan staat alleen de speelnaam en het aantal punten erin.</li>
          <li>Online spelen telt mee als speeltijd voor spelletjes. Tegen de Uil spelen kan altijd, ook zonder internet.</li>
        </ul>
      </details>
      {err && <div className="error">{err}</div>}
      {kinderen === null ? <p className="muted">Even laden…</p> : kinderen.length === 0 ? <p>Voeg eerst een kind toe. <Link to="/kind-toevoegen">Kind toevoegen</Link></p> :
        kinderen.map((k) => <KindKaart key={k.member_id} k={k} taal={taal} gratis={gratis} onVeranderd={laad} />)}
      {gratis && <div className="card">
        <strong>💛 Gratis speelvriendje</strong>
        <p style={{ margin: ".25rem 0 0" }}>Jullie zijn uitgenodigd door een gezin met een abonnement. Daarom kunnen jullie kinderen gratis samen spelen
          met kinderen van gezinnen met een abonnement. Wil je alles van Nestmundo (leren, verhalen, klusjes, het klassement van het land)?
          Kijk op <a href="https://www.nestmundo.com" target="_blank" rel="noopener">nestmundo.com</a>.</p>
      </div>}
    </div>
  </>;
}

function KindKaart({ k, taal, gratis, onVeranderd }: { k: Kind; taal: string; gratis: boolean; onVeranderd: () => void }) {
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [labelOk, setLabelOk] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [gespeeld, setGespeeld] = useState<Gespeeld[] | null>(null);
  const wacht = k.vriendjes.filter((v) => v.status === "wacht_op_jou");
  const vriendjes = k.vriendjes.filter((v) => v.status === "vriendjes");
  const gevraagd = k.vriendjes.filter((v) => v.status === "wacht_op_ander");

  async function rpc(fn: string, args: Record<string, unknown>, ok?: string) {
    setErr(""); setMsg("");
    const { data, error } = await supabase.rpc(fn, args);
    if (error) { setErr(fout(error)); return null; }
    if (ok) setMsg(ok);
    onVeranderd();
    return data ?? true;
  }

  async function vragen() {
    const r = await rpc("samen_vriend_vragen", { p_member: k.member_id, p_code: code, p_label: label || null });
    if (!r) return;
    setCode(""); setLabel("");
    setMsg(r === "vriendjes" ? "Gelukt! Ze zijn nu vriendjes en kunnen samen spelen." :
      r === "al_vriendjes" ? "Ze waren al vriendjes." :
      r === "wacht" ? "Je had dit al gevraagd. De andere ouder moet nog goedkeuren." :
      "Verstuurd! Zodra de andere ouder goedkeurt, kunnen ze samen spelen.");
  }

  async function deel() {
    const tekst = `Zullen onze kinderen samen spelen in Nestmundo? Ga naar Samen spelen, kies "Vriendje toevoegen" en vul deze code in: ${k.vriendcode}`;
    if (navigator.share) { try { await navigator.share({ text: tekst }); return; } catch { /* geannuleerd */ } }
    window.open(`https://wa.me/?text=${encodeURIComponent(tekst)}`, "_blank", "noopener");
  }

  async function label_(v: Vriend) {
    const nieuw = prompt("Hoe noemen jullie dit vriendje? (alleen jullie zien dit)", v.label ?? "");
    if (nieuw === null) return;
    rpc("samen_vriend_label", { p_id: v.id, p_label: nieuw });
  }

  // Link voor een vriendje zonder Nestmundo: die ouders maken een gratis account dat alleen Samen spelen kan.
  async function nodigUit() {
    const token = await rpc("speelvriend_link_maken", { p_member: k.member_id });
    if (typeof token !== "string") return;
    setMsg("");
    const link = `${location.origin}/speelvriend/${token}`;
    const tekst = `Zullen onze kinderen samen spelletjes spelen in Nestmundo? Voor jullie is het gratis. Met deze link maak je een account voor je kind: ${link}`;
    if (navigator.share) { try { await navigator.share({ text: tekst }); return; } catch { /* geannuleerd */ } }
    window.open(`https://wa.me/?text=${encodeURIComponent(tekst)}`, "_blank", "noopener");
  }

  const naamVan = (v: Vriend) => v.label || bijnaamTekst(v, taal);

  return <div className="card samen-kind">
    <h2>{k.avatar} {k.display_name}</h2>
    <p className="muted">Speelnaam: <b>{bijnaamIcoon(k)} {bijnaamTekst(k, taal)}</b>. {k.display_name} kan die zelf kiezen bij Samen spelen.</p>

    <label className="samen-schakel">
      <input type="checkbox" checked={k.online} onChange={(e) => rpc("samen_instellen", { p_member: k.member_id, p_online: e.target.checked, p_openbaar: null, p_land: null },
        e.target.checked ? "Samen spelen staat aan." : "Samen spelen staat uit. Lopende spellen zijn gestopt.")} />
      <span><b>Samen spelen aan</b><small>Uit = niet online spelen, ook niet met broertjes, zusjes of vriendjes.</small></span>
    </label>

    {wacht.map((v) => (
      <div key={v.id} className="samen-verzoek">
        <p><b>{v.gezin}</b> wil dat hun kind ({bijnaamIcoon(v)} {bijnaamTekst(v, taal)}) met {k.display_name} kan spelen.</p>
        <input placeholder="Hoe noemen jullie dit vriendje? (optioneel)" maxLength={40} value={labelOk} onChange={(e) => setLabelOk(e.target.value)} />
        <div className="row">
          <button onClick={() => rpc("samen_vriend_antwoord", { p_id: v.id, p_ja: true, p_label: labelOk || null }, "Goedgekeurd! Ze kunnen nu samen spelen.").then(() => setLabelOk(""))}>✅ Goedkeuren</button>
          <button className="secondary" onClick={() => rpc("samen_vriend_antwoord", { p_id: v.id, p_ja: false }, "Niet goedgekeurd.")}>Nee</button>
        </div>
      </div>
    ))}

    <h3>Vriendjes</h3>
    {vriendjes.length === 0 && <p className="muted">Nog geen vriendjes. Broertjes en zusjes kunnen al wel samen spelen.</p>}
    <ul className="samen-vrienden">
      {vriendjes.map((v) => (
        <li key={v.id}>
          <span className="samen-icoon">{bijnaamIcoon(v)}</span>
          <span className="samen-naam"><b>{naamVan(v)}</b><small>{v.label ? `${bijnaamTekst(v, taal)} · ` : ""}{v.gezin}</small></span>
          <button className="link" onClick={() => label_(v)}>Naam</button>
          <button className="link" onClick={() => rpc("samen_vriend_weg", { p_id: v.id }, "Weggehaald.")}>Weghalen</button>
        </li>
      ))}
      {gevraagd.map((v) => (
        <li key={v.id} className="muted">
          <span className="samen-icoon">⏳</span>
          <span className="samen-naam"><b>{naamVan(v)}</b><small>Wacht op goedkeuring van {v.gezin}</small></span>
          <button className="link" onClick={() => rpc("samen_vriend_weg", { p_id: v.id }, "Verzoek ingetrokken.")}>Intrekken</button>
        </li>
      ))}
    </ul>

    <h3>Vriendje toevoegen</h3>
    <p className="muted">Vraag de ouder van het vriendje om de code van hun kind (staat in hun app bij Samen spelen) en vul hem hier in.</p>
    <input placeholder="Code van het vriendje, bijv. K7P2QX" value={code} maxLength={8} autoCapitalize="characters"
      onChange={(e) => setCode(e.target.value.toUpperCase())} />
    <input placeholder="Naam voor jullie zelf, bijv. Sam van school (optioneel)" value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} />
    <button onClick={vragen} disabled={code.replace(/[^A-Z0-9]/g, "").length !== 6}>Vriendje toevoegen</button>

    <h3>Code van {k.display_name}</h3>
    <p>Geef deze code aan de ouder van een vriendje: <b className="samen-code">{k.vriendcode}</b></p>
    <div className="row">
      <button className="secondary" onClick={deel}>📤 Code delen</button>
      <button className="secondary" onClick={() => rpc("samen_code_vernieuwen", { p_member: k.member_id }, "Nieuwe code gemaakt. De oude werkt niet meer (bestaande vriendjes blijven).")}>Nieuwe code</button>
    </div>

    {!gratis && <>
      <h3>Vriendje zonder Nestmundo?</h3>
      <p className="muted">Stuur de ouders een uitnodiging. Zij maken een gratis account waarmee hun kind alleen samen kan spelen met {k.display_name}
        (en andere kinderen van gezinnen met een abonnement). De link werkt één keer, 30 dagen lang.</p>
      <button className="secondary" onClick={nodigUit}>💌 Vriendje gratis uitnodigen</button>
    </>}

    <h3>Klassement van het land</h3>
    {gratis ? <p className="muted">Het klassement van het land is er voor gezinnen met een abonnement. Het klassement met vriendjes kan wel.</p> : <>
    <label className="samen-schakel">
      <input type="checkbox" checked={k.openbaar} onChange={(e) => rpc("samen_instellen", { p_member: k.member_id, p_online: null, p_openbaar: e.target.checked, p_land: k.land ?? "NL" })} />
      <span><b>Meedoen in het klassement</b><small>Met kinderen van dezelfde leeftijd in het land. Alleen de speelnaam en punten zijn te zien.</small></span>
    </label>
    {k.openbaar && <select value={k.land ?? "NL"} onChange={(e) => rpc("samen_instellen", { p_member: k.member_id, p_online: null, p_openbaar: null, p_land: e.target.value })}>
      {LANDEN.map((l) => <option key={l.code} value={l.code}>{l.vlag} {l.naam}</option>)}
    </select>}
    </>}

    <details onToggle={(e) => { if ((e.target as HTMLDetailsElement).open && !gespeeld) supabase.rpc("samen_ouder_partijen", { p_member: k.member_id }).then(({ data }) => setGespeeld((data as Gespeeld[]) ?? [])); }}>
      <summary>Met wie speelde {k.display_name} de laatste tijd?</summary>
      {gespeeld === null ? <p className="muted">Even laden…</p> : gespeeld.length === 0 ? <p className="muted">Nog niets gespeeld.</p> :
        <ul>{gespeeld.map((g, i) => <li key={i}>{SAMEN_INFO[g.spel]?.naam} met {g.tegen_naam || bijnaamTekst({ bijnaam_a: g.tegen_a, bijnaam_b: g.tegen_b, nummer: g.tegen_nummer }, taal)}
          {g.uitslag ? ` (${g.uitslag})` : ""} · {new Date(g.updated_at).toLocaleDateString("nl-NL")}</li>)}</ul>}
    </details>
    {err && <div className="error">{err}</div>}
    {msg && <div className="ok">{msg}</div>}
  </div>;
}

// Melding op het ouderscherm als er een vriendjesverzoek wacht.
export function SamenVerzoekMelding() {
  const { family } = useSession();
  const [aantal, setAantal] = useState(0);
  useEffect(() => {
    if (!family) return;
    supabase.rpc("samen_verzoeken").then(({ data }) => setAantal(typeof data === "number" ? data : 0));
  }, [family]);
  if (!aantal) return null;
  return <Link to="/samenspelen" className="card" style={{ display: "block", textDecoration: "none", color: "inherit", borderColor: "var(--terra)", background: "var(--terrabg)" }}>
    <strong>🌍 {aantal === 1 ? "Een ander gezin wil" : `${aantal} gezinnen willen`} samen spelen met jullie kind</strong>
    <p style={{ margin: ".25rem 0 0" }}>Bekijk het verzoek en keur het goed of niet →</p>
  </Link>;
}
