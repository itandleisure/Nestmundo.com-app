import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useSession } from "../../../lib/session";
import { memberAgeLevel } from "../../../lib/ageLevel";
import { spreek, haalVooraf, type StemKarakter } from "../../../lib/stem";
import { LANDEN, landVlag, landNaam } from "../../../lib/verhuisgids";
import {
  DAGEN, GEVOELENS, HOOFDSTUKKEN, datum, dagenTussen, isJong, kanSchrijven, opdrachtVraag, planning, spreekIn,
  vandaag, vertellerVan, erbijVan, vul, vulStem, weetjesVoor, woordjesVoor, type Antwoord, type Context, type Hoofdstuk, type Opdracht, type Optie,
} from "../../../lib/verhuisverhaal";
import { useVerhaalKind } from "../../../lib/verhuisverhaalData";
import { nestThema } from "../../../huisstijl/kleuren";
import Welkom from "../../../huisstijl/Welkom";
import Nesto from "../../../huisstijl/Nesto";
import Figuurtje from "../../../huisstijl/Figuurtje";
import { karakterNaam } from "../../../huisstijl/karakters";
import { Confetti } from "../../../huisstijl/Feest";
import "./verhuizen.css";
import { huidigeLeesTaal, ui, uiv } from "../../../lib/taalpakket";

// Alles wordt voorgelezen met de stem van Nestmundo (Daantje). Het verhaal zelf spreekt de verteller;
// zodra de figuren een eigen stem hebben, klinkt die vanzelf (karakter wordt meegegeven).
const lees = (t: string, karakter?: StemKarakter) => { void spreek(t, huidigeLeesTaal(), { karakter }); };
const KLAAR_ZIN = ui("ui.kind.verhuizen.verhuizen.goed_gedaan_je_krijgt_een");
const REACTIE_ZWAAR = ui("ui.kind.verhuizen.verhuizen.dat_mag_alle_gevoelens_zijn");
const REACTIE_FIJN = ui("ui.kind.verhuizen.verhuizen.fijn_dat_je_het_vertelt");
const REIS = [
  { e: "📦", t: ui("ui.kind.verhuizen.verhuizen.de_verhuiswagen_haalt_de_dozen") }, { e: "🧳", t: ui("ui.kind.verhuizen.verhuizen.je_pakt_je_eigen_koffer") },
  { e: "👋", t: ui("ui.kind.verhuizen.verhuizen.we_zwaaien_naar_ons_oude") }, { e: "🚗✈️", t: ui("ui.kind.verhuizen.verhuizen.we_reizen_met_de_auto") },
  { e: "🏡", t: ui("ui.kind.verhuizen.verhuizen.we_komen_aan_in_ons") }, { e: "🛏️", t: ui("ui.kind.verhuizen.verhuizen.je_slaapt_de_eerste_nacht") },
];
const routeZin = (c: Context) => uiv("ui.kind.verhuizen.verhuizen.van_a_naar_naam", { a: c.route.van === "anders" ? ui("ui.kind.verhuizen.verhuizen.ons_oude_land") : landNaam(c.route.van), naam: LANDEN[c.route.naar].naam });

// Haal de stem van de open hoofdstukken (en het volgende) alvast op, zodat het verhaal ook zonder internet klinkt.
async function stemVooraf(hs: Hoofdstuk[], c: Context) {
  const jong = isJong(c.band);
  for (const h of hs) {
    const wie = vertellerVan(h, c.band);
    await haalVooraf((jong ? h.jong : h.oud).map((r) => vulStem(r, c)), huidigeLeesTaal(), wie === "kiko" ? "nesto" : wie);
    const los: string[] = [vul(h.titel, c)];
    for (const o of h.opdrachten) {
      const v = opdrachtVraag(o, c.band);
      if (v) los.push(vul(v, c));
      if (o.soort === "kies" && jong) los.push(...o.opties.map((x) => vul(x.label, c)));
      if (o.soort === "gevoel") los.push(REACTIE_ZWAAR, REACTIE_FIJN, ...(jong ? GEVOELENS.map((g) => g.label) : []));
      if (o.soort === "weetjes") los.push(...weetjesVoor(c.route.naar).map((w) => w.tekst));
      if (o.soort === "reisdag") los.push(...REIS.map((r) => r.t));
      if (o.soort === "route") los.push(routeZin(c));
      if (o.soort === "dag") los.push(...DAGEN.map((d) => d.lang));
    }
    await haalVooraf([...los, KLAAR_ZIN], huidigeLeesTaal());
  }
}

function useVerhaalScherm() {
  const { member, preview } = useSession();
  const band = memberAgeLevel(member);
  const verhaal = useVerhaalKind(member?.id, preview);
  const ctx: Context | null = verhaal.gids?.vertrek ? {
    naam: member?.display_name ?? "", band, geboortejaar: member?.birth_year,
    route: verhaal.gids.route, vertrek: datum(verhaal.gids.vertrek),
  } : null;
  return { member, band, ctx, preview, ...verhaal };
}

// Het verhaalpad: alle hoofdstukken als stenen op een pad, open naar de vertrekdatum.
export function VerhuisPad() {
  const { member, band, ctx, gids, antwoorden, geladen, preview } = useVerhaalScherm();
  const nav = useNavigate();
  const plan = useMemo(() => gids?.vertrek ? planning(datum(gids.vertrek), gids.start ? datum(gids.start) : null, gids.open) : [], [gids]);

  const vooraf = plan.filter((p) => p.isOpen && !antwoorden[p.hoofdstuk.id]).map((p) => p.hoofdstuk)
    .concat(plan.filter((p) => !p.isOpen).slice(0, 1).map((p) => p.hoofdstuk));
  const voorafSleutel = vooraf.map((h) => h.id).join(",");
  useEffect(() => {
    if (ctx && voorafSleutel) void stemVooraf(vooraf, ctx);
  }, [voorafSleutel, ctx?.band, ctx?.route.naar]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!geladen) return <div className={nestThema(member?.age_band)}><div className="wrap"><p className="muted">{ui("ui.kind.verhuizen.verhuizen.even_laden")}</p></div></div>;
  if (!ctx) return <div className={nestThema(member?.age_band)}><div className="wrap">
    <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind">{ui("ui.kind.verhuizen.verhuizen.terug")}</Link></p>
    <Welkom maatje="lina" tekst={ui("ui.kind.verhuizen.verhuizen.ons_verhuisavontuur")} sub={ui("ui.kind.verhuizen.verhuizen.vraag_papa_of_mama_om")}
      voorlezen={() => lees(ui("ui.kind.verhuizen.verhuizen.vraag_papa_of_mama_om"))} stemming="rustig" />
  </div></div>;

  const nachtjes = dagenTussen(vandaag(), ctx.vertrek!);
  const nieuw = plan.find((p) => p.isOpen && !antwoorden[p.hoofdstuk.id]);
  const ballon = nieuw ? uiv("ui.kind.verhuizen.verhuizen.er_staat_een_nieuw_stukje", { a: vul(nieuw.hoofdstuk.titel, ctx) })
    : plan.every((p) => antwoorden[p.hoofdstuk.id]) ? ui("ui.kind.verhuizen.verhuizen.je_hebt_het_hele_verhaal")
    : ui("ui.kind.verhuizen.verhuizen.alles_wat_open_is_heb");
  const jong = isJong(band);

  return (
    <div className={nestThema(member?.age_band)}>
      <div className="wrap vh">
        <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind">{ui("ui.kind.verhuizen.verhuizen.terug")}</Link></p>
        <Welkom maatje="lina" tekst={ui("ui.kind.verhuizen.verhuizen.ons_verhuisavontuur")} sub={ballon} voorlezen={() => lees(ballon)} stemming={nieuw ? "zwaai" : "blij"}
          rechts={<span className="vh-nachtjes">{nachtjes > 0 ? <>{ui("ui.kind.verhuizen.verhuizen.nog")}{" "}<b>{nachtjes}</b> {ui(nachtjes === 1 ? "ui.kind.verhuizen.verhuizen.nachtje" : "ui.kind.verhuizen.verhuizen.nachtjes")}</> : <>{uiv("ui.kind.verhuizen.verhuizen.a_we_wonen_in_naam", { a: landVlag(ctx.route.naar), naam: LANDEN[ctx.route.naar].naam })}</>}</span>} />
        <div className="vh-figuren">{(["mila", "teo", "kiko", "oma", "opa", "lina"] as const).map((f) =>
          <figure key={f}><Figuurtje naam={f} size={f === "kiko" ? 80 : 100} /><figcaption>{karakterNaam(f, huidigeLeesTaal())}</figcaption></figure>)}</div>
        <div className="vh-pad">
          {plan.map((p, i) => {
            const klaar = !!antwoorden[p.hoofdstuk.id];
            const status = klaar ? "klaar" : p.isOpen ? "open" : "dicht";
            const over = dagenTussen(vandaag(), p.open);
            return (
              <button key={p.hoofdstuk.id} type="button" className={`vh-steen ${status} ${i % 2 ? "rechts" : "links"}`}
                disabled={!p.isOpen && !preview}
                onClick={() => nav(`/kind/verhuizen/${p.hoofdstuk.id}`)}
                aria-label={`${vul(p.hoofdstuk.titel, ctx)}${klaar ? ui("ui.kind.verhuizen.verhuizen.klaar_aria") : p.isOpen ? ui("ui.kind.verhuizen.verhuizen.open_aria") : ui("ui.kind.verhuizen.verhuizen.nog_dicht")}`}>
                <span className="vh-rondje">{p.isOpen ? p.hoofdstuk.icoon : "🔒"}{klaar && <span className="vh-stempel">✓</span>}</span>
                <span className="vh-titel">{p.isOpen || !jong ? vul(p.hoofdstuk.titel, ctx) : ""}
                  {!p.isOpen && <small>{jong ? uiv("ui.kind.verhuizen.verhuizen.nog_over_nachtjes", { over }) : uiv(over === 1 ? "ui.kind.verhuizen.verhuizen.over_n_dag" : "ui.kind.verhuizen.verhuizen.over_n_dagen", { n: over })}</small>}
                </span>
              </button>
            );
          })}
          <div className="vh-eind">{landVlag(ctx.route.naar)} 🏡</div>
        </div>
      </div>
    </div>
  );
}

// Eén hoofdstuk: eerst het verhaal, dan de opdrachten, dan een stempel.
export function VerhuisHoofdstuk() {
  const { id } = useParams();
  const { member, band, ctx, gids, antwoorden, geladen, bewaar, preview } = useVerhaalScherm();
  const nav = useNavigate();
  const h = HOOFDSTUKKEN.find((x) => x.id === id);
  const [stap, setStap] = useState(0);
  const [regel, setRegel] = useState(0);
  const [antwoord, setAntwoord] = useState<Antwoord>({});
  const jong = isJong(band);
  const kleuter = band === "3-5";

  useEffect(() => { if (h && antwoorden[h.id]) setAntwoord(antwoorden[h.id]); }, [h, antwoorden]);

  const regels = h && ctx ? (jong ? h.jong : h.oud).map((r) => vul(r, ctx)) : [];
  const stemRegels = h && ctx ? (jong ? h.jong : h.oud).map((r) => vulStem(r, ctx)) : [];
  const verteller = h ? vertellerVan(h, band) : "nesto";
  const zegRegel = () => lees(stemRegels[regel], verteller === "kiko" ? "nesto" : verteller);
  // Kleuters krijgen alles meteen voorgelezen.
  useEffect(() => { if (kleuter && stap === 0 && stemRegels[regel]) zegRegel(); }, [kleuter, stap, regel, stemRegels.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!geladen) return <div className={nestThema(member?.age_band)}><div className="wrap"><p className="muted">{ui("ui.kind.verhuizen.verhuizen.even_laden")}</p></div></div>;
  if (!h || !ctx || !gids) return <div className="wrap"><p><Link to="/kind/verhuizen">{ui("ui.kind.verhuizen.verhuizen.terug_naar_het_verhaal")}</Link></p></div>;
  const isOpen = planning(ctx.vertrek!, gids.start ? datum(gids.start) : null, gids.open).find((p) => p.hoofdstuk.id === h.id)?.isOpen;
  // Een ouder die meekijkt mag elk hoofdstuk al bekijken, ook als het voor het kind nog dicht is.
  if (!isOpen && !preview) return <div className="wrap"><p><Link to="/kind/verhuizen">{ui("ui.kind.verhuizen.verhuizen.dit_stukje_is_nog_niet")}</Link></p></div>;

  const opdrachten = h.opdrachten.map((o): Opdracht => o.soort === "dagboek" && !kanSchrijven(band) ? { soort: "teken", vraag: o.vraag } : o);
  const laatste = opdrachten.length + 1;
  const wie = vertellerVan(h, band);
  const volgende = async () => {
    if (stap === opdrachten.length) await bewaar(h.id, antwoord);
    setStap((s) => s + 1);
    window.scrollTo(0, 0);
  };

  return (
    <div className={nestThema(member?.age_band)}>
      <div className={`wrap vh vh-h ${jong ? "jong" : "oud"}`}>
        <div className="vh-kop">
          <Link className="nest-terug" to="/kind/verhuizen">{ui("ui.kind.verhuizen.verhuizen.verhaal")}</Link>
          <span className="vh-kop-titel">{h.icoon} {vul(h.titel, ctx)}</span>
          <span className="vh-bolletjes">{Array.from({ length: laatste + 1 }, (_, i) => <i key={i} className={i <= stap ? "aan" : ""} />)}</span>
        </div>

        {preview && !isOpen && <p className="vh-ouders">{ui("ui.kind.verhuizen.verhuizen.voorproefje_dit_hoofdstuk_is_voor")}</p>}

        {stap === 0 && <div className="vh-verhaal">
          <Figuurtje naam={wie} size={jong ? 200 : 170} onClick={zegRegel} />
          <div className="vh-ballon" onClick={zegRegel}>
            <p>{regels[regel]}</p>
            <button type="button" className="vh-spk" aria-label={ui("ui.kind.verhuizen.verhuizen.voorlezen")} onClick={(e) => { e.stopPropagation(); zegRegel(); }}>🔊</button>
          </div>
          <div className="vh-erbij">{erbijVan(h, band).map((f) =>
            <figure key={f}><Figuurtje naam={f} size={jong ? 96 : 84} /><figcaption>{karakterNaam(f, huidigeLeesTaal())}</figcaption></figure>)}</div>
          <div className="vh-verder">
            {regel > 0 && <button type="button" className="secondary" onClick={() => setRegel(regel - 1)}>←</button>}
            <button type="button" className="vh-groot" onClick={() => regel < regels.length - 1 ? setRegel(regel + 1) : setStap(1)}>
              {regel < regels.length - 1 ? ui("ui.kind.verhuizen.verhuizen.verder") : ui("ui.kind.verhuizen.verhuizen.ik_doe_mee")}</button>
          </div>
        </div>}

        {stap >= 1 && stap <= opdrachten.length && <OpdrachtScherm key={stap} o={opdrachten[stap - 1]} ctx={ctx} band={band}
          antwoord={antwoord} zet={(k, v) => setAntwoord((a) => ({ ...a, [k]: v }))}
          tekenen={async () => { await bewaar(h.id, { ...antwoord, teken: "ja" }); nav("/kind/leren/tekenen"); }}
          verder={volgende} laatste={stap === opdrachten.length} />}

        {stap === laatste && <div className="vh-klaar">
          <Confetti />
          <Nesto size={150} stemming="blij" onClick={() => lees(KLAAR_ZIN)} />
          <div className="vh-ballon"><p>{KLAAR_ZIN}</p></div>
          <div className="vh-stempel-groot">{h.icoon}<span>✓</span></div>
          <p className="vh-ouders">{ui("ui.kind.verhuizen.verhuizen.papa_of_mama_kan_zien")}</p>
          <button type="button" className="vh-groot" onClick={() => nav("/kind/verhuizen")}>{ui("ui.kind.verhuizen.verhuizen.terug_naar_mijn_pad")}</button>
        </div>}
      </div>
    </div>
  );
}

function OpdrachtScherm({ o, ctx, band, antwoord, zet, verder, laatste, tekenen }: {
  o: Opdracht; ctx: Context; band: Context["band"]; antwoord: Antwoord;
  zet: (k: string, v: string[] | string) => void; verder: () => void; laatste: boolean; tekenen: () => void;
}) {
  const vraag = vul(opdrachtVraag(o, band), ctx);
  const jong = isJong(band);
  useEffect(() => { if (band === "3-5" && vraag) lees(vraag); }, [band, vraag]);
  const knop = <div className="vh-verder"><button type="button" className="vh-groot" onClick={verder}>{laatste ? ui("ui.kind.verhuizen.verhuizen.klaar") : ui("ui.kind.verhuizen.verhuizen.verder")}</button></div>;
  const Vraag = vraag ? <h2 className="vh-vraag" onClick={() => lees(vraag)}>{vraag} <span className="vh-spk klein">🔊</span></h2> : null;

  if (o.soort === "kies" || o.soort === "gevoel") {
    const key = o.soort === "kies" ? o.key : "gevoel";
    const opties: Optie[] = o.soort === "kies" ? o.opties : GEVOELENS;
    const max = o.soort === "kies" ? o.max : undefined;
    const gekozen = (antwoord[key] as string[] | undefined) ?? [];
    const zwaar = o.soort === "gevoel" && gekozen.some((g) => ["verdrietig", "boos", "spannend"].includes(g));
    const reactie = o.soort === "gevoel" && gekozen.length > 0
      ? zwaar ? REACTIE_ZWAAR : REACTIE_FIJN : null;
    return <>
      {Vraag}
      {max && <p className="vh-max">{uiv("ui.kind.verhuizen.verhuizen.length_van_max_gekozen", { length: gekozen.length, max })}</p>}
      <div className={`vh-tegels ${o.soort === "gevoel" ? "gevoel" : ""}`}>
        {opties.map((x) => {
          const aan = gekozen.includes(x.id);
          const vol = !!max && gekozen.length >= max && !aan;
          const label = vul(x.label, ctx);
          return <button key={x.id} type="button" className={`vh-tegel ${aan ? "aan" : ""}`} disabled={vol}
            onClick={() => { zet(key, aan ? gekozen.filter((g) => g !== x.id) : [...gekozen, x.id]); if (!aan && jong) lees(label); }}>
            <span className="vh-emoji">{x.emoji}</span><span>{label}</span>
          </button>;
        })}
      </div>
      {reactie && <div className="vh-reactie" onClick={() => lees(reactie)}><Nesto size={70} stemming="rustig" /><p>{reactie}</p></div>}
      {knop}
    </>;
  }
  if (o.soort === "dagboek") return <>
    {Vraag}
    <textarea className="vh-dagboek" maxLength={600} rows={6} value={(antwoord.dagboek as string) ?? ""}
      onChange={(e) => zet("dagboek", e.target.value)} placeholder={ui("ui.kind.verhuizen.verhuizen.schrijf_hier")} />
    <p className="vh-ouders">{ui("ui.kind.verhuizen.verhuizen.alleen_jij_en_papa_en")}</p>
    {knop}
  </>;
  if (o.soort === "teken") return <>
    {Vraag}
    <div className="vh-teken">
      <button type="button" className="vh-tegel groot" onClick={tekenen}><span className="vh-emoji">🎨</span><span>{ui("ui.kind.verhuizen.verhuizen.ik_ga_het_nu_tekenen")}</span></button>
      <button type="button" className="vh-tegel groot" onClick={verder}><span className="vh-emoji">⏭️</span><span>{ui("ui.kind.verhuizen.verhuizen.later")}</span></button>
    </div>
  </>;
  if (o.soort === "dag") {
    const dag = antwoord.dag as string | undefined;
    return <>
      {Vraag}
      <div className="vh-dagen">{DAGEN.map((d) => <button key={d.id} type="button" className={`vh-dag ${dag === d.id ? "aan" : ""}`}
        onClick={() => { zet("dag", d.id); lees(d.lang); }}>{d.label}<span>{dag === d.id ? "📞" : "·"}</span></button>)}</div>
      {knop}
    </>;
  }
  if (o.soort === "route") {
    const van = ctx.route.van === "anders" ? "🏠" : landVlag(ctx.route.van);
    const t = routeZin(ctx);
    return <>
      <h2 className="vh-vraag" onClick={() => lees(t)}>{ui("ui.kind.verhuizen.verhuizen.hier_gaan_we_heen")}{" "}<span className="vh-spk klein">🔊</span></h2>
      <div className="vh-route" onClick={() => lees(t)}>
        <div className="vh-land"><span>{van}</span>{ctx.route.van === "anders" ? "nu" : landNaam(ctx.route.van)}</div>
        <div className="vh-lijn"><span className="vh-vliegtuig">✈️</span></div>
        <div className="vh-land nieuw"><span>{landVlag(ctx.route.naar)}</span>{LANDEN[ctx.route.naar].naam}</div>
      </div>
      <p className="vh-ouders">{ui("ui.kind.verhuizen.verhuizen.weet_je_hoe_jullie_gaan")}</p>
      {knop}
    </>;
  }
  if (o.soort === "weetjes") return <>
    <h2 className="vh-vraag">{uiv("ui.kind.verhuizen.verhuizen.weetjes_over_naam", { naam: LANDEN[ctx.route.naar].naam })}</h2>
    <div className="vh-weetjes">{weetjesVoor(ctx.route.naar).map((w) => {
      const gezien = ((antwoord.weetjes as string[] | undefined) ?? []).includes(w.emoji);
      return <button key={w.emoji} type="button" className={`vh-weetje ${gezien ? "aan" : ""}`}
        onClick={() => { lees(w.tekst); if (!gezien) zet("weetjes", [...((antwoord.weetjes as string[]) ?? []), w.emoji]); }}>
        <span className="vh-emoji">{w.emoji}</span><span>{w.tekst}</span></button>;
    })}</div>
    <p className="vh-ouders">{ui("ui.kind.verhuizen.verhuizen.tik_op_een_weetje_om")}</p>
    {knop}
  </>;
  if (o.soort === "woordjes") {
    const w = woordjesVoor(ctx.route.naar);
    return <>
      <h2 className="vh-vraag">{ui("ui.kind.verhuizen.verhuizen.tik_en_zeg_het_na")}</h2>
      <div className="vh-tegels">{w.woorden.map((x) => <button key={x.nl} type="button" className="vh-tegel woord"
        onClick={() => spreekIn(x.vreemd, w.stem)}>
        <span className="vh-emoji">{x.emoji}</span><b>{x.vreemd}</b><small>{x.nl}</small></button>)}</div>
      {knop}
    </>;
  }
  if (o.soort === "aftellen") {
    const n = Math.max(0, dagenTussen(vandaag(), ctx.vertrek!));
    const t = n === 0 ? ui("ui.kind.verhuizen.verhuizen.vandaag_gaan_we") : uiv("ui.kind.verhuizen.verhuizen.nog_n_b_slapen", { n, b: ui(n === 1 ? "ui.kind.verhuizen.verhuizen.nachtje" : "ui.kind.verhuizen.verhuizen.nachtjes") });
    return <>
      <h2 className="vh-vraag" onClick={() => lees(t)}>{t} <span className="vh-spk klein">🔊</span></h2>
      <div className="vh-maantjes">{Array.from({ length: Math.min(n, 14) }, (_, i) => <span key={i}>🌙</span>)}{n > 14 && <b>+{n - 14}</b>}<span>✈️</span></div>
      {knop}
    </>;
  }
  // reisdag
  const reis = REIS;
  return <>
    <h2 className="vh-vraag">{ui("ui.kind.verhuizen.verhuizen.zo_gaat_de_reisdag")}</h2>
    <div className="vh-reis">{reis.map((r, i) => <button key={i} type="button" className="vh-reisstap" onClick={() => lees(r.t)}>
      <span className="vh-nr">{i + 1}</span><span className="vh-emoji">{r.e}</span><span>{r.t}</span></button>)}</div>
    {knop}
  </>;
}
