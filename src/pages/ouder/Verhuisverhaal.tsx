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
import { ui, uiv, datumTaal } from "../../lib/taalpakket";

const fmt = (d: Date) => d.toLocaleDateString(datumTaal(), { weekday: "long", day: "numeric", month: "long" });
const wanneer = (d: Date) => {
  const n = dagenTussen(vandaag(), d);
  return n <= 0 ? "vandaag" : n === 1 ? "morgen" : n < 7 ? uiv("ui.ouder.verhuisverhaal.over_n_dagen_b", { n, b: fmt(d) }) : fmt(d);
};

function ctxVoor(gids: Gids, naam = ui("ui.ouder.verhuisverhaal.je_kind")): Context {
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
    <strong>{uiv("ui.ouder.verhuisverhaal.a_nieuw_in_het_verhuisverhaal", { a: morgen ? ui("ui.ouder.verhuisverhaal.morgen") : ui("ui.ouder.verhuisverhaal.vandaag"), b: vul(p.hoofdstuk.titel, c) })}</strong>
    <p style={{ margin: ".25rem 0 0" }}>{uiv("ui.ouder.verhuisverhaal.a_lees_hoe_je_je", { a: vul(p.hoofdstuk.ouder.vooraf, c).slice(0, 140) })}</p>
  </Link>;
}

export function VerhaalTegelTekst() {
  const { family } = useSession();
  const { gids } = useVerhaalGezin(family?.id);
  if (!gids?.vertrek) return <span className="muted" style={{ fontSize: ".8rem" }}>{ui("ui.ouder.verhuisverhaal.voor_de_kinderen")}</span>;
  const v = volgendHoofdstuk(gids);
  if (!v) return null;
  const n = dagenTussen(vandaag(), v.open);
  return <span className="muted" style={{ fontSize: ".8rem" }}>{n <= 1 ? ui("ui.ouder.verhuisverhaal.morgen_nieuw") : uiv("ui.ouder.verhuisverhaal.nieuw_over_n_dagen", { n })}</span>;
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

  if (!gids) return <><TopBar /><div className="wrap"><p className="muted">{fout ?? ui("ui.ouder.verhuisverhaal.even_laden")}</p></div></>;
  const c = ctxVoor(gids);

  if (!gids.vertrek) return <><TopBar /><div className="wrap">
    <p><Link to="/">{ui("ui.ouder.verhuisverhaal.terug")}</Link></p>
    <h1>{ui("ui.ouder.verhuisverhaal.verhuisverhaal_voor_de_kinderen")}</h1>
    <div className="vv-kaart">
      <p>{uiv("ui.ouder.verhuisverhaal.in_length_korte_hoofdstukken_bereiden", { length: HOOFDSTUKKEN.length })}</p>
      <p><strong>{ui("ui.ouder.verhuisverhaal.vul_eerst_jullie_vertrekdatum_in")}</strong>{" "}{ui("ui.ouder.verhuisverhaal.dan_begint_het_verhaal")}</p>
      <Link className="btn" to="/verhuisgids">{ui("ui.ouder.verhuisverhaal.naar_de_verhuisgids")}</Link>
    </div>
  </div></>;

  const volgend = volgendHoofdstuk(gids);
  const open = plan.filter((p) => p.isOpen).reverse();
  const isGedaan = (p: Planning) => kids.some((k) => kinderen[k.id]?.[p.hoofdstuk.id]);
  const gedaan = open.filter(isGedaan);
  const nietGedaan = open.filter((p) => !isGedaan(p)).reverse();
  const nachtjes = dagenTussen(vandaag(), datum(gids.vertrek));

  return <><TopBar /><div className="wrap">
    <p><Link to="/">{ui("ui.ouder.verhuisverhaal.terug")}</Link></p>
    <h1>{ui("ui.ouder.verhuisverhaal.verhuisverhaal")}</h1>
    <p className="muted">{uiv("ui.ouder.verhuisverhaal.naar_naam_vertrek_bc_length", { naam: LANDEN[gids.route.naar].naam, b: fmt(datum(gids.vertrek)), c: nachtjes > 0 ? ` · nog ${nachtjes} dagen` : "", length: plan.filter((p) => p.isOpen).length, length2: plan.length })}</p>
    {fout && <p className="error">{fout}</p>}

    {volgend && <div className="vv-kaart vv-binnenkort">
      <strong>🔔 {cap(wanneer(volgend.open))}: {volgend.hoofdstuk.icoon} {vul(volgend.hoofdstuk.titel, c)}</strong>
      <p style={{ margin: ".4rem 0" }}>{vul(volgend.hoofdstuk.ouder.vooraf, c)}</p>
      <Praat h={volgend.hoofdstuk} c={c} />
      <Voorproefje h={volgend.hoofdstuk} gids={gids} kids={kids} open />
      <p style={{ margin: ".6rem 0 0", display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
        <button className="secondary" onClick={() => zetOpen(volgend.hoofdstuk.id, true)}>{ui("ui.ouder.verhuisverhaal.nu_al_openzetten")}</button>
        {volgend.hoofdstuk.ouder.link && <Link className="btn secondary" to={volgend.hoofdstuk.ouder.link.pad}>{volgend.hoofdstuk.ouder.link.label}</Link>}
      </p>
    </div>}

    {kids.length === 0 && <div className="vv-kaart">{ui("ui.ouder.verhuisverhaal.voeg_eerst_een_kind_toe")}{" "}<Link to="/kind-toevoegen">{ui("ui.ouder.verhuisverhaal.kind_toevoegen")}</Link></div>}

    <h2>{ui("ui.ouder.verhuisverhaal.wat_de_kinderen_deden")}</h2>
    {open.length === 0 && <p className="muted">{uiv("ui.ouder.verhuisverhaal.het_eerste_hoofdstuk_gaat_a", { a: wanneer(plan[0].open) })}</p>}
    {gedaan.map((p) => {
      const nog = kids.filter((k) => !kinderen[k.id]?.[p.hoofdstuk.id]);
      return <div key={p.hoofdstuk.id} className="vv-kaart">
        <strong>{p.hoofdstuk.icoon} {vul(p.hoofdstuk.titel, c)}</strong>
        {kids.filter((k) => kinderen[k.id]?.[p.hoofdstuk.id]).map((k) =>
          <KindAntwoord key={k.id} kind={k} h={p.hoofdstuk} a={kinderen[k.id][p.hoofdstuk.id]} gids={gids} />)}
        {nog.length > 0 && <p className="muted" style={{ margin: ".5rem 0 0", fontSize: ".9rem" }}>{uiv("ui.ouder.verhuisverhaal.nog_niet_gedaan_a", { a: nog.map((k) => k.display_name).join(", ") })}</p>}
        <details style={{ marginTop: ".5rem" }}><summary>{ui("ui.ouder.verhuisverhaal.praatkaartje_voor_aan_tafel")}</summary><Praat h={p.hoofdstuk} c={c} /></details>
      </div>;
    })}
    {nietGedaan.length > 0 && <div className="vv-kaart">
      <strong>{ui("ui.ouder.verhuisverhaal.open_maar_nog_door_niemand")}</strong>
      <p style={{ margin: ".3rem 0 0" }}>{nietGedaan.map((p) => <span key={p.hoofdstuk.id} className="vv-pill">{p.hoofdstuk.icoon} {vul(p.hoofdstuk.titel, c)}</span>)}</p>
      <p className="muted" style={{ margin: ".4rem 0 0", fontSize: ".9rem" }}>{ui("ui.ouder.verhuisverhaal.geen_haast_een_hoofdstuk_per")}</p>
    </div>}

    <h2>{ui("ui.ouder.verhuisverhaal.alle_hoofdstukken")}</h2>
    <p className="muted">{ui("ui.ouder.verhuisverhaal.gaat_het_te_snel_of")}</p>
    <ul className="vv-lijst">
      {(alles ? plan : plan.slice(0, 6)).map((p) => <li key={p.hoofdstuk.id}>
        <span style={{ fontSize: "1.4rem" }}>{p.hoofdstuk.icoon}</span>
        <span><strong>{vul(p.hoofdstuk.titel, c)}</strong><br />
          {p.eerderOpen ? <button className="link" onClick={() => zetOpen(p.hoofdstuk.id, false)}>{ui("ui.ouder.verhuisverhaal.weer_dichtzetten")}</button>
            : !p.isOpen ? <button className="link" onClick={() => zetOpen(p.hoofdstuk.id, true)}>{ui("ui.ouder.verhuisverhaal.nu_openzetten")}</button> : null}</span>
        <span className="vv-datum">{p.isOpen ? (p.eerderOpen ? ui("ui.ouder.verhuisverhaal.eerder_open") : "open") : wanneer(p.open)}</span>
        <div className="vv-lijst-voorproef"><Voorproefje h={p.hoofdstuk} gids={gids} kids={kids} /></div>
      </li>)}
    </ul>
    {!alles && plan.length > 6 && <p><button className="secondary" onClick={() => setAlles(true)}>{uiv("ui.ouder.verhuisverhaal.toon_alle_length", { length: plan.length })}</button></p>}

    {kids.length > 0 && <p style={{ marginTop: "1.5rem" }}>{kids.map((k) =>
      <button key={k.id} className="secondary" style={{ marginRight: ".5rem" }}
        onClick={() => { startPreview(k.id); nav("/kind/verhuizen"); }}>{uiv("ui.ouder.verhuisverhaal.bekijk_als_display_name", { display_name: k.display_name })}</button>)}</p>}
    <p className="muted" style={{ fontSize: ".9rem" }}>{ui("ui.ouder.verhuisverhaal.wat_je_kinderen_kiezen_en")}</p>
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
  const c: Context = { naam: kind?.display_name ?? ui("ui.ouder.verhuisverhaal.je_kind"), band, geboortejaar: kind?.birth_year, route: gids.route, vertrek: gids.vertrek ? datum(gids.vertrek) : null };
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
    <summary>{ui("ui.ouder.verhuisverhaal.bekijk_lees_of_luister_het")}</summary>
    {banden.length > 1 && <p className="vv-niveaus">
      {(["jong", "oud"] as const).map((n) => <button key={n} className={niveau === n ? "" : "secondary"} onClick={() => { stilte(); setSpeelt(false); setNiveau(n); }}>
        {n === "jong" ? ui("ui.ouder.verhuisverhaal.3_tot_7_jaar") : ui("ui.ouder.verhuisverhaal.8_tot_12_jaar")}</button>)}
    </p>}
    <p style={{ margin: ".5rem 0", display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
      {kids.map((k) => <button key={k.id} onClick={() => { stilte(); startPreview(k.id); nav(`/kind/verhuizen/${h.id}`); }}>{uiv("ui.ouder.verhuisverhaal.bekijk_zoals_display_name_het", { display_name: k.display_name })}</button>)}
      <button className={kids.length ? "secondary" : ""} onClick={luister}>{speelt ? "⏹ Stoppen" : ui("ui.ouder.verhuisverhaal.alleen_luisteren")}</button>
    </p>
    <p className="muted" style={{ margin: "0 0 .3rem", fontSize: ".9rem" }}>{uiv("ui.ouder.verhuisverhaal.a_vertelt", { a: karakterNaam(wie, "nl") })}</p>
    {regels.map((r, i) => <p key={i} className="vv-regel">{vul(r, c)}</p>)}
    <p className="muted" style={{ margin: ".6rem 0 .2rem", fontSize: ".9rem" }}>{ui("ui.ouder.verhuisverhaal.daarna_doet_je_kind")}</p>
    <ul className="vv-praat">{h.opdrachten.map((o, i) => <li key={i}>{opdrachtTekst(o, band, c)}</li>)}</ul>
  </details>;
}

function opdrachtTekst(o: Hoofdstuk["opdrachten"][number], band: AgeBand, c: Context): React.ReactNode {
  const v = vul(opdrachtVraag(o, band), c);
  switch (o.soort) {
    case "kies": return <>{v}<br />{o.opties.map((x) => <span key={x.id} className="vv-pill">{x.emoji} {vul(x.label, c)}</span>)}
      {o.max ? <span className="muted">{" "}{uiv("ui.ouder.verhuisverhaal.hooguit_max", { max: o.max })}</span> : null}</>;
    case "gevoel": return <>{v}<br />{GEVOELENS.map((g) => <span key={g.id} className="vv-pill">{g.emoji} {g.label}</span>)}</>;
    case "dagboek": return isJong(band) ? <>{uiv("ui.ouder.verhuisverhaal.tekenen_v", { v })}</> : <>{uiv("ui.ouder.verhuisverhaal.dagboek_schrijven_mag_overslaan_v", { v })}</>;
    case "teken": return <>{uiv("ui.ouder.verhuisverhaal.tekenen_of_later_v", { v })}</>;
    case "dag": return <>{uiv("ui.ouder.verhuisverhaal.v_je_kind_kiest_een", { v })}</>;
    case "route": return <>{uiv("ui.ouder.verhuisverhaal.een_kaartje_met_de_reis", { a: c.route.van === "anders" ? ui("ui.ouder.verhuisverhaal.jullie_oude_land") : LANDEN[c.route.van].naam, naam: LANDEN[c.route.naar].naam })}</>;
    case "weetjes": return <>{uiv("ui.ouder.verhuisverhaal.weetjes_over_naam_b", { naam: LANDEN[c.route.naar].naam, b: weetjesVoor(c.route.naar).map((w) => w.tekst).join(" ") })}</>;
    case "woordjes": return <>{uiv("ui.ouder.verhuisverhaal.eerste_woordjes_a", { a: woordjesVoor(c.route.naar).woorden.map((w) => `${w.vreemd} (${w.nl})`).join(", ") })}</>;
    case "aftellen": return <>{ui("ui.ouder.verhuisverhaal.aftellen_hoeveel_nachtjes_nog_tot")}</>;
    case "reisdag": return <>{ui("ui.ouder.verhuisverhaal.zo_gaat_de_reisdag_dozen")}</>;
  }
}

function Praat({ h, c }: { h: Hoofdstuk; c: Context }) {
  return <ul className="vv-praat">{h.ouder.praat.map((v) => <li key={v}>{vul(v, c)}</li>)}</ul>;
}

function KindAntwoord({ kind, h, a, gids }: { kind: Member; h: Hoofdstuk; a?: Antwoord; gids: Gids }) {
  const c: Context = { naam: kind.display_name, band: memberAgeLevel(kind), geboortejaar: kind.birth_year, route: gids.route, vertrek: gids.vertrek ? datum(gids.vertrek) : null };
  if (!a) return <div className="vv-kind">{kind.avatar} <strong>{kind.display_name}</strong> <span className="muted">{ui("ui.ouder.verhuisverhaal.heeft_dit_nog_niet_gedaan")}</span></div>;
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
    {a._klaar && <span className="muted" style={{ fontSize: ".85rem" }}> · {new Date(a._klaar).toLocaleDateString(datumTaal(), { day: "numeric", month: "short" })}</span>}
    <div>
      {pills}
      {gevoel.map((g) => <span key={g!.id} className={`vv-pill ${["verdrietig", "boos", "spannend"].includes(g!.id) ? "zwaar" : ""}`}>{g!.emoji} {g!.label}</span>)}
      {dag && <span className="vv-pill">{uiv("ui.ouder.verhuisverhaal.bellen_op_lang", { lang: dag.lang })}</span>}
      {a.teken === "ja" && <span className="vv-pill">{ui("ui.ouder.verhuisverhaal.maakte_een_tekening")}<Link to="/tekeningen">{ui("ui.ouder.verhuisverhaal.bekijk")}</Link>)</span>}
    </div>
    {typeof a.dagboek === "string" && a.dagboek.trim() && <p className="vv-dagboek">“{a.dagboek.trim()}”</p>}
    {gevoel.some((g) => ["verdrietig", "boos", "spannend"].includes(g!.id)) &&
      <p className="muted" style={{ margin: ".3rem 0 0", fontSize: ".9rem" }}>{ui("ui.ouder.verhuisverhaal.tip_vraag_rustig_hoe_het")}</p>}
  </div>;
}
