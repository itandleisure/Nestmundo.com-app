import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { supabase } from "../../lib/supabase";
import { bewaarOffline, leesOffline } from "../../lib/offline";
import { haalVooraf, spreek, stilte } from "../../lib/stem";
import { huidigeFase, LANDEN } from "../../lib/verhuisgids";
import type { AgeBand } from "../../lib/ageBands";
import {
  ALLE_ZINNEN, SITUATIES, situatie, UITSPRAAK_UITLEG, VOOR_FASE, vulZin, type Hoor, type Keuze, type Situatie, type Zin,
} from "../../lib/zinnen";
import { routeVan, useVerhuisgids } from "./Verhuisgids";
import "./zinnen.css";

// Spaans voor ouders: gerichte zinnen per situatie, om te horen, na te zeggen of groot te laten zien.
// Bewaarde zinnen en gekozen invulwoorden staan alleen op dit toestel.
const BEWAARD = "nestmundo.zinnen.bewaard.v1";
type Bewaard = Record<string, Keuze>;
function leesBewaard(): Bewaard {
  try { return JSON.parse(localStorage.getItem(BEWAARD) ?? "{}"); } catch { return {}; }
}

// Leeftijdsgroepen van de kinderen, om zinnen voor jullie leeftijd vooraan te zetten. Ook zonder internet.
function useLeeftijden(): AgeBand[] | null {
  const { family, session } = useSession();
  const uid = session?.user.id ?? "";
  const [banden, setBanden] = useState<AgeBand[] | null>(() => leesOffline<AgeBand[]>(uid, "zinnen-leeftijden")?.data ?? null);
  useEffect(() => {
    if (!family) return;
    supabase.from("family_members").select("age_band").eq("family_id", family.id).eq("role", "child").then(({ data, error }) => {
      if (error || !data) return;
      const b = [...new Set((data as { age_band: AgeBand | null }[]).map((k) => k.age_band).filter(Boolean))] as AgeBand[];
      setBanden(b);
      bewaarOffline(uid, "zinnen-leeftijden", b);
    });
  }, [family, uid]);
  return banden;
}

type Groot = { es: string; nl: string } | null;

function ZinKaart({ zin, keuze, bewaard, onKeuze, onBewaar, onGroot, toonSituatie }: {
  zin: Zin & { situatie?: string }; keuze: Keuze; bewaard: boolean;
  onKeuze: (k: Keuze) => void; onBewaar: () => void; onGroot: (g: Groot) => void; toonSituatie?: boolean;
}) {
  const t = vulZin(zin, keuze);
  const s = toonSituatie ? situatie(zin.situatie) : undefined;
  return (
    <div className="card zn-zin">
      {s && <Link to={`/zinnen?s=${s.id}`} className="zn-van">{s.icoon} {s.titel}</Link>}
      <p className="zn-es" lang="es">{t.es}</p>
      <p className="zn-uit" aria-label="Uitspraak">🗣️ {t.uit}</p>
      <p className="zn-nl">{t.nl}</p>
      {zin.plekken && Object.entries(zin.plekken).map(([plek, opties]) => (
        <div key={plek} className="zn-plek" role="group" aria-label="Kies een woord">
          {opties.map((o, i) => (
            <button key={o.es} className={`chip${(keuze[plek] ?? 0) === i ? " on" : ""}`} aria-pressed={(keuze[plek] ?? 0) === i}
              onClick={() => onKeuze({ ...keuze, [plek]: i })}>{o.nl}</button>
          ))}
        </div>
      ))}
      {zin.tip && <p className="zn-tip">💡 {zin.tip}</p>}
      <div className="zn-knoppen">
        <button onClick={() => spreek(t.es, "es")} aria-label="Luister">🔊 Luister</button>
        <button className="secondary" onClick={() => spreek(t.es, "es", { tempo: 0.7 })} aria-label="Luister langzaam">🐢 Langzaam</button>
        <button className="secondary" onClick={() => onGroot(t)} aria-label="Groot laten zien">📣 Laat zien</button>
        <button className={`secondary zn-ster${bewaard ? " aan" : ""}`} onClick={onBewaar} aria-pressed={bewaard}
          aria-label={bewaard ? "Uit mijn zinnen halen" : "Bewaren in mijn zinnen"}>{bewaard ? "⭐" : "☆"}</button>
      </div>
    </div>
  );
}

function HoorLijst({ hoor }: { hoor: Hoor[] }) {
  return (
    <div className="card zn-hoor">
      <h2>👂 Wat je misschien hoort</h2>
      <p className="muted">Wat de ander vaak terugzegt. Tik om het te horen.</p>
      <ul>
        {hoor.map((h) => (
          <li key={h.es}>
            <button className="zn-hoor-knop" onClick={() => spreek(h.es, "es")}>
              <span className="zn-hoor-es" lang="es">🔊 {h.es}</span>
              <span className="muted">{h.nl}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GrootScherm({ groot, onSluit }: { groot: NonNullable<Groot>; onSluit: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onSluit(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onSluit]);
  return (
    <div className="zn-groot" role="dialog" aria-modal="true" aria-label="Zin groot laten zien">
      <p className="zn-groot-es" lang="es">{groot.es}</p>
      <p className="zn-groot-nl">{groot.nl}</p>
      <div className="zn-groot-knoppen">
        <button onClick={() => spreek(groot.es, "es")}>🔊 Luister</button>
        <button className="secondary" onClick={onSluit}>✕ Sluiten</button>
      </div>
    </div>
  );
}

function SituatieTegel({ s }: { s: Situatie }) {
  return (
    <Link to={`/zinnen?s=${s.id}`} className="zn-tegel">
      <span className="zn-tegel-icoon" aria-hidden>{s.icoon}</span>
      <span>{s.titel}</span>
    </Link>
  );
}

export default function Zinnen() {
  const [params] = useSearchParams();
  const s = situatie(params.get("s"));
  const { gids } = useVerhuisgids();
  const route = routeVan(gids);
  const fase = huidigeFase(gids?.vertrekdatum ?? null);
  const banden = useLeeftijden();
  const [bewaard, setBewaard] = useState<Bewaard>(leesBewaard);
  const [keuzes, setKeuzes] = useState<Record<string, Keuze>>({});
  const [groot, setGroot] = useState<Groot>(null);
  const [zoek, setZoek] = useState("");
  const [meer, setMeer] = useState(false);

  useEffect(() => () => stilte(), []);
  useEffect(() => { window.scrollTo(0, 0); setMeer(false); }, [s?.id]);

  // Opnames van deze situatie alvast op het toestel zetten, zodat ze ook zonder internet klinken.
  useEffect(() => {
    if (!s) return;
    haalVooraf([...s.zinnen.map((z) => vulZin(z).es), ...s.hoor.map((h) => h.es)], "es");
  }, [s]);

  const keuzeVan = (id: string) => keuzes[id] ?? bewaard[id] ?? {};
  const zetKeuze = (id: string, k: Keuze) => {
    setKeuzes((o) => ({ ...o, [id]: k }));
    if (bewaard[id]) bewaar({ ...bewaard, [id]: k });
  };
  function bewaar(b: Bewaard) {
    setBewaard(b);
    try { localStorage.setItem(BEWAARD, JSON.stringify(b)); } catch { /* vol: niet erg */ }
  }
  const wisselBewaard = (id: string) => {
    const b = { ...bewaard };
    if (b[id]) delete b[id]; else b[id] = keuzeVan(id);
    bewaar(b);
  };

  const kaart = (z: Zin & { situatie?: string }, toonSituatie = false) => (
    <ZinKaart key={z.id} zin={z} keuze={keuzeVan(z.id)} bewaard={!!bewaard[z.id]} toonSituatie={toonSituatie}
      onKeuze={(k) => zetKeuze(z.id, k)} onBewaar={() => wisselBewaard(z.id)} onGroot={setGroot} />
  );

  const gevonden = useMemo(() => {
    const q = zoek.trim().toLocaleLowerCase("nl").normalize("NFD").replace(/[̀-ͯ]/g, "");
    if (q.length < 2) return null;
    const plat = (t: string) => t.toLocaleLowerCase("nl").normalize("NFD").replace(/[̀-ͯ]/g, "");
    return ALLE_ZINNEN.filter((z) => {
      const opties = Object.values(z.plekken ?? {}).flat().map((o) => `${o.es} ${o.nl}`).join(" ");
      return plat(`${z.es} ${z.nl} ${opties}`).includes(q);
    });
  }, [zoek]);

  const naarAnders = route.naar !== "ES";

  if (s) {
    const past = (z: Zin) => !z.leeftijd || !banden?.length || z.leeftijd.some((b) => banden.includes(b));
    const voorJullie = s.zinnen.filter(past);
    const anders = s.zinnen.filter((z) => !past(z));
    return (
      <>
        <TopBar />
        <div className="wrap zinnen">
          <p><Link to="/zinnen">← Alle situaties</Link></p>
          <h1>{s.icoon} {s.titel}</h1>
          <p className="zn-uitleg">{s.uitleg}</p>
          {voorJullie.map((z) => kaart(z))}
          {anders.length > 0 && (meer ? anders.map((z) => kaart(z))
            : <button className="link zn-meer" onClick={() => setMeer(true)}>Meer zinnen voor kinderen van een andere leeftijd ({anders.length})</button>)}
          <HoorLijst hoor={s.hoor} />
          <details className="zn-details"><summary>Hoe lees ik de uitspraak?</summary><p>{UITSPRAAK_UITLEG}</p></details>
          <p className="muted">Geluid ingesproken met een Spaanse stem; wat je hebt geopend werkt ook zonder internet.</p>
        </div>
        {groot && <GrootScherm groot={groot} onSluit={() => setGroot(null)} />}
      </>
    );
  }

  const nu = VOOR_FASE[fase];
  const mijn = ALLE_ZINNEN.filter((z) => bewaard[z.id]);
  return (
    <>
      <TopBar />
      <div className="wrap zinnen">
        <p><Link to="/">← Terug</Link></p>
        <h1>🇪🇸 Spaans voor jou</h1>
        <p className="zn-uitleg">Geen cursus, maar precies de zinnen die je nodig hebt: bij de huisarts, op school, bij de gemeente.
          Luister, zeg het na, of laat de zin groot zien aan wie je helpt.</p>

        <input className="zn-zoek" type="search" placeholder="Zoek een zin, bijv. koorts of afspraak" value={zoek}
          onChange={(e) => setZoek(e.target.value)} aria-label="Zoek een zin" />

        {gevonden ? <>
          <p className="muted">{gevonden.length === 0 ? "Niets gevonden. Probeer een ander woord." : `${gevonden.length} ${gevonden.length === 1 ? "zin" : "zinnen"} gevonden`}</p>
          {gevonden.map((z) => kaart(z, true))}
        </> : <>
          {naarAnders && <p className="card muted">Jullie gaan naar {LANDEN[route.naar].naam}. Deze zinnen zijn Spaans; {LANDEN[route.naar].taal} komt later.</p>}

          {!naarAnders && <div className="card zn-nu">
            <h2>Voor jullie nu</h2>
            <p className="muted">{nu.waarom}</p>
            <div className="zn-tegels">
              {nu.ids.map((id) => situatie(id)).filter(Boolean).map((x) => <SituatieTegel key={x!.id} s={x!} />)}
            </div>
            {!gids?.vertrekdatum && <p className="muted" style={{ marginBottom: 0 }}>Vul jullie vertrekdatum in bij de <Link to="/verhuisgids">Verhuisgids</Link>, dan past dit zich aan.</p>}
          </div>}

          {mijn.length > 0 && <>
            <h2>⭐ Mijn zinnen</h2>
            {mijn.map((z) => kaart(z, true))}
          </>}

          <h2>Alle situaties</h2>
          <div className="zn-tegels">
            {SITUATIES.map((x) => <SituatieTegel key={x.id} s={x} />)}
          </div>
          {mijn.length === 0 && <p className="muted">Tik op ☆ bij een zin om hem bovenaan bij Mijn zinnen te zetten. Dat blijft alleen op dit toestel.</p>}
          <p className="muted">Wil je echt Spaans leren praten? Kijk bij de <Link to="/taalcoaches">Taalcoaches</Link>.</p>
        </>}
      </div>
      {groot && <GrootScherm groot={groot} onSluit={() => setGroot(null)} />}
    </>
  );
}
