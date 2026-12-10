import { useEffect, useMemo, useState } from "react";
import { bewaarOffline, leesOffline } from "../../lib/offline";
import { Link, useNavigate } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { startPreview, useSession } from "../../lib/session";
import { supabase, type Member } from "../../lib/supabase";
import { memberAgeLevel } from "../../lib/ageLevel";
import { LANDEN } from "../../lib/verhuisgids";
import {
  DAGEN, GEVOELENS, HOOFDSTUKKEN, datum, dagenTussen, isJong, opdrachtVraag, planning, vandaag, vertellerVan, vul, vulStem,
  weetjesVoor, woordjesVoor,
  type Antwoord, type Context, type Hoofdstuk, type Planning,
} from "../../lib/verhuisverhaal";
import { useVerhaalGezin, type Gids } from "../../lib/verhuisverhaalData";
import { spreek, stilte } from "../../lib/stem";
import { karakterNaam } from "../../huisstijl/karakters";
import type { AgeBand } from "../../lib/ageBands";
import "../kind/verhuizen/verhuizen.css";

const fmt = (d: Date) => d.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });
const wanneer = (d: Date) => {
  const n = dagenTussen(vandaag(), d);
  return n <= 0 ? "vandaag" : n === 1 ? "morgen" : n < 7 ? `over ${n} dagen (${fmt(d)})` : fmt(d);
};

function ctxVoor(gids: Gids, naam = "je kind"): Context {
  return { naam, band: "6-7", route: gids.route, vertrek: gids.vertrek ? datum(gids.vertrek) : null };
}

// Het eerstvolgende hoofdstuk dat nog dicht is: dat is de vooraankondiging voor ouders.
export function volgendHoofdstuk(gids: Gids): Planning | null {
  if (!gids.vertrek) return null;
  return planning(datum(gids.vertrek), gids.start ? datum(gids.start) : null, gids.open).find((p) => !p.isOpen) ?? null;
}

// Melding op het ouderstartscherm: morgen (of vandaag) gaat er een nieuw hoofdstuk open.
export function VerhaalMelding() {
  const { family } = useSession();
  const { gids } = useVerhaalGezin(family?.id);
  if (!gids?.vertrek) return null;
  const plan = planning(datum(gids.vertrek), gids.start ? datum(gids.start) : null, gids.open);
  const nu = plan.find((p) => !p.eerderOpen && dagenTussen(vandaag(), p.open) === 0);
  const morgen = plan.find((p) => dagenTussen(vandaag(), p.open) === 1);
  const p = morgen ?? nu;
  if (!p) return null;
  const c = ctxVoor(gids);
  return <Link to="/verhuisverhaal" className="card vv-melding">
    <strong>📖 {morgen ? "Morgen" : "Vandaag"} nieuw in het verhuisverhaal: {vul(p.hoofdstuk.titel, c)}</strong>
    <p style={{ margin: ".25rem 0 0" }}>{vul(p.hoofdstuk.ouder.vooraf, c).slice(0, 140)}… Lees hoe je je kind kunt begeleiden →</p>
  </Link>;
}

export function VerhaalTegelTekst() {
  const { family } = useSession();
  const { gids } = useVerhaalGezin(family?.id);
  if (!gids?.vertrek) return <span className="muted" style={{ fontSize: ".8rem" }}>voor de kinderen</span>;
  const v = volgendHoofdstuk(gids);
  if (!v) return null;
  const n = dagenTussen(vandaag(), v.open);
  return <span className="muted" style={{ fontSize: ".8rem" }}>{n <= 1 ? "morgen nieuw" : `nieuw over ${n} dagen`}</span>;
}

// Voor ouders: het verhuisverhaal van de kinderen. Wat komt eraan, wat deed je kind, en waar praat je samen over.
export default function Verhuisverhaal() {
  const { family } = useSession();
  const nav = useNavigate();
  const { gids, kinderen, fout, zetOpen } = useVerhaalGezin(family?.id);
  const [kids, setKids] = useState<Member[]>([]);
  const [alles, setAlles] = useState(false);

  useEffect(() => {
    if (!family) return;
    supabase.from("family_members").select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at")
      .eq("family_id", family.id).eq("role", "child").order("created_at")
      .then(({ data, error }) => {
        // Zonder internet: de kinderen van de vorige keer (alleen namen en avatars, op dit toestel).
        if (error) { setKids(leesOffline<Member[]>(family.id, "verhaal.kinderen")?.data ?? []); return; }
        setKids((data as Member[]) ?? []);
        bewaarOffline(family.id, "verhaal.kinderen", (data as Member[]) ?? []);
      });
  }, [family]);

  const plan = useMemo(() => gids?.vertrek ? planning(datum(gids.vertrek), gids.start ? datum(gids.start) : null, gids.open) : [], [gids]);

  if (!gids) return <><TopBar /><div className="wrap"><p className="muted">{fout ?? "Even laden…"}</p></div></>;
  const c = ctxVoor(gids);

  if (!gids.vertrek) return <><TopBar /><div className="wrap">
    <p><Link to="/">← Terug</Link></p>
    <h1>📖 Verhuisverhaal voor de kinderen</h1>
    <div className="vv-kaart">
      <p>In {HOOFDSTUKKEN.length} korte hoofdstukken bereiden Nesto, Teo en Mila je kinderen voor op de verhuizing: wat er gaat gebeuren,
        wie ze gaan missen, gevoelens, afscheid nemen en contact houden. De hoofdstukken gaan vanzelf open in de maanden voor jullie vertrek.</p>
      <p><strong>Vul eerst jullie vertrekdatum in de verhuisgids in.</strong> Dan begint het verhaal.</p>
      <Link className="btn" to="/verhuisgids">Naar de verhuisgids</Link>
    </div>
  </div></>;

  const volgend = volgendHoofdstuk(gids);
  const open = plan.filter((p) => p.isOpen).reverse();
  const isGedaan = (p: Planning) => kids.some((k) => kinderen[k.id]?.[p.hoofdstuk.id]);
  const gedaan = open.filter(isGedaan);
  const nietGedaan = open.filter((p) => !isGedaan(p)).reverse();
  const nachtjes = dagenTussen(vandaag(), datum(gids.vertrek));

  return <><TopBar /><div className="wrap">
    <p><Link to="/">← Terug</Link></p>
    <h1>📖 Verhuisverhaal</h1>
    <p className="muted">Naar {LANDEN[gids.route.naar].naam} · vertrek {fmt(datum(gids.vertrek))}
      {nachtjes > 0 ? ` · nog ${nachtjes} dagen` : ""} · {plan.filter((p) => p.isOpen).length} van {plan.length} hoofdstukken open</p>
    {fout && <p className="error">{fout}</p>}

    {volgend && <div className="vv-kaart vv-binnenkort">
      <strong>🔔 {cap(wanneer(volgend.open))}: {volgend.hoofdstuk.icoon} {vul(volgend.hoofdstuk.titel, c)}</strong>
      <p style={{ margin: ".4rem 0" }}>{vul(volgend.hoofdstuk.ouder.vooraf, c)}</p>
      <Praat h={volgend.hoofdstuk} c={c} />
      <Voorproefje h={volgend.hoofdstuk} gids={gids} kids={kids} open />
      <p style={{ margin: ".6rem 0 0", display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
        <button className="secondary" onClick={() => zetOpen(volgend.hoofdstuk.id, true)}>Nu al openzetten</button>
        {volgend.hoofdstuk.ouder.link && <Link className="btn secondary" to={volgend.hoofdstuk.ouder.link.pad}>{volgend.hoofdstuk.ouder.link.label}</Link>}
      </p>
    </div>}

    {kids.length === 0 && <div className="vv-kaart">Voeg eerst een kind toe. <Link to="/kind-toevoegen">Kind toevoegen</Link></div>}

    <h2>Wat de kinderen deden</h2>
    {open.length === 0 && <p className="muted">Het eerste hoofdstuk gaat {wanneer(plan[0].open)} open.</p>}
    {gedaan.map((p) => {
      const nog = kids.filter((k) => !kinderen[k.id]?.[p.hoofdstuk.id]);
      return <div key={p.hoofdstuk.id} className="vv-kaart">
        <strong>{p.hoofdstuk.icoon} {vul(p.hoofdstuk.titel, c)}</strong>
        {kids.filter((k) => kinderen[k.id]?.[p.hoofdstuk.id]).map((k) =>
          <KindAntwoord key={k.id} kind={k} h={p.hoofdstuk} a={kinderen[k.id][p.hoofdstuk.id]} gids={gids} />)}
        {nog.length > 0 && <p className="muted" style={{ margin: ".5rem 0 0", fontSize: ".9rem" }}>Nog niet gedaan: {nog.map((k) => k.display_name).join(", ")}</p>}
        <details style={{ marginTop: ".5rem" }}><summary>💬 Praatkaartje voor aan tafel</summary><Praat h={p.hoofdstuk} c={c} /></details>
      </div>;
    })}
    {nietGedaan.length > 0 && <div className="vv-kaart">
      <strong>Open, maar nog door niemand gedaan</strong>
      <p style={{ margin: ".3rem 0 0" }}>{nietGedaan.map((p) => <span key={p.hoofdstuk.id} className="vv-pill">{p.hoofdstuk.icoon} {vul(p.hoofdstuk.titel, c)}</span>)}</p>
      <p className="muted" style={{ margin: ".4rem 0 0", fontSize: ".9rem" }}>Geen haast: één hoofdstuk per keer is genoeg. Samen doen werkt het best.</p>
    </div>}

    <h2>Alle hoofdstukken</h2>
    <p className="muted">Gaat het te snel of te langzaam? Zet een hoofdstuk eerder open, of weer dicht.</p>
    <ul className="vv-lijst">
      {(alles ? plan : plan.slice(0, 6)).map((p) => <li key={p.hoofdstuk.id}>
        <span style={{ fontSize: "1.4rem" }}>{p.hoofdstuk.icoon}</span>
        <span><strong>{vul(p.hoofdstuk.titel, c)}</strong><br />
          {p.eerderOpen ? <button className="link" onClick={() => zetOpen(p.hoofdstuk.id, false)}>weer dichtzetten</button>
            : !p.isOpen ? <button className="link" onClick={() => zetOpen(p.hoofdstuk.id, true)}>nu openzetten</button> : null}</span>
        <span className="vv-datum">{p.isOpen ? (p.eerderOpen ? "eerder open" : "open") : wanneer(p.open)}</span>
        <div className="vv-lijst-voorproef"><Voorproefje h={p.hoofdstuk} gids={gids} kids={kids} /></div>
      </li>)}
    </ul>
    {!alles && plan.length > 6 && <p><button className="secondary" onClick={() => setAlles(true)}>Toon alle {plan.length}</button></p>}

    {kids.length > 0 && <p style={{ marginTop: "1.5rem" }}>{kids.map((k) =>
      <button key={k.id} className="secondary" style={{ marginRight: ".5rem" }}
        onClick={() => { startPreview(k.id); nav("/kind/verhuizen"); }}>👀 Bekijk als {k.display_name}</button>)}</p>}
    <p className="muted" style={{ fontSize: ".9rem" }}>🔒 Wat je kinderen kiezen en schrijven, zien alleen jullie als ouders. Het verhaal geeft geen speeltijd:
      gevoelens zijn geen klusje. Je kind krijgt wel een stempel op zijn verhaalpad.</p>
  </div></>;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Het hele hoofdstuk vooraf lezen en beluisteren (met de stem van Nestmundo), zodat een ouder zich kan voorbereiden.
// Per taalniveau: jong (3-7) of oud (8-12), standaard dat van het eerste kind. De naam van het kind wordt niet uitgesproken.
function Voorproefje({ h, gids, kids, open }: { h: Hoofdstuk; gids: Gids; kids: Member[]; open?: boolean }) {
  const nav = useNavigate();
  const banden = [...new Set(kids.map((k) => isJong(memberAgeLevel(k)) ? "jong" : "oud"))];
  const [niveau, setNiveau] = useState<"jong" | "oud">((banden[0] as "jong" | "oud") ?? "jong");
  const [speelt, setSpeelt] = useState(false);
  useEffect(() => () => stilte(), []);
  const band: AgeBand = niveau === "jong" ? "6-7" : "8-9";
  const kind = kids.find((k) => (isJong(memberAgeLevel(k)) ? "jong" : "oud") === niveau);
  const c: Context = { naam: kind?.display_name ?? "je kind", band, geboortejaar: kind?.birth_year, route: gids.route, vertrek: gids.vertrek ? datum(gids.vertrek) : null };
  const regels = h[niveau];
  const wie = vertellerVan(h, band);
  const stem = wie === "kiko" ? "nesto" : wie;
  const luister = async () => {
    if (speelt) { stilte(); setSpeelt(false); return; }
    setSpeelt(true);
    let laatste: Promise<void> = Promise.resolve();
    regels.forEach((r, i) => { laatste = spreek(vulStem(r, c), "nl", { karakter: stem, wacht: i > 0 }); });
    await laatste;
    setSpeelt(false);
  };
  return <details className="vv-voorproef" open={open}>
    <summary>📖 Bekijk, lees of luister het hele hoofdstuk</summary>
    {banden.length > 1 && <p className="vv-niveaus">
      {(["jong", "oud"] as const).map((n) => <button key={n} className={niveau === n ? "" : "secondary"} onClick={() => { stilte(); setSpeelt(false); setNiveau(n); }}>
        {n === "jong" ? "3 tot 7 jaar" : "8 tot 12 jaar"}</button>)}
    </p>}
    <p style={{ margin: ".5rem 0", display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
      {kids.map((k) => <button key={k.id} onClick={() => { stilte(); startPreview(k.id); nav(`/kind/verhuizen/${h.id}`); }}>
        👀 Bekijk zoals {k.display_name} het ziet</button>)}
      <button className={kids.length ? "secondary" : ""} onClick={luister}>{speelt ? "⏹ Stoppen" : "🔊 Alleen luisteren"}</button>
    </p>
    <p className="muted" style={{ margin: "0 0 .3rem", fontSize: ".9rem" }}>{karakterNaam(wie, "nl")} vertelt:</p>
    {regels.map((r, i) => <p key={i} className="vv-regel">{vul(r, c)}</p>)}
    <p className="muted" style={{ margin: ".6rem 0 .2rem", fontSize: ".9rem" }}>Daarna doet je kind:</p>
    <ul className="vv-praat">{h.opdrachten.map((o, i) => <li key={i}>{opdrachtTekst(o, band, c)}</li>)}</ul>
  </details>;
}

function opdrachtTekst(o: Hoofdstuk["opdrachten"][number], band: AgeBand, c: Context): React.ReactNode {
  const v = vul(opdrachtVraag(o, band), c);
  switch (o.soort) {
    case "kies": return <>{v}<br />{o.opties.map((x) => <span key={x.id} className="vv-pill">{x.emoji} {vul(x.label, c)}</span>)}
      {o.max ? <span className="muted"> (hooguit {o.max})</span> : null}</>;
    case "gevoel": return <>{v}<br />{GEVOELENS.map((g) => <span key={g.id} className="vv-pill">{g.emoji} {g.label}</span>)}</>;
    case "dagboek": return isJong(band) ? <>Tekenen: {v}</> : <>Dagboek (schrijven, mag overslaan): {v}</>;
    case "teken": return <>Tekenen (of later): {v}</>;
    case "dag": return <>{v} Je kind kiest een dag van de week.</>;
    case "route": return <>Een kaartje met de reis van {c.route.van === "anders" ? "jullie oude land" : LANDEN[c.route.van].naam} naar {LANDEN[c.route.naar].naam}.</>;
    case "weetjes": return <>Weetjes over {LANDEN[c.route.naar].naam}: {weetjesVoor(c.route.naar).map((w) => w.tekst).join(" ")}</>;
    case "woordjes": return <>Eerste woordjes: {woordjesVoor(c.route.naar).woorden.map((w) => `${w.vreemd} (${w.nl})`).join(", ")}.</>;
    case "aftellen": return <>Aftellen: hoeveel nachtjes nog tot de reis.</>;
    case "reisdag": return <>Zo gaat de reisdag: dozen, koffer, zwaaien, reizen, aankomen, eerste nacht.</>;
  }
}

function Praat({ h, c }: { h: Hoofdstuk; c: Context }) {
  return <ul className="vv-praat">{h.ouder.praat.map((v) => <li key={v}>{vul(v, c)}</li>)}</ul>;
}

function KindAntwoord({ kind, h, a, gids }: { kind: Member; h: Hoofdstuk; a?: Antwoord; gids: Gids }) {
  const c: Context = { naam: kind.display_name, band: memberAgeLevel(kind), geboortejaar: kind.birth_year, route: gids.route, vertrek: gids.vertrek ? datum(gids.vertrek) : null };
  if (!a) return <div className="vv-kind">{kind.avatar} <strong>{kind.display_name}</strong> <span className="muted">heeft dit nog niet gedaan</span></div>;
  const pills: React.ReactNode[] = [];
  for (const o of h.opdrachten) {
    if (o.soort === "kies") for (const id of (a[o.key] as string[] | undefined) ?? []) {
      const x = o.opties.find((y) => y.id === id); if (x) pills.push(<span key={o.key + id} className="vv-pill">{x.emoji} {vul(x.label, c)}</span>);
    }
  }
  const gevoel = ((a.gevoel as string[] | undefined) ?? []).map((g) => GEVOELENS.find((x) => x.id === g)).filter(Boolean);
  const dag = DAGEN.find((d) => d.id === a.dag);
  return <div className="vv-kind">
    {kind.avatar} <strong>{kind.display_name}</strong>
    {a._klaar && <span className="muted" style={{ fontSize: ".85rem" }}> · {new Date(a._klaar).toLocaleDateString("nl-NL", { day: "numeric", month: "short" })}</span>}
    <div>
      {pills}
      {gevoel.map((g) => <span key={g!.id} className={`vv-pill ${["verdrietig", "boos", "spannend"].includes(g!.id) ? "zwaar" : ""}`}>{g!.emoji} {g!.label}</span>)}
      {dag && <span className="vv-pill">📞 bellen op {dag.lang}</span>}
      {a.teken === "ja" && <span className="vv-pill">🎨 maakte een tekening (<Link to="/tekeningen">bekijk</Link>)</span>}
    </div>
    {typeof a.dagboek === "string" && a.dagboek.trim() && <p className="vv-dagboek">“{a.dagboek.trim()}”</p>}
    {gevoel.some((g) => ["verdrietig", "boos", "spannend"].includes(g!.id)) &&
      <p className="muted" style={{ margin: ".3rem 0 0", fontSize: ".9rem" }}>Tip: vraag rustig hoe het gaat en vertel wat jij zelf voelt. Oplossen hoeft niet.</p>}
  </div>;
}
