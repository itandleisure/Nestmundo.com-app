import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import TopBar from "../../components/TopBar";
import UitgelichteFoto from "../../components/plekfoto/UitgelichteFoto";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { bewaarOffline, isNetwerkFout, leesOffline, metLimiet } from "../../lib/offline";
import {
  afstandKm, bewaarGevonden, KENMERKEN, kenmerkVan, LEEFTIJDSGROEPEN, ookSoorten, OUDE_SOORT, pastBijLeeftijd, gevondenPlekken, leeftijdTekst, osmPlekken, plekRef, plekUrl, prijsTekst, prijsVan, routeLink,
  SOORTEN, soortKort, soortVan, standaardPrijs, START, START_ZOOM, TEGELS, TEGELS_BRON, uitKaartLink, veiligeLink,
  zoekOpNaam, type KaartPlek, type OsmPlek, type Prijs,
} from "../../lib/kaart";

const FILTER_KEY = "kaart.filter";
const WEERGAVE_KEY = "kaart.weergave";
const OSM_KEY = "kaart.osm";
const PRIJS_KEY = "kaart.prijs";
const KENMERK_KEY = "kaart.kenmerken";
const LEEFTIJD_KEY = "kaart.leeftijd";
export const datumTekst = (iso: string) => new Date(iso).toLocaleString("nl-NL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const OSM_ZOOM = 14;

function pin(icoon: string, kleur: string, klein = false) {
  const maat = klein ? 26 : 34;
  return L.divIcon({
    className: "kaartpin",
    html: `<span style="background:${kleur};width:${maat}px;height:${maat}px;font-size:${klein ? 14 : 18}px">${icoon}</span>`,
    iconSize: [maat, maat], iconAnchor: [maat / 2, maat / 2],
  });
}

// Uitjes voor ouders en opa/oma: leuke plekken van alle gezinnen op één kaart.
// Mobile first: de kaart vult het scherm, filteren gaat via de knop Filter (venster met grote tegels).
export default function Uitjes() {
  const nav = useNavigate();
  const { session } = useSession();
  const uid = session?.user.id ?? "";
  const [offlineSinds, setOfflineSinds] = useState<string | null>(null);
  const offline = offlineSinds !== null;
  const [q, setQ] = useSearchParams();
  const [plekken, setPlekken] = useState<KaartPlek[]>([]);
  const [geladen, setGeladen] = useState(false);
  const [err, setErr] = useState("");
  const [melding, setMelding] = useState("");
  const [gevonden, setGevonden] = useState(gevondenPlekken);
  const [alleen, setAlleen] = useState<Set<string>>(() => {
    try {
      const oud: string[] = JSON.parse(localStorage.getItem(FILTER_KEY) || "[]");
      return new Set(oud.map((id) => OUDE_SOORT[id] ?? id).filter((id) => SOORTEN.some((x) => x.id === id)));
    } catch { return new Set(); }
  });
  const [prijs, setPrijs] = useState<Prijs | "">(() => {
    const v = localStorage.getItem(PRIJS_KEY);
    return v === "gratis" || v === "betaald" ? v : "";
  });
  const [kenmerken, setKenmerken] = useState<Set<string>>(() => {
    try {
      const oud: string[] = JSON.parse(localStorage.getItem(KENMERK_KEY) || "[]");
      return new Set(oud.filter((id) => kenmerkVan(id)));
    } catch { return new Set(); }
  });
  const [leeftijd, setLeeftijd] = useState(() => {
    const v = localStorage.getItem(LEEFTIJD_KEY) || "";
    return LEEFTIJDSGROEPEN.some((g) => g.id === v) ? v : "";
  });
  const [weergave, setWeergave] = useState<"kaart" | "lijst">(() => localStorage.getItem(WEERGAVE_KEY) === "lijst" ? "lijst" : "kaart");
  const [metOsm, setMetOsm] = useState(() => localStorage.getItem(OSM_KEY) !== "uit");
  const [osm, setOsm] = useState<OsmPlek[]>([]);
  const [osmTekst, setOsmTekst] = useState("");
  const [gekozen, setGekozen] = useState<{ plek?: KaartPlek; osm?: OsmPlek } | null>(null);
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
    const { data, error } = await metLimiet(supabase.rpc("kaart_plekken"));
    if (error && isNetwerkFout(error)) {
      // Geen internet: de uitjes van de vorige keer tonen.
      const oud = uid ? leesOffline<KaartPlek[]>(uid, "uitjes") : null;
      setOfflineSinds(oud?.tijd ?? "");
      if (oud) setPlekken(oud.data);
      setGeladen(true);
      return;
    }
    if (error) setErr(errText(error));
    const { data: tel } = await supabase.rpc("plek_reactie_aantallen");
    const aantal = new Map(((tel as { plek_ref: string; aantal: number }[]) ?? []).map((t) => [t.plek_ref, t.aantal]));
    const lijst = ((data as KaartPlek[]) ?? []).map((p) => ({ ...p, reacties: aantal.get(plekRef(p.id)) ?? 0 }));
    setPlekken(lijst);
    setOfflineSinds(null);
    if (!error && uid) bewaarOffline(uid, "uitjes", lijst);
    setGeladen(true);
  }, [uid]);
  useEffect(() => { laad(); }, [laad]);
  // Internet weer terug (of weg): opnieuw laden.
  useEffect(() => {
    const opnieuw = () => laad();
    window.addEventListener("online", opnieuw);
    window.addEventListener("offline", opnieuw);
    return () => { window.removeEventListener("online", opnieuw); window.removeEventListener("offline", opnieuw); };
  }, [laad]);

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

  // Alle filters behalve de soort (voor de tellers op de tegels).
  const pastExtra = useCallback((p: KaartPlek) =>
    (!prijs || prijsVan(p) === prijs)
    && (!leeftijd || pastBijLeeftijd(p, leeftijd))
    && [...kenmerken].every((k) => p.kenmerken?.includes(k)), [prijs, leeftijd, kenmerken]);

  const telling = useMemo(() => {
    const t: Record<string, number> = {};
    for (const p of metPlek) {
      if (p.status !== "zichtbaar" || !pastExtra(p)) continue;
      for (const s of new Set([p.soort, ...ookSoorten(p)])) t[s] = (t[s] ?? 0) + 1;
    }
    return t;
  }, [metPlek, pastExtra]);

  const zichtbaar = useMemo(() => metPlek.filter((p) =>
    (!alleen.size || alleen.has(p.soort) || ookSoorten(p).some((s) => alleen.has(s))) && pastExtra(p)), [metPlek, alleen, pastExtra]);
  const OSM_SOORTEN = ["Speeltuin", "Minigolf", "Bowling"];
  const osmSoorten = metOsm && !kenmerken.size
    ? OSM_SOORTEN.filter((id) => (!alleen.size || alleen.has(id)) && (!prijs || standaardPrijs(id) === prijs))
    : [];
  const osmAan = osmSoorten.length > 0;
  const osmSleutel = osmSoorten.join(",");
  const [filterOpen, setFilterOpen] = useState(false);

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

  // Speeltuinen, minigolf en bowling uit OpenStreetMap in het kaartvak.
  useEffect(() => {
    const m = kaart.current;
    const g = osmLaag.current;
    if (!m || !g) return;
    const soorten = osmSleutel ? osmSleutel.split(",") : [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ververs = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        g.clearLayers();
        if (!soorten.length) { setOsm([]); setOsmTekst(""); return; }
        if (m.getZoom() < OSM_ZOOM) { setOsm([]); setOsmTekst("Zoom in voor meer speeltuinen, minigolf en bowling"); return; }
        const b = m.getBounds();
        try {
          const lijst = (await osmPlekken(b.getSouth(), b.getWest(), b.getNorth(), b.getEast()))
            .filter((o) => soorten.includes(o.soort));
          setOsm(lijst);
          setOsmTekst(lijst.length ? `${lijst.length} uit OpenStreetMap in beeld.` : "Niets uit OpenStreetMap in beeld.");
          for (const o of lijst) {
            const s = soortVan(o.soort);
            L.marker([o.lat, o.lng], { icon: pin(s.icoon, s.kleur + "bb", true), title: o.naam })
              .on("click", () => setGekozen({ osm: o })).addTo(g);
          }
        } catch {
          setOsmTekst("OpenStreetMap lukte even niet.");
        }
      }, 500);
    };
    ververs();
    m.on("moveend", ververs);
    return () => { clearTimeout(timer); m.off("moveend", ververs); };
  }, [osmSleutel]);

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
  function zetPrijs(x: Prijs | "") { setPrijs(x); localStorage.setItem(PRIJS_KEY, x); }
  function zetLeeftijd(x: string) { setLeeftijd(x); localStorage.setItem(LEEFTIJD_KEY, x); }
  function wisselKenmerk(id: string) {
    const n = new Set(kenmerken);
    if (n.has(id)) n.delete(id); else n.add(id);
    setKenmerken(n);
    localStorage.setItem(KENMERK_KEY, JSON.stringify([...n]));
  }
  function allesTonen() {
    zetFilter(new Set()); zetPrijs(""); zetLeeftijd("");
    setKenmerken(new Set()); localStorage.removeItem(KENMERK_KEY);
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

  const aantalZichtbaar = zichtbaar.filter((p) => p.status === "zichtbaar").length;
  const gekozenSoorten = SOORTEN.filter((s) => alleen.has(s.id));
  const aantalFilters = alleen.size + (prijs ? 1 : 0) + (leeftijd ? 1 : 0) + kenmerken.size;
  const nieuw = () => { setGekozen(null); setFilterOpen(false); setFormOpen(true); zetWeergave("kaart"); };

  return (
    <div className="uitjes">
      <TopBar />
      <div className="uitjes-kop">
        <Link to="/" className="uitjes-terug" aria-label="Terug">←</Link>
        <h1>Uitjes</h1>
        <div className="uitjes-wissel" role="tablist">
          <button role="tab" aria-selected={weergave === "kaart"} onClick={() => zetWeergave("kaart")}>🗺️ Kaart</button>
          <button role="tab" aria-selected={weergave === "lijst"} onClick={() => zetWeergave("lijst")}>☰ Lijst</button>
        </div>
      </div>

      <div className="uitjes-balk">
        <button className={`uitjes-filterknop ${aantalFilters ? "aan" : ""}`} onClick={() => setFilterOpen(true)}>
          ⚙︎ Filter{aantalFilters ? ` · ${aantalFilters}` : ""}
        </button>
        <div className="uitjes-gekozen">
          {prijs && <button className="chip on" onClick={() => zetPrijs("")} aria-label={`${prijsTekst(prijs)} weghalen`}>
            {prijs === "gratis" ? "🆓" : "💶"} {prijsTekst(prijs)} ✕</button>}
          {leeftijd && <button className="chip on" onClick={() => zetLeeftijd("")} aria-label="Leeftijd weghalen">
            {LEEFTIJDSGROEPEN.find((x) => x.id === leeftijd)?.tekst} ✕</button>}
          {[...kenmerken].map((k) => (
            <button key={k} className="chip on" onClick={() => wisselKenmerk(k)} aria-label={`${kenmerkVan(k)?.tekst} weghalen`}>
              {kenmerkVan(k)?.icoon} {kenmerkVan(k)?.tekst} ✕</button>
          ))}
          {gekozenSoorten.length === 0
            ? !prijs && !leeftijd && !kenmerken.size && <span className="muted">Alle uitjes</span>
            : <>
              {gekozenSoorten.slice(0, 2).map((s) => (
                <button key={s.id} className="chip on" onClick={() => wissel(s.id)} aria-label={`${s.id} weghalen`}>{s.icoon} {soortKort(s)} ✕</button>
              ))}
              {gekozenSoorten.length > 2 && <button className="chip" onClick={() => setFilterOpen(true)}>+{gekozenSoorten.length - 2}</button>}
            </>}
        </div>
      </div>

      {offline && (
        <div className="uitjes-melding uitjes-offline">
          📴 Geen internet.{" "}
          {offlineSinds
            ? <>Je ziet de uitjes zoals ze op {datumTekst(offlineSinds)} waren. Tik op een uitje voor de route. Foto's zie je weer als je internet hebt.</>
            : <>Open Uitjes een keer met internet, dan blijven de uitjes daarna ook zonder internet op je telefoon staan.</>}
        </div>
      )}
      {err && <div className="error uitjes-melding" onClick={() => setErr("")}>{err}</div>}
      {melding && <div className="ok uitjes-melding" onClick={() => setMelding("")}>{melding}</div>}

      <div className="uitjes-kaartvak" style={{ display: weergave === "kaart" ? "block" : "none" }}>
        <div ref={kaartDiv} className="kaart" />
        {formOpen && <div className="uitjes-tip">Tik op de kaart waar het is. Je kunt de speld verslepen.</div>}
        {osmAan && osmTekst && !formOpen && !gekozen && <div className="uitjes-tip zacht">{osmTekst}</div>}
        {!formOpen && <>
          <button className="uitjes-fab links" onClick={() => waarBenIk()} aria-label="Bij mij in de buurt" title="Bij mij in de buurt">📍</button>
          {!offline && <button className="uitjes-fab terra" onClick={nieuw}>＋ Uitje</button>}
        </>}

        {g && !formOpen && (
          <div className="uitjes-sheet">
            <button className="uitjes-sluit" onClick={() => setGekozen(null)} aria-label="Sluiten">✕</button>
            {!offline && <UitgelichteFoto key={g.id} plekRef={plekRef(g.id)} klein onClick={() => nav(plekUrl(plekRef(g.id), g.naam))} />}
            <PlekKop p={g} />
            <div className="uitjes-knoppen">
              <button onClick={() => nav(plekUrl(plekRef(g.id), g.naam))}>Meer info{g.fotos ? ` · 📷 ${g.fotos}` : ""}{g.reacties ? ` · 💬 ${g.reacties}` : ""}</button>
              {g.lat != null && <a className="btn secondary" href={routeLink(g.lat, g.lng!)} target="_blank" rel="noreferrer">🧭 Route</a>}
              {g.status === "zichtbaar" && !offline && <button className={g.mijn_duim ? "terra" : "secondary"} onClick={() => duim(g)}>👍 {g.duimpjes || ""}</button>}
              {g.mag_terugzetten && <button className="secondary" onClick={() => terugzetten(g)}>Terugzetten</button>}
            </div>
          </div>
        )}
        {o && !formOpen && (
          <div className="uitjes-sheet">
            <button className="uitjes-sluit" onClick={() => setGekozen(null)} aria-label="Sluiten">✕</button>
            {!offline && <UitgelichteFoto key={o.ref} plekRef={o.ref} klein onClick={() => nav(plekUrl(o.ref, o.naam, o.website))} />}
            <h3 style={{ margin: 0 }}>{soortVan(o.soort).icoon} {o.naam}</h3>
            <p className="muted" style={{ margin: ".2rem 0 .5rem" }}>{o.soort} · {prijsTekst(standaardPrijs(o.soort))} · uit OpenStreetMap</p>
            <div className="uitjes-knoppen">
              <button onClick={() => nav(plekUrl(o.ref, o.naam, o.website))}>Meer info, foto's en tips</button>
              <a className="btn secondary" href={routeLink(o.lat, o.lng)} target="_blank" rel="noreferrer">🧭 Route</a>
            </div>
          </div>
        )}

        {formOpen && (
          <div className="uitjes-sheet hoog">
            <PlekForm key={bewerk?.id ?? "nieuw"} bewerk={bewerk} pin={nieuwePin} setPin={(ll) => { setNieuwePin(ll); if (ll) kaart.current?.setView(ll, Math.max(kaart.current.getZoom(), 15)); }}
              waarBenIk={() => waarBenIk((ll) => setNieuwePin(ll))}
              klaar={(id, tekst) => { sluitForm(); setMelding(tekst); laad(); if (id) setGekozen(null); }}
              annuleer={sluitForm} />
          </div>
        )}
      </div>

      {weergave === "lijst" && (
        <div className="wrap uitjes-lijst">
          <div className="row" style={{ gap: ".5rem", flexWrap: "wrap", marginBottom: ".75rem" }}>
            <button className="secondary" onClick={() => waarBenIk()}>📍 Bij mij in de buurt</button>
            {!offline && <button className="terra" onClick={nieuw}>＋ Uitje toevoegen</button>}
          </div>
          {ikHier && <p className="muted">Gesorteerd op afstand. Je plek blijft op dit toestel.</p>}
          {geladen && !lijst.length && <p className="muted">Nog geen uitjes van deze soort. Zet de eerste erop met ＋ Uitje.</p>}
          {lijst.map((p) => (
            <div key={p.id} className="card" style={{ cursor: "pointer" }} onClick={() => nav(plekUrl(plekRef(p.id), p.naam))}>
              <PlekKop p={p} afstand={ikHier && p.lat != null ? afstandKm(ikHier, [p.lat, p.lng!]) : null} />
            </div>
          ))}
          {osmAan && osm.length > 0 && <>
            <h2>Uit OpenStreetMap</h2>
            {osm.slice(0, 50).map((x) => (
              <div key={x.ref} className="card" style={{ cursor: "pointer" }} onClick={() => nav(plekUrl(x.ref, x.naam, x.website))}>
                <h3 style={{ margin: 0 }}>{soortVan(x.soort).icoon} {x.naam}</h3>
                {ikHier && <p className="muted" style={{ margin: 0 }}>{afstandKm(ikHier, [x.lat, x.lng]).toFixed(1)} km</p>}
              </div>
            ))}
          </>}
          <p className="muted" style={{ marginTop: "1rem" }}>Kaart: OpenStreetMap. Je locatie wordt alleen op dit toestel gebruikt en nergens bewaard.</p>
        </div>
      )}

      {filterOpen && (
        <div className="uitjes-overlay" onClick={() => setFilterOpen(false)}>
          <div className="uitjes-filter" role="dialog" aria-modal="true" aria-labelledby="filter-titel" onClick={(e) => e.stopPropagation()}>
            <div className="uitjes-greep" />
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <h2 id="filter-titel" style={{ margin: 0 }}>Wat wil je doen?</h2>
              {aantalFilters > 0 && <button className="link" onClick={allesTonen}>Alles tonen</button>}
            </div>
            <div className="uitjes-prijs" role="radiogroup" aria-label="Prijs">
              {([["", "Alles"], ["gratis", "🆓 Gratis"], ["betaald", "💶 Betaald"]] as const).map(([id, tekst]) => (
                <button key={id || "alles"} role="radio" aria-checked={prijs === id} className={prijs === id ? "aan" : ""}
                  onClick={() => zetPrijs(id)}>{tekst}</button>
              ))}
            </div>
            <h3 className="uitjes-filterkop">Leeftijd</h3>
            <div className="uitjes-chips">
              {LEEFTIJDSGROEPEN.map((g) => (
                <button key={g.id} className={`chip ${leeftijd === g.id ? "on" : ""}`} aria-pressed={leeftijd === g.id}
                  onClick={() => zetLeeftijd(leeftijd === g.id ? "" : g.id)}>{g.tekst}</button>
              ))}
            </div>
            <h3 className="uitjes-filterkop">Soort</h3>
            <p className="muted" style={{ margin: "0 0 .6rem" }}>Tik op één of meer soorten.</p>
            <div className="soorttegels">
              {SOORTEN.map((s) => {
                const aan = alleen.has(s.id);
                const n = telling[s.id] ?? 0;
                return (
                  <button key={s.id} className={`soorttegel ${aan ? "aan" : ""}`} aria-pressed={aan} onClick={() => wissel(s.id)}
                    style={{ ["--kleur" as string]: s.kleur }}>
                    <span className="soorttegel-icoon">{s.icoon}</span>
                    <span className="soorttegel-naam">{soortKort(s)}</span>
                    <span className="soorttegel-aantal">{n ? `${n}` : OSM_SOORTEN.includes(s.id) && metOsm && (!prijs || standaardPrijs(s.id) === prijs) ? "bij inzoomen" : "\u00a0"}</span>
                  </button>
                );
              })}
            </div>
            <h3 className="uitjes-filterkop">Extra</h3>
            <div className="uitjes-chips">
              {KENMERKEN.map((k) => (
                <button key={k.id} className={`chip ${kenmerken.has(k.id) ? "on" : ""}`} aria-pressed={kenmerken.has(k.id)}
                  onClick={() => wisselKenmerk(k.id)}>{k.icoon} {k.tekst}</button>
              ))}
            </div>
            <label className="kaart-osm">
              <input type="checkbox" checked={metOsm} onChange={(e) => zetOsm(e.target.checked)} />
              <span>Ook speeltuinen, minigolf en bowling uit OpenStreetMap tonen (bij inzoomen)</span>
            </label>
            <div className="uitjes-toonvak">
              <button className="terra uitjes-toon" onClick={() => setFilterOpen(false)}>
                Toon {aantalFilters ? `${aantalZichtbaar} uitje${aantalZichtbaar === 1 ? "" : "s"}` : "alle uitjes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function PlekKop({ p, afstand }: { p: KaartPlek; afstand?: number | null }) {
  const s = soortVan(p.soort);
  return (
    <div>
      <h3 style={{ margin: 0 }}>{s.icoon} {p.naam}</h3>
      <p className="muted" style={{ margin: ".2rem 0" }}>
        {s.id}{prijsVan(p) ? ` · ${prijsTekst(prijsVan(p))}` : ""}{p.plaats ? ` · ${p.plaats}` : ""} · {leeftijdTekst(p.leeftijd_min, p.leeftijd_max)}
        {afstand != null ? ` · ${afstand.toFixed(1)} km` : ""}
        {p.duimpjes ? ` · 👍 ${p.duimpjes}` : ""}{p.fotos ? ` · 📷 ${p.fotos}` : ""}{p.reacties ? ` · 💬 ${p.reacties}` : ""}
        {p.van_ons ? " · door ons gezet" : ""}
      </p>
      {!!p.kenmerken?.length && (
        <div className="uitjes-badges">
          {p.kenmerken.map((k) => kenmerkVan(k) && <span key={k} className="uitjes-badge">{kenmerkVan(k)!.icoon} {kenmerkVan(k)!.tekst}</span>)}
        </div>
      )}
      {p.status === "verborgen" && <p className="error" style={{ margin: ".3rem 0" }}>Verborgen na een melding. Alleen jullie zien hem nu.</p>}
      {p.omschrijving && <p style={{ margin: ".3rem 0 0", whiteSpace: "pre-line" }}>{p.omschrijving}</p>}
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
  // "" = laat de app kiezen op soort.
  const [prijsKeus, setPrijsKeus] = useState<string>(bewerk?.prijs ?? "");
  const [kenm, setKenm] = useState<string[]>(bewerk?.kenmerken ?? []);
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
      p_lat: pin[0], p_lng: pin[1], p_info_link: info.trim(), p_prijs: prijsKeus || null, p_kenmerken: kenm,
    };
    const { data, error } = bewerk
      ? await supabase.rpc("plek_aanpassen", { p_id: bewerk.id, ...velden })
      : await supabase.rpc("plek_toevoegen", { p_family_id: family!.id, ...velden, p_openbaar_bevestigd: true });
    setBezig(false);
    if (error) return setErr(errText(error));
    klaar(bewerk ? bewerk.id : (data as string), bewerk ? "De plek is aangepast." : "Bedankt! Het uitje staat op de kaart voor alle gezinnen.");
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>{bewerk ? "Uitje aanpassen" : "Uitje toevoegen"}</h2>
      <label htmlFor="pk-link">Kaartlink plakken (niet verplicht)</label>
      <input type="text" id="pk-link" value={link} onChange={(e) => plakLink(e.target.value)} placeholder="Link uit Google Maps of OpenStreetMap" />
      <label htmlFor="pk-naam">Naam</label>
      <input type="text" id="pk-naam" value={naam} maxLength={120} onChange={(e) => setNaam(e.target.value)} placeholder="Bijv. Speeltuin Parque Sur" />
      <label htmlFor="pk-soort">Soort</label>
      <select id="pk-soort" value={soort} onChange={(e) => setSoort(e.target.value)}>
        {SOORTEN.map((s) => <option key={s.id} value={s.id}>{s.icoon} {s.id}</option>)}
      </select>
      <label htmlFor="pk-prijs">Kost het geld?</label>
      <select id="pk-prijs" value={prijsKeus} onChange={(e) => setPrijsKeus(e.target.value)}>
        <option value="">{standaardPrijs(soort) ? `Meestal ${prijsTekst(standaardPrijs(soort)).toLowerCase()} (${soort})` : "Weet ik niet"}</option>
        <option value="gratis">🆓 Gratis</option>
        <option value="betaald">💶 Betaald</option>
      </select>
      <label htmlFor="pk-plaats">Plaats</label>
      <input type="text" id="pk-plaats" value={plaats} maxLength={80} onChange={(e) => setPlaats(e.target.value)} placeholder="Dorp of stad" />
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
      <label>Wat past erbij? (niet verplicht)</label>
      <div className="uitjes-chips">
        {KENMERKEN.map((k) => {
          const aan = kenm.includes(k.id);
          return <button key={k.id} type="button" className={`chip ${aan ? "on" : ""}`} aria-pressed={aan}
            onClick={() => setKenm(aan ? kenm.filter((x) => x !== k.id) : [...kenm, k.id])}>{k.icoon} {k.tekst}</button>;
        })}
      </div>
      <label htmlFor="pk-oms">Wat is er leuk? (niet verplicht)</label>
      <textarea id="pk-oms" value={omschrijving} maxLength={1000} onChange={(e) => setOmschrijving(e.target.value)}
        style={{ minHeight: 70 }} placeholder="Schaduw, toiletten, ijsjes in de buurt, open in de zomer …" />
      <label htmlFor="pk-info">Website (niet verplicht)</label>
      <input type="text" id="pk-info" value={info} onChange={(e) => setInfo(e.target.value)} placeholder="https://" />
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
