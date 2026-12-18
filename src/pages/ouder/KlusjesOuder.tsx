import "../kind/klusjes/klusjes.css";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { DOEL_PICTOS, KLUS_PICTOS, KlusPicto } from "../../huisstijl/KlusPicto";
import {
  DAG_LANG, DAGEN, euro, haalSpaarpot, POT_NAAM, VORMEN, type Band, type Vorm, type Klus, type Pot, type Spaarpot,
} from "../../lib/klusjes";
import { ui, uiv, datumTaal, huidigeLeesTaal } from "../../lib/taalpakket";
import Figuurtje from "../../huisstijl/Figuurtje";

interface Kind { id: string; display_name: string; avatar: string; age_band: Band | null }
interface Melding {
  id: string; klus_id: string; member_id: string; dag: string; status: string; created_at: string;
  bedrag_cent: number; minuten: number; stickers?: number; bericht: string | null; beoordeeld_at: string | null;
  klusjes: { titel: string; picto: string; bedrag_cent: number; minuten: number; stickers?: number } | null;
}

const GELD = [0, 10, 20, 50, 100, 200];
const MINUTEN = [0, 5, 10, 15];
const STICKERS = [0, 1, 2, 3];
const COMPLIMENTEN = [ui("ui.ouder.klusjesouder.goed_gedaan"), ui("ui.ouder.klusjesouder.super_dankjewel"), ui("ui.ouder.klusjesouder.wat_een_hulp_ben_jij")];
const OPNIEUW = [ui("ui.ouder.klusjesouder.nog_niet_helemaal_af"), ui("ui.ouder.klusjesouder.kijk_nog_even_goed"), ui("ui.ouder.klusjesouder.samen_nog_een_keer")];
const LEEFTIJD_TIP: Record<string, string> = {
  "3-5": ui("ui.ouder.klusjesouder.ziet_muntjes_en_plaatjes_geen"),
  "6-7": ui("ui.ouder.klusjesouder.ziet_hele_euro_s_en"),
  "8-9": ui("ui.ouder.klusjesouder.ziet_euro_s_met_centen"),
  "10-12": ui("ui.ouder.klusjesouder.heeft_drie_potjes_uitgeven_sparen"),
};

const naarCent = (s: string) => Math.round(parseFloat(s.replace(",", ".").replace(/[^0-9.]/g, "")) * 100) || 0;
const beloning = (cent: number, min: number, st = 0) => [cent ? euro(cent) : "", min ? uiv("ui.ouder.klusjesouder.min_min_speeltijd", { min }) : "",
  st ? `${st} ${st === 1 ? "sticker" : "stickers"} ⭐` : ""].filter(Boolean).join(" · ") || ui("ui.ouder.klusjesouder.geen_beloning");

// Voor ouders (mobile first): klusjes goedkeuren, klusjes maken en zakgeld per kind.
export default function KlusjesOuder() {
  const { family } = useSession();
  const [params, setParams] = useSearchParams();
  const tab = (["bekijken", "klusjes", "zakgeld"].includes(params.get("tab") ?? "") ? params.get("tab") : null) as "bekijken" | "klusjes" | "zakgeld" | null;
  const [kinderen, setKinderen] = useState<Kind[]>([]);
  const [klusjes, setKlusjes] = useState<Klus[]>([]);
  const [meldingen, setMeldingen] = useState<Melding[]>([]);
  const [geladen, setGeladen] = useState(false);
  const [vormen, setVormen] = useState<Record<string, Vorm>>({});

  const laad = useCallback(async () => {
    if (!family) return;
    const [{ data: k }, { data: kl }, { data: m }, { data: z }] = await Promise.all([
      supabase.from("family_members").select("id, display_name, avatar, age_band").eq("family_id", family.id).eq("role", "child").order("created_at"),
      supabase.from("klusjes").select("*").eq("family_id", family.id).order("created_at"),
      supabase.from("klus_meldingen").select("*, klusjes(titel, picto, bedrag_cent, minuten, stickers)").eq("family_id", family.id)
        .order("created_at", { ascending: false }).limit(40),
      supabase.from("zakgeld").select("member_id, vorm").eq("family_id", family.id),
    ]);
    setVormen(Object.fromEntries(((z as { member_id: string; vorm: Vorm }[]) ?? []).map((x) => [x.member_id, x.vorm])));
    setKinderen((k as Kind[]) ?? []);
    setKlusjes((kl as Klus[]) ?? []);
    setMeldingen((m as Melding[]) ?? []);
    setGeladen(true);
  }, [family]);
  useEffect(() => { laad(); }, [laad]);

  const wacht = meldingen.filter((m) => m.status === "wacht");
  const huidig = tab ?? (wacht.length ? "bekijken" : klusjes.length ? "zakgeld" : "klusjes");
  const kies = (t: string) => setParams({ tab: t }, { replace: true });
  const kind = (id: string) => kinderen.find((k) => k.id === id);

  return (
    <>
      <TopBar />
      <div className="wrap">
        <p><Link to="/">{ui("ui.ouder.klusjesouder.terug")}</Link></p>
        <h1>{ui("ui.ouder.klusjesouder.klusjes_en_zakgeld")}</h1>
        <div className="ko-tabs" role="tablist">
          <button role="tab" aria-selected={huidig === "bekijken"} className={`chip${huidig === "bekijken" ? " on" : ""}`} onClick={() => kies("bekijken")}>{ui("ui.ouder.klusjesouder.bekijken")}{wacht.length > 0 && <span className="tile-bolletje" style={{ position: "static" }}>{wacht.length}</span>}</button>
          <button role="tab" aria-selected={huidig === "klusjes"} className={`chip${huidig === "klusjes" ? " on" : ""}`} onClick={() => kies("klusjes")}>{ui("ui.ouder.klusjesouder.klusjes")}</button>
          <button role="tab" aria-selected={huidig === "zakgeld"} className={`chip${huidig === "zakgeld" ? " on" : ""}`} onClick={() => kies("zakgeld")}>{ui("ui.ouder.klusjesouder.zakgeld")}</button>
        </div>
        {geladen && !kinderen.length && <div className="card"><p>{ui("ui.ouder.klusjesouder.voeg_eerst_een_kind_toe")}</p><Link className="btn" to="/kind-toevoegen">{ui("ui.ouder.klusjesouder.kind_toevoegen")}</Link></div>}
        {huidig === "bekijken" && <Bekijken wacht={wacht} klaar={meldingen.filter((m) => m.status !== "wacht").slice(0, 15)} kind={kind} opnieuw={laad} tijd={(id) => vormen[id] === "speeltijd"} />}
        {huidig === "klusjes" && kinderen.length > 0 && <KlusjesLijst klusjes={klusjes} kinderen={kinderen} opnieuw={laad} />}
        {huidig === "zakgeld" && kinderen.map((k) => <ZakgeldKind key={k.id} kind={k} />)}
        {huidig === "zakgeld" && kinderen.length > 0 && <p className="muted">{ui("ui.ouder.klusjesouder.per_kind_kies_je_zelf")}</p>}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Bekijken
function Bekijken({ wacht, klaar, kind, opnieuw, tijd }: { wacht: Melding[]; klaar: Melding[]; kind: (id: string) => Kind | undefined; opnieuw: () => void; tijd: (id: string) => boolean }) {
  return <>
    {!wacht.length && <p className="muted">{ui("ui.ouder.klusjesouder.er_wacht_niets_op_je")}</p>}
    {wacht.map((m) => <Beoordeel key={m.id} m={m} kind={kind(m.member_id)} klaar={opnieuw} alleenTijd={tijd(m.member_id)} />)}
    {klaar.length > 0 && <>
      <h2 style={{ marginTop: "1.5rem" }}>{ui("ui.ouder.klusjesouder.eerder_bekeken")}</h2>
      {klaar.map((m) => <div key={m.id} className="card ko-melding">
        <KlusPicto naam={m.klusjes?.picto ?? "ster"} size={44} />
        <div>
          <strong>{kind(m.member_id)?.avatar} {kind(m.member_id)?.display_name}: {m.klusjes?.titel ?? ui("ui.ouder.klusjesouder.klusje")}</strong>
          <div className="muted">{m.status === "goed" ? `✅ ${beloning(m.bedrag_cent, m.minuten, m.stickers ?? 0)}` : ui("ui.ouder.klusjesouder.nog_een_keer_gevraagd")}
            {m.bericht ? ` · “${m.bericht}”` : ""} · {new Date(m.dag).toLocaleDateString(datumTaal(), { weekday: "short", day: "numeric", month: "short" })}</div>
        </div>
      </div>)}
    </>}
  </>;
}

function Beoordeel({ m, kind, klaar, alleenTijd }: { m: Melding; kind?: Kind; klaar: () => void; alleenTijd: boolean }) {
  const [bericht, setBericht] = useState(COMPLIMENTEN[0]);
  const [aanpassen, setAanpassen] = useState(false);
  const [cent, setCent] = useState(m.klusjes?.bedrag_cent ?? 0);
  const [min, setMin] = useState(m.klusjes?.minuten ?? 0);
  const [st, setSt] = useState(m.klusjes?.stickers ?? 0);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const wanneer = new Date(m.created_at).toLocaleTimeString(datumTaal(), { hour: "2-digit", minute: "2-digit" });

  async function geef(goed: boolean) {
    setBezig(true); setFout("");
    const { error } = await supabase.rpc("klus_beoordelen", { p_melding_id: m.id, p_goed: goed,
      p_bericht: goed ? bericht : (COMPLIMENTEN.includes(bericht) ? "" : bericht),
      p_bedrag_cent: goed && aanpassen ? cent : null, p_minuten: goed && aanpassen ? min : null,
      p_stickers: goed && aanpassen ? st : null });
    setBezig(false);
    if (error) setFout(errText(error)); else klaar();
  }

  return <div className="card" style={{ borderColor: "var(--terra)" }}>
    <div className="ko-melding">
      <KlusPicto naam={m.klusjes?.picto ?? "ster"} size={64} />
      <div>
        <strong>{kind?.avatar}{"  "}{uiv("ui.ouder.klusjesouder.a_is_klaar_met_b", { a: kind?.display_name ?? ui("ui.ouder.klusjesouder.kind"), b: m.klusjes?.titel ?? ui("ui.ouder.klusjesouder.een_klusje") })}</strong>
        <div className="muted">{uiv("ui.ouder.klusjesouder.om_wanneer_b", { wanneer, b: beloning(alleenTijd ? 0 : aanpassen ? cent : m.klusjes?.bedrag_cent ?? 0, aanpassen ? min : m.klusjes?.minuten ?? 0,
          aanpassen ? st : m.klusjes?.stickers ?? 0) })}{alleenTijd && ui("ui.ouder.klusjesouder.alleen_speeltijd_voor_dit_kind")}</div>
      </div>
    </div>
    <div className="ko-rij" style={{ marginTop: ".6rem" }}>
      {[...COMPLIMENTEN, ...OPNIEUW].map((c) => <button key={c} className={`chip${bericht === c ? " on" : ""}`} onClick={() => setBericht(c)}>{c}</button>)}
    </div>
    <input type="text" maxLength={200} value={bericht} onChange={(e) => setBericht(e.target.value)} aria-label={ui("ui.ouder.klusjesouder.berichtje_voor_je_kind")} />
    {!aanpassen && <button className="link" onClick={() => setAanpassen(true)}>{ui("ui.ouder.klusjesouder.beloning_aanpassen")}</button>}
    {aanpassen && <BeloningKiezen cent={cent} min={min} st={st} zetCent={setCent} zetMin={setMin} zetSt={setSt} />}
    {fout && <div className="error">{fout}</div>}
    <div className="ko-knoppen">
      <button className="terra" disabled={bezig} onClick={() => geef(true)}>{ui("ui.ouder.klusjesouder.goedkeuren")}</button>
      <button className="secondary" disabled={bezig} onClick={() => geef(false)}>{ui("ui.ouder.klusjesouder.nog_een_keer")}</button>
    </div>
  </div>;
}

function BeloningKiezen({ cent, min, st, zetCent, zetMin, zetSt }: { cent: number; min: number; st: number;
  zetCent: (n: number) => void; zetMin: (n: number) => void; zetSt: (n: number) => void }) {
  const [eigen, setEigen] = useState(GELD.includes(cent) ? "" : (cent / 100).toFixed(2).replace(".", ","));
  return <>
    <label>{ui("ui.ouder.klusjesouder.zakgeld_2")}</label>
    <div className="ko-rij">{GELD.map((g) => <button key={g} className={`chip${cent === g && !eigen ? " on" : ""}`} onClick={() => { setEigen(""); zetCent(g); }}>{g ? euro(g) : ui("ui.ouder.klusjesouder.geen")}</button>)}</div>
    <input type="text" inputMode="decimal" placeholder={ui("ui.ouder.klusjesouder.ander_bedrag_bijv_0_75")} value={eigen}
      onChange={(e) => { setEigen(e.target.value); zetCent(Math.min(naarCent(e.target.value), 2000)); }} aria-label={ui("ui.ouder.klusjesouder.ander_bedrag")} />
    <label>{ui("ui.ouder.klusjesouder.extra_speeltijd_die_dag")}</label>
    <div className="ko-rij">{MINUTEN.map((x) => <button key={x} className={`chip${min === x ? " on" : ""}`} onClick={() => zetMin(x)}>{x ? `+${x} min` : ui("ui.ouder.klusjesouder.geen")}</button>)}</div>
    <label>{ui("ui.ouder.klusjesouder.stickers_voor_het_stickerboek")}</label>
    <div className="ko-rij">{STICKERS.map((x) => <button key={x} className={`chip${st === x ? " on" : ""}`} onClick={() => zetSt(x)}>{x ? `${x} ⭐` : ui("ui.ouder.klusjesouder.geen")}</button>)}</div>
    <p className="muted" style={{ marginTop: ".3rem", fontSize: ".85rem" }}>{ui("ui.ouder.klusjesouder.een_sticker_gaat_meteen_in")}</p>
  </>;
}

// ---------------------------------------------------------------- Klusjes maken
function KlusjesLijst({ klusjes, kinderen, opnieuw }: { klusjes: Klus[]; kinderen: Kind[]; opnieuw: () => void }) {
  const [bewerk, setBewerk] = useState<Klus | "nieuw" | null>(klusjes.length ? null : "nieuw");
  const [fout, setFout] = useState("");
  const voorWie = (k: Klus) => !k.member_ids?.length ? ui("ui.ouder.klusjesouder.alle_kinderen")
    : k.member_ids.map((id) => kinderen.find((x) => x.id === id)?.display_name).filter(Boolean).join(", ");
  const wanneer = (k: Klus) => (k.eenmalig ? ui("ui.ouder.klusjesouder.een_keer") : !k.dagen?.length ? ui("ui.ouder.klusjesouder.elke_dag") : k.dagen.map((d) => DAGEN[d - 1]).join(" "));

  async function aanUit(k: Klus) {
    setFout("");
    const { error } = await supabase.rpc("klus_opslaan", { p_family_id: k.family_id, p_id: k.id, p_picto: k.picto, p_titel: k.titel,
      p_eigen_titel: k.eigen_titel, p_member_ids: k.member_ids, p_dagen: k.dagen, p_eenmalig: k.eenmalig,
      p_bedrag_cent: k.bedrag_cent, p_minuten: k.minuten, p_actief: !k.actief, p_stickers: k.stickers ?? 0 });
    if (error) setFout(errText(error)); else opnieuw();
  }

  if (bewerk) return <KlusBewerken klus={bewerk === "nieuw" ? null : bewerk} kinderen={kinderen}
    klaar={() => { setBewerk(null); opnieuw(); }} annuleer={klusjes.length ? () => setBewerk(null) : undefined} />;
  return <>
    <p className="muted">{ui("ui.ouder.klusjesouder.kies_een_plaatje_voor_wie")}</p>
    {fout && <div className="error">{fout}</div>}
    <button className="terra" onClick={() => setBewerk("nieuw")} style={{ marginBottom: "1rem" }}>{ui("ui.ouder.klusjesouder.nieuw_klusje")}</button>
    {klusjes.map((k) => <div key={k.id} className={`card ko-klus${k.actief ? "" : " uit"}`}>
      <KlusPicto naam={k.picto} size={56} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <strong>{k.titel}</strong>
        <div className="muted">{voorWie(k)} · {wanneer(k)}{k.actief ? "" : k.eenmalig ? " · gedaan" : " · gepauzeerd"}</div>
        <div className="muted">{beloning(k.bedrag_cent, k.minuten, k.stickers ?? 0)}</div>
        <div className="row" style={{ marginTop: ".3rem" }}>
          <button className="link" onClick={() => setBewerk(k)}>{ui("ui.ouder.klusjesouder.aanpassen")}</button>
          <button className="link" onClick={() => aanUit(k)}>{k.actief ? ui("ui.ouder.klusjesouder.pauzeren") : ui("ui.ouder.klusjesouder.weer_aanzetten")}</button>
        </div>
      </div>
    </div>)}
  </>;
}

function KlusBewerken({ klus, kinderen, klaar, annuleer }: { klus: Klus | null; kinderen: Kind[]; klaar: () => void; annuleer?: () => void }) {
  const { family } = useSession();
  const [picto, setPicto] = useState(klus?.picto ?? "bed");
  const [titel, setTitel] = useState(klus?.titel ?? KLUS_PICTOS[0].titel);
  const [wie, setWie] = useState<string[]>(klus?.member_ids ?? []);
  const [dagen, setDagen] = useState<number[]>(klus?.dagen ?? []);
  const [eenmalig, setEenmalig] = useState(klus?.eenmalig ?? false);
  const [cent, setCent] = useState(klus?.bedrag_cent ?? 20);
  const [min, setMin] = useState(klus?.minuten ?? 5);
  const [st, setSt] = useState(klus?.stickers ?? 0);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const standaard = (id: string) => KLUS_PICTOS.find((p) => p.id === id)?.titel ?? "";

  function kiesPicto(id: string) {
    // De naam gaat mee met het plaatje, tenzij de ouder hem zelf had veranderd.
    if (!titel.trim() || titel === standaard(picto)) setTitel(id === "ster" ? "" : standaard(id));
    setPicto(id);
  }
  const wissel = <T,>(lijst: T[], x: T) => (lijst.includes(x) ? lijst.filter((y) => y !== x) : [...lijst, x]);

  async function bewaar() {
    if (!family) return;
    if (!titel.trim()) { setFout(ui("ui.ouder.klusjesouder.geef_het_klusje_een_naam")); return; }
    setBezig(true); setFout("");
    const { error } = await supabase.rpc("klus_opslaan", { p_family_id: family.id, p_id: klus?.id ?? null, p_picto: picto,
      p_titel: titel.trim(), p_eigen_titel: titel.trim() !== standaard(picto), p_member_ids: wie.length ? wie : null,
      p_dagen: eenmalig || !dagen.length ? null : [...dagen].sort(), p_eenmalig: eenmalig, p_bedrag_cent: cent, p_minuten: min, p_stickers: st,
      p_actief: klus ? (klus.eenmalig && !eenmalig ? true : klus.actief) : true });
    setBezig(false);
    if (error) setFout(errText(error)); else klaar();
  }
  async function weg() {
    if (!klus || !window.confirm(uiv("ui.ouder.klusjesouder.klus_verwijderen", { titel: klus.titel }))) return;
    const { error } = await supabase.rpc("klus_verwijderen", { p_id: klus.id });
    if (error) setFout(errText(error)); else klaar();
  }

  return <div className="card">
    <h2 style={{ marginTop: 0 }}>{klus ? ui("ui.ouder.klusjesouder.klusje_aanpassen") : ui("ui.ouder.klusjesouder.nieuw_klusje_2")}</h2>
    <label>{ui("ui.ouder.klusjesouder.plaatje")}</label>
    <div className="ko-pictos">{KLUS_PICTOS.map((p) => <button key={p.id} className={picto === p.id ? "on" : ""} onClick={() => kiesPicto(p.id)} aria-label={p.titel} title={p.titel}>
      <KlusPicto naam={p.id} size={52} /></button>)}</div>
    <label>{ui("ui.ouder.klusjesouder.naam")}</label>
    <input type="text" maxLength={60} value={titel} onChange={(e) => setTitel(e.target.value)} placeholder={ui("ui.ouder.klusjesouder.bijv_kamer_opruimen")} />
    <p className="muted" style={{ marginTop: 0, fontSize: ".85rem" }}>{ui("ui.ouder.klusjesouder.kinderen_die_nog_niet_lezen")}</p>
    <label>{ui("ui.ouder.klusjesouder.voor_wie")}</label>
    <div className="ko-rij">
      <button className={`chip${!wie.length ? " on" : ""}`} onClick={() => setWie([])}>{ui("ui.ouder.klusjesouder.alle_kinderen")}</button>
      {kinderen.map((k) => <button key={k.id} className={`chip${wie.includes(k.id) ? " on" : ""}`} onClick={() => setWie(wissel(wie, k.id))}>{k.avatar} {k.display_name}</button>)}
    </div>
    <label>{ui("ui.ouder.klusjesouder.wanneer")}</label>
    <div className="ko-rij">
      <button className={`chip${eenmalig ? " on" : ""}`} onClick={() => setEenmalig(true)}>{ui("ui.ouder.klusjesouder.een_keer")}</button>
      <button className={`chip${!eenmalig && !dagen.length ? " on" : ""}`} onClick={() => { setEenmalig(false); setDagen([]); }}>{ui("ui.ouder.klusjesouder.elke_dag")}</button>
      {DAGEN.map((d, i) => <button key={d} className={`chip${!eenmalig && dagen.includes(i + 1) ? " on" : ""}`}
        onClick={() => { setEenmalig(false); setDagen(wissel(dagen, i + 1)); }} aria-label={DAG_LANG[i]}>{d}</button>)}
    </div>
    <BeloningKiezen cent={cent} min={min} st={st} zetCent={setCent} zetMin={setMin} zetSt={setSt} />
    {fout && <div className="error">{fout}</div>}
    <div className="row" style={{ marginTop: ".8rem" }}>
      <button className="terra" disabled={bezig} onClick={bewaar}>{ui("ui.ouder.klusjesouder.bewaar")}</button>
      {annuleer && <button className="secondary" onClick={annuleer}>{ui("ui.ouder.klusjesouder.annuleer")}</button>}
      {klus && <button className="secondary" style={{ color: "var(--rood)", borderColor: "var(--rood)" }} onClick={weg}>{ui("ui.ouder.klusjesouder.verwijderen")}</button>}
    </div>
  </div>;
}

// ---------------------------------------------------------------- Zakgeld per kind
function ZakgeldKind({ kind }: { kind: Kind }) {
  const [pot, setPot] = useState<Spaarpot | null>(null);
  const [week, setWeek] = useState("");
  const [dag, setDag] = useState(6);
  const [soort, setSoort] = useState<"extra" | "uitgave" | null>(null);
  const [bedrag, setBedrag] = useState("");
  const [oms, setOms] = useState("");
  const [vanPot, setVanPot] = useState<Pot | "">("");
  const [doelOpen, setDoelOpen] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const [ok, setOk] = useState("");
  const groot = kind.age_band === "10-12" && (!pot?.vorm || pot.vorm === "euros");

  const zet = (p: Spaarpot | null) => {
    setPot(p);
    if (p) { setWeek(p.week_cent ? (p.week_cent / 100).toFixed(2).replace(".", ",") : ""); setDag(p.weekdag); }
  };
  useEffect(() => { haalSpaarpot(kind.id).then(zet); }, [kind.id]);

  async function rpc(naam: string, args: Record<string, unknown>, melding: string) {
    setBezig(true); setFout(""); setOk("");
    const { data, error } = await supabase.rpc(naam, args);
    setBezig(false);
    if (error) { setFout(errText(error)); return false; }
    zet(data as Spaarpot); setOk(melding);
    return true;
  }
  async function bewaarWeek() {
    await rpc("zakgeld_weekgeld", { p_member_id: kind.id, p_week_cent: Math.min(naarCent(week), 5000), p_weekdag: dag },
      naarCent(week) ? uiv("ui.ouder.klusjesouder.elke_dag_komt_er_bij", { dag: DAG_LANG[dag - 1], bedrag: euro(naarCent(week)) }) : ui("ui.ouder.klusjesouder.geen_vast_zakgeld_meer"));
  }
  async function boek() {
    const cent = naarCent(bedrag);
    if (!cent || !soort) { setFout(ui("ui.ouder.klusjesouder.vul_een_bedrag_in")); return; }
    if (await rpc("zakgeld_boeken", { p_member_id: kind.id, p_cent: cent, p_soort: soort, p_omschrijving: oms || null, p_pot: vanPot || null },
      soort === "extra" ? `${euro(cent)} erbij.` : `${euro(cent)} afgeschreven.`)) { setSoort(null); setBedrag(""); setOms(""); setVanPot(""); }
  }

  if (!pot) return <div className="card"><p className="muted">{kind.avatar} {kind.display_name}…</p></div>;
  return <div className="card">
    <div className="ko-kind-kop">
      <h2 style={{ margin: 0 }}>{kind.avatar} {kind.display_name}</h2>
      <span className="ko-saldo">{euro(pot.totaal)}</span>
    </div>
    {groot && <p className="muted" style={{ margin: ".2rem 0" }}>{(["uitgeven", "sparen", "geven"] as Pot[]).map((p) => `${POT_NAAM[p]} ${euro(pot.potjes[p])}`).join(" · ")}</p>}
    <label>{uiv("ui.ouder.klusjesouder.beloning_voor_display_name", { display_name: kind.display_name })}</label>
    <div className="ko-rij">{VORMEN.map((v) => <button key={v.id ?? "leeftijd"} className={`chip${(pot.vorm ?? null) === v.id ? " on" : ""}`} disabled={bezig}
      onClick={() => rpc("zakgeld_vorm", { p_member_id: kind.id, p_vorm: v.id }, v.id ? `${kind.display_name}: ${v.label.replace(/^\S+ /, "").toLowerCase()}.` : `${kind.display_name}: volgens leeftijd.`)}>{v.label}</button>)}</div>
    <p className="muted" style={{ fontSize: ".85rem", margin: "0 0 .6rem" }}>{pot.vorm ? VORMEN.find((v) => v.id === pot.vorm)?.uitleg
      : kind.age_band ? `${kind.age_band} jaar: ${LEEFTIJD_TIP[kind.age_band]}` : VORMEN[0].uitleg}</p>

    {pot.vorm === "speeltijd" && pot.week_cent > 0 && <p className="muted">{uiv("ui.ouder.klusjesouder.let_op_het_vaste_zakgeld", { a: euro(pot.week_cent) })}</p>}
    {(pot.vorm !== "speeltijd" || pot.week_cent > 0 || pot.totaal > 0) && <>
    <label>{ui("ui.ouder.klusjesouder.vast_zakgeld_per_week")}</label>
    <div className="row" style={{ alignItems: "center" }}>
      <input type="text" inputMode="decimal" placeholder="€ 0,00" value={week} onChange={(e) => setWeek(e.target.value)} style={{ width: "7rem", margin: 0 }} aria-label={ui("ui.ouder.klusjesouder.bedrag_per_week")} />
      <select value={dag} onChange={(e) => setDag(+e.target.value)} style={{ width: "auto", margin: 0 }} aria-label={ui("ui.ouder.klusjesouder.op_welke_dag")}>
        {DAG_LANG.map((d, i) => <option key={d} value={i + 1}>{uiv("ui.ouder.klusjesouder.op_d", { d })}</option>)}</select>
      <button className="secondary" disabled={bezig || (naarCent(week) === pot.week_cent && dag === pot.weekdag)} onClick={bewaarWeek}>{ui("ui.ouder.klusjesouder.bewaar_2")}</button>
    </div>

    <Ouderbank kind={kind} pot={pot} bezig={bezig} rpc={rpc} />
    <div className="ko-knoppen">
      <button className="secondary" onClick={() => setSoort(soort === "extra" ? null : "extra")}>{ui("ui.ouder.klusjesouder.geld_erbij")}</button>
      <button className="secondary" onClick={() => setSoort(soort === "uitgave" ? null : "uitgave")} disabled={pot.totaal <= 0}>{ui("ui.ouder.klusjesouder.uitgegeven")}</button>
    </div>
    {soort && <div style={{ marginTop: ".5rem" }}>
      <input type="text" inputMode="decimal" placeholder={ui("ui.ouder.klusjesouder.bedrag_bijv_2_50")} value={bedrag} onChange={(e) => setBedrag(e.target.value)} aria-label={ui("ui.ouder.klusjesouder.bedrag")} />
      <input type="text" maxLength={80} placeholder={soort === "extra" ? ui("ui.ouder.klusjesouder.waarvoor_bijv_van_opa_en") : ui("ui.ouder.klusjesouder.waaraan_bijv_stickers")} value={oms} onChange={(e) => setOms(e.target.value)} aria-label={ui("ui.ouder.klusjesouder.omschrijving")} />
      {groot && <select value={vanPot} onChange={(e) => setVanPot(e.target.value as Pot | "")} aria-label={ui("ui.ouder.klusjesouder.potje")}>
        <option value="">{soort === "extra" ? ui("ui.ouder.klusjesouder.volgens_de_verdeling_van_het") : ui("ui.ouder.klusjesouder.eerst_van_uitgeven_dan_sparen")}</option>
        {(["uitgeven", "sparen", "geven"] as Pot[]).map((p) => <option key={p} value={p}>{soort === "extra" ? "In" : ui("ui.ouder.klusjesouder.van")} {POT_NAAM[p]}</option>)}
      </select>}
      <button className="terra" disabled={bezig} onClick={boek}>{soort === "extra" ? ui("ui.ouder.klusjesouder.erbij_boeken") : ui("ui.ouder.klusjesouder.afschrijven")}</button>
    </div>}

    {pot.doel && !doelOpen && <p style={{ marginBottom: 0 }}>{ui("ui.ouder.klusjesouder.spaardoel")}{" "}<b>{pot.doel.naam}</b> ({euro(pot.doel.cent)}) <button className="link" onClick={() => setDoelOpen(true)}>{ui("ui.ouder.klusjesouder.aanpassen")}</button></p>}
    {!pot.doel && !doelOpen && <p style={{ marginBottom: 0 }}><button className="link" onClick={() => setDoelOpen(true)}>{ui("ui.ouder.klusjesouder.spaardoel_instellen")}</button>
      {(kind.age_band === "8-9" || groot) && <span className="muted">{" "}{ui("ui.ouder.klusjesouder.kan_je_kind_ook_zelf")}</span>}</p>}
    {doelOpen && <DoelInstellen pot={pot} bezig={bezig} bewaar={async (naam, picto, cent) => {
      if (await rpc("zakgeld_plan", { p_member_id: kind.id, p_doel_naam: naam, p_doel_picto: picto, p_doel_cent: cent,
        p_deel_sparen: pot.deel_sparen, p_deel_geven: pot.deel_geven }, cent ? "Spaardoel bewaard." : "Spaardoel weggehaald.")) setDoelOpen(false);
    }} annuleer={() => setDoelOpen(false)} />}

    </>}
    {fout && <div className="error">{fout}</div>}
    {ok && <p style={{ color: "var(--groen)", margin: ".4rem 0 0" }}>✓ {ok}</p>}
    {pot.boekingen.length > 0 && <details style={{ marginTop: ".6rem" }}>
      <summary>{ui("ui.ouder.klusjesouder.laatste_boekingen")}</summary>
      {pot.boekingen.slice(0, 12).map((b) => <div key={b.id} className="sp-regel">
        <span className="muted">{new Date(b.created_at).toLocaleDateString(datumTaal(), { day: "numeric", month: "short" })}</span>
        <span className="sp-oms">{b.soort === "verplaatst" ? uiv("ui.ouder.klusjesouder.verplaatst_a", { a: POT_NAAM[b.pot] }) : b.omschrijving ?? b.soort}{groot && b.soort !== "verplaatst" && <span className="sp-pot-label">{POT_NAAM[b.pot]}</span>}</span>
        <b className={b.bedrag_cent < 0 ? "min" : "plus"}>{euro(b.bedrag_cent)}</b>
      </div>)}
    </details>}
  </div>;
}

// Ouderbank: rente op rente per maand, betaald door de ouders. Leert kinderen dat sparen groeit.
const RENTES = [0, 1, 2, 5, 10];
function Ouderbank({ kind, pot, bezig, rpc }: { kind: Kind; pot: Spaarpot; bezig: boolean;
  rpc: (naam: string, args: Record<string, unknown>, melding: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [pct, setPct] = useState(Number(pot.rente_pct) || 2);
  const [max, setMax] = useState(((pot.rente_max_cent ?? 500) / 100).toFixed(2).replace(".", ","));
  const groot = kind.age_band === "10-12" && (!pot.vorm || pot.vorm === "euros");
  const basis = groot ? pot.potjes.sparen : pot.totaal;
  const nu = Number(pot.rente_pct);
  if (pot.vorm === "speeltijd") return null;
  if (!open) return <p style={{ margin: ".5rem 0" }}>{ui("ui.ouder.klusjesouder.ouderbank")}{" "}{nu > 0 ? <b>{uiv("ui.ouder.klusjesouder.a_rente_per_maand", { a: String(nu).replace(".", ",") })}</b> : ui("ui.ouder.klusjesouder.geen_rente")}{" "}
    <button className="link" onClick={() => setOpen(true)}>{nu > 0 ? ui("ui.ouder.klusjesouder.aanpassen") : ui("ui.ouder.klusjesouder.rente_geven")}</button></p>;
  const voorbeeld = Math.min(Math.floor(basis * pct / 100), naarCent(max) || 500);
  return <div style={{ margin: ".5rem 0" }}>
    <label>{ui("ui.ouder.klusjesouder.rente_van_de_ouderbank_per")}</label>
    <p className="muted" style={{ margin: "0 0 .4rem", fontSize: ".85rem" }}>{uiv("ui.ouder.klusjesouder.op_de_1e_van_elke", { display_name: kind.display_name, b: groot ? ui("ui.ouder.klusjesouder.het_potje_sparen") : ui("ui.ouder.klusjesouder.de_spaarpot") })}</p>
    <div className="ko-rij">{RENTES.map((r) => <button key={r} className={`chip${pct === r ? " on" : ""}`} onClick={() => setPct(r)}>{r ? `${r}%` : ui("ui.ouder.klusjesouder.geen")}</button>)}</div>
    <label style={{ fontWeight: 400 }}>{ui("ui.ouder.klusjesouder.hooguit_per_maand")}</label>
    <input type="text" inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} style={{ width: "7rem" }} aria-label={ui("ui.ouder.klusjesouder.maximum_rente_per_maand")} />
    {pct > 0 && <p className="muted" style={{ margin: ".2rem 0" }}>{uiv("ui.ouder.klusjesouder.met_wat_er_nu_in", { a: euro(voorbeeld) })}</p>}
    <div className="row">
      <button disabled={bezig} onClick={async () => { if (await rpc("zakgeld_rente", { p_member_id: kind.id, p_pct: pct, p_max_cent: Math.max(1, Math.min(naarCent(max) || 500, 10000)) },
        pct ? uiv("ui.ouder.klusjesouder.ouderbank_pct_rente", { pct }) : ui("ui.ouder.klusjesouder.geen_rente_meer"))) setOpen(false); }}>{ui("ui.ouder.klusjesouder.bewaar_2")}</button>
      <button className="secondary" onClick={() => setOpen(false)}>{ui("ui.ouder.klusjesouder.annuleer")}</button>
    </div>
  </div>;
}

function DoelInstellen({ pot, bezig, bewaar, annuleer }: { pot: Spaarpot; bezig: boolean; bewaar: (naam: string | null, picto: string | null, cent: number | null) => void; annuleer: () => void }) {
  const [picto, setPicto] = useState(pot.doel?.picto ?? "speelgoed");
  const [naam, setNaam] = useState(pot.doel?.naam ?? "");
  const [bedrag, setBedrag] = useState(pot.doel ? (pot.doel.cent / 100).toFixed(2).replace(".", ",") : "");
  return <div style={{ marginTop: ".5rem" }}>
    <div className="ko-pictos">{DOEL_PICTOS.map((d) => <button key={d.id} className={picto === d.id ? "on" : ""} onClick={() => setPicto(d.id)} aria-label={d.titel}>
      <KlusPicto naam={d.id} size={40} /></button>)}</div>
    <input type="text" maxLength={40} placeholder={uiv("ui.ouder.klusjesouder.naam_bijv_titel", { titel: DOEL_PICTOS.find((d) => d.id === picto)?.titel })} value={naam} onChange={(e) => setNaam(e.target.value)} />
    <input type="text" inputMode="decimal" placeholder={ui("ui.ouder.klusjesouder.wat_kost_het_bijv_15")} value={bedrag} onChange={(e) => setBedrag(e.target.value)} />
    <div className="row">
      <button disabled={bezig || !naarCent(bedrag)} onClick={() => bewaar(naam.trim() || DOEL_PICTOS.find((d) => d.id === picto)?.titel || null, picto, naarCent(bedrag))}>{ui("ui.ouder.klusjesouder.bewaar_2")}</button>
      {pot.doel && <button className="secondary" disabled={bezig} onClick={() => bewaar(null, null, null)}>{ui("ui.ouder.klusjesouder.geen_spaardoel")}</button>}
      <button className="secondary" onClick={annuleer}>{ui("ui.ouder.klusjesouder.annuleer")}</button>
    </div>
  </div>;
}

// Melding op het ouderscherm als een kind een klusje klaar heeft.
export function KlusjesMelding() {
  const { family } = useSession();
  const [namen, setNamen] = useState<string[]>([]);
  const [aantal, setAantal] = useState(0);
  useEffect(() => {
    if (!family) return;
    supabase.from("klus_meldingen").select("member_id").eq("family_id", family.id).eq("status", "wacht").then(async ({ data }) => {
      const rijen = (data as { member_id: string }[]) ?? [];
      setAantal(rijen.length);
      const ids = [...new Set(rijen.map((x) => x.member_id))];
      if (!ids.length) { setNamen([]); return; }
      const { data: k } = await supabase.from("family_members").select("display_name").in("id", ids);
      setNamen(((k as { display_name: string }[]) ?? []).map((x) => x.display_name));
    });
  }, [family]);
  if (!aantal) return null;
  return <Link to="/klusjes?tab=bekijken" className="card cm-melding melding-wacht">
    <Figuurtje naam="mila" size={56} taal={huidigeLeesTaal()} />
    <span>
      <strong>🧹 {aantal === 1 ? ui("ui.ouder.klusjesouder.er_is_een_klusje_klaar") : uiv("ui.ouder.klusjesouder.er_zijn_aantal_klusjes_klaar", { aantal })}</strong>
      <p style={{ margin: ".25rem 0 0" }}>{uiv("ui.ouder.klusjesouder.van_a_keur_het_goed", { a: namen.join(ui("ui.push.en")) })}</p>
    </span>
  </Link>;
}

// Bolletje op de tegel: hoeveel klusjes wachten.
export function useWachtendeKlusjes() {
  const { family } = useSession();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!family) return;
    supabase.from("klus_meldingen").select("id", { count: "exact", head: true }).eq("family_id", family.id).eq("status", "wacht")
      .then(({ count }) => setN(count ?? 0));
  }, [family]);
  return n;
}
