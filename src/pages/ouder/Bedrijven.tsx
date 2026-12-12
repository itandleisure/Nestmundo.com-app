import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { MeldReactie } from "../../components/PlekReacties";
import { useSession } from "../../lib/session";
import { taalnaam, ui, uiv } from "../../lib/taalpakket";
import { errText, supabase } from "../../lib/supabase";
import { bewaarUitje, isNetwerkFout, leesUitje, metLimiet } from "../../lib/offline";
import {
  BEDRIJF_SOORTEN, bedrijfSoortVan, belLink, GIDS_LANDEN, GIDS_TALEN, routeNaarBedrijf, zoekVorm,
  type GidsBedrijf, type GidsLand,
} from "../../lib/bedrijven";

// Aanbevolen bedrijven: gestorías, artsen, makelaars en meer, aanbevolen door gezinnen die er zelf klant waren.
// Nooit te koop: geen betaalde plekken, de volgorde is alleen het aantal gezinnen dat het aanraadt.
// Mobile first: lijst met zoeken en soorten, een bedrijf openen, zelf een bedrijf aanraden.

const LAND_KEY = "bedrijven.land";
const datum = (s: string) => new Date(s).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" });
const isLand = (x: string | null | undefined): x is GidsLand => GIDS_LANDEN.some((l) => l.id === x);
const gezinnen = (n: number) => (n === 1 ? "1 gezin" : `${n} gezinnen`);

interface Aanbeveling {
  id: string; tekst: string; created_at: string; bijgewerkt_at: string; van_ons: boolean; status: string;
  mag_terugzetten: boolean; taal: string | null; vertaling: string | null;
}

export default function Bedrijven() {
  const { family, member, session } = useSession();
  const uid = session?.user.id ?? "";
  const taal = (member?.language || family?.language || "nl").slice(0, 2);
  const [q, setQ] = useSearchParams();
  const [land, setLandState] = useState<GidsLand>(() => {
    const v = q.get("land") ?? localStorage.getItem(LAND_KEY);
    return isLand(v) ? v : "ES";
  });
  const [lijst, setLijst] = useState<GidsBedrijf[]>([]);
  const [geladen, setGeladen] = useState(false);
  const [offlineSinds, setOfflineSinds] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [melding, setMelding] = useState("");

  // Zonder eigen keuze: het land waar het gezin heen gaat (uit de Verhuisgids).
  useEffect(() => {
    if (!family || q.get("land") || localStorage.getItem(LAND_KEY)) return;
    (async () => {
      const { data } = await metLimiet(supabase.rpc("mijn_verhuisgids", { p_family_id: family.id }));
      const naar = (data as { naar_land?: string }[] | null)?.[0]?.naar_land;
      if (isLand(naar)) setLandState(naar);
    })();
  }, [family, q]);

  const setLand = (l: GidsLand) => {
    setLandState(l);
    try { localStorage.setItem(LAND_KEY, l); } catch { /* vol */ }
  };

  const laad = useCallback(async () => {
    const { data, error } = await metLimiet(supabase.rpc("gids_bedrijven_lijst", { p_land: land, p_taal: taal }));
    setGeladen(true);
    if (error && isNetwerkFout(error)) {
      const oud = uid ? leesUitje<GidsBedrijf[]>(uid, "bedrijven", land) : null;
      setOfflineSinds(oud?.tijd ?? "");
      setLijst(oud?.data ?? []);
      return;
    }
    if (error) return setErr(errText(error));
    const l = (data as GidsBedrijf[]) ?? [];
    setLijst(l); setOfflineSinds(null);
    if (uid) bewaarUitje(uid, "bedrijven", land, l);
  }, [land, taal, uid]);
  useEffect(() => { laad(); }, [laad]);

  const open = q.get("id");
  const nieuw = q.get("nieuw") === "1";
  const aanraden = q.get("aanraden");
  const bewerk = q.get("bewerk");
  const naar = (p: Record<string, string>) => { setMelding(""); setErr(""); setQ(p); window.scrollTo(0, 0); };
  const naarLijst = () => naar(q.get("soort") ? { soort: q.get("soort")! } : {});
  const gekozen = lijst.find((b) => b.id === (open ?? aanraden ?? bewerk));
  const online = offlineSinds === null;

  let inhoud;
  if (nieuw) {
    inhoud = <Aanraden land={land} lijst={lijst} terug={naarLijst} openBestaand={(id) => naar({ aanraden: id })}
      klaar={(id, tekst) => { laad(); naar({ id }); setMelding(tekst); }} />;
  } else if (aanraden && gekozen) {
    inhoud = <Aanraden land={land} lijst={lijst} bestaand={gekozen} terug={() => naar({ id: gekozen.id })}
      klaar={(id, tekst) => { laad(); naar({ id }); setMelding(tekst); }} />;
  } else if (bewerk && gekozen) {
    inhoud = <GegevensAanpassen bedrijf={gekozen} terug={() => naar({ id: gekozen.id })}
      klaar={() => { laad(); naar({ id: gekozen.id }); setMelding(ui("ui.ouder.bedrijven.de_gegevens_zijn_aangepast")); }} />;
  } else if (open && gekozen) {
    inhoud = <Detail bedrijf={gekozen} online={online} taal={taal} terug={naarLijst} melding={melding} setMelding={setMelding}
      aanraden={() => naar({ aanraden: gekozen.id })} bewerk={() => naar({ bewerk: gekozen.id })} opnieuw={laad} />;
  } else if ((open || aanraden || bewerk) && geladen) {
    inhoud = <div className="card"><p>{ui("ui.ouder.bedrijven.dit_bedrijf_staat_niet_meer")}</p><button onClick={naarLijst}>{ui("ui.ouder.bedrijven.naar_de_lijst")}</button></div>;
  } else {
    inhoud = <Lijst lijst={lijst} geladen={geladen} online={online} offlineSinds={offlineSinds} land={land} setLand={setLand}
      soort={q.get("soort") ?? ""} setSoort={(s) => setQ(s ? { soort: s } : {}, { replace: true })}
      openBedrijf={(id) => naar({ id, ...(q.get("soort") ? { soort: q.get("soort")! } : {}) })} nieuw={() => naar({ nieuw: "1" })} />;
  }

  return (
    <>
      <TopBar />
      <div className="wrap bg-pagina">
        {!open && !nieuw && !aanraden && !bewerk && <p><Link to="/">{ui("ui.ouder.bedrijven.terug")}</Link></p>}
        {melding && !open && <div className="ok">{melding}</div>}
        {err && <div className="error">{err}</div>}
        {inhoud}
      </div>
    </>
  );
}

function NooitTeKoop() {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-eerlijk">
      <button className="bg-eerlijk-knop" aria-expanded={open} onClick={() => setOpen(!open)}>{ui("ui.ouder.bedrijven.aanbevelingen_zijn_nooit_te_koop")}{" "}<span aria-hidden>{open ? "▲" : "▼"}</span>
      </button>
      {open && <ul>
        <li>{ui("ui.ouder.bedrijven.alleen_gezinnen_raden_aan_bedrijven")}</li>
        <li>{ui("ui.ouder.bedrijven.de_volgorde_is_alleen_het")}</li>
        <li>{ui("ui.ouder.bedrijven.elk_gezin_kan_een_bedrijf")}</li>
        <li>{ui("ui.ouder.bedrijven.een_bedrijf_staat_er_alleen")}</li>
      </ul>}
    </div>
  );
}

function Lijst({ lijst, geladen, online, offlineSinds, land, setLand, soort, setSoort, openBedrijf, nieuw }: {
  lijst: GidsBedrijf[]; geladen: boolean; online: boolean; offlineSinds: string | null; land: GidsLand; setLand: (l: GidsLand) => void;
  soort: string; setSoort: (s: string) => void; openBedrijf: (id: string) => void; nieuw: () => void;
}) {
  const [zoek, setZoek] = useState("");
  const [nederlands, setNederlands] = useState(false);
  const z = zoekVorm(zoek);
  const gefilterd = useMemo(() => lijst.filter((b) =>
    (!soort || b.soort === soort)
    && (!nederlands || b.talen.includes("nl"))
    && (!z || zoekVorm(`${b.naam} ${b.plaats} ${b.adres ?? ""}`).includes(z)),
  ), [lijst, soort, nederlands, z]);
  const perSoort = useMemo(() => {
    const t: Record<string, number> = {};
    for (const b of lijst) if (b.status === "zichtbaar" && b.aantal > 0) t[b.soort] = (t[b.soort] ?? 0) + 1;
    return t;
  }, [lijst]);
  const s = bedrijfSoortVan(soort);
  const landNaam = GIDS_LANDEN.find((l) => l.id === land)!.naam;

  return (
    <>
      <h1 className="bg-titel">{ui("ui.ouder.bedrijven.aanbevolen_bedrijven")}</h1>
      <p className="muted" style={{ marginTop: 0 }}>{ui("ui.ouder.bedrijven.gestorias_artsen_makelaars_en_meer")}</p>
      <NooitTeKoop />
      <div className="bg-landen" role="tablist" aria-label={ui("ui.ouder.bedrijven.land")}>
        {GIDS_LANDEN.map((l) => (
          <button key={l.id} role="tab" aria-selected={land === l.id} className={`chip ${land === l.id ? "on" : ""}`} onClick={() => setLand(l.id)}>
            {l.vlag} {l.naam}
          </button>
        ))}
      </div>
      <input type="search" className="bg-zoek" value={zoek} onChange={(e) => setZoek(e.target.value)}
        placeholder={ui("ui.ouder.bedrijven.zoek_op_plaats_of_naam")} aria-label={ui("ui.ouder.bedrijven.zoek_op_plaats_of_naam_2")} />
      <div className="soortknoppen" role="tablist" aria-label={ui("ui.ouder.bedrijven.soort_bedrijf")}>
        <button role="tab" aria-selected={!soort} className={`chip ${!soort ? "on" : ""}`} onClick={() => setSoort("")}>{ui("ui.ouder.bedrijven.alles")}</button>
        {BEDRIJF_SOORTEN.map((x) => (
          <button key={x.id} role="tab" aria-selected={soort === x.id} className={`chip ${soort === x.id ? "on" : ""}`} onClick={() => setSoort(soort === x.id ? "" : x.id)}>
            {x.icoon} {x.label}{perSoort[x.id] ? ` (${perSoort[x.id]})` : ""}
          </button>
        ))}
      </div>
      <label className="kaart-osm">
        <input type="checkbox" checked={nederlands} onChange={(e) => setNederlands(e.target.checked)} />{ui("ui.ouder.bedrijven.alleen_waar_ze_nederlands_spreken")}</label>

      {!online && <p className="muted">{uiv("ui.ouder.bedrijven.geen_internet_a", { a: offlineSinds ? ui("ui.ouder.bedrijven.je_ziet_de_lijst_van") : ui("ui.ouder.bedrijven.open_dit_een_keer_met") })}</p>}
      {!geladen && <p className="muted">{ui("ui.ouder.bedrijven.even_laden")}</p>}
      {geladen && gefilterd.length === 0 && <div className="card bg-leeg">
        <p style={{ marginTop: 0 }}><strong>{lijst.length === 0
          ? uiv("ui.ouder.bedrijven.nog_geen_aanbevolen_bedrijven_in", { landNaam })
          : uiv("ui.ouder.bedrijven.geen_a_gevondenb", { a: s ? s.meervoud : "bedrijven", b: z ? ` voor "${zoek}"` : "" })}</strong></p>
        <p className="muted">{uiv("ui.ouder.bedrijven.ken_jij_een_goede_a", { a: s ? s.label.toLowerCase() : ui("ui.ouder.bedrijven.gestoria_arts_of_makelaar") })}</p>
        {online && <button onClick={nieuw}>{ui("ui.ouder.bedrijven.bedrijf_aanraden")}</button>}
      </div>}

      <div className="bg-lijst">
        {gefilterd.map((b) => {
          const so = bedrijfSoortVan(b.soort);
          return (
            <button key={b.id} className="card bg-kaart" onClick={() => openBedrijf(b.id)}>
              <span className="bg-icoon" aria-hidden>{so?.icoon ?? "✨"}</span>
              <span className="bg-kaart-tekst">
                <strong>{b.naam}</strong>
                <span className="muted">{so?.label ?? ui("ui.ouder.bedrijven.bedrijf")} · {b.plaats}
                  {b.talen.length > 0 && <> · {b.talen.map((t) => GIDS_TALEN.find((x) => x.id === t)?.vlag).join(" ")}</>}</span>
                {b.status === "verborgen"
                  ? <span className="bg-verborgen">{ui("ui.ouder.bedrijven.verborgen_na_een_melding_nestmundo")}</span>
                  : <span className="bg-aantal">{uiv("ui.ouder.bedrijven.aanbevolen_door_ab", { a: gezinnen(b.aantal), b: b.door_ons ? " (ook jullie)" : "" })}</span>}
                {b.tip && <span className="bg-tip">"{b.tip_vertaling ?? b.tip}"</span>}
              </span>
            </button>
          );
        })}
      </div>
      {online && lijst.length > 0 && <div className="bg-onder">
        <button onClick={nieuw}>{ui("ui.ouder.bedrijven.bedrijf_aanraden")}</button>
      </div>}
      <p className="muted" style={{ marginTop: "1rem" }}>{ui("ui.ouder.bedrijven.dit_zijn_ervaringen_van_andere")}</p>
    </>
  );
}

const REDENEN_BEDRIJF = [
  { id: "bestaat_niet", tekst: ui("ui.ouder.bedrijven.dit_bedrijf_bestaat_niet_meer") },
  { id: "klopt_niet", tekst: ui("ui.ouder.bedrijven.het_telefoonnummer_de_website_of") },
  { id: "reclame", tekst: ui("ui.ouder.bedrijven.reclame_het_bedrijf_raadt_zichzelf") },
  { id: "prive", tekst: ui("ui.ouder.bedrijven.dit_is_een_privepersoon_geen") },
  { id: "anders", tekst: ui("ui.ouder.bedrijven.iets_anders") },
];

function MeldBedrijf({ bedrijf, sluit, gemeld }: { bedrijf: GidsBedrijf; sluit: () => void; gemeld: (verborgen: boolean) => void }) {
  const [reden, setReden] = useState("");
  const [toelichting, setToelichting] = useState("");
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);
  async function verstuur() {
    if (!reden) return setErr(ui("ui.ouder.bedrijven.kies_wat_er_niet_klopt"));
    setBezig(true);
    const { data, error } = await supabase.rpc("meld_gids_bedrijf", { p_id: bedrijf.id, p_reden: reden, p_toelichting: toelichting || null });
    setBezig(false);
    if (error) return setErr(errText(error));
    gemeld(!!data);
  }
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="meldbedrijf-titel">
      <div className="card plekfoto-meld">
        <h2 id="meldbedrijf-titel">{ui("ui.ouder.bedrijven.klopt_er_iets_niet")}</h2>
        <p className="muted">{uiv("ui.ouder.bedrijven.naam_plaats_bij_reclame_of", { naam: bedrijf.naam, plaats: bedrijf.plaats })}</p>
        {REDENEN_BEDRIJF.map((r) => (
          <label key={r.id} className="plekfoto-vinkje">
            <input type="radio" name="reden" value={r.id} checked={reden === r.id} onChange={() => setReden(r.id)} />
            <span>{r.tekst}</span>
          </label>
        ))}
        <label htmlFor="mb-toel">{ui("ui.ouder.bedrijven.toelichting_niet_verplicht")}</label>
        <textarea id="mb-toel" maxLength={300} value={toelichting} onChange={(e) => setToelichting(e.target.value)} style={{ minHeight: 70 }}
          placeholder={ui("ui.ouder.bedrijven.bijv_het_nieuwe_telefoonnummer_staat")} />
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ marginTop: ".75rem" }}>
          <button className="terra" disabled={bezig} onClick={verstuur}>{ui("ui.ouder.bedrijven.melden")}</button>
          <button className="secondary" onClick={sluit}>{ui("ui.ouder.bedrijven.annuleren")}</button>
        </div>
      </div>
    </div>
  );
}

function Detail({ bedrijf: b, online, taal, terug, melding, setMelding, aanraden, bewerk, opnieuw }: {
  bedrijf: GidsBedrijf; online: boolean; taal: string; terug: () => void; melding: string; setMelding: (s: string) => void;
  aanraden: () => void; bewerk: () => void; opnieuw: () => void;
}) {
  const { session } = useSession();
  const uid = session?.user.id ?? "";
  const so = bedrijfSoortVan(b.soort);
  const [lijst, setLijst] = useState<Aanbeveling[]>([]);
  const [origineel, setOrigineel] = useState<Set<string>>(new Set());
  const [melden, setMelden] = useState<Aanbeveling | null>(null);
  const [meldBedrijf, setMeldBedrijf] = useState(false);
  const [err, setErr] = useState("");

  const laad = useCallback(async (vertaal = true) => {
    const { data, error } = await metLimiet(supabase.rpc("gids_bedrijf_aanbevelingen", { p_bedrijf_id: b.id, p_taal: taal }));
    if (error && isNetwerkFout(error)) {
      const oud = uid ? leesUitje<Aanbeveling[]>(uid, "bedrijf-aanbevelingen", b.id) : null;
      setLijst(oud?.data ?? []);
      return;
    }
    if (error) return setErr(errText(error));
    const l = (data as Aanbeveling[]) ?? [];
    setLijst(l);
    if (uid) bewaarUitje(uid, "bedrijf-aanbevelingen", b.id, l);
    if (vertaal && l.some((a) => a.status === "zichtbaar" && !a.vertaling && a.taal !== taal)) {
      const { data: v, error: ve } = await supabase.functions.invoke("vertaal-tips", { body: { bedrijf_id: b.id, taal } });
      if (!ve && (v as { vertaald?: number })?.vertaald) laad(false);
    }
  }, [b.id, taal, uid]);
  useEffect(() => { laad(); }, [laad]);

  async function weg(a: Aanbeveling) {
    if (!confirm(ui("ui.ouder.bedrijven.jullie_aanbeveling_verwijderen_raadt_gee"))) return;
    const { error } = await supabase.rpc("verwijder_gids_aanbeveling", { p_id: a.id });
    if (error) return setErr(errText(error));
    setMelding(ui("ui.ouder.bedrijven.jullie_aanbeveling_is_verwijderd"));
    laad(false); opnieuw();
  }
  async function terugzetten(a: Aanbeveling) {
    const { error } = await supabase.rpc("zet_gids_aanbeveling_terug", { p_id: a.id });
    if (error) return setErr(errText(error));
    laad(false); opnieuw();
  }

  const talen = b.talen.map((t) => GIDS_TALEN.find((x) => x.id === t)).filter(Boolean);
  const website = b.website && /^https:\/\/[^\s"'<>]+$/i.test(b.website) ? b.website : "";

  return (
    <>
      <p><button className="link" onClick={terug}>{ui("ui.ouder.bedrijven.alle_bedrijven")}</button></p>
      {melding && <div className="ok">{melding}</div>}
      <div className="card bg-detail">
        <div className="bg-detail-kop">
          <span className="bg-icoon groot" aria-hidden>{so?.icoon ?? "✨"}</span>
          <div>
            <h1 style={{ margin: 0 }}>{b.naam}</h1>
            <p className="muted" style={{ margin: ".15rem 0 0" }}>{so?.label ?? ui("ui.ouder.bedrijven.bedrijf")}{so ? ` (${so.uitleg})` : ""}</p>
          </div>
        </div>
        <p style={{ margin: ".75rem 0 .25rem" }}>📍 {b.adres ? `${b.adres}, ` : ""}{b.plaats}</p>
        {talen.length > 0 && <p style={{ margin: ".25rem 0" }}>{uiv("ui.ouder.bedrijven.spreekt_a", { a: talen.map((t) => `${t!.vlag} ${t!.naam}`).join(", ") })}</p>}
        <div className="bg-acties">
          {b.telefoon && <a className="btn" href={belLink(b.telefoon)}>{ui("ui.ouder.bedrijven.bellen")}</a>}
          {website && <a className="btn secondary" href={website} target="_blank" rel="noopener noreferrer">{ui("ui.ouder.bedrijven.website")}</a>}
          <a className="btn secondary" href={routeNaarBedrijf(b)} target="_blank" rel="noopener noreferrer">{ui("ui.ouder.bedrijven.route")}</a>
        </div>
        {b.telefoon && <p className="muted" style={{ margin: ".25rem 0 0", fontSize: ".9rem" }}>{b.telefoon}</p>}
        {b.status === "verborgen" && <p className="error">{ui("ui.ouder.bedrijven.verborgen_na_een_melding_alleen")}</p>}
      </div>

      <h2 className="bg-h2">{uiv("ui.ouder.bedrijven.aanbevolen_door_a", { a: gezinnen(b.aantal) })}</h2>
      {err && <div className="error">{err}</div>}
      <div className="card">
        {lijst.length === 0 && <p className="muted" style={{ margin: 0 }}>{online ? ui("ui.ouder.bedrijven.even_laden") : ui("ui.ouder.bedrijven.open_dit_een_keer_met_2")}</p>}
        {lijst.map((a) => (
          <div key={a.id} className="bg-aanbeveling">
            <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{a.vertaling && !origineel.has(a.id) ? a.vertaling : a.tekst}</p>
            {a.vertaling && <p className="muted" style={{ margin: ".15rem 0 0", fontSize: ".85rem" }}>
              {origineel.has(a.id) ? ui("ui.ouder.bedrijven.origineel") : uiv("ui.ouder.bedrijven.vertaald_uit_a", { a: taalnaam(a.taal, undefined, true) ?? ui("ui.ouder.bedrijven.een_andere_taal") })}{" · "}
              <button className="link" onClick={() => setOrigineel((s) => { const n = new Set(s); if (n.has(a.id)) n.delete(a.id); else n.add(a.id); return n; })}>
                {origineel.has(a.id) ? ui("ui.ouder.bedrijven.toon_vertaling") : ui("ui.ouder.bedrijven.toon_origineel")}
              </button>
            </p>}
            <p className="muted" style={{ margin: ".2rem 0 0", fontSize: ".85rem" }}>
              {a.van_ons ? ui("ui.ouder.bedrijven.jullie") : ui("ui.ouder.bedrijven.een_gezin")} · {datum(a.bijgewerkt_at ?? a.created_at)}
              {online && <>{" · "}{a.van_ons
                ? <><button className="link" onClick={aanraden}>{ui("ui.ouder.bedrijven.aanpassen")}</button>{" · "}<button className="link" onClick={() => weg(a)}>{ui("ui.ouder.bedrijven.verwijderen")}</button></>
                : <button className="link" onClick={() => { setMelding(""); setMelden(a); }}>{ui("ui.ouder.bedrijven.melden_2")}</button>}</>}
            </p>
            {a.status === "verborgen" && <p className="error" style={{ margin: ".3rem 0" }}>{ui("ui.ouder.bedrijven.verborgen_na_een_melding_alleen_2")}{a.mag_terugzetten && <> <button className="link" onClick={() => terugzetten(a)}>{ui("ui.ouder.bedrijven.terugzetten")}</button></>}
            </p>}
          </div>
        ))}
      </div>

      {online && b.status === "zichtbaar" && !b.door_ons && <button className="bg-groot" onClick={aanraden}>{ui("ui.ouder.bedrijven.wij_raden_dit_ook_aan")}</button>}
      {online && <p className="bg-links">
        {b.van_ons && <><button className="link" onClick={bewerk}>{ui("ui.ouder.bedrijven.gegevens_aanpassen")}</button>{" · "}</>}
        <button className="link" onClick={() => { setMelding(""); setMeldBedrijf(true); }}>{ui("ui.ouder.bedrijven.klopt_er_iets_niet_2")}</button>
      </p>}
      <p className="muted">{ui("ui.ouder.bedrijven.ervaringen_van_andere_gezinnen_geen")}</p>

      {melden && <MeldReactie reactie={melden} rpc="meld_gids_aanbeveling" wat="aanbeveling" sluit={() => setMelden(null)} gemeld={() => {
        setMelden(null);
        setMelding(ui("ui.ouder.bedrijven.bedankt_voor_je_melding_de"));
        laad(false); opnieuw();
      }} />}
      {meldBedrijf && <MeldBedrijf bedrijf={b} sluit={() => setMeldBedrijf(false)} gemeld={(verborgen) => {
        setMeldBedrijf(false);
        setMelding(verborgen
          ? ui("ui.ouder.bedrijven.bedankt_voor_je_melding_het")
          : ui("ui.ouder.bedrijven.bedankt_voor_je_melding_iemand"));
        opnieuw();
      }} />}
    </>
  );
}

type Velden = { naam: string; soort: string; plaats: string; adres: string; telefoon: string; website: string; talen: string[] };

function BedrijfVelden({ v, zet }: { v: Velden; zet: (p: Partial<Velden>) => void }) {
  return (
    <>
      <label htmlFor="bg-naam">{ui("ui.ouder.bedrijven.naam_van_het_bedrijf_of")}</label>
      <input id="bg-naam" value={v.naam} maxLength={120} onChange={(e) => zet({ naam: e.target.value })} placeholder={ui("ui.ouder.bedrijven.bijv_gestoria_costa")} autoComplete="off" />
      <label>{ui("ui.ouder.bedrijven.wat_voor_bedrijf")}</label>
      <div className="bg-soortkeuze" role="radiogroup" aria-label={ui("ui.ouder.bedrijven.soort_bedrijf")}>
        {BEDRIJF_SOORTEN.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={v.soort === x.id} className={`chip ${v.soort === x.id ? "on" : ""}`}
            onClick={() => zet({ soort: x.id })}>{x.icoon} {x.label}</button>
        ))}
      </div>
      <label htmlFor="bg-plaats">{ui("ui.ouder.bedrijven.plaats")}</label>
      <input id="bg-plaats" value={v.plaats} maxLength={80} onChange={(e) => zet({ plaats: e.target.value })} placeholder={ui("ui.ouder.bedrijven.bijv_malaga")} autoComplete="off" />
      <label htmlFor="bg-adres">{ui("ui.ouder.bedrijven.adres_niet_verplicht")}</label>
      <input id="bg-adres" value={v.adres} maxLength={200} onChange={(e) => zet({ adres: e.target.value })} placeholder={ui("ui.ouder.bedrijven.straat_en_nummer_van_het")} autoComplete="off" />
      <label htmlFor="bg-tel">{ui("ui.ouder.bedrijven.telefoon_van_het_bedrijf_niet")}</label>
      <input id="bg-tel" type="tel" inputMode="tel" value={v.telefoon} maxLength={25} onChange={(e) => zet({ telefoon: e.target.value })} placeholder="+34 …" autoComplete="off" />
      <label htmlFor="bg-web">{ui("ui.ouder.bedrijven.website_niet_verplicht")}</label>
      <input id="bg-web" type="url" inputMode="url" value={v.website} maxLength={300} onChange={(e) => zet({ website: e.target.value })}
        onBlur={() => { const w = v.website.trim(); if (w && !/^https?:\/\//i.test(w)) zet({ website: `https://${w}` }); }} placeholder="https://…" autoComplete="off" />
      <label>{ui("ui.ouder.bedrijven.welke_talen_spreken_ze")}</label>
      <div className="bg-soortkeuze">
        {GIDS_TALEN.map((t) => {
          const aan = v.talen.includes(t.id);
          return <button key={t.id} type="button" aria-pressed={aan} className={`chip ${aan ? "on" : ""}`}
            onClick={() => zet({ talen: aan ? v.talen.filter((x) => x !== t.id) : [...v.talen, t.id] })}>{t.vlag} {t.naam}</button>;
        })}
      </div>
    </>
  );
}

function Aanraden({ land, lijst, bestaand, terug, klaar, openBestaand }: {
  land: GidsLand; lijst: GidsBedrijf[]; bestaand?: GidsBedrijf; terug: () => void;
  klaar: (id: string, melding: string) => void; openBestaand?: (id: string) => void;
}) {
  const { family } = useSession();
  const [v, setV] = useState<Velden>({ naam: "", soort: "", plaats: "", adres: "", telefoon: "", website: "", talen: [] });
  const zet = (p: Partial<Velden>) => setV((o) => ({ ...o, ...p }));
  const [tekst, setTekst] = useState("");
  const [klant, setKlant] = useState(false);
  const [niets, setNiets] = useState(false);
  const [isBedrijf, setIsBedrijf] = useState(false);
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);

  // Eigen aanbeveling aanpassen: de huidige tekst ophalen.
  useEffect(() => {
    if (!bestaand?.door_ons) return;
    (async () => {
      const { data } = await supabase.rpc("gids_bedrijf_aanbevelingen", { p_bedrijf_id: bestaand.id, p_taal: null });
      const eigen = (data as Aanbeveling[] | null)?.find((a) => a.van_ons);
      if (eigen) { setTekst(eigen.tekst); setKlant(true); setNiets(true); }
    })();
  }, [bestaand]);

  // Staat dit bedrijf er al? Dan daar aanraden.
  const dubbel = useMemo(() => {
    if (bestaand) return [];
    const n = zoekVorm(v.naam);
    if (n.length < 3) return [];
    const p = zoekVorm(v.plaats);
    return lijst.filter((b) => b.status === "zichtbaar" && zoekVorm(b.naam).includes(n) && (!p || zoekVorm(b.plaats).startsWith(p))).slice(0, 3);
  }, [bestaand, lijst, v.naam, v.plaats]);

  async function plaats() {
    if (!family) return;
    setErr("");
    if (!bestaand) {
      if (v.naam.trim().length < 2) return setErr(ui("ui.ouder.bedrijven.vul_de_naam_van_het"));
      if (!v.soort) return setErr(ui("ui.ouder.bedrijven.kies_wat_voor_bedrijf_het"));
      if (v.plaats.trim().length < 2) return setErr(ui("ui.ouder.bedrijven.vul_de_plaats_in"));
      if (!isBedrijf) return setErr(ui("ui.ouder.bedrijven.alleen_bedrijven_en_praktijken_kunnen"));
    }
    if (tekst.trim().length < 20) return setErr(ui("ui.ouder.bedrijven.vertel_in_een_paar_zinnen"));
    if (!klant || !niets) return setErr(ui("ui.ouder.bedrijven.zet_beide_vinkjes_alleen_zo"));
    const web = v.website.trim() && !/^https?:\/\//i.test(v.website.trim()) ? `https://${v.website.trim()}` : v.website.trim();
    setBezig(true);
    const { data, error } = await supabase.rpc("raad_bedrijf_aan", {
      p_family_id: family.id, p_bedrijf_id: bestaand?.id ?? null, p_tekst: tekst, p_zelf_klant: klant, p_niets_gekregen: niets,
      ...(bestaand ? {} : {
        p_naam: v.naam, p_soort: v.soort, p_land: land, p_plaats: v.plaats, p_adres: v.adres || null, p_telefoon: v.telefoon || null,
        p_website: web || null, p_talen: v.talen, p_is_bedrijf: isBedrijf,
      }),
    });
    setBezig(false);
    if (error) return setErr(isNetwerkFout(error) ? ui("ui.ouder.bedrijven.geen_internet_niet_geplaatst_probeer") : errText(error));
    const r = (data as { bedrijf_id: string; aangepast: boolean; bestond_al: boolean }[] | null)?.[0];
    if (!r) return;
    klaar(r.bedrijf_id, [
      bestaand?.door_ons ? ui("ui.ouder.bedrijven.jullie_aanbeveling_is_aangepast") : ui("ui.ouder.bedrijven.bedankt_jullie_aanbeveling_staat_in"),
      r.bestond_al ? ui("ui.ouder.bedrijven.dit_bedrijf_stond_er_al") : "",
      r.aangepast ? ui("ui.ouder.bedrijven.we_hebben_namen_nummers_e") : "",
    ].filter(Boolean).join(" "));
  }

  const so = bedrijfSoortVan(bestaand?.soort);
  return (
    <>
      <p><button className="link" onClick={terug}>{ui("ui.ouder.bedrijven.terug")}</button></p>
      <h1 className="bg-titel">{bestaand ? (bestaand.door_ons ? ui("ui.ouder.bedrijven.jullie_aanbeveling_aanpassen") : ui("ui.ouder.bedrijven.wij_raden_dit_ook_aan_2")) : ui("ui.ouder.bedrijven.bedrijf_aanraden_2")}</h1>
      {bestaand && <p className="muted" style={{ marginTop: 0 }}>{so?.icoon} {bestaand.naam}, {bestaand.plaats}</p>}
      {!bestaand && <p className="muted" style={{ marginTop: 0 }}>{uiv("ui.ouder.bedrijven.in_vlag_naam_alleen_bedrijven", { vlag: GIDS_LANDEN.find((l) => l.id === land)!.vlag, naam: GIDS_LANDEN.find((l) => l.id === land)!.naam })}</p>}
      <div className="card bg-formulier">
        {!bestaand && <BedrijfVelden v={v} zet={zet} />}
        {dubbel.length > 0 && <div className="bg-dubbel">
          <strong>{ui("ui.ouder.bedrijven.staat_het_er_al")}</strong>
          {dubbel.map((b) => <button key={b.id} className="link" onClick={() => openBestaand?.(b.id)}>
            {bedrijfSoortVan(b.soort)?.icoon}{"  "}{uiv("ui.ouder.bedrijven.naam_plaats_raad_het_daar", { naam: b.naam, plaats: b.plaats })}</button>)}
        </div>}
        <label htmlFor="bg-tekst">{ui("ui.ouder.bedrijven.waarom_raden_jullie_het_aan")}</label>
        <textarea id="bg-tekst" value={tekst} maxLength={800} onChange={(e) => setTekst(e.target.value)} style={{ minHeight: 110 }}
          placeholder={ui("ui.ouder.bedrijven.bijv_snel_geholpen_met_de")} />
        <p className="muted bg-teller">{tekst.trim().length < 20 ? uiv("ui.ouder.bedrijven.nog_a_tekens", { a: 20 - tekst.trim().length }) : `${tekst.length} / 800`}</p>
        <label className="plekfoto-vinkje"><input type="checkbox" checked={klant} onChange={(e) => setKlant(e.target.checked)} />
          <span>{ui("ui.ouder.bedrijven.wij_waren_hier_zelf_klant")}</span></label>
        <label className="plekfoto-vinkje"><input type="checkbox" checked={niets} onChange={(e) => setNiets(e.target.checked)} />
          <span>{ui("ui.ouder.bedrijven.ik_krijg_niets_voor_deze")}</span></label>
        {!bestaand && <label className="plekfoto-vinkje"><input type="checkbox" checked={isBedrijf} onChange={(e) => setIsBedrijf(e.target.checked)} />
          <span>{ui("ui.ouder.bedrijven.dit_is_een_bedrijf_of")}</span></label>}
        <p className="muted" style={{ fontSize: ".9rem" }}>{ui("ui.ouder.bedrijven.andere_gezinnen_zien_niet_wie")}</p>
        {err && <div className="error">{err}</div>}
        <button className="bg-groot" disabled={bezig} onClick={plaats}>{bezig ? ui("ui.ouder.bedrijven.bezig") : bestaand?.door_ons ? ui("ui.ouder.bedrijven.opslaan") : "👍 Aanraden"}</button>
      </div>
    </>
  );
}

function GegevensAanpassen({ bedrijf: b, terug, klaar }: { bedrijf: GidsBedrijf; terug: () => void; klaar: () => void }) {
  const [v, setV] = useState<Velden>({
    naam: b.naam, soort: b.soort, plaats: b.plaats, adres: b.adres ?? "", telefoon: b.telefoon ?? "", website: b.website ?? "", talen: b.talen,
  });
  const zet = (p: Partial<Velden>) => setV((o) => ({ ...o, ...p }));
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);
  async function opslaan() {
    setErr(""); setBezig(true);
    const { error } = await supabase.rpc("pas_gids_bedrijf_aan", {
      p_id: b.id, p_naam: v.naam, p_soort: v.soort, p_plaats: v.plaats, p_adres: v.adres || null,
      p_telefoon: v.telefoon || null, p_website: v.website.trim() || null, p_talen: v.talen,
    });
    setBezig(false);
    if (error) return setErr(errText(error));
    klaar();
  }
  return (
    <>
      <p><button className="link" onClick={terug}>{ui("ui.ouder.bedrijven.terug")}</button></p>
      <h1 className="bg-titel">{ui("ui.ouder.bedrijven.gegevens_aanpassen_2")}</h1>
      <div className="card bg-formulier">
        <BedrijfVelden v={v} zet={zet} />
        {err && <div className="error">{err}</div>}
        <button className="bg-groot" disabled={bezig} onClick={opslaan}>{ui("ui.ouder.bedrijven.opslaan")}</button>
      </div>
    </>
  );
}
