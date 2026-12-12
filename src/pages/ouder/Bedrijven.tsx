import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { ui, uiv } from "../../lib/taalpakket";
import { errText, supabase } from "../../lib/supabase";
import { bewaarUitje, isNetwerkFout, leesUitje, metLimiet } from "../../lib/offline";
import {
  belLink, GIDS_LANDEN, omschrijvingVan, PARTNER_SOORTEN, partnerSoortVan, routeNaar, taalVanPartner,
  type GidsLand, type Partner,
} from "../../lib/bedrijven";

// Partners van NestMundo: per land en regio een paar betaalde, door NestMundo gekozen bedrijven (gestor, advocaat,
// accountant). Alleen de beheerder voegt ze toe; gezinnen kunnen niets toevoegen of beoordelen.
// Altijd duidelijk dat het betaalde partners zijn. Er gaat niets van het gezin naar de partner.
// Mobile first: land, regio, dan per soort de partner met bellen, mailen, website en route.

const LAND_KEY = "partners.land";
const REGIO_KEY = "partners.regio";
const isLand = (x: string | null | undefined): x is GidsLand => GIDS_LANDEN.some((l) => l.id === x);
const lees = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const zet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* vol */ } };

export default function Bedrijven() {
  const { family, member, session } = useSession();
  const uid = session?.user.id ?? "";
  const taal = (member?.language || family?.language || "nl").slice(0, 2);
  const [q, setQ] = useSearchParams();
  const soort = q.get("soort") ?? "";
  const [land, setLandState] = useState<GidsLand>(() => {
    const v = q.get("land") ?? lees(LAND_KEY);
    return isLand(v) ? v : "ES";
  });
  const [regio, setRegioState] = useState(() => lees(REGIO_KEY) ?? "");
  const [lijst, setLijst] = useState<Partner[]>([]);
  const [geladen, setGeladen] = useState(false);
  const [offlineSinds, setOfflineSinds] = useState<string | null>(null);
  const [err, setErr] = useState("");

  // Zonder eigen keuze: het land waar het gezin heen gaat (uit de Verhuisgids).
  useEffect(() => {
    if (!family || q.get("land") || lees(LAND_KEY)) return;
    (async () => {
      const { data } = await metLimiet(supabase.rpc("mijn_verhuisgids", { p_family_id: family.id }));
      const naar = (data as { naar_land?: string }[] | null)?.[0]?.naar_land;
      if (isLand(naar)) setLandState(naar);
    })();
  }, [family, q]);

  const setLand = (l: GidsLand) => { setLandState(l); zet(LAND_KEY, l); setRegio(""); };
  const setRegio = (r: string) => { setRegioState(r); zet(REGIO_KEY, r); };
  const setSoort = (s: string) => setQ(s ? { soort: s } : {}, { replace: true });

  const laad = useCallback(async () => {
    const { data, error } = await metLimiet(supabase.rpc("partners_lijst", { p_land: land }));
    setGeladen(true);
    if (error && isNetwerkFout(error)) {
      const oud = uid ? leesUitje<Partner[]>(uid, "partners", land) : null;
      setOfflineSinds(oud?.tijd ?? "");
      setLijst(oud?.data ?? []);
      return;
    }
    if (error) return setErr(errText(error));
    const l = (data as Partner[]) ?? [];
    setLijst(l); setOfflineSinds(null);
    if (uid) bewaarUitje(uid, "partners", land, l);
  }, [land, uid]);
  useEffect(() => { laad(); }, [laad]);

  const regios = useMemo(() => [...new Set(lijst.map((p) => p.regio))].sort((a, b) => a.localeCompare(b)), [lijst]);
  const gekozenRegio = regios.includes(regio) ? regio : "";
  const zichtbaar = lijst.filter((p) => (!gekozenRegio || p.regio === gekozenRegio) && (!soort || p.soort === soort));
  const soorten = PARTNER_SOORTEN.filter((s) => lijst.some((p) => p.soort === s.id));

  return (
    <>
      <TopBar />
      <div className="wrap bg-pagina">
        <p><Link to="/">{ui("ui.partners.terug")}</Link></p>
        <h1 className="bg-titel">{ui("ui.partners.titel")}</h1>
        <p className="muted" style={{ marginTop: 0 }}>{ui("ui.partners.intro")}</p>
        <HoeWerktHet />

        <div className="bg-landen" role="tablist" aria-label={ui("ui.ouder.bedrijven.land")}>
          {GIDS_LANDEN.map((l) => (
            <button key={l.id} role="tab" aria-selected={land === l.id} className={`chip ${land === l.id ? "on" : ""}`} onClick={() => setLand(l.id)}>
              {l.vlag} {l.naam}
            </button>
          ))}
        </div>

        {regios.length > 1 && <div className="soortknoppen" role="tablist" aria-label={ui("ui.partners.regio")}>
          <button role="tab" aria-selected={!gekozenRegio} className={`chip ${!gekozenRegio ? "on" : ""}`} onClick={() => setRegio("")}>{ui("ui.partners.alle_regios")}</button>
          {regios.map((r) => (
            <button key={r} role="tab" aria-selected={gekozenRegio === r} className={`chip ${gekozenRegio === r ? "on" : ""}`} onClick={() => setRegio(r)}>📍 {r}</button>
          ))}
        </div>}

        {soorten.length > 1 && <div className="soortknoppen" role="tablist" aria-label={ui("ui.ouder.bedrijven.soort_bedrijf")}>
          <button role="tab" aria-selected={!soort} className={`chip ${!soort ? "on" : ""}`} onClick={() => setSoort("")}>{ui("ui.ouder.bedrijven.alles")}</button>
          {soorten.map((s) => (
            <button key={s.id} role="tab" aria-selected={soort === s.id} className={`chip ${soort === s.id ? "on" : ""}`} onClick={() => setSoort(soort === s.id ? "" : s.id)}>{s.icoon} {s.label}</button>
          ))}
        </div>}

        {offlineSinds !== null && <p className="muted">{offlineSinds ? ui("ui.partners.offline_oud") : ui("ui.partners.offline_leeg")}</p>}
        {err && <div className="error">{err}</div>}
        {!geladen && <p className="muted">{ui("ui.ouder.bedrijven.even_laden")}</p>}
        {geladen && zichtbaar.length === 0 && offlineSinds === null && <div className="card bg-leeg">
          <p style={{ margin: 0 }}>{ui("ui.partners.nog_geen")}</p>
        </div>}

        <div className="bg-lijst">
          {zichtbaar.map((p) => <PartnerKaart key={p.id} p={p} taal={taal} metRegio={!gekozenRegio && regios.length > 1} />)}
        </div>
      </div>
    </>
  );
}

function HoeWerktHet() {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-eerlijk">
      <button className="bg-eerlijk-knop" aria-expanded={open} onClick={() => setOpen(!open)}>
        {ui("ui.partners.hoe_kop")} <span aria-hidden>{open ? "▲" : "▼"}</span>
      </button>
      {open && <ul>
        <li>{ui("ui.partners.hoe_gekozen")}</li>
        <li>{ui("ui.partners.hoe_betaald")}</li>
        <li>{ui("ui.partners.hoe_privacy")}</li>
        <li>{ui("ui.partners.hoe_afspraken")}</li>
      </ul>}
    </div>
  );
}

function PartnerKaart({ p, taal, metRegio }: { p: Partner; taal: string; metRegio: boolean }) {
  const so = partnerSoortVan(p.soort);
  const tekst = omschrijvingVan(p, taal);
  const plek = [metRegio ? p.regio : null, p.plaats].filter(Boolean).join(" · ");
  return (
    <div className="card bg-detail">
      <div className="bg-detail-kop">
        <span className="bg-icoon groot" aria-hidden>{so?.icoon ?? "✨"}</span>
        <div style={{ minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: "1.15rem" }}>{p.naam}</h2>
          <p className="muted" style={{ margin: ".15rem 0 0" }}>{so?.label ?? ""}{so?.uitleg ? ` (${so.uitleg})` : ""}</p>
          {plek && <p className="muted" style={{ margin: ".15rem 0 0" }}>{plek}</p>}
        </div>
      </div>
      <p style={{ margin: ".6rem 0 0" }}><span className="vg-label">{ui("ui.partners.label_betaald")}</span></p>
      {tekst && <p style={{ whiteSpace: "pre-wrap" }}>{tekst}</p>}
      {p.talen.length > 0 && <p className="muted" style={{ margin: ".3rem 0 0" }}>{uiv("ui.partners.spreekt", { a: p.talen.map(taalVanPartner).join(", ") })}</p>}
      <div className="bg-acties">
        {p.telefoon && <a className="btn" href={belLink(p.telefoon)}>{ui("ui.ouder.bedrijven.bellen")}</a>}
        {p.email && <a className="btn secondary" href={`mailto:${p.email}`}>{ui("ui.partners.mailen")}</a>}
        {p.website && <a className="btn secondary" href={p.website} target="_blank" rel="noopener noreferrer">{ui("ui.ouder.bedrijven.website")}</a>}
        {(p.adres || p.plaats) && <a className="btn secondary" href={routeNaar(p)} target="_blank" rel="noopener noreferrer">{ui("ui.ouder.bedrijven.route")}</a>}
      </div>
      {p.telefoon && <p className="muted" style={{ margin: ".25rem 0 0", fontSize: ".9rem" }}>{p.telefoon}</p>}
    </div>
  );
}
