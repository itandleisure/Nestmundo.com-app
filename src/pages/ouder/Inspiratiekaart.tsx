import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import {
  afstandKm, bewaarGevonden, gevondenPlekken, leeftijdTekst, osmSpeeltuinen, plekRef, plekUrl, routeLink,
  SOORTEN, soortKort, soortVan, START, START_ZOOM, TEGELS, TEGELS_BRON, uitKaartLink, veiligeLink,
  zoekOpNaam, type KaartPlek, type OsmSpeeltuin,
} from "../../lib/kaart";

const FILTER_KEY = "kaart.filter";
const WEERGAVE_KEY = "kaart.weergave";
const OSM_KEY = "kaart.osm";
const OSM_ZOOM = 14;

function pin(icoon: string, kleur: string, klein = false) {
  const maat = klein ? 26 : 34;
  return L.divIcon({
    className: "kaartpin",
    html: `<span style="background:${kleur};width:${maat}px;height:${maat}px;font-size:${klein ? 14 : 18}px">${icoon}</span>`,
    iconSize: [maat, maat], iconAnchor: [maat / 2, maat / 2],
  });
}

// Inspiratiekaart voor ouders en opa/oma: leuke plekken van alle gezinnen op één kaart.
export default function Inspiratiekaart() {
  const nav = useNavigate();
  const [q, setQ] = useSearchParams();
  const [plekken, setPlekken] = useState<KaartPlek[]>([]);
  const [geladen, setGeladen] = useState(false);
  const [err, setErr] = useState("");
  const [melding, setMelding] = useState("");
  const [gevonden, setGevonden] = useState(gevondenPlekken);
  const [alleen, setAlleen] = useState<Set<string>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem(FILTER_KEY) || "[]")); } catch { return new Set(); }
  });
  const [weergave, setWeergave] = useState<"kaart" | "lijst">(() => localStorage.getItem(WEERGAVE_KEY) === "lijst" ? "lijst" : "kaart");
  const [metOsm, setMetOsm] = useState(() => localStorage.getItem(OSM_KEY) !== "uit");
  const [osm, setOsm] = useState<OsmSpeeltuin[]>([]);
  const [osmTekst, setOsmTekst] = useState("");
  const [gekozen, setGekozen] = useState<{ plek?: KaartPlek; osm?: OsmSpeeltuin } | null>(null);
  const [ikHier, setIkHier] = useState<[number, number] | null>(null);
  const bewerkId = q.get("bewerk");
  const [formOpen, setFormOpen] = useState(q.get("nieuw") === "1" || !!bewerkId);
  const [nieuwePin, setNieuwePin] = useState<[number, number] | null>(null);

  const kaartDiv = useRef<HTMLDivElement>(null);
  const kaart = useRef<L.Map | null>(null);
  const laag = useRef<L.LayerGroup | null>(null);
  const osmLaag = useRef<L.LayerGroup | null>(null);
  const nieuwLaag = useRef<L.Marker | null>(null);
  const formOpenRef = useRef(formOpen);
  formOpenRef.current = formOpen;

  const laad = useCallback(async () => {
    const { data, error } = await supabase.rpc("kaart_plekken");
    if (error) setErr(errText(error));
    const { data: tel } = await supabase.rpc("plek_reactie_aantallen");
    const aantal = new Map(((tel as { plek_ref: string; aantal: number }[]) ?? []).map((t) => [t.plek_ref, t.aantal]));
    setPlekken(((data as KaartPlek[]) ?? []).map((p) => ({ ...p, reacties: aantal.get(plekRef(p.id)) ?? 0 })));
    setGeladen(true);
  }, []);
  useEffect(() => { laad(); }, [laad]);

  // Plekken zonder speld (startplekken) één keer opzoeken; een beheerder zet de speld meteen vast.
  useEffect(() => {
    const zonder = plekken.filter((p) => p.lat == null && !(p.id in gevonden));
    if (!zonder.length) return;
    let stop = false;
    (async () => {
      const { data: admin } = await supabase.rpc("is_platform_admin");
      for (const p of zonder) {
        if (stop) return;
        let ll: [number, number] | null = null;
        try { ll = await zoekOpNaam(p.naam, p.plaats); } catch { return; }
        bewaarGevonden(p.id, ll);
        if (ll && admin) await supabase.rpc("admin_plek_locatie", { p_id: p.id, p_lat: ll[0], p_lng: ll[1] });
        setGevonden(gevondenPlekken());
        await new Promise((r) => setTimeout(r, 1100));   // OpenStreetMap vraagt max. één vraag per seconde
      }
    })();
    return () => { stop = true; };
  }, [plekken, gevonden]);

  const metPlek = useMemo(() => plekken.map((p) => {
    if (p.lat != null && p.lng != null) return p;
    const g = gevonden[p.id];
    return g ? { ...p, lat: g[0], lng: g[1] } : p;
  }), [plekken, gevonden]);

  const telling = useMemo(() => {
    const t: Record<string, number> = {};
    for (const p of metPlek) if (p.status === "zichtbaar") t[p.soort] = (t[p.soort] ?? 0) + 1;
    return t;
  }, [metPlek]);

  const zichtbaar = useMemo(() => metPlek.filter((p) => !alleen.size || alleen.has(p.soort)), [metPlek, alleen]);
  const osmAan = metOsm && (!alleen.size || alleen.has("Speeltuin"));

  // Kaart één keer aanmaken.
  useEffect(() => {
    if (!kaartDiv.current || kaart.current) return;
    const m = L.map(kaartDiv.current, { zoomControl: true }).setView(START, START_ZOOM);
    L.tileLayer(TEGELS, { maxZoom: 19, attribution: TEGELS_BRON }).addTo(m);
    laag.current = L.layerGroup().addTo(m);
    osmLaag.current = L.layerGroup().addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => {
      if (formOpenRef.current) setNieuwePin([e.latlng.lat, e.latlng.lng]);
      else setGekozen(null);
    });
    kaart.current = m;
    return () => { m.remove(); kaart.current = null; };
  }, []);

  // Na wisselen naar de kaart opnieuw meten.
  useEffect(() => { if (weergave === "kaart") setTimeout(() => kaart.current?.invalidateSize(), 50); }, [weergave, formOpen]);

  // Spelden van onze plekken.
  useEffect(() => {
    const g = laag.current;
    if (!g) return;
    g.clearLayers();
    for (const p of zichtbaar) {
      if (p.lat == null || p.lng == null) continue;
      const s = soortVan(p.soort);
      L.marker([p.lat, p.lng], { icon: pin(s.icoon, p.status === "verborgen" ? "#999" : s.kleur), title: p.naam })
        .on("click", () => setGekozen({ plek: p })).addTo(g);
    }
  }, [zichtbaar]);

  // Naar de gekozen soorten zoomen.
  const eersteKeer = useRef(true);
  useEffect(() => {
    const m = kaart.current;
    const punten = zichtbaar.filter((p) => p.lat != null).map((p) => [p.lat!, p.lng!] as [number, number]);
    if (!m || !punten.length) return;
    if (eersteKeer.current && !alleen.size && ikHier) return;
    eersteKeer.current = false;
    m.fitBounds(L.latLngBounds(punten).pad(0.15), { maxZoom: 13 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alleen, geladen, Object.keys(gevonden).length]);

  // Speeltuinen uit OpenStreetMap in het kaartvak.
  useEffect(() => {
    const m = kaart.current;
    const g = osmLaag.current;
    if (!m || !g) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ververs = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        g.clearLayers();
        if (!osmAan) { setOsm([]); setOsmTekst(""); return; }
        if (m.getZoom() < OSM_ZOOM) { setOsm([]); setOsmTekst("Zoom verder in om speeltuinen uit OpenStreetMap te zien."); return; }
        const b = m.getBounds();
        try {
          const lijst = await osmSpeeltuinen(b.getSouth(), b.getWest(), b.getNorth(), b.getEast());
          setOsm(lijst);
          setOsmTekst(lijst.length ? `${lijst.length} speeltuinen uit OpenStreetMap in beeld.` : "Geen speeltuinen uit OpenStreetMap in beeld.");
          const s = soortVan("Speeltuin");
          for (const o of lijst) {
            L.marker([o.lat, o.lng], { icon: pin(s.icoon, "#81a784", true), title: o.naam })
              .on("click", () => setGekozen({ osm: o })).addTo(g);
          }
        } catch {
          setOsmTekst("Speeltuinen uit OpenStreetMap lukten even niet.");
        }
      }, 500);
    };
    ververs();
    m.on("moveend", ververs);
    return () => { clearTimeout(timer); m.off("moveend", ververs); };
  }, [osmAan]);

  // Speld voor een nieuwe of aangepaste plek (versleepbaar).
  useEffect(() => {
    const m = kaart.current;
    if (!m) return;
    nieuwLaag.current?.remove();
    nieuwLaag.current = null;
    if (!formOpen || !nieuwePin) return;
    const mk = L.marker(nieuwePin, { draggable: true, icon: pin("＋", "#c8643b") }).addTo(m);
    mk.on("dragend", () => { const ll = mk.getLatLng(); setNieuwePin([ll.lat, ll.lng]); });
    nieuwLaag.current = mk;
  }, [formOpen, nieuwePin]);

  function zetFilter(next: Set<string>) {
    setAlleen(next);
    localStorage.setItem(FILTER_KEY, JSON.stringify([...next]));
  }
  function wissel(id: string) {
    const n = new Set(alleen);
    if (n.has(id)) n.delete(id); else n.add(id);
    zetFilter(n);
  }
  function zetWeergave(w: "kaart" | "lijst") { setWeergave(w); localStorage.setItem(WEERGAVE_KEY, w); }
  function zetOsm(aan: boolean) { setMetOsm(aan); localStorage.setItem(OSM_KEY, aan ? "aan" : "uit"); }

  function waarBenIk(gebruik?: (ll: [number, number]) => void) {
    if (!navigator.geolocation) return setErr("Je toestel kan je plek niet bepalen.");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const ll: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setIkHier(ll);
        kaart.current?.setView(ll, 14);
        gebruik?.(ll);
      },
      () => setErr("Je plek is niet gedeeld. Je kunt ook op de kaart tikken."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function duim(p: KaartPlek) {
    const { data, error } = await supabase.rpc("plek_duim", { p_id: p.id });
    if (error) return setErr(errText(error));
    const aan = data as boolean;
    setPlekken((lijst) => lijst.map((x) => x.id === p.id ? { ...x, mijn_duim: aan, duimpjes: x.duimpjes + (aan ? 1 : -1) } : x));
    setGekozen((g) => g?.plek?.id === p.id ? { plek: { ...p, mijn_duim: aan, duimpjes: p.duimpjes + (aan ? 1 : -1) } } : g);
  }

  async function terugzetten(p: KaartPlek) {
    const { error } = await supabase.rpc("zet_plek_terug", { p_id: p.id });
    if (error) return setErr(errText(error));
    setMelding("De plek staat weer op de kaart.");
    laad();
  }

  function sluitForm() {
    setFormOpen(false);
    setNieuwePin(null);
    if (q.has("bewerk") || q.has("nieuw")) setQ({}, { replace: true });
  }

  const lijst = useMemo(() => {
    const l = [...zichtbaar];
    if (ikHier) {
      const af = (p: KaartPlek) => p.lat == null ? 1e9 : afstandKm(ikHier, [p.lat, p.lng!]);
      l.sort((a, b) => af(a) - af(b));
    } else {
      l.sort((a, b) => b.duimpjes - a.duimpjes || a.naam.localeCompare(b.naam));
    }
    return l;
  }, [zichtbaar, ikHier]);

  const bewerk = bewerkId ? plekken.find((p) => p.id === bewerkId) : undefined;
  const g = gekozen?.plek;
  const o = gekozen?.osm;

  return (
    <>
      <TopBar />
      <div className="wrap kaartpagina">
        <p><Link to="/">← Terug</Link></p>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <h1 style={{ margin: 0 }}>🗺️ Inspiratiekaart</h1>
          {!formOpen && <button className="terra" onClick={() => { setGekozen(null); setFormOpen(true); zetWeergave("kaart"); }}>＋ Plek</button>}
        </div>
        <p className="muted">Leuke plekken met kinderen, gedeeld door gezinnen. Niemand ziet wie een plek plaatste.</p>

        {err && <div className="error" onClick={() => setErr("")}>{err}</div>}
        {melding && <div className="ok" onClick={() => setMelding("")}>{melding}</div>}

        {formOpen && (
          <PlekForm key={bewerk?.id ?? "nieuw"} bewerk={bewerk} pin={nieuwePin} setPin={(ll) => { setNieuwePin(ll); if (ll) kaart.current?.setView(ll, Math.max(kaart.current.getZoom(), 15)); }}
            waarBenIk={() => waarBenIk((ll) => setNieuwePin(ll))}
            klaar={(id, tekst) => { sluitForm(); setMelding(tekst); laad(); if (id) setGekozen(null); }}
            annuleer={sluitForm} />
        )}

        <div className="soortknoppen" role="group" aria-label="Soorten plekken">
          <button className={`chip ${alleen.size ? "" : "on"}`} onClick={() => zetFilter(new Set())}>Alles</button>
          {SOORTEN.filter((s) => telling[s.id] || alleen.has(s.id) || (s.id === "Speeltuin" && metOsm)).map((s) => (
            <button key={s.id} className={`chip ${alleen.has(s.id) ? "on" : ""}`} onClick={() => wissel(s.id)}>
              <span>{s.icoon}</span>{soortKort(s)}{telling[s.id] ? <span className="muted">{telling[s.id]}</span> : null}
            </button>
          ))}
        </div>

        <div className="row" style={{ gap: ".5rem", alignItems: "center", flexWrap: "wrap", margin: ".25rem 0 .5rem" }}>
          <div className="tabs" style={{ margin: 0 }}>
            <button aria-selected={weergave === "kaart"} onClick={() => zetWeergave("kaart")}>Kaart</button>
            <button aria-selected={weergave === "lijst"} onClick={() => zetWeergave("lijst")}>Lijst</button>
          </div>
          <button className="secondary" onClick={() => waarBenIk()}>📍 Bij mij in de buurt</button>
        </div>

        <div style={{ display: weergave === "kaart" ? "block" : "none" }}>
          {formOpen && <p className="ok" style={{ margin: "0 0 .5rem" }}>Tik op de kaart waar de plek is. Je kunt de speld daarna verslepen.</p>}
          <div ref={kaartDiv} className="kaart" />
          <label className="kaart-osm">
            <input type="checkbox" checked={metOsm} onChange={(e) => zetOsm(e.target.checked)} />
            <span>Ook speeltuinen uit OpenStreetMap tonen</span>
          </label>
          {osmAan && osmTekst && <p className="muted" style={{ margin: "0 0 .5rem" }}>{osmTekst}</p>}

          {g && (
            <div className="card kaartkaartje">
              <PlekKop p={g} />
              <div className="row" style={{ gap: ".5rem", flexWrap: "wrap", marginTop: ".5rem" }}>
                <button onClick={() => nav(plekUrl(plekRef(g.id), g.naam))}>Bekijk{g.fotos ? ` (${g.fotos} foto's)` : ""}</button>
                {g.lat != null && <a className="btn secondary" href={routeLink(g.lat, g.lng!)} target="_blank" rel="noreferrer">🧭 Route</a>}
                {g.status === "zichtbaar" && <button className={g.mijn_duim ? "terra" : "secondary"} onClick={() => duim(g)}>👍 {g.duimpjes || ""}</button>}
                {g.mag_terugzetten && <button className="secondary" onClick={() => terugzetten(g)}>Terugzetten</button>}
              </div>
            </div>
          )}
          {o && (
            <div className="card kaartkaartje">
              <h3 style={{ margin: 0 }}>🛝 {o.naam}</h3>
              <p className="muted" style={{ margin: ".2rem 0" }}>Speeltuin uit OpenStreetMap</p>
              <div className="row" style={{ gap: ".5rem", flexWrap: "wrap" }}>
                <button onClick={() => nav(plekUrl(o.ref, o.naam))}>Bekijk en foto's</button>
                <a className="btn secondary" href={routeLink(o.lat, o.lng)} target="_blank" rel="noreferrer">🧭 Route</a>
              </div>
            </div>
          )}
        </div>

        {weergave === "lijst" && (
          <div>
            {ikHier && <p className="muted">Gesorteerd op afstand. Je plek blijft op dit toestel.</p>}
            {geladen && !lijst.length && <p className="muted">Nog geen plekken van deze soort. Zet de eerste erop met ＋ Plek.</p>}
            {lijst.map((p) => (
              <div key={p.id} className="card" style={{ cursor: "pointer" }} onClick={() => nav(plekUrl(plekRef(p.id), p.naam))}>
                <PlekKop p={p} afstand={ikHier && p.lat != null ? afstandKm(ikHier, [p.lat, p.lng!]) : null} />
              </div>
            ))}
            {osmAan && osm.length > 0 && <>
              <h2>Speeltuinen uit OpenStreetMap</h2>
              {osm.slice(0, 50).map((x) => (
                <div key={x.ref} className="card" style={{ cursor: "pointer" }} onClick={() => nav(plekUrl(x.ref, x.naam))}>
                  <h3 style={{ margin: 0 }}>🛝 {x.naam}</h3>
                  {ikHier && <p className="muted" style={{ margin: 0 }}>{afstandKm(ikHier, [x.lat, x.lng]).toFixed(1)} km</p>}
                </div>
              ))}
            </>}
          </div>
        )}

        <p className="muted" style={{ marginTop: "1rem" }}>
          Kaart: OpenStreetMap. Je locatie wordt alleen op dit toestel gebruikt en nergens bewaard.
        </p>
      </div>
    </>
  );
}

export function PlekKop({ p, afstand }: { p: KaartPlek; afstand?: number | null }) {
  const s = soortVan(p.soort);
  return (
    <div>
      <h3 style={{ margin: 0 }}>{s.icoon} {p.naam}</h3>
      <p className="muted" style={{ margin: ".2rem 0" }}>
        {s.id}{p.plaats ? ` · ${p.plaats}` : ""} · {leeftijdTekst(p.leeftijd_min, p.leeftijd_max)}
        {afstand != null ? ` · ${afstand.toFixed(1)} km` : ""}
        {p.duimpjes ? ` · 👍 ${p.duimpjes}` : ""}{p.fotos ? ` · 📷 ${p.fotos}` : ""}{p.reacties ? ` · 💬 ${p.reacties}` : ""}
        {p.van_ons ? " · door ons gezet" : ""}
      </p>
      {p.status === "verborgen" && <p className="error" style={{ margin: ".3rem 0" }}>Verborgen na een melding. Alleen jullie zien hem nu.</p>}
      {p.omschrijving && <p style={{ margin: ".3rem 0 0" }}>{p.omschrijving}</p>}
    </div>
  );
}

const LEEFTIJDEN = Array.from({ length: 13 }, (_, i) => i);

function PlekForm({ bewerk, pin, setPin, waarBenIk, klaar, annuleer }: {
  bewerk?: KaartPlek; pin: [number, number] | null; setPin: (ll: [number, number] | null) => void;
  waarBenIk: () => void; klaar: (id: string | null, tekst: string) => void; annuleer: () => void;
}) {
  const { family } = useSession();
  const [naam, setNaam] = useState(bewerk?.naam ?? "");
  const [soort, setSoort] = useState(bewerk?.soort ?? "Speeltuin");
  const [plaats, setPlaats] = useState(bewerk?.plaats ?? "");
  const [omschrijving, setOmschrijving] = useState(bewerk?.omschrijving ?? "");
  const [lmin, setLmin] = useState<string>(bewerk?.leeftijd_min?.toString() ?? "");
  const [lmax, setLmax] = useState<string>(bewerk?.leeftijd_max?.toString() ?? "");
  const [info, setInfo] = useState(bewerk?.info_link ?? "");
  const [link, setLink] = useState("");
  const [openbaar, setOpenbaar] = useState(!!bewerk);
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);

  useEffect(() => {
    if (bewerk?.lat != null && bewerk.lng != null) setPin([bewerk.lat, bewerk.lng]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function plakLink(v: string) {
    setLink(v);
    if (!v.trim()) return;
    const r = uitKaartLink(v);
    if (!r) return setErr("Dat is geen kaartlink.");
    setErr("");
    if (r.naam && !naam.trim()) setNaam(r.naam);
    if (r.ll) setPin(r.ll);
    else setErr("In deze link staat geen plek. Open de plek in Google Maps op een computer en kopieer de lange link, of tik op de kaart.");
  }

  async function bewaar() {
    setErr("");
    if (!naam.trim()) return setErr("Geef de plek een naam.");
    if (!pin) return setErr("Tik op de kaart waar de plek is, of gebruik 📍 Waar ik nu sta.");
    if (lmin && lmax && Number(lmin) > Number(lmax)) return setErr("De leeftijd 'vanaf' is hoger dan 'tot'.");
    if (info.trim() && !veiligeLink(info)) return setErr("De website moet beginnen met https://");
    if (!bewerk && !openbaar) return setErr("Vink aan dat dit een openbare plek is en geen woonhuis.");
    setBezig(true);
    const velden = {
      p_naam: naam.trim(), p_soort: soort, p_plaats: plaats.trim(), p_omschrijving: omschrijving.trim(),
      p_leeftijd_min: lmin === "" ? null : Number(lmin), p_leeftijd_max: lmax === "" ? null : Number(lmax),
      p_lat: pin[0], p_lng: pin[1], p_info_link: info.trim(),
    };
    const { data, error } = bewerk
      ? await supabase.rpc("plek_aanpassen", { p_id: bewerk.id, ...velden })
      : await supabase.rpc("plek_toevoegen", { p_family_id: family!.id, ...velden, p_openbaar_bevestigd: true });
    setBezig(false);
    if (error) return setErr(errText(error));
    klaar(bewerk ? bewerk.id : (data as string), bewerk ? "De plek is aangepast." : "Bedankt! De plek staat op de kaart voor alle gezinnen.");
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>{bewerk ? "Plek aanpassen" : "Plek toevoegen"}</h2>
      <label htmlFor="pk-link">Kaartlink plakken (niet verplicht)</label>
      <input id="pk-link" value={link} onChange={(e) => plakLink(e.target.value)} placeholder="Link uit Google Maps of OpenStreetMap" />
      <label htmlFor="pk-naam">Naam</label>
      <input id="pk-naam" value={naam} maxLength={120} onChange={(e) => setNaam(e.target.value)} placeholder="Bijv. Speeltuin Parque Sur" />
      <label htmlFor="pk-soort">Soort</label>
      <select id="pk-soort" value={soort} onChange={(e) => setSoort(e.target.value)}>
        {SOORTEN.map((s) => <option key={s.id} value={s.id}>{s.icoon} {s.id}</option>)}
      </select>
      <label htmlFor="pk-plaats">Plaats</label>
      <input id="pk-plaats" value={plaats} maxLength={80} onChange={(e) => setPlaats(e.target.value)} placeholder="Dorp of stad" />
      <label>Leuk voor</label>
      <div className="row" style={{ gap: ".5rem" }}>
        <select value={lmin} onChange={(e) => setLmin(e.target.value)} aria-label="Vanaf leeftijd">
          <option value="">vanaf …</option>
          {LEEFTIJDEN.map((n) => <option key={n} value={n}>vanaf {n} jaar</option>)}
        </select>
        <select value={lmax} onChange={(e) => setLmax(e.target.value)} aria-label="Tot leeftijd">
          <option value="">tot …</option>
          {LEEFTIJDEN.slice(1).map((n) => <option key={n} value={n}>tot {n} jaar</option>)}
        </select>
      </div>
      <label htmlFor="pk-oms">Wat is er leuk? (niet verplicht)</label>
      <textarea id="pk-oms" value={omschrijving} maxLength={1000} onChange={(e) => setOmschrijving(e.target.value)}
        style={{ minHeight: 70 }} placeholder="Schaduw, toiletten, ijsjes in de buurt, open in de zomer …" />
      <label htmlFor="pk-info">Website (niet verplicht)</label>
      <input id="pk-info" value={info} onChange={(e) => setInfo(e.target.value)} placeholder="https://" />
      <p className="muted" style={{ margin: ".6rem 0 .3rem" }}>
        Waar is het? {pin ? <>Speld staat op de kaart ✓</> : <>Tik op de kaart hieronder.</>}
      </p>
      <button className="secondary" onClick={waarBenIk}>📍 Waar ik nu sta</button>
      {!bewerk && (
        <label className="plekfoto-vinkje" style={{ marginTop: ".75rem" }}>
          <input type="checkbox" checked={openbaar} onChange={(e) => setOpenbaar(e.target.checked)} />
          <span>Dit is een openbare plek en geen woonhuis of privéadres. Andere gezinnen zien hem op de kaart, maar niet wie hem plaatste.</span>
        </label>
      )}
      {err && <div className="error">{err}</div>}
      <div className="row" style={{ marginTop: ".75rem", gap: ".5rem" }}>
        <button className="terra" disabled={bezig} onClick={bewaar}>{bewerk ? "Opslaan" : "Op de kaart zetten"}</button>
        <button className="secondary" onClick={annuleer}>Annuleren</button>
      </div>
    </div>
  );
}
