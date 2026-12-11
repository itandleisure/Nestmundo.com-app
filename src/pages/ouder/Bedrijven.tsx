import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { MeldReactie } from "../../components/PlekReacties";
import { useSession } from "../../lib/session";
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
const TAALNAAM: Record<string, string> = {
  nl: "het Nederlands", es: "het Spaans", en: "het Engels", de: "het Duits", fr: "het Frans", pt: "het Portugees", it: "het Italiaans",
};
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
      klaar={() => { laad(); naar({ id: gekozen.id }); setMelding("De gegevens zijn aangepast."); }} />;
  } else if (open && gekozen) {
    inhoud = <Detail bedrijf={gekozen} online={online} taal={taal} terug={naarLijst} melding={melding} setMelding={setMelding}
      aanraden={() => naar({ aanraden: gekozen.id })} bewerk={() => naar({ bewerk: gekozen.id })} opnieuw={laad} />;
  } else if ((open || aanraden || bewerk) && geladen) {
    inhoud = <div className="card"><p>Dit bedrijf staat niet (meer) in de gids.</p><button onClick={naarLijst}>Naar de lijst</button></div>;
  } else {
    inhoud = <Lijst lijst={lijst} geladen={geladen} online={online} offlineSinds={offlineSinds} land={land} setLand={setLand}
      soort={q.get("soort") ?? ""} setSoort={(s) => setQ(s ? { soort: s } : {}, { replace: true })}
      openBedrijf={(id) => naar({ id, ...(q.get("soort") ? { soort: q.get("soort")! } : {}) })} nieuw={() => naar({ nieuw: "1" })} />;
  }

  return (
    <>
      <TopBar />
      <div className="wrap bg-pagina">
        {!open && !nieuw && !aanraden && !bewerk && <p><Link to="/">← Terug</Link></p>}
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
      <button className="bg-eerlijk-knop" aria-expanded={open} onClick={() => setOpen(!open)}>
        🤝 Aanbevelingen zijn nooit te koop <span aria-hidden>{open ? "▲" : "▼"}</span>
      </button>
      {open && <ul>
        <li>Alleen gezinnen raden aan. Bedrijven kunnen zichzelf niet toevoegen en niet betalen voor een plek of om hoger te staan.</li>
        <li>De volgorde is alleen het aantal gezinnen dat een bedrijf aanraadt. Nestmundo verdient niets aan de bedrijven in deze gids.</li>
        <li>Elk gezin kan een bedrijf één keer aanraden, en alleen als jullie er zelf klant waren en er niets voor krijgen.</li>
        <li>Een bedrijf staat er alleen zolang minstens één gezin het aanraadt. Klopt iets niet? Met 🚩 meld je het.</li>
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
      <h1 className="bg-titel">🤝 Aanbevolen bedrijven</h1>
      <p className="muted" style={{ marginTop: 0 }}>Gestorías, artsen, makelaars en meer, aangeraden door gezinnen die er zelf klant waren.</p>
      <NooitTeKoop />
      <div className="bg-landen" role="tablist" aria-label="Land">
        {GIDS_LANDEN.map((l) => (
          <button key={l.id} role="tab" aria-selected={land === l.id} className={`chip ${land === l.id ? "on" : ""}`} onClick={() => setLand(l.id)}>
            {l.vlag} {l.naam}
          </button>
        ))}
      </div>
      <input type="search" className="bg-zoek" value={zoek} onChange={(e) => setZoek(e.target.value)}
        placeholder="🔍 Zoek op plaats of naam, bijv. Málaga" aria-label="Zoek op plaats of naam" />
      <div className="soortknoppen" role="tablist" aria-label="Soort bedrijf">
        <button role="tab" aria-selected={!soort} className={`chip ${!soort ? "on" : ""}`} onClick={() => setSoort("")}>✨ Alles</button>
        {BEDRIJF_SOORTEN.map((x) => (
          <button key={x.id} role="tab" aria-selected={soort === x.id} className={`chip ${soort === x.id ? "on" : ""}`} onClick={() => setSoort(soort === x.id ? "" : x.id)}>
            {x.icoon} {x.label}{perSoort[x.id] ? ` (${perSoort[x.id]})` : ""}
          </button>
        ))}
      </div>
      <label className="kaart-osm">
        <input type="checkbox" checked={nederlands} onChange={(e) => setNederlands(e.target.checked)} />
        🇳🇱 Alleen waar ze Nederlands spreken
      </label>

      {!online && <p className="muted">📴 Geen internet. {offlineSinds ? "Je ziet de lijst van de laatste keer." : "Open dit een keer met internet om de gids te zien."}</p>}
      {!geladen && <p className="muted">Even laden…</p>}
      {geladen && gefilterd.length === 0 && <div className="card bg-leeg">
        <p style={{ marginTop: 0 }}><strong>{lijst.length === 0
          ? `Nog geen aanbevolen bedrijven in ${landNaam}.`
          : `Geen ${s ? s.meervoud : "bedrijven"} gevonden${z ? ` voor "${zoek}"` : ""}.`}</strong></p>
        <p className="muted">Ken jij een goede {s ? s.label.toLowerCase() : "gestoría, arts of makelaar"}? Raad het aan, dan helpt je ervaring het volgende gezin.</p>
        {online && <button onClick={nieuw}>➕ Bedrijf aanraden</button>}
      </div>}

      <div className="bg-lijst">
        {gefilterd.map((b) => {
          const so = bedrijfSoortVan(b.soort);
          return (
            <button key={b.id} className="card bg-kaart" onClick={() => openBedrijf(b.id)}>
              <span className="bg-icoon" aria-hidden>{so?.icoon ?? "✨"}</span>
              <span className="bg-kaart-tekst">
                <strong>{b.naam}</strong>
                <span className="muted">{so?.label ?? "Bedrijf"} · {b.plaats}
                  {b.talen.length > 0 && <> · {b.talen.map((t) => GIDS_TALEN.find((x) => x.id === t)?.vlag).join(" ")}</>}</span>
                {b.status === "verborgen"
                  ? <span className="bg-verborgen">Verborgen na een melding. Nestmundo bekijkt het.</span>
                  : <span className="bg-aantal">👍 Aanbevolen door {gezinnen(b.aantal)}{b.door_ons ? " (ook jullie)" : ""}</span>}
                {b.tip && <span className="bg-tip">"{b.tip_vertaling ?? b.tip}"</span>}
              </span>
            </button>
          );
        })}
      </div>
      {online && lijst.length > 0 && <div className="bg-onder">
        <button onClick={nieuw}>➕ Bedrijf aanraden</button>
      </div>}
      <p className="muted" style={{ marginTop: "1rem" }}>Dit zijn ervaringen van andere gezinnen, geen advies van Nestmundo. Andere gezinnen zien niet wie iets aanraadt.</p>
    </>
  );
}

const REDENEN_BEDRIJF = [
  { id: "bestaat_niet", tekst: "Dit bedrijf bestaat niet meer of is verhuisd" },
  { id: "klopt_niet", tekst: "Het telefoonnummer, de website of het adres klopt niet" },
  { id: "reclame", tekst: "Reclame: het bedrijf raadt zichzelf aan, of iemand krijgt er iets voor" },
  { id: "prive", tekst: "Dit is een privépersoon, geen bedrijf" },
  { id: "anders", tekst: "Iets anders" },
];

function MeldBedrijf({ bedrijf, sluit, gemeld }: { bedrijf: GidsBedrijf; sluit: () => void; gemeld: (verborgen: boolean) => void }) {
  const [reden, setReden] = useState("");
  const [toelichting, setToelichting] = useState("");
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);
  async function verstuur() {
    if (!reden) return setErr("Kies wat er niet klopt.");
    setBezig(true);
    const { data, error } = await supabase.rpc("meld_gids_bedrijf", { p_id: bedrijf.id, p_reden: reden, p_toelichting: toelichting || null });
    setBezig(false);
    if (error) return setErr(errText(error));
    gemeld(!!data);
  }
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="meldbedrijf-titel">
      <div className="card plekfoto-meld">
        <h2 id="meldbedrijf-titel">Klopt er iets niet?</h2>
        <p className="muted">{bedrijf.naam}, {bedrijf.plaats}. Bij reclame of een privépersoon verdwijnt het bedrijf meteen uit de gids. Anders kijkt iemand van Nestmundo ernaar. Niemand ziet wie meldde.</p>
        {REDENEN_BEDRIJF.map((r) => (
          <label key={r.id} className="plekfoto-vinkje">
            <input type="radio" name="reden" value={r.id} checked={reden === r.id} onChange={() => setReden(r.id)} />
            <span>{r.tekst}</span>
          </label>
        ))}
        <label htmlFor="mb-toel">Toelichting (niet verplicht)</label>
        <textarea id="mb-toel" maxLength={300} value={toelichting} onChange={(e) => setToelichting(e.target.value)} style={{ minHeight: 70 }}
          placeholder="Bijv. het nieuwe telefoonnummer staat op hun website" />
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ marginTop: ".75rem" }}>
          <button className="terra" disabled={bezig} onClick={verstuur}>Melden</button>
          <button className="secondary" onClick={sluit}>Annuleren</button>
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
    if (!confirm("Jullie aanbeveling verwijderen? Raadt geen ander gezin dit bedrijf aan, dan verdwijnt het uit de gids.")) return;
    const { error } = await supabase.rpc("verwijder_gids_aanbeveling", { p_id: a.id });
    if (error) return setErr(errText(error));
    setMelding("Jullie aanbeveling is verwijderd.");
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
      <p><button className="link" onClick={terug}>← Alle bedrijven</button></p>
      {melding && <div className="ok">{melding}</div>}
      <div className="card bg-detail">
        <div className="bg-detail-kop">
          <span className="bg-icoon groot" aria-hidden>{so?.icoon ?? "✨"}</span>
          <div>
            <h1 style={{ margin: 0 }}>{b.naam}</h1>
            <p className="muted" style={{ margin: ".15rem 0 0" }}>{so?.label ?? "Bedrijf"}{so ? ` (${so.uitleg})` : ""}</p>
          </div>
        </div>
        <p style={{ margin: ".75rem 0 .25rem" }}>📍 {b.adres ? `${b.adres}, ` : ""}{b.plaats}</p>
        {talen.length > 0 && <p style={{ margin: ".25rem 0" }}>🗣️ Spreekt {talen.map((t) => `${t!.vlag} ${t!.naam}`).join(", ")}</p>}
        <div className="bg-acties">
          {b.telefoon && <a className="btn" href={belLink(b.telefoon)}>📞 Bellen</a>}
          {website && <a className="btn secondary" href={website} target="_blank" rel="noopener noreferrer">🌐 Website</a>}
          <a className="btn secondary" href={routeNaarBedrijf(b)} target="_blank" rel="noopener noreferrer">🗺️ Route</a>
        </div>
        {b.telefoon && <p className="muted" style={{ margin: ".25rem 0 0", fontSize: ".9rem" }}>{b.telefoon}</p>}
        {b.status === "verborgen" && <p className="error">Verborgen na een melding. Alleen jullie zien dit nu; iemand van Nestmundo bekijkt het.</p>}
      </div>

      <h2 className="bg-h2">👍 Aanbevolen door {gezinnen(b.aantal)}</h2>
      {err && <div className="error">{err}</div>}
      <div className="card">
        {lijst.length === 0 && <p className="muted" style={{ margin: 0 }}>{online ? "Even laden…" : "Open dit een keer met internet om de aanbevelingen te zien."}</p>}
        {lijst.map((a) => (
          <div key={a.id} className="bg-aanbeveling">
            <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{a.vertaling && !origineel.has(a.id) ? a.vertaling : a.tekst}</p>
            {a.vertaling && <p className="muted" style={{ margin: ".15rem 0 0", fontSize: ".85rem" }}>
              {origineel.has(a.id) ? "Origineel" : `Vertaald uit ${TAALNAAM[a.taal ?? ""] ?? "een andere taal"}`}{" · "}
              <button className="link" onClick={() => setOrigineel((s) => { const n = new Set(s); if (n.has(a.id)) n.delete(a.id); else n.add(a.id); return n; })}>
                {origineel.has(a.id) ? "Toon vertaling" : "Toon origineel"}
              </button>
            </p>}
            <p className="muted" style={{ margin: ".2rem 0 0", fontSize: ".85rem" }}>
              {a.van_ons ? "Jullie" : "Een gezin"} · {datum(a.bijgewerkt_at ?? a.created_at)}
              {online && <>{" · "}{a.van_ons
                ? <><button className="link" onClick={aanraden}>Aanpassen</button>{" · "}<button className="link" onClick={() => weg(a)}>Verwijderen</button></>
                : <button className="link" onClick={() => { setMelding(""); setMelden(a); }}>🚩 Melden</button>}</>}
            </p>
            {a.status === "verborgen" && <p className="error" style={{ margin: ".3rem 0" }}>
              Verborgen na een melding. Alleen jullie zien dit nu.
              {a.mag_terugzetten && <> <button className="link" onClick={() => terugzetten(a)}>Terugzetten</button></>}
            </p>}
          </div>
        ))}
      </div>

      {online && b.status === "zichtbaar" && !b.door_ons && <button className="bg-groot" onClick={aanraden}>👍 Wij raden dit ook aan</button>}
      {online && <p className="bg-links">
        {b.van_ons && <><button className="link" onClick={bewerk}>✏️ Gegevens aanpassen</button>{" · "}</>}
        <button className="link" onClick={() => { setMelding(""); setMeldBedrijf(true); }}>🚩 Klopt er iets niet?</button>
      </p>}
      <p className="muted">Ervaringen van andere gezinnen, geen advies van Nestmundo. Aanbevelingen zijn nooit te koop.</p>

      {melden && <MeldReactie reactie={melden} rpc="meld_gids_aanbeveling" wat="aanbeveling" sluit={() => setMelden(null)} gemeld={() => {
        setMelden(null);
        setMelding("Bedankt voor je melding. De aanbeveling is meteen verborgen en wordt bekeken.");
        laad(false); opnieuw();
      }} />}
      {meldBedrijf && <MeldBedrijf bedrijf={b} sluit={() => setMeldBedrijf(false)} gemeld={(verborgen) => {
        setMeldBedrijf(false);
        setMelding(verborgen
          ? "Bedankt voor je melding. Het bedrijf is meteen uit de gids gehaald en iemand van Nestmundo bekijkt het."
          : "Bedankt voor je melding. Iemand van Nestmundo kijkt ernaar.");
        opnieuw();
      }} />}
    </>
  );
}

type Velden = { naam: string; soort: string; plaats: string; adres: string; telefoon: string; website: string; talen: string[] };

function BedrijfVelden({ v, zet }: { v: Velden; zet: (p: Partial<Velden>) => void }) {
  return (
    <>
      <label htmlFor="bg-naam">Naam van het bedrijf of de praktijk</label>
      <input id="bg-naam" value={v.naam} maxLength={120} onChange={(e) => zet({ naam: e.target.value })} placeholder="Bijv. Gestoría Costa" autoComplete="off" />
      <label>Wat voor bedrijf?</label>
      <div className="bg-soortkeuze" role="radiogroup" aria-label="Soort bedrijf">
        {BEDRIJF_SOORTEN.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={v.soort === x.id} className={`chip ${v.soort === x.id ? "on" : ""}`}
            onClick={() => zet({ soort: x.id })}>{x.icoon} {x.label}</button>
        ))}
      </div>
      <label htmlFor="bg-plaats">Plaats</label>
      <input id="bg-plaats" value={v.plaats} maxLength={80} onChange={(e) => zet({ plaats: e.target.value })} placeholder="Bijv. Málaga" autoComplete="off" />
      <label htmlFor="bg-adres">Adres (niet verplicht)</label>
      <input id="bg-adres" value={v.adres} maxLength={200} onChange={(e) => zet({ adres: e.target.value })} placeholder="Straat en nummer van het bedrijf" autoComplete="off" />
      <label htmlFor="bg-tel">Telefoon van het bedrijf (niet verplicht)</label>
      <input id="bg-tel" type="tel" inputMode="tel" value={v.telefoon} maxLength={25} onChange={(e) => zet({ telefoon: e.target.value })} placeholder="+34 …" autoComplete="off" />
      <label htmlFor="bg-web">Website (niet verplicht)</label>
      <input id="bg-web" type="url" inputMode="url" value={v.website} maxLength={300} onChange={(e) => zet({ website: e.target.value })}
        onBlur={() => { const w = v.website.trim(); if (w && !/^https?:\/\//i.test(w)) zet({ website: `https://${w}` }); }} placeholder="https://…" autoComplete="off" />
      <label>Welke talen spreken ze?</label>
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
      if (v.naam.trim().length < 2) return setErr("Vul de naam van het bedrijf in.");
      if (!v.soort) return setErr("Kies wat voor bedrijf het is.");
      if (v.plaats.trim().length < 2) return setErr("Vul de plaats in.");
      if (!isBedrijf) return setErr("Alleen bedrijven en praktijken kunnen in de gids. Zet het vinkje als dit een bedrijf is.");
    }
    if (tekst.trim().length < 20) return setErr("Vertel in een paar zinnen waarom je het aanraadt.");
    if (!klant || !niets) return setErr("Zet beide vinkjes. Alleen zo blijven aanbevelingen eerlijk.");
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
    if (error) return setErr(isNetwerkFout(error) ? "Geen internet: niet geplaatst. Probeer het straks opnieuw." : errText(error));
    const r = (data as { bedrijf_id: string; aangepast: boolean; bestond_al: boolean }[] | null)?.[0];
    if (!r) return;
    klaar(r.bedrijf_id, [
      bestaand?.door_ons ? "Jullie aanbeveling is aangepast." : "Bedankt! Jullie aanbeveling staat in de gids.",
      r.bestond_al ? "Dit bedrijf stond er al in; jullie aanbeveling telt nu mee." : "",
      r.aangepast ? "We hebben namen, nummers, e-mailadressen of links uit je tekst gehaald, voor jullie privacy." : "",
    ].filter(Boolean).join(" "));
  }

  const so = bedrijfSoortVan(bestaand?.soort);
  return (
    <>
      <p><button className="link" onClick={terug}>← Terug</button></p>
      <h1 className="bg-titel">{bestaand ? (bestaand.door_ons ? "Jullie aanbeveling aanpassen" : "Wij raden dit ook aan") : "Bedrijf aanraden"}</h1>
      {bestaand && <p className="muted" style={{ marginTop: 0 }}>{so?.icoon} {bestaand.naam}, {bestaand.plaats}</p>}
      {!bestaand && <p className="muted" style={{ marginTop: 0 }}>In {GIDS_LANDEN.find((l) => l.id === land)!.vlag} {GIDS_LANDEN.find((l) => l.id === land)!.naam}. Alleen bedrijven waar jullie zelf klant of patiënt waren.</p>}
      <div className="card bg-formulier">
        {!bestaand && <BedrijfVelden v={v} zet={zet} />}
        {dubbel.length > 0 && <div className="bg-dubbel">
          <strong>Staat het er al?</strong>
          {dubbel.map((b) => <button key={b.id} className="link" onClick={() => openBestaand?.(b.id)}>
            {bedrijfSoortVan(b.soort)?.icoon} {b.naam}, {b.plaats}: raad het daar aan →
          </button>)}
        </div>}
        <label htmlFor="bg-tekst">Waarom raden jullie het aan?</label>
        <textarea id="bg-tekst" value={tekst} maxLength={800} onChange={(e) => setTekst(e.target.value)} style={{ minHeight: 110 }}
          placeholder="Bijv. snel geholpen met de NIE, legt alles rustig uit, vaste prijs vooraf, spreekt Engels." />
        <p className="muted bg-teller">{tekst.trim().length < 20 ? `Nog ${20 - tekst.trim().length} tekens` : `${tekst.length} / 800`}</p>
        <label className="plekfoto-vinkje"><input type="checkbox" checked={klant} onChange={(e) => setKlant(e.target.checked)} />
          <span>Wij waren hier zelf klant of patiënt</span></label>
        <label className="plekfoto-vinkje"><input type="checkbox" checked={niets} onChange={(e) => setNiets(e.target.checked)} />
          <span>Ik krijg niets voor deze aanbeveling en werk niet voor dit bedrijf</span></label>
        {!bestaand && <label className="plekfoto-vinkje"><input type="checkbox" checked={isBedrijf} onChange={(e) => setIsBedrijf(e.target.checked)} />
          <span>Dit is een bedrijf of praktijk, geen privépersoon</span></label>}
        <p className="muted" style={{ fontSize: ".9rem" }}>Andere gezinnen zien niet wie dit aanraadt. Telefoonnummers, e-mailadressen, links en de namen uit jullie gezin halen we uit je tekst. Gezinnen met een andere taal lezen het vertaald.</p>
        {err && <div className="error">{err}</div>}
        <button className="bg-groot" disabled={bezig} onClick={plaats}>{bezig ? "Bezig…" : bestaand?.door_ons ? "Opslaan" : "👍 Aanraden"}</button>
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
      <p><button className="link" onClick={terug}>← Terug</button></p>
      <h1 className="bg-titel">Gegevens aanpassen</h1>
      <div className="card bg-formulier">
        <BedrijfVelden v={v} zet={zet} />
        {err && <div className="error">{err}</div>}
        <button className="bg-groot" disabled={bezig} onClick={opslaan}>Opslaan</button>
      </div>
    </>
  );
}
