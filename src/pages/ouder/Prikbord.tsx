import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { MeldReactie } from "../../components/PlekReacties";
import { useSession } from "../../lib/session";
import { taalnaam, ui, uiv } from "../../lib/taalpakket";
import { errText, supabase } from "../../lib/supabase";
import { bewaarUitje, isNetwerkFout, leesUitje, metLimiet } from "../../lib/offline";
import {
  REGIOS, SOORTEN, STANDAARD_REGIO, VOORBEELD, hoeLang, regioVan, soortVan, type Soort,
} from "../../lib/prikbord";

// Prikbord (alleen voor ouders, mobile first), voor nu één per land (Spanje, Nederland, Duitsland, Engeland): hulpvragen, tips, samen iets doen, spullen en lenen.
// Privacy: andere gezinnen zien alleen je voornaam als je dat wilt, anders "Een gezin". Nummers, e-mail en links
// halen we uit openbare berichten. Je nummer delen kan alleen privé, met het gezin dat het bericht plaatste.

interface Rij {
  id: string; bericht_id: string | null; soort: Soort | null; titel: string | null; tekst: string; plaats: string | null;
  naam: string | null; created_at: string; van_ons: boolean; prive: boolean; prive_aan_ons: boolean; status: string;
  mag_terugzetten: boolean; geregeld: boolean; verlopen: boolean; taal: string | null;
  vertaling_titel: string | null; vertaling_tekst: string | null; nieuw: boolean;
}

const NAAM_KEY = "nestmundo.prikbord.toonNaam";
const leesToonNaam = () => { try { return localStorage.getItem(NAAM_KEY) === "1"; } catch { return false; } };
const bewaarToonNaam = (aan: boolean) => { try { localStorage.setItem(NAAM_KEY, aan ? "1" : "0"); } catch { /* niets */ } };

// Aantal nieuwe reacties op onze berichten (of privé aan ons), voor het bolletje op het startscherm.
export function usePrikbordNieuw() {
  const { member } = useSession();
  const [aantal, setAantal] = useState(0);
  useEffect(() => {
    if (!member) return;
    const laad = async () => {
      const { data, error } = await metLimiet(supabase.rpc("prikbord_nieuw"));
      if (!error) setAantal((data as number) ?? 0);
    };
    laad();
    window.addEventListener("prikbord-gezien", laad);
    return () => window.removeEventListener("prikbord-gezien", laad);
  }, [member]);
  return aantal;
}

export default function Prikbord() {
  const { family, member, session } = useSession();
  const uid = session?.user.id ?? "";
  const taal = (member?.language || family?.language || "nl").slice(0, 2);
  const [params, setParams] = useSearchParams();
  const [regio, setRegio] = useState<string | undefined>(undefined); // undefined = nog laden
  const [lijst, setLijst] = useState<Rij[]>([]);
  const [offlineSinds, setOfflineSinds] = useState<string | null>(null);
  const [geladen, setGeladen] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [schrijven, setSchrijven] = useState(false);
  const [melden, setMelden] = useState<Rij | null>(null);
  const [melding, setMelding] = useState("");
  const [err, setErr] = useState("");
  const filter = soortVan(params.get("soort"))?.id ?? "alle";

  // Regio van het gezin ophalen (of van dit toestel als er geen internet is).
  useEffect(() => {
    if (!family) return;
    (async () => {
      const { data, error } = await metLimiet(supabase.rpc("prikbord_mijn_regio", { p_family_id: family.id }));
      if (error) {
        const oud = uid ? leesUitje<string>(uid, "prikbord", "regio") : null;
        setRegio(regioVan(oud?.data)?.id ?? STANDAARD_REGIO);
        return;
      }
      setRegio(regioVan(data as string | null)?.id ?? STANDAARD_REGIO);
    })();
  }, [family, uid]);

  const laad = useCallback(async (vertaal = true) => {
    if (!regio) return;
    const { data, error } = await metLimiet(supabase.rpc("prikbord_berichten", { p_regio: regio, p_taal: taal }));
    setGeladen(true);
    if (error && isNetwerkFout(error)) {
      const oud = uid ? leesUitje<Rij[]>(uid, "prikbord", regio) : null;
      setOfflineSinds(oud?.tijd ?? "");
      setLijst(oud?.data ?? []);
      return;
    }
    if (error) return setErr(errText(error));
    const l = (data as Rij[]) ?? [];
    setLijst(l); setOfflineSinds(null);
    if (uid) bewaarUitje(uid, "prikbord", regio, l);
    if (vertaal) {
      supabase.rpc("prikbord_gezien").then(() => window.dispatchEvent(new Event("prikbord-gezien")));
      if (l.some((b) => b.status === "zichtbaar" && !b.prive && !b.vertaling_tekst && b.taal !== taal)) {
        const { data: v, error: ve } = await supabase.functions.invoke("vertaal-tips", { body: { prikbord_regio: regio, taal } });
        if (!ve && (v as { vertaald?: number })?.vertaald) laad(false);
      }
    }
  }, [regio, taal, uid]);
  useEffect(() => { laad(); }, [laad]);

  const berichten = useMemo(() => lijst.filter((b) => !b.bericht_id && (filter === "alle" || b.soort === filter))
    .sort((a, b) => Number(a.geregeld || a.verlopen) - Number(b.geregeld || b.verlopen) || b.created_at.localeCompare(a.created_at)), [lijst, filter]);
  const reactiesBij = (id: string) => lijst.filter((r) => r.bericht_id === id).sort((a, b) => a.created_at.localeCompare(b.created_at));

  // Wisselen tussen de landen. We onthouden de keuze voor de volgende keer.
  function kiesRegio(id: string) {
    if (id === regio) return;
    setRegio(id); setGeladen(false); setLijst([]); setOpen(null);
    if (uid) bewaarUitje(uid, "prikbord", "regio", id);
    if (family) supabase.rpc("zet_prikbord_regio", { p_family_id: family.id, p_regio: id }).then(() => {});
  }
  const kiesFilter = (id: string) => setParams(id === "alle" ? {} : { soort: id }, { replace: true });
  const online = offlineSinds === null;
  const r = regioVan(regio);

  if (!regio) return <><TopBar /><div className="wrap"><p className="muted">{ui("ui.ouder.prikbord.even_laden")}</p></div></>;

  return (
    <>
      <TopBar />
      <div className="wrap pb">
        <p><Link to="/">{ui("ui.ouder.prikbord.terug")}</Link></p>
        <h1 className="pb-h1">{ui("ui.ouder.prikbord.prikbord")}{" "}{r?.naam}</h1>
        <div className="pb-landen" role="tablist" aria-label={ui("ui.ouder.prikbord.land")}>
          {REGIOS.map((x) => <button key={x.id} role="tab" aria-selected={regio === x.id} className={regio === x.id ? "on" : ""}
            onClick={() => kiesRegio(x.id)}><span aria-hidden="true">{x.vlag}</span>{x.naam}</button>)}
        </div>
        <p className="muted" style={{ margin: ".4rem 0 0" }}>{ui("ui.ouder.prikbord.van_en_voor_ouders_vraag")}{" "}{r?.naam}{" "}{ui("ui.ouder.prikbord.al_kent_kinderen_zien_het")}</p>
        <div className="pb-filters" role="tablist" aria-label={ui("ui.ouder.prikbord.soort_bericht")}>
          <button role="tab" aria-selected={filter === "alle"} className={`chip ${filter === "alle" ? "on" : ""}`} onClick={() => kiesFilter("alle")}>{ui("ui.ouder.prikbord.alles")}</button>
          {SOORTEN.map((s) => (
            <button key={s.id} role="tab" aria-selected={filter === s.id} className={`chip ${filter === s.id ? "on" : ""}`} onClick={() => kiesFilter(s.id)}>
              {s.icoon} {s.kort}
            </button>
          ))}
        </div>
        {melding && <div className="ok">{melding}</div>}
        {err && <div className="error">{err}</div>}
        {!online && <p className="muted">{uiv("ui.ouder.prikbord.geen_internet_a", { a: offlineSinds ? ui("ui.ouder.prikbord.je_ziet_het_prikbord_van") : ui("ui.ouder.prikbord.open_het_prikbord_een_keer") })}</p>}
        {geladen && online && berichten.length === 0 && <div className="card pb-leeg">
          <p><strong>{uiv("ui.ouder.prikbord.nog_niets_op_het_prikborda", { a: filter === "alle" ? "" : ` bij ${soortVan(filter)?.kort.toLowerCase()}` })}</strong></p>
          <p className="muted">{uiv("ui.ouder.prikbord.zet_er_als_eerste_iets", { titel: VOORBEELD[(filter === "alle" ? "samen" : filter) as Soort].titel })}</p>
        </div>}
        {berichten.map((b) => (
          <Kaart key={b.id} b={b} reacties={reactiesBij(b.id)} open={open === b.id} online={online}
            wissel={() => setOpen(open === b.id ? null : b.id)}
            melden={(x) => { setMelding(""); setMelden(x); }}
            klaar={(m) => { setMelding(m); setErr(""); laad(false); }}
            fout={(e) => setErr(e)} />
        ))}
        <p className="muted pb-voet">{ui("ui.ouder.prikbord.berichten_blijven_60_dagen_staan")}</p>
        {online && <button className="pb-plus" onClick={() => { setMelding(""); setSchrijven(true); }}>{ui("ui.ouder.prikbord.bericht_plaatsen")}</button>}
      </div>
      {schrijven && family && <NieuwBericht regio={regio} soort={filter === "alle" ? null : filter as Soort} sluit={() => setSchrijven(false)}
        geplaatst={(m) => { setSchrijven(false); setMelding(m); kiesFilter("alle"); laad(); }} />}
      {melden && <MeldReactie reactie={{ id: melden.id, tekst: melden.titel ? `${melden.titel}: ${melden.tekst}` : melden.tekst }}
        rpc="meld_prikbord_bericht" wat={melden.bericht_id ? "reactie" : "bericht"} sluit={() => setMelden(null)} gemeld={() => {
          setMelden(null);
          setMelding(ui("ui.ouder.prikbord.bedankt_voor_je_melding_het"));
          laad(false);
        }} />}
    </>
  );
}

function Naam({ x }: { x: Rij }) {
  return <>{x.van_ons ? (x.naam ? `${x.naam} (jullie)` : ui("ui.ouder.prikbord.jullie")) : (x.naam ?? ui("ui.ouder.prikbord.een_gezin"))}</>;
}

function Kaart({ b, reacties, open, online, wissel, melden, klaar, fout }: {
  b: Rij; reacties: Rij[]; open: boolean; online: boolean;
  wissel: () => void; melden: (x: Rij) => void; klaar: (melding: string) => void; fout: (e: string) => void;
}) {
  const { family } = useSession();
  const s = soortVan(b.soort);
  const [origineel, setOrigineel] = useState(false);
  const [tekst, setTekst] = useState("");
  const [prive, setPrive] = useState(false);
  const [aan, setAan] = useState<Rij | null>(null);
  const [toonNaam, setToonNaam] = useState(leesToonNaam);
  const [bezig, setBezig] = useState(false);
  const vertaald = !!b.vertaling_tekst && !origineel;
  const nieuw = reacties.filter((x) => x.nieuw).length;
  const dicht = b.geregeld || b.verlopen || b.status !== "zichtbaar";

  async function reageer() {
    if (!family || !tekst.trim()) return;
    setBezig(true);
    bewaarToonNaam(toonNaam);
    const isPrive = prive || !!aan;
    const { data, error } = await supabase.rpc("plaats_prikbord_reactie", {
      p_family_id: family.id, p_bericht_id: b.id, p_tekst: tekst, p_prive: isPrive, p_aan_reactie: aan?.id ?? null, p_toon_naam: toonNaam,
    });
    setBezig(false);
    if (error) return fout(isNetwerkFout(error) ? ui("ui.ouder.prikbord.geen_internet_niet_geplaatst_probeer") : errText(error));
    const r = (data as { aangepast: boolean }[] | null)?.[0];
    setTekst(""); setPrive(false); setAan(null);
    klaar(isPrive ? ui("ui.ouder.prikbord.prive_verstuurd_alleen_jullie_twee")
      : r?.aangepast ? ui("ui.ouder.prikbord.geplaatst_we_hebben_namen_nummers")
      : "Geplaatst.");
  }
  async function rpc(naam: string, args: Record<string, unknown>, m: string) {
    const { error } = await supabase.rpc(naam, args);
    if (error) return fout(errText(error));
    klaar(m);
  }
  const weg = (x: Rij) => confirm(x.bericht_id ? ui("ui.ouder.prikbord.deze_reactie_verwijderen") : ui("ui.ouder.prikbord.dit_bericht_verwijderen_de_reacties"))
    && rpc("verwijder_prikbord_bericht", { p_id: x.id }, "Verwijderd.");

  const Regel = ({ x }: { x: Rij }) => (
    <p className="pb-meta">
      <span><Naam x={x} />{x.prive && <> · 🔒 {x.van_ons ? ui("ui.ouder.prikbord.prive_verstuurd") : ui("ui.ouder.prikbord.prive_aan_jullie")}</>}</span>
      {online && <span>{x.van_ons
        ? <button className="link" onClick={() => weg(x)}>{ui("ui.ouder.prikbord.verwijderen")}</button>
        : <button className="link" onClick={() => melden(x)}>{ui("ui.ouder.prikbord.melden")}</button>}</span>}
    </p>
  );
  const Verborgen = ({ x }: { x: Rij }) => x.status === "verborgen" ? <p className="error" style={{ margin: ".3rem 0" }}>{ui("ui.ouder.prikbord.verborgen_na_een_melding_alleen")}{x.mag_terugzetten && <> <button className="link" onClick={() => rpc("zet_prikbord_bericht_terug", { p_id: x.id }, "Teruggezet.")}>{ui("ui.ouder.prikbord.terugzetten")}</button></>}
  </p> : null;

  return (
    <article className={`card pb-kaart ${dicht ? "dicht" : ""}`}>
      <button className="pb-kaart-knop" aria-expanded={open} onClick={wissel}>
        <span className="pb-boven">
          {s && <span className="pb-soort" style={{ color: s.kleur, background: s.bg }}>{s.icoon} {s.label}</span>}
          <span className="pb-waar">{b.plaats ? `${b.plaats} · ` : ""}{hoeLang(b.created_at)}</span>
        </span>
        <strong className="pb-titel">{vertaald && b.vertaling_titel ? b.vertaling_titel : b.titel}</strong>
        <span className="pb-tekst">{vertaald ? b.vertaling_tekst : b.tekst}</span>
        {b.vertaling_tekst && <span className="pb-vertaald">{origineel ? ui("ui.ouder.prikbord.origineel") : uiv("ui.ouder.prikbord.vertaald_uit_a", { a: taalnaam(b.taal, undefined, true) ?? ui("ui.ouder.prikbord.een_andere_taal") })}</span>}
        <span className="pb-onder">
          <span><Naam x={b} /></span>
          <span>{b.geregeld ? "✓ Geregeld" : b.verlopen ? ui("ui.ouder.prikbord.verlopen")
            : nieuw ? <span className="pb-nieuw">{uiv("ui.ouder.prikbord.nieuw_nieuw", { nieuw })}</span>
            : `💬 ${reacties.length ? `${reacties.length} ${reacties.length === 1 ? "reactie" : "reacties"}` : ui("ui.ouder.prikbord.reageren")}`}</span>
        </span>
      </button>

      {open && <div className="pb-open">
        {b.vertaling_tekst && <button className="link" onClick={() => setOrigineel(!origineel)}>{origineel ? ui("ui.ouder.prikbord.toon_vertaling") : ui("ui.ouder.prikbord.toon_origineel")}</button>}
        <Regel x={b} />
        <Verborgen x={b} />
        {b.verlopen && b.van_ons && <p className="muted">{ui("ui.ouder.prikbord.dit_bericht_is_verlopen_en")}{" "}{online &&
          <button className="link" onClick={() => rpc("verleng_prikbord_bericht", { p_id: b.id }, "Het bericht staat weer 60 dagen op het prikbord.")}>{ui("ui.ouder.prikbord.nog_60_dagen_laten_staan")}</button>}</p>}
        {online && b.van_ons && b.status === "zichtbaar" && !b.verlopen && <button className="gv-volg gv-oplos"
          onClick={() => rpc("zet_prikbord_geregeld", { p_id: b.id, p_geregeld: !b.geregeld },
            b.geregeld ? "Het bericht staat weer open voor reacties." : "Fijn dat het geregeld is! Er kunnen geen nieuwe reacties meer bij.")}>
          {b.geregeld ? ui("ui.ouder.prikbord.weer_openzetten") : ui("ui.ouder.prikbord.geregeld_sluit_bericht")}
        </button>}

        {reacties.length > 0 && <div className="pb-reacties">
          {reacties.map((x) => <div key={x.id} className={`pb-reactie ${x.prive ? "prive" : ""} ${x.nieuw ? "nieuw" : ""}`}>
            {x.nieuw && <span className="gv-nieuw">{ui("ui.ouder.prikbord.nieuw")}</span>}
            <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{x.vertaling_tekst && !origineel ? x.vertaling_tekst : x.tekst}</p>
            <Regel x={x} />
            <Verborgen x={x} />
            {online && b.van_ons && !x.van_ons && !dicht && x.status === "zichtbaar" &&
              <button className="link" onClick={() => { setAan(x); setPrive(true); }}>{ui("ui.ouder.prikbord.prive_antwoorden")}</button>}
          </div>)}
        </div>}

        {online && !dicht && <div className="pb-reageer">
          <label htmlFor={`pb-r-${b.id}`}>{aan ? <>{uiv("ui.ouder.prikbord.prive_aan_a", { a: aan.naam ?? ui("ui.ouder.prikbord.dit_gezin") })}</> : ui("ui.ouder.prikbord.jouw_reactie")}</label>
          <textarea id={`pb-r-${b.id}`} value={tekst} maxLength={1000} onChange={(e) => setTekst(e.target.value)} style={{ minHeight: 64 }}
            placeholder={prive || aan ? ui("ui.ouder.prikbord.hier_mag_je_je_telefoonnummer") : ui("ui.ouder.prikbord.bijv_wij_gaan_mee_of")} />
          {!b.van_ons && <label className="pb-vink">
            <input type="checkbox" checked={prive} onChange={(e) => setPrive(e.target.checked)} />
            <span>{ui("ui.ouder.prikbord.prive_alleen_het_gezin_dat")}</span>
          </label>}
          <label className="pb-vink">
            <input type="checkbox" checked={toonNaam} onChange={(e) => setToonNaam(e.target.checked)} />
            <span>{ui("ui.ouder.prikbord.toon_mijn_voornaam_anders_staat")}</span>
          </label>
          <div className="row">
            <button disabled={bezig || !tekst.trim()} onClick={reageer}>{prive || aan ? ui("ui.ouder.prikbord.prive_versturen") : ui("ui.ouder.prikbord.reageren")}</button>
            {aan && <button className="link" onClick={() => { setAan(null); setPrive(false); }}>{ui("ui.ouder.prikbord.toch_openbaar")}</button>}
          </div>
          {!prive && !aan && <p className="muted" style={{ margin: ".3rem 0 0" }}>{ui("ui.ouder.prikbord.openbaar_telefoonnummers_e_mailadressen")}</p>}
        </div>}
      </div>}
    </article>
  );
}

function NieuwBericht({ regio, soort: start, sluit, geplaatst }: {
  regio: string; soort: Soort | null; sluit: () => void; geplaatst: (melding: string) => void;
}) {
  const { family } = useSession();
  const [soort, setSoort] = useState<Soort | null>(start);
  const [titel, setTitel] = useState("");
  const [tekst, setTekst] = useState("");
  const [plaats, setPlaats] = useState("");
  const [toonNaam, setToonNaam] = useState(leesToonNaam);
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);
  const vb = VOORBEELD[soort ?? "samen"];

  async function plaats_() {
    if (!family) return;
    if (!soort) return setErr(ui("ui.ouder.prikbord.kies_wat_voor_bericht_het"));
    if (!titel.trim() || !tekst.trim()) return setErr(ui("ui.ouder.prikbord.vul_een_titel_en_je"));
    setErr(""); setBezig(true);
    bewaarToonNaam(toonNaam);
    const { data, error } = await supabase.rpc("plaats_prikbord_bericht", {
      p_family_id: family.id, p_regio: regio, p_soort: soort, p_titel: titel, p_tekst: tekst, p_plaats: plaats || null, p_toon_naam: toonNaam,
    });
    setBezig(false);
    if (error) return setErr(isNetwerkFout(error) ? ui("ui.ouder.prikbord.geen_internet_niet_geplaatst_probeer") : errText(error));
    const r = (data as { aangepast: boolean }[] | null)?.[0];
    geplaatst(r?.aangepast
      ? ui("ui.ouder.prikbord.je_bericht_staat_op_het")
      : ui("ui.ouder.prikbord.je_bericht_staat_op_het_2"));
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="pb-nieuw-titel">
      <div className="card pb-blad">
        <h2 id="pb-nieuw-titel">{ui("ui.ouder.prikbord.bericht_plaatsen_2")}</h2>
        <p className="muted" style={{ marginTop: 0 }}>{ui("ui.ouder.prikbord.wat_wil_je_op_het")}</p>
        <div className="pb-soortkeuze">
          {SOORTEN.map((s) => <button key={s.id} className={`chip ${soort === s.id ? "on" : ""}`} aria-pressed={soort === s.id}
            onClick={() => setSoort(s.id)}>{s.icoon} {s.label}</button>)}
        </div>
        <label htmlFor="pb-titel">{ui("ui.ouder.prikbord.titel")}</label>
        <input id="pb-titel" type="text" value={titel} maxLength={80} onChange={(e) => setTitel(e.target.value)} placeholder={vb.titel} />
        <label htmlFor="pb-tekst">{ui("ui.ouder.prikbord.bericht")}</label>
        <textarea id="pb-tekst" value={tekst} maxLength={1000} onChange={(e) => setTekst(e.target.value)} style={{ minHeight: 90 }} placeholder={vb.tekst} />
        <label htmlFor="pb-plaats">{ui("ui.ouder.prikbord.plaats_niet_verplicht")}</label>
        <input id="pb-plaats" type="text" value={plaats} maxLength={40} onChange={(e) => setPlaats(e.target.value)} placeholder={ui("ui.ouder.prikbord.bijv_nerja_of_utrecht_alleen")} />
        <label className="pb-vink">
          <input type="checkbox" checked={toonNaam} onChange={(e) => setToonNaam(e.target.checked)} />
          <span>{ui("ui.ouder.prikbord.toon_mijn_voornaam_anders_staat")}</span>
        </label>
        <p className="muted">{ui("ui.ouder.prikbord.telefoonnummers_e_mailadressen_links_en")}</p>
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ marginTop: ".5rem" }}>
          <button disabled={bezig} onClick={plaats_}>{ui("ui.ouder.prikbord.plaatsen")}</button>
          <button className="secondary" onClick={sluit}>{ui("ui.ouder.prikbord.annuleren")}</button>
        </div>
      </div>
    </div>
  );
}
