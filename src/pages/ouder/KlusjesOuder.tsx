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

interface Kind { id: string; display_name: string; avatar: string; age_band: Band | null }
interface Melding {
  id: string; klus_id: string; member_id: string; dag: string; status: string; created_at: string;
  bedrag_cent: number; minuten: number; stickers?: number; bericht: string | null; beoordeeld_at: string | null;
  klusjes: { titel: string; picto: string; bedrag_cent: number; minuten: number; stickers?: number } | null;
}

const GELD = [0, 10, 20, 50, 100, 200];
const MINUTEN = [0, 5, 10, 15];
const STICKERS = [0, 1, 2, 3];
const COMPLIMENTEN = ["Goed gedaan! 👍", "Super, dankjewel! 💚", "Wat een hulp ben jij! ⭐"];
const OPNIEUW = ["Nog niet helemaal af", "Kijk nog even goed", "Samen nog een keer?"];
const LEEFTIJD_TIP: Record<string, string> = {
  "3-5": "Ziet muntjes en plaatjes, geen bedragen. Alles wordt voorgelezen.",
  "6-7": "Ziet hele euro's en muntjes om te tellen; een spaardoel tot 20 euro als rondjes.",
  "8-9": "Ziet euro's met centen, kiest zelf een spaardoel en ziet hoeveel weken het nog duurt.",
  "10-12": "Heeft drie potjes (uitgeven, sparen, geven), kiest zelf een verdeling en verplaatst geld.",
};

const naarCent = (s: string) => Math.round(parseFloat(s.replace(",", ".").replace(/[^0-9.]/g, "")) * 100) || 0;
const beloning = (cent: number, min: number, st = 0) => [cent ? euro(cent) : "", min ? `+${min} min speeltijd` : "",
  st ? `${st} ${st === 1 ? "sticker" : "stickers"} ⭐` : ""].filter(Boolean).join(" · ") || "Geen beloning";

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
        <p><Link to="/">← Terug</Link></p>
        <h1>🧹 Klusjes en zakgeld</h1>
        <div className="ko-tabs" role="tablist">
          <button role="tab" aria-selected={huidig === "bekijken"} className={`chip${huidig === "bekijken" ? " on" : ""}`} onClick={() => kies("bekijken")}>
            👀 Bekijken{wacht.length > 0 && <span className="tile-bolletje" style={{ position: "static" }}>{wacht.length}</span>}</button>
          <button role="tab" aria-selected={huidig === "klusjes"} className={`chip${huidig === "klusjes" ? " on" : ""}`} onClick={() => kies("klusjes")}>📋 Klusjes</button>
          <button role="tab" aria-selected={huidig === "zakgeld"} className={`chip${huidig === "zakgeld" ? " on" : ""}`} onClick={() => kies("zakgeld")}>🐷 Zakgeld</button>
        </div>
        {geladen && !kinderen.length && <div className="card"><p>Voeg eerst een kind toe.</p><Link className="btn" to="/kind-toevoegen">➕ Kind toevoegen</Link></div>}
        {huidig === "bekijken" && <Bekijken wacht={wacht} klaar={meldingen.filter((m) => m.status !== "wacht").slice(0, 15)} kind={kind} opnieuw={laad} tijd={(id) => vormen[id] === "speeltijd"} />}
        {huidig === "klusjes" && kinderen.length > 0 && <KlusjesLijst klusjes={klusjes} kinderen={kinderen} opnieuw={laad} />}
        {huidig === "zakgeld" && kinderen.map((k) => <ZakgeldKind key={k.id} kind={k} />)}
        {huidig === "zakgeld" && kinderen.length > 0 && <p className="muted">Per kind kies je zelf de beloning: muntjes, euro's met centen of alleen speeltijd. Standaard gaat het volgens de leeftijd.</p>}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Bekijken
function Bekijken({ wacht, klaar, kind, opnieuw, tijd }: { wacht: Melding[]; klaar: Melding[]; kind: (id: string) => Kind | undefined; opnieuw: () => void; tijd: (id: string) => boolean }) {
  return <>
    {!wacht.length && <p className="muted">Er wacht niets op je. Als een kind op "Klaar!" tikt, zie je het hier en op je startscherm.</p>}
    {wacht.map((m) => <Beoordeel key={m.id} m={m} kind={kind(m.member_id)} klaar={opnieuw} alleenTijd={tijd(m.member_id)} />)}
    {klaar.length > 0 && <>
      <h2 style={{ marginTop: "1.5rem" }}>Eerder bekeken</h2>
      {klaar.map((m) => <div key={m.id} className="card ko-melding">
        <KlusPicto naam={m.klusjes?.picto ?? "ster"} size={44} />
        <div>
          <strong>{kind(m.member_id)?.avatar} {kind(m.member_id)?.display_name}: {m.klusjes?.titel ?? "Klusje"}</strong>
          <div className="muted">{m.status === "goed" ? `✅ ${beloning(m.bedrag_cent, m.minuten, m.stickers ?? 0)}` : "🔁 Nog een keer gevraagd"}
            {m.bericht ? ` · “${m.bericht}”` : ""} · {new Date(m.dag).toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" })}</div>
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
  const wanneer = new Date(m.created_at).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });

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
        <strong>{kind?.avatar} {kind?.display_name ?? "Kind"} is klaar met: {m.klusjes?.titel ?? "een klusje"}</strong>
        <div className="muted">Om {wanneer} · {beloning(alleenTijd ? 0 : aanpassen ? cent : m.klusjes?.bedrag_cent ?? 0, aanpassen ? min : m.klusjes?.minuten ?? 0,
          aanpassen ? st : m.klusjes?.stickers ?? 0)}
          {alleenTijd && " (alleen speeltijd voor dit kind)"}</div>
      </div>
    </div>
    <div className="ko-rij" style={{ marginTop: ".6rem" }}>
      {[...COMPLIMENTEN, ...OPNIEUW].map((c) => <button key={c} className={`chip${bericht === c ? " on" : ""}`} onClick={() => setBericht(c)}>{c}</button>)}
    </div>
    <input type="text" maxLength={200} value={bericht} onChange={(e) => setBericht(e.target.value)} aria-label="Berichtje voor je kind" />
    {!aanpassen && <button className="link" onClick={() => setAanpassen(true)}>Beloning aanpassen</button>}
    {aanpassen && <BeloningKiezen cent={cent} min={min} st={st} zetCent={setCent} zetMin={setMin} zetSt={setSt} />}
    {fout && <div className="error">{fout}</div>}
    <div className="ko-knoppen">
      <button className="terra" disabled={bezig} onClick={() => geef(true)}>👍 Goedkeuren</button>
      <button className="secondary" disabled={bezig} onClick={() => geef(false)}>🔁 Nog een keer</button>
    </div>
  </div>;
}

function BeloningKiezen({ cent, min, st, zetCent, zetMin, zetSt }: { cent: number; min: number; st: number;
  zetCent: (n: number) => void; zetMin: (n: number) => void; zetSt: (n: number) => void }) {
  const [eigen, setEigen] = useState(GELD.includes(cent) ? "" : (cent / 100).toFixed(2).replace(".", ","));
  return <>
    <label>Zakgeld</label>
    <div className="ko-rij">{GELD.map((g) => <button key={g} className={`chip${cent === g && !eigen ? " on" : ""}`} onClick={() => { setEigen(""); zetCent(g); }}>{g ? euro(g) : "Geen"}</button>)}</div>
    <input type="text" inputMode="decimal" placeholder="Ander bedrag, bijv. 0,75" value={eigen}
      onChange={(e) => { setEigen(e.target.value); zetCent(Math.min(naarCent(e.target.value), 2000)); }} aria-label="Ander bedrag" />
    <label>Extra speeltijd (die dag)</label>
    <div className="ko-rij">{MINUTEN.map((x) => <button key={x} className={`chip${min === x ? " on" : ""}`} onClick={() => zetMin(x)}>{x ? `+${x} min` : "Geen"}</button>)}</div>
    <label>Stickers voor het stickerboek</label>
    <div className="ko-rij">{STICKERS.map((x) => <button key={x} className={`chip${st === x ? " on" : ""}`} onClick={() => zetSt(x)}>{x ? `${x} ⭐` : "Geen"}</button>)}</div>
    <p className="muted" style={{ marginTop: ".3rem", fontSize: ".85rem" }}>Een sticker gaat meteen in het stickerboek. Is het boek vol, dan komt de speeltijd voor een vol boek erbij.</p>
  </>;
}

// ---------------------------------------------------------------- Klusjes maken
function KlusjesLijst({ klusjes, kinderen, opnieuw }: { klusjes: Klus[]; kinderen: Kind[]; opnieuw: () => void }) {
  const [bewerk, setBewerk] = useState<Klus | "nieuw" | null>(klusjes.length ? null : "nieuw");
  const [fout, setFout] = useState("");
  const voorWie = (k: Klus) => !k.member_ids?.length ? "Alle kinderen"
    : k.member_ids.map((id) => kinderen.find((x) => x.id === id)?.display_name).filter(Boolean).join(", ");
  const wanneer = (k: Klus) => (k.eenmalig ? "Eén keer" : !k.dagen?.length ? "Elke dag" : k.dagen.map((d) => DAGEN[d - 1]).join(" "));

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
    <p className="muted">Kies een plaatje, voor wie en wanneer, en wat het oplevert. Je kind ziet de klusjes van vandaag op de tablet.</p>
    {fout && <div className="error">{fout}</div>}
    <button className="terra" onClick={() => setBewerk("nieuw")} style={{ marginBottom: "1rem" }}>➕ Nieuw klusje</button>
    {klusjes.map((k) => <div key={k.id} className={`card ko-klus${k.actief ? "" : " uit"}`}>
      <KlusPicto naam={k.picto} size={56} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <strong>{k.titel}</strong>
        <div className="muted">{voorWie(k)} · {wanneer(k)}{k.actief ? "" : k.eenmalig ? " · gedaan" : " · gepauzeerd"}</div>
        <div className="muted">{beloning(k.bedrag_cent, k.minuten, k.stickers ?? 0)}</div>
        <div className="row" style={{ marginTop: ".3rem" }}>
          <button className="link" onClick={() => setBewerk(k)}>Aanpassen</button>
          <button className="link" onClick={() => aanUit(k)}>{k.actief ? "Pauzeren" : "Weer aanzetten"}</button>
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
    if (!titel.trim()) { setFout("Geef het klusje een naam."); return; }
    setBezig(true); setFout("");
    const { error } = await supabase.rpc("klus_opslaan", { p_family_id: family.id, p_id: klus?.id ?? null, p_picto: picto,
      p_titel: titel.trim(), p_eigen_titel: titel.trim() !== standaard(picto), p_member_ids: wie.length ? wie : null,
      p_dagen: eenmalig || !dagen.length ? null : [...dagen].sort(), p_eenmalig: eenmalig, p_bedrag_cent: cent, p_minuten: min, p_stickers: st,
      p_actief: klus ? (klus.eenmalig && !eenmalig ? true : klus.actief) : true });
    setBezig(false);
    if (error) setFout(errText(error)); else klaar();
  }
  async function weg() {
    if (!klus || !window.confirm(`"${klus.titel}" verwijderen? Het zakgeld dat al verdiend is, blijft staan.`)) return;
    const { error } = await supabase.rpc("klus_verwijderen", { p_id: klus.id });
    if (error) setFout(errText(error)); else klaar();
  }

  return <div className="card">
    <h2 style={{ marginTop: 0 }}>{klus ? "Klusje aanpassen" : "Nieuw klusje"}</h2>
    <label>Plaatje</label>
    <div className="ko-pictos">{KLUS_PICTOS.map((p) => <button key={p.id} className={picto === p.id ? "on" : ""} onClick={() => kiesPicto(p.id)} aria-label={p.titel} title={p.titel}>
      <KlusPicto naam={p.id} size={52} /></button>)}</div>
    <label>Naam</label>
    <input type="text" maxLength={60} value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="Bijv. Kamer opruimen" />
    <p className="muted" style={{ marginTop: 0, fontSize: ".85rem" }}>Kinderen die nog niet lezen, horen de naam als ze op het plaatje tikken. Een eigen naam leest de tablet zelf voor.</p>
    <label>Voor wie</label>
    <div className="ko-rij">
      <button className={`chip${!wie.length ? " on" : ""}`} onClick={() => setWie([])}>Alle kinderen</button>
      {kinderen.map((k) => <button key={k.id} className={`chip${wie.includes(k.id) ? " on" : ""}`} onClick={() => setWie(wissel(wie, k.id))}>{k.avatar} {k.display_name}</button>)}
    </div>
    <label>Wanneer</label>
    <div className="ko-rij">
      <button className={`chip${eenmalig ? " on" : ""}`} onClick={() => setEenmalig(true)}>Eén keer</button>
      <button className={`chip${!eenmalig && !dagen.length ? " on" : ""}`} onClick={() => { setEenmalig(false); setDagen([]); }}>Elke dag</button>
      {DAGEN.map((d, i) => <button key={d} className={`chip${!eenmalig && dagen.includes(i + 1) ? " on" : ""}`}
        onClick={() => { setEenmalig(false); setDagen(wissel(dagen, i + 1)); }} aria-label={DAG_LANG[i]}>{d}</button>)}
    </div>
    <BeloningKiezen cent={cent} min={min} st={st} zetCent={setCent} zetMin={setMin} zetSt={setSt} />
    {fout && <div className="error">{fout}</div>}
    <div className="row" style={{ marginTop: ".8rem" }}>
      <button className="terra" disabled={bezig} onClick={bewaar}>💾 Bewaar</button>
      {annuleer && <button className="secondary" onClick={annuleer}>Annuleer</button>}
      {klus && <button className="secondary" style={{ color: "var(--rood)", borderColor: "var(--rood)" }} onClick={weg}>Verwijderen</button>}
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
      naarCent(week) ? `Elke ${DAG_LANG[dag - 1]} komt er ${euro(naarCent(week))} bij.` : "Geen vast zakgeld meer.");
  }
  async function boek() {
    const cent = naarCent(bedrag);
    if (!cent || !soort) { setFout("Vul een bedrag in."); return; }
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
    <label>Beloning voor {kind.display_name}</label>
    <div className="ko-rij">{VORMEN.map((v) => <button key={v.id ?? "leeftijd"} className={`chip${(pot.vorm ?? null) === v.id ? " on" : ""}`} disabled={bezig}
      onClick={() => rpc("zakgeld_vorm", { p_member_id: kind.id, p_vorm: v.id }, v.id ? `${kind.display_name}: ${v.label.replace(/^\S+ /, "").toLowerCase()}.` : `${kind.display_name}: volgens leeftijd.`)}>{v.label}</button>)}</div>
    <p className="muted" style={{ fontSize: ".85rem", margin: "0 0 .6rem" }}>{pot.vorm ? VORMEN.find((v) => v.id === pot.vorm)?.uitleg
      : kind.age_band ? `${kind.age_band} jaar: ${LEEFTIJD_TIP[kind.age_band]}` : VORMEN[0].uitleg}</p>

    {pot.vorm === "speeltijd" && pot.week_cent > 0 && <p className="muted">Let op: het vaste zakgeld van {euro(pot.week_cent)} per week loopt nog door. Zet het op 0 als je dat niet wilt.</p>}
    {(pot.vorm !== "speeltijd" || pot.week_cent > 0 || pot.totaal > 0) && <>
    <label>Vast zakgeld per week</label>
    <div className="row" style={{ alignItems: "center" }}>
      <input type="text" inputMode="decimal" placeholder="€ 0,00" value={week} onChange={(e) => setWeek(e.target.value)} style={{ width: "7rem", margin: 0 }} aria-label="Bedrag per week" />
      <select value={dag} onChange={(e) => setDag(+e.target.value)} style={{ width: "auto", margin: 0 }} aria-label="Op welke dag">
        {DAG_LANG.map((d, i) => <option key={d} value={i + 1}>op {d}</option>)}</select>
      <button className="secondary" disabled={bezig || (naarCent(week) === pot.week_cent && dag === pot.weekdag)} onClick={bewaarWeek}>Bewaar</button>
    </div>

    <Ouderbank kind={kind} pot={pot} bezig={bezig} rpc={rpc} />
    <div className="ko-knoppen">
      <button className="secondary" onClick={() => setSoort(soort === "extra" ? null : "extra")}>➕ Geld erbij</button>
      <button className="secondary" onClick={() => setSoort(soort === "uitgave" ? null : "uitgave")} disabled={pot.totaal <= 0}>➖ Uitgegeven</button>
    </div>
    {soort && <div style={{ marginTop: ".5rem" }}>
      <input type="text" inputMode="decimal" placeholder="Bedrag, bijv. 2,50" value={bedrag} onChange={(e) => setBedrag(e.target.value)} aria-label="Bedrag" />
      <input type="text" maxLength={80} placeholder={soort === "extra" ? "Waarvoor? (bijv. van opa en oma)" : "Waaraan? (bijv. stickers)"} value={oms} onChange={(e) => setOms(e.target.value)} aria-label="Omschrijving" />
      {groot && <select value={vanPot} onChange={(e) => setVanPot(e.target.value as Pot | "")} aria-label="Potje">
        <option value="">{soort === "extra" ? "Volgens de verdeling van het kind" : "Eerst van Uitgeven, dan Sparen"}</option>
        {(["uitgeven", "sparen", "geven"] as Pot[]).map((p) => <option key={p} value={p}>{soort === "extra" ? "In" : "Van"} {POT_NAAM[p]}</option>)}
      </select>}
      <button className="terra" disabled={bezig} onClick={boek}>{soort === "extra" ? "Erbij boeken" : "Afschrijven"}</button>
    </div>}

    {pot.doel && !doelOpen && <p style={{ marginBottom: 0 }}>🎯 Spaardoel: <b>{pot.doel.naam}</b> ({euro(pot.doel.cent)}) <button className="link" onClick={() => setDoelOpen(true)}>Aanpassen</button></p>}
    {!pot.doel && !doelOpen && <p style={{ marginBottom: 0 }}><button className="link" onClick={() => setDoelOpen(true)}>🎯 Spaardoel instellen</button>
      {(kind.age_band === "8-9" || groot) && <span className="muted"> (kan je kind ook zelf)</span>}</p>}
    {doelOpen && <DoelInstellen pot={pot} bezig={bezig} bewaar={async (naam, picto, cent) => {
      if (await rpc("zakgeld_plan", { p_member_id: kind.id, p_doel_naam: naam, p_doel_picto: picto, p_doel_cent: cent,
        p_deel_sparen: pot.deel_sparen, p_deel_geven: pot.deel_geven }, cent ? "Spaardoel bewaard." : "Spaardoel weggehaald.")) setDoelOpen(false);
    }} annuleer={() => setDoelOpen(false)} />}

    </>}
    {fout && <div className="error">{fout}</div>}
    {ok && <p style={{ color: "var(--groen)", margin: ".4rem 0 0" }}>✓ {ok}</p>}
    {pot.boekingen.length > 0 && <details style={{ marginTop: ".6rem" }}>
      <summary>Laatste boekingen</summary>
      {pot.boekingen.slice(0, 12).map((b) => <div key={b.id} className="sp-regel">
        <span className="muted">{new Date(b.created_at).toLocaleDateString("nl-NL", { day: "numeric", month: "short" })}</span>
        <span className="sp-oms">{b.soort === "verplaatst" ? `Verplaatst (${POT_NAAM[b.pot]})` : b.omschrijving ?? b.soort}{groot && b.soort !== "verplaatst" && <span className="sp-pot-label">{POT_NAAM[b.pot]}</span>}</span>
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
  if (!open) return <p style={{ margin: ".5rem 0" }}>🏦 Ouderbank: {nu > 0 ? <b>{String(nu).replace(".", ",")}% rente per maand</b> : "geen rente"}{" "}
    <button className="link" onClick={() => setOpen(true)}>{nu > 0 ? "Aanpassen" : "Rente geven"}</button></p>;
  const voorbeeld = Math.min(Math.floor(basis * pct / 100), naarCent(max) || 500);
  return <div style={{ margin: ".5rem 0" }}>
    <label>🏦 Rente van de ouderbank (per maand)</label>
    <p className="muted" style={{ margin: "0 0 .4rem", fontSize: ".85rem" }}>Op de 1e van elke maand krijgt {kind.display_name} rente over {groot ? "het potje Sparen" : "de spaarpot"}.
      De maand erna ook over die rente: zo ziet je kind rente op rente echt gebeuren. Jij betaalt het, net als zakgeld.</p>
    <div className="ko-rij">{RENTES.map((r) => <button key={r} className={`chip${pct === r ? " on" : ""}`} onClick={() => setPct(r)}>{r ? `${r}%` : "Geen"}</button>)}</div>
    <label style={{ fontWeight: 400 }}>Hooguit per maand</label>
    <input type="text" inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} style={{ width: "7rem" }} aria-label="Maximum rente per maand" />
    {pct > 0 && <p className="muted" style={{ margin: ".2rem 0" }}>Met wat er nu in zit: {euro(voorbeeld)} rente volgende maand.</p>}
    <div className="row">
      <button disabled={bezig} onClick={async () => { if (await rpc("zakgeld_rente", { p_member_id: kind.id, p_pct: pct, p_max_cent: Math.max(1, Math.min(naarCent(max) || 500, 10000)) },
        pct ? `Ouderbank: ${pct}% rente per maand.` : "Geen rente meer.")) setOpen(false); }}>Bewaar</button>
      <button className="secondary" onClick={() => setOpen(false)}>Annuleer</button>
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
    <input type="text" maxLength={40} placeholder={`Naam, bijv. ${DOEL_PICTOS.find((d) => d.id === picto)?.titel}`} value={naam} onChange={(e) => setNaam(e.target.value)} />
    <input type="text" inputMode="decimal" placeholder="Wat kost het? Bijv. 15,00" value={bedrag} onChange={(e) => setBedrag(e.target.value)} />
    <div className="row">
      <button disabled={bezig || !naarCent(bedrag)} onClick={() => bewaar(naam.trim() || DOEL_PICTOS.find((d) => d.id === picto)?.titel || null, picto, naarCent(bedrag))}>Bewaar</button>
      {pot.doel && <button className="secondary" disabled={bezig} onClick={() => bewaar(null, null, null)}>Geen spaardoel</button>}
      <button className="secondary" onClick={annuleer}>Annuleer</button>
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
  return <Link to="/klusjes?tab=bekijken" className="card cm-melding">
    <strong>🧹 {aantal === 1 ? "Er is een klusje klaar" : `Er zijn ${aantal} klusjes klaar`}</strong>
    <p style={{ margin: ".25rem 0 0" }}>Van {namen.join(" en ")}. Keur het goed of vraag het nog een keer →</p>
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
