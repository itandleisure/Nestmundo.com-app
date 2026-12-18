// Samen spelen voor ouders (mobile first): vriendjes toevoegen en goedkeuren, speelnaam, klassement aan of uit.
// Een vriendje komt er alleen bij als beide ouders het willen: jij vult de code van het andere kind in,
// de andere ouder keurt goed (of andersom).
import { webOrigin } from "../../lib/webadres";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TopBar from "../../components/TopBar";
import BijnaamKiezer from "../kind/games/samen/BijnaamKiezer";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { bijnaamIcoon, bijnaamTekst, LANDEN, SAMEN_INFO, type Bijnaam, type SamenSpelId } from "../../lib/samen";
import { homeLang } from "../../lib/lang";
import { ui, uiv, datumTaal } from "../../lib/taalpakket";

interface Vriend extends Bijnaam { id: string; label: string | null; gezin: string; status: "vriendjes" | "wacht_op_ander" | "wacht_op_jou" }
interface Kind extends Bijnaam {
  member_id: string; display_name: string; avatar: string; age_band: string | null;
  vriendcode: string; online: boolean; openbaar: boolean; land: string | null; gekozen?: boolean; vriendjes: Vriend[];
}
interface Gespeeld { spel: SamenSpelId; status: string; updated_at: string; uitslag: string | null; tegen_naam: string; tegen_a: string; tegen_b: string; tegen_nummer: number }

const FOUTEN: Record<string, string> = {
  code_onbekend: ui("ui.ouder.samenspelenouder.deze_code_kennen_we_niet"),
  eigen_gezin: ui("ui.ouder.samenspelenouder.dit_is_een_kind_uit"),
  te_vaak: ui("ui.ouder.samenspelenouder.je_hebt_vandaag_te_vaak"),
  te_veel_open: ui("ui.ouder.samenspelenouder.er_staan_al_veel_verzoeken"),
  alleen_abonnement: ui("ui.ouder.samenspelenouder.dit_kan_alleen_met_een"),
  te_veel_links: ui("ui.ouder.samenspelenouder.je_hebt_vandaag_al_veel"),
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
      <p><Link to="/">{ui("ui.ouder.samenspelenouder.terug")}</Link></p>
      <h1>{ui("ui.ouder.samenspelenouder.samen_spelen")}</h1>
      <p>{uiv("ui.ouder.samenspelenouder.je_kinderen_kunnen_online_spelletjes", { a: Object.values(SAMEN_INFO).map((s) => s.naam).join(", ") })}</p>
      <details className="card">
        <summary><strong>{ui("ui.ouder.samenspelenouder.zo_houden_we_het_veilig")}</strong></summary>
        <ul>
          <li>{ui("ui.ouder.samenspelenouder.een_vriendje_komt_er_alleen")}{" "}<b>{ui("ui.ouder.samenspelenouder.beide_ouders")}</b>{" "}{ui("ui.ouder.samenspelenouder.het_goedkeuren_jij_geeft_de")}</li>
          <li>{ui("ui.ouder.samenspelenouder.andere_kinderen_zien_nooit_de")}{" "}<b>{ui("ui.ouder.samenspelenouder.speelnaam")}</b>{" "}{ui("ui.ouder.samenspelenouder.van_vaste_woorden_zoals_dappere")}</li>
          <li>{ui("ui.ouder.samenspelenouder.je_kunt_een_vriendje_een")}</li>
          <li><b>{ui("ui.ouder.samenspelenouder.geen_chat_en_geen_priveberichten")}</b>{ui("ui.ouder.samenspelenouder.kinderen_kunnen_elkaar_alleen_uitnodigen")}</li>
          <li>{ui("ui.ouder.samenspelenouder.het_klassement_per_land_staat")}{" "}<b>{ui("ui.ouder.samenspelenouder.standaard_uit")}</b>{ui("ui.ouder.samenspelenouder.zet_je_het_aan_dan")}</li>
          <li>{ui("ui.ouder.samenspelenouder.online_spelen_telt_mee_als")}</li>
        </ul>
      </details>
      {err && <div className="error">{err}</div>}
      {kinderen === null ? <p className="muted">{ui("ui.ouder.samenspelenouder.even_laden")}</p> : kinderen.length === 0 ? <p>{ui("ui.ouder.samenspelenouder.voeg_eerst_een_kind_toe")}{" "}<Link to="/kind-toevoegen">{ui("ui.ouder.samenspelenouder.kind_toevoegen")}</Link></p> :
        kinderen.map((k) => <KindKaart key={k.member_id} k={k} taal={taal} gratis={gratis} onVeranderd={laad} />)}
      {gratis && <div className="card">
        <strong>{ui("ui.ouder.samenspelenouder.gratis_speelvriendje")}</strong>
        <p style={{ margin: ".25rem 0 0" }}>{ui("ui.ouder.samenspelenouder.met_jullie_gratis_account_kunnen")}{" "}<a href="https://www.nestmundo.com" target="_blank" rel="noopener">nestmundo.com</a>.</p>
      </div>}
    </div>
  </>;
}

function KindKaart({ k, taal, gratis, onVeranderd }: { k: Kind; taal: string; gratis: boolean; onVeranderd: () => void }) {
  const [naamKiezen, setNaamKiezen] = useState(false);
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
    setMsg(r === "vriendjes" ? ui("ui.ouder.samenspelenouder.gelukt_ze_zijn_nu_vriendjes") :
      r === "al_vriendjes" ? ui("ui.ouder.samenspelenouder.ze_waren_al_vriendjes") :
      r === "wacht" ? ui("ui.ouder.samenspelenouder.je_had_dit_al_gevraagd") :
      ui("ui.ouder.samenspelenouder.verstuurd_zodra_de_andere_ouder"));
  }

  async function deel() {
    const tekst = uiv("ui.ouder.samenspelenouder.zullen_onze_kinderen_samen_spelen", { vriendcode: k.vriendcode });
    if (navigator.share) { try { await navigator.share({ text: tekst }); return; } catch { /* geannuleerd */ } }
    window.open(`https://wa.me/?text=${encodeURIComponent(tekst)}`, "_blank", "noopener");
  }

  async function label_(v: Vriend) {
    const nieuw = prompt(ui("ui.ouder.samenspelenouder.hoe_noemen_jullie_dit_vriendje"), v.label ?? "");
    if (nieuw === null) return;
    rpc("samen_vriend_label", { p_id: v.id, p_label: nieuw });
  }

  // Link voor een vriendje zonder Nestmundo: die ouders maken een gratis account dat alleen Samen spelen kan.
  async function nodigUit() {
    const token = await rpc("speelvriend_link_maken", { p_member: k.member_id });
    if (typeof token !== "string") return;
    setMsg("");
    const link = `${webOrigin}/speelvriend/${token}`;
    const tekst = uiv("ui.ouder.samenspelenouder.zullen_onze_kinderen_samen_spelletjes", { link });
    if (navigator.share) { try { await navigator.share({ text: tekst }); return; } catch { /* geannuleerd */ } }
    window.open(`https://wa.me/?text=${encodeURIComponent(tekst)}`, "_blank", "noopener");
  }

  const naamVan = (v: Vriend) => v.label || bijnaamTekst(v, taal);

  return <div className="card samen-kind">
    <h2>{k.avatar} {k.display_name}</h2>
    <p className="muted">{ui("ui.ouder.samenspelenouder.speelnaam_2")}{" "}<b>{bijnaamIcoon(k)} {bijnaamTekst(k, taal)}</b>{uiv("ui.ouder.samenspelenouder.display_name_kan_die_zelf", { display_name: k.display_name })}{" "}
      <button className="link" onClick={() => setNaamKiezen(!naamKiezen)}>{ui("ui.ouder.samenspelenouder.speelnaam_veranderen")}</button></p>
    {naamKiezen && <BijnaamKiezer huidig={k} taal={taal} knop={ui("ui.comp.profieledit.opslaan")} onKies={async (a, b) => {
      if (await rpc("samen_bijnaam", { p_member: k.member_id, p_a: a, p_b: b }, ui("ui.ouder.samenspelenouder.speelnaam_opgeslagen"))) setNaamKiezen(false);
    }} />}

    <label className="samen-schakel">
      <input type="checkbox" checked={k.online} onChange={(e) => rpc("samen_instellen", { p_member: k.member_id, p_online: e.target.checked, p_openbaar: null, p_land: null },
        e.target.checked ? ui("ui.ouder.samenspelenouder.staat_aan") : ui("ui.ouder.samenspelenouder.staat_uit"))} />
      <span><b>{ui("ui.ouder.samenspelenouder.samen_spelen_aan")}</b><small>{ui("ui.ouder.samenspelenouder.uit_niet_online_spelen_ook")}</small></span>
    </label>

    {wacht.map((v) => (
      <div key={v.id} className="samen-verzoek">
        <p><b>{v.gezin}</b>{" "}{uiv("ui.ouder.samenspelenouder.wil_dat_hun_kind_a", { a: bijnaamIcoon(v), b: bijnaamTekst(v, taal), display_name: k.display_name })}</p>
        <input placeholder={ui("ui.ouder.samenspelenouder.hoe_noemen_jullie_dit_vriendje_2")} maxLength={40} value={labelOk} onChange={(e) => setLabelOk(e.target.value)} />
        <div className="row">
          <button onClick={() => rpc("samen_vriend_antwoord", { p_id: v.id, p_ja: true, p_label: labelOk || null }, "Goedgekeurd! Ze kunnen nu samen spelen.").then(() => setLabelOk(""))}>{ui("ui.ouder.samenspelenouder.goedkeuren")}</button>
          <button className="secondary" onClick={() => rpc("samen_vriend_antwoord", { p_id: v.id, p_ja: false }, ui("ui.ouder.samenspelenouder.niet_goedgekeurd"))}>{ui("ui.ouder.samenspelenouder.nee")}</button>
        </div>
      </div>
    ))}

    <h3>{ui("ui.ouder.samenspelenouder.vriendjes")}</h3>
    {vriendjes.length === 0 && <p className="muted">{ui("ui.ouder.samenspelenouder.nog_geen_vriendjes_broertjes_en")}</p>}
    <ul className="samen-vrienden">
      {vriendjes.map((v) => (
        <li key={v.id}>
          <span className="samen-icoon">{bijnaamIcoon(v)}</span>
          <span className="samen-naam"><b>{naamVan(v)}</b><small>{v.label ? `${bijnaamTekst(v, taal)} · ` : ""}{v.gezin}</small></span>
          <button className="link" onClick={() => label_(v)}>{ui("ui.ouder.samenspelenouder.naam")}</button>
          <button className="link" onClick={() => rpc("samen_vriend_weg", { p_id: v.id }, "Weggehaald.")}>{ui("ui.ouder.samenspelenouder.weghalen")}</button>
        </li>
      ))}
      {gevraagd.map((v) => (
        <li key={v.id} className="muted">
          <span className="samen-icoon">⏳</span>
          <span className="samen-naam"><b>{naamVan(v)}</b><small>{uiv("ui.ouder.samenspelenouder.wacht_op_goedkeuring_van_gezin", { gezin: v.gezin })}</small></span>
          <button className="link" onClick={() => rpc("samen_vriend_weg", { p_id: v.id }, "Verzoek ingetrokken.")}>{ui("ui.ouder.samenspelenouder.intrekken")}</button>
        </li>
      ))}
    </ul>

    <h3>{ui("ui.ouder.samenspelenouder.vriendje_toevoegen")}</h3>
    <p className="muted">{ui("ui.ouder.samenspelenouder.vraag_de_ouder_van_het")}</p>
    <input placeholder={ui("ui.ouder.samenspelenouder.code_van_het_vriendje_bijv")} value={code} maxLength={8} autoCapitalize="characters"
      onChange={(e) => setCode(e.target.value.toUpperCase())} />
    <input placeholder={ui("ui.ouder.samenspelenouder.naam_voor_jullie_zelf_bijv")} value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} />
    <button onClick={vragen} disabled={code.replace(/[^A-Z0-9]/g, "").length !== 6}>{ui("ui.ouder.samenspelenouder.vriendje_toevoegen")}</button>

    <h3>{uiv("ui.ouder.samenspelenouder.code_van_display_name", { display_name: k.display_name })}</h3>
    <p>{ui("ui.ouder.samenspelenouder.geef_deze_code_aan_de")}{" "}<b className="samen-code">{k.vriendcode}</b></p>
    <div className="row">
      <button className="secondary" onClick={deel}>{ui("ui.ouder.samenspelenouder.code_delen")}</button>
      <button className="secondary" onClick={() => rpc("samen_code_vernieuwen", { p_member: k.member_id }, ui("ui.ouder.samenspelenouder.nieuwe_code_gemaakt"))}>{ui("ui.ouder.samenspelenouder.nieuwe_code")}</button>
    </div>

    <>
      <h3>{ui("ui.ouder.samenspelenouder.vriendje_zonder_nestmundo")}</h3>
      <p className="muted">{uiv("ui.ouder.samenspelenouder.stuur_de_ouders_een_uitnodiging", { display_name: k.display_name, b: gratis ? ui("ui.ouder.samenspelenouder.gratis_3_potjes") : "" })}</p>
      <button className="secondary" onClick={nodigUit}>{ui("ui.ouder.samenspelenouder.vriendje_gratis_uitnodigen")}</button>
    </>

    <h3>{ui("ui.ouder.samenspelenouder.klassement_van_het_land")}</h3>
    {gratis ? <p className="muted">{ui("ui.ouder.samenspelenouder.het_klassement_van_het_land")}</p> : <>
    <label className="samen-schakel">
      <input type="checkbox" checked={k.openbaar} onChange={(e) => rpc("samen_instellen", { p_member: k.member_id, p_online: null, p_openbaar: e.target.checked, p_land: k.land ?? "NL" })} />
      <span><b>{ui("ui.ouder.samenspelenouder.meedoen_in_het_klassement")}</b><small>{ui("ui.ouder.samenspelenouder.met_kinderen_van_dezelfde_leeftijd")}</small></span>
    </label>
    {k.openbaar && <select value={k.land ?? "NL"} onChange={(e) => rpc("samen_instellen", { p_member: k.member_id, p_online: null, p_openbaar: null, p_land: e.target.value })}>
      {LANDEN.map((l) => <option key={l.code} value={l.code}>{l.vlag} {l.naam}</option>)}
    </select>}
    </>}

    <details onToggle={(e) => { if ((e.target as HTMLDetailsElement).open && !gespeeld) supabase.rpc("samen_ouder_partijen", { p_member: k.member_id }).then(({ data }) => setGespeeld((data as Gespeeld[]) ?? [])); }}>
      <summary>{uiv("ui.ouder.samenspelenouder.met_wie_speelde_display_name", { display_name: k.display_name })}</summary>
      {gespeeld === null ? <p className="muted">{ui("ui.ouder.samenspelenouder.even_laden")}</p> : gespeeld.length === 0 ? <p className="muted">{ui("ui.ouder.samenspelenouder.nog_niets_gespeeld")}</p> :
        <ul>{gespeeld.map((g, i) => <li key={i}>{uiv("ui.ouder.samenspelenouder.naam_met_bc_d", { naam: SAMEN_INFO[g.spel]?.naam, b: g.tegen_naam || bijnaamTekst({ bijnaam_a: g.tegen_a, bijnaam_b: g.tegen_b, nummer: g.tegen_nummer }, taal), c: g.uitslag ? ` (${g.uitslag})` : "", d: new Date(g.updated_at).toLocaleDateString(datumTaal()) })}</li>)}</ul>}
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
    <strong>{uiv("ui.ouder.samenspelenouder.a_samen_spelen_met_jullie", { a: aantal === 1 ? ui("ui.ouder.samenspelenouder.een_ander_gezin_wil") : uiv("ui.ouder.samenspelenouder.n_gezinnen_willen", { n: aantal }) })}</strong>
    <p style={{ margin: ".25rem 0 0" }}>{ui("ui.ouder.samenspelenouder.bekijk_het_verzoek_en_keur")}</p>
  </Link>;
}
