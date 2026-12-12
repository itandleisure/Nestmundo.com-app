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
  betekenis, doelVanLand, LEZER, UITSPRAAK_UITLEG, VOOR_FASE, vulZin, zinnenVoor, type Hoor, type Keuze, type Situatie, type Zin, type ZinSet,
} from "../../lib/zinnen";
import { routeVan, useVerhuisgids } from "./Verhuisgids";
import "./zinnen.css";
import { ui, uiv } from "../../lib/taalpakket";

// Zinnen voor ouders in de taal van het nieuwe land: gerichte zinnen per situatie, om te horen, na te zeggen of groot te laten zien.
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

type Groot = { doel: string; betekenis: string } | null;

function ZinKaart({ set, zin, keuze, bewaard, onKeuze, onBewaar, onGroot, toonSituatie }: {
  set: ZinSet; zin: Zin & { situatie?: string }; keuze: Keuze; bewaard: boolean;
  onKeuze: (k: Keuze) => void; onBewaar: () => void; onGroot: (g: Groot) => void; toonSituatie?: boolean;
}) {
  const t = vulZin(zin, keuze);
  const s = toonSituatie ? set.situatie(zin.situatie) : undefined;
  return (
    <div className="card zn-zin">
      {s && <Link to={`/zinnen?s=${s.id}`} className="zn-van">{s.icoon} {s.titel}</Link>}
      <p className="zn-es" lang={set.doel}>{t.doel}</p>
      {t.uit && <p className="zn-uit" aria-label={ui("ui.ouder.zinnen.uitspraak")}>🗣️ {t.uit}</p>}
      <p className="zn-nl">{t.betekenis}</p>
      {zin.plekken && Object.entries(zin.plekken).map(([plek, opties]) => (
        <div key={plek} className="zn-plek" role="group" aria-label={ui("ui.ouder.zinnen.kies_een_woord")}>
          {opties.map((o, i) => (
            <button key={o.doel} className={`chip${(keuze[plek] ?? 0) === i ? " on" : ""}`} aria-pressed={(keuze[plek] ?? 0) === i}
              onClick={() => onKeuze({ ...keuze, [plek]: i })}>{o[LEZER]}</button>
          ))}
        </div>
      ))}
      {zin.tip && <p className="zn-tip">💡 {zin.tip}</p>}
      <div className="zn-knoppen">
        <button onClick={() => spreek(t.doel, set.doel)} aria-label={ui("ui.ouder.zinnen.luister")}>{ui("ui.ouder.zinnen.luister_2")}</button>
        <button className="secondary" onClick={() => spreek(t.doel, set.doel, { tempo: 0.7 })} aria-label={ui("ui.ouder.zinnen.luister_langzaam")}>{ui("ui.ouder.zinnen.langzaam")}</button>
        <button className="secondary" onClick={() => onGroot(t)} aria-label={ui("ui.ouder.zinnen.groot_laten_zien")}>{ui("ui.ouder.zinnen.laat_zien")}</button>
        <button className={`secondary zn-ster${bewaard ? " aan" : ""}`} onClick={onBewaar} aria-pressed={bewaard}
          aria-label={bewaard ? ui("ui.ouder.zinnen.uit_mijn_zinnen_halen") : ui("ui.ouder.zinnen.bewaren_in_mijn_zinnen")}>{bewaard ? "⭐" : "☆"}</button>
      </div>
    </div>
  );
}

function HoorLijst({ hoor, doel }: { hoor: Hoor[]; doel: string }) {
  return (
    <div className="card zn-hoor">
      <h2>{ui("ui.ouder.zinnen.wat_je_misschien_hoort")}</h2>
      <p className="muted">{ui("ui.ouder.zinnen.wat_de_ander_vaak_terugzegt")}</p>
      <ul>
        {hoor.map((h) => (
          <li key={h.doel}>
            <button className="zn-hoor-knop" onClick={() => spreek(h.doel, doel)}>
              <span className="zn-hoor-es" lang={doel}>🔊 {h.doel}</span>
              <span className="muted">{h[LEZER]}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GrootScherm({ groot, doel, onSluit }: { groot: NonNullable<Groot>; doel: string; onSluit: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onSluit(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onSluit]);
  return (
    <div className="zn-groot" role="dialog" aria-modal="true" aria-label={ui("ui.ouder.zinnen.zin_groot_laten_zien")}>
      <p className="zn-groot-es" lang={doel}>{groot.doel}</p>
      <p className="zn-groot-nl">{groot.betekenis}</p>
      <div className="zn-groot-knoppen">
        <button onClick={() => spreek(groot.doel, doel)}>{ui("ui.ouder.zinnen.luister_2")}</button>
        <button className="secondary" onClick={onSluit}>{ui("ui.ouder.zinnen.sluiten")}</button>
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
  const { gids } = useVerhuisgids();
  const route = routeVan(gids);
  // Zinnen in de taal van het land waar jullie heen gaan. Nog geen zinnen voor dat land (Italië): de Spaanse.
  const doel = doelVanLand(route.naar);
  const set = zinnenVoor(doel);
  const s = set.situatie(params.get("s"));
  const taalNaam = ui(`ui.lib.zinnen.taal.${set.doel}`);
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
    haalVooraf([...s.zinnen.map((z) => vulZin(z).doel), ...s.hoor.map((h) => h.doel)], set.doel);
  }, [s, set.doel]);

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
    <ZinKaart key={z.id} set={set} zin={z} keuze={keuzeVan(z.id)} bewaard={!!bewaard[z.id]} toonSituatie={toonSituatie}
      onKeuze={(k) => zetKeuze(z.id, k)} onBewaar={() => wisselBewaard(z.id)} onGroot={setGroot} />
  );

  const gevonden = useMemo(() => {
    const q = zoek.trim().toLocaleLowerCase("nl").normalize("NFD").replace(/[̀-ͯ]/g, "");
    if (q.length < 2) return null;
    const plat = (t: string) => t.toLocaleLowerCase("nl").normalize("NFD").replace(/[̀-ͯ]/g, "");
    return set.alle.filter((z) => {
      const opties = Object.values(z.plekken ?? {}).flat().map((o) => `${o.doel} ${o[LEZER]}`).join(" ");
      return plat(`${z.doel} ${betekenis(z)} ${opties}`).includes(q);
    });
  }, [zoek, set]);

  const naarAnders = doel === null;

  if (s) {
    const past = (z: Zin) => !z.leeftijd || !banden?.length || z.leeftijd.some((b) => banden.includes(b));
    const voorJullie = s.zinnen.filter(past);
    const anders = s.zinnen.filter((z) => !past(z));
    return (
      <>
        <TopBar />
        <div className="wrap zinnen">
          <p><Link to="/zinnen">{ui("ui.ouder.zinnen.alle_situaties")}</Link></p>
          <h1>{s.icoon} {s.titel}</h1>
          <p className="zn-uitleg">{s.uitleg}</p>
          {voorJullie.map((z) => kaart(z))}
          {anders.length > 0 && (meer ? anders.map((z) => kaart(z))
            : <button className="link zn-meer" onClick={() => setMeer(true)}>{uiv("ui.ouder.zinnen.meer_zinnen_voor_kinderen_van", { length: anders.length })}</button>)}
          <HoorLijst hoor={s.hoor} doel={set.doel} />
          {set.metUitspraak && <details className="zn-details"><summary>{ui("ui.ouder.zinnen.hoe_lees_ik_de_uitspraak")}</summary><p>{UITSPRAAK_UITLEG}</p></details>}
          <p className="muted">{uiv("ui.ouder.zinnen.geluid_ingesproken_taal", { taal: taalNaam })}</p>
        </div>
        {groot && <GrootScherm groot={groot} doel={set.doel} onSluit={() => setGroot(null)} />}
      </>
    );
  }

  const nu = VOOR_FASE[fase];
  const mijn = set.alle.filter((z) => bewaard[z.id]);
  return (
    <>
      <TopBar />
      <div className="wrap zinnen">
        <p><Link to="/">{ui("ui.ouder.zinnen.terug")}</Link></p>
        <h1>{uiv("ui.ouder.zinnen.taal_voor_jou", { vlag: doel ? LANDEN[route.naar].vlag : LANDEN.ES.vlag, taal: taalNaam })}</h1>
        <p className="zn-uitleg">{ui("ui.ouder.zinnen.geen_cursus_maar_precies_de")}</p>

        <input className="zn-zoek" type="search" placeholder={ui("ui.ouder.zinnen.zoek_een_zin_bijv_koorts")} value={zoek}
          onChange={(e) => setZoek(e.target.value)} aria-label={ui("ui.ouder.zinnen.zoek_een_zin")} />

        {gevonden ? <>
          <p className="muted">{gevonden.length === 0 ? ui("ui.ouder.zinnen.niets_gevonden_probeer_een_ander") : uiv(gevonden.length === 1 ? "ui.ouder.zinnen.n_zin_gevonden" : "ui.ouder.zinnen.n_zinnen_gevonden", { n: gevonden.length })}</p>
          {gevonden.map((z) => kaart(z, true))}
        </> : <>
          {naarAnders && <p className="card muted">{uiv("ui.ouder.zinnen.jullie_gaan_naar_naam_deze", { naam: LANDEN[route.naar].naam, taal: LANDEN[route.naar].taal })}</p>}

          {!naarAnders && <div className="card zn-nu">
            <h2>{ui("ui.ouder.zinnen.voor_jullie_nu")}</h2>
            <p className="muted">{nu.waarom}</p>
            <div className="zn-tegels">
              {nu.ids.map((id) => set.situatie(id)).filter(Boolean).map((x) => <SituatieTegel key={x!.id} s={x!} />)}
            </div>
            {!gids?.vertrekdatum && <p className="muted" style={{ marginBottom: 0 }}>{ui("ui.ouder.zinnen.vul_jullie_vertrekdatum_in_bij")}{" "}<Link to="/verhuisgids">{ui("ui.ouder.zinnen.verhuisgids")}</Link>{ui("ui.ouder.zinnen.dan_past_dit_zich_aan")}</p>}
          </div>}

          {mijn.length > 0 && <>
            <h2>{ui("ui.ouder.zinnen.mijn_zinnen")}</h2>
            {mijn.map((z) => kaart(z, true))}
          </>}

          <h2>{ui("ui.ouder.zinnen.alle_situaties_2")}</h2>
          <div className="zn-tegels">
            {set.situaties.map((x) => <SituatieTegel key={x.id} s={x} />)}
          </div>
          {mijn.length === 0 && <p className="muted">{ui("ui.ouder.zinnen.tik_op_bij_een_zin")}</p>}
          <p className="muted">{uiv("ui.ouder.zinnen.wil_je_echt_taal_leren", { taal: taalNaam })}{" "}<Link to="/taalcoaches">{ui("ui.ouder.zinnen.taalcoaches")}</Link>.</p>
        </>}
      </div>
      {groot && <GrootScherm groot={groot} doel={set.doel} onSluit={() => setGroot(null)} />}
    </>
  );
}
