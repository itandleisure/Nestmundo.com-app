import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { useCommunityAantallen } from "../../components/CommunityVragen";
import { landVan, onderwerpVan, onderwerpVanStap } from "../../lib/community";

// Het land van bestemming, als de Community dat land kent.
const communityLand = (naar: string) => landVan(naar.toLowerCase())?.id ?? null;
import { bewaarOffline, isNetwerkFout, leesOffline, metLimiet } from "../../lib/offline";
import {
  BESTEMMINGEN, dagenTot, datumVanStap, fasesVoor, GECONTROLEERD, huidigeFase, LANDEN, landNaam, landVlag, standaardRoute,
  stappenVoor, telling, VERTREKLANDEN, type Fase, type Land, type Route, type Stap, type StapStatus, type Vertrekland, type Voortgang,
} from "../../lib/verhuisgids";
import { situatieVanStap } from "../../lib/zinnen";
import { partnerSoortVanStap } from "../../lib/bedrijven";
import { ui, uiv, datumTaal } from "../../lib/taalpakket";

type Gids = { vertrekdatum: string | null; stappen: Voortgang; van_land?: string | null; naar_land?: string | null };

// Route van het gezin; zonder keuze (of met een land dat deze versie van de app niet kent) de oorspronkelijke route NL -> ES.
// Zonder gekozen vertrekland: het land dat bij de taal van de app hoort (Duits = vanuit Duitsland).
export function routeVan(g: Gids | null): Route {
  const standaard = standaardRoute();
  const naar = BESTEMMINGEN.includes(g?.naar_land as Land) ? (g!.naar_land as Land) : standaard.naar;
  const van = VERTREKLANDEN.includes(g?.van_land as Vertrekland) ? (g!.van_land as Vertrekland) : standaard.van;
  return van === naar ? standaard : { van, naar };
}
const OFFLINE_NAAM = "verhuisgids";
const kortTekst = (d: Date) => d.toLocaleDateString(datumTaal(), { day: "numeric", month: "short" });
const dagTekst = (d: Date) => d.toLocaleDateString(datumTaal(), { day: "numeric", month: "long" });

// Haalt de voortgang van het gezin op, met een kopie op het toestel voor als er geen internet is.
export function useVerhuisgids() {
  const { family, session } = useSession();
  const uid = session?.user.id ?? "";
  const [gids, setGids] = useState<Gids | null>(() => leesOffline<Gids>(uid, OFFLINE_NAAM)?.data ?? null);
  const [offline, setOffline] = useState(false);
  const [fout, setFout] = useState("");

  useEffect(() => {
    if (!family) return;
    (async () => {
      const { data, error } = await metLimiet(supabase.rpc("mijn_verhuisgids", { p_family_id: family.id }));
      if (error) {
        if (isNetwerkFout(error)) setOffline(true); else setFout(errText(error));
        return;
      }
      const rij = (data as Gids[] | null)?.[0];
      const g: Gids = { vertrekdatum: rij?.vertrekdatum ?? null, stappen: rij?.stappen ?? {}, van_land: rij?.van_land ?? null, naar_land: rij?.naar_land ?? null };
      setGids(g); setOffline(false);
      bewaarOffline(uid, OFFLINE_NAAM, g);
    })();
  }, [family, uid]);

  const zetStap = useCallback(async (id: string, status: StapStatus | null) => {
    if (!family || !gids) return;
    const oud = gids;
    const stappen = { ...gids.stappen };
    if (status) stappen[id] = status; else delete stappen[id];
    const nieuw = { ...gids, stappen };
    setGids(nieuw); setFout("");
    const { error } = await metLimiet(supabase.rpc("zet_verhuisstap", { p_family_id: family.id, p_stap: id, p_status: status }));
    if (error) { setGids(oud); setFout(isNetwerkFout(error) ? ui("ui.ouder.verhuisgids.geen_internet_vinkje_niet_bewaard") : errText(error)); return; }
    bewaarOffline(uid, OFFLINE_NAAM, nieuw);
  }, [family, gids, uid]);

  const zetVertrek = useCallback(async (datum: string | null) => {
    if (!family || !gids) return;
    const oud = gids;
    const nieuw = { ...gids, vertrekdatum: datum };
    setGids(nieuw); setFout("");
    const { error } = await metLimiet(supabase.rpc("zet_vertrekdatum", { p_family_id: family.id, p_datum: datum }));
    if (error) { setGids(oud); setFout(isNetwerkFout(error) ? ui("ui.ouder.verhuisgids.geen_internet_datum_niet_bewaard") : errText(error)); return; }
    bewaarOffline(uid, OFFLINE_NAAM, nieuw);
  }, [family, gids, uid]);

  const zetRoute = useCallback(async (r: Route) => {
    if (!family || !gids) return;
    const oud = gids;
    const nieuw = { ...gids, van_land: r.van, naar_land: r.naar };
    setGids(nieuw); setFout("");
    const { error } = await metLimiet(supabase.rpc("zet_verhuisroute", { p_family_id: family.id, p_van: r.van, p_naar: r.naar }));
    if (error) { setGids(oud); setFout(isNetwerkFout(error) ? ui("ui.ouder.verhuisgids.geen_internet_landen_niet_bewaard") : errText(error)); return; }
    bewaarOffline(uid, OFFLINE_NAAM, nieuw);
  }, [family, gids, uid]);

  return { gids, offline, fout, zetStap, zetVertrek, zetRoute };
}

function vertrekTekst(vertrek: string | null, r: Route) {
  if (!vertrek) return uiv("ui.ouder.verhuisgids.verhuisgids_a_naam", { a: landNaam(r.van), naam: LANDEN[r.naar].naam });
  const n = dagenTot(new Date(vertrek + "T12:00:00"));
  if (n > 1) return uiv("ui.ouder.verhuisgids.vertrek_over_n_dagen", { n });
  if (n === 1) return ui("ui.ouder.verhuisgids.morgen_vertrekken_jullie");
  if (n === 0) return ui("ui.ouder.verhuisgids.vandaag_vertrekken_jullie");
  return uiv("ui.ouder.verhuisgids.n_dagen_in_naam", { n: -n, naam: LANDEN[r.naar].naam });
}

// Kaart op het ouderscherm: voortgang in één oogopslag, tik om de gids te openen.
export function VerhuisgidsKaart() {
  const { gids } = useVerhuisgids();
  const route = routeVan(gids);
  const stappen = stappenVoor(route);
  const t = telling(gids?.stappen ?? {}, stappen);
  const pct = Math.round((t.klaar / t.totaal) * 100);
  const bezig = stappen.filter((s) => gids?.stappen[s.id] === "bezig").slice(0, 2);
  return (
    <Link to="/verhuisgids" className="card vg-kaart">
      <div className="vg-kop">
        <span className="vg-titel">🧳 {vertrekTekst(gids?.vertrekdatum ?? null, route)}</span>
        <span className="vg-teller">{uiv("ui.ouder.verhuisgids.klaar_van_totaal_klaar", { klaar: t.klaar, totaal: t.totaal })}</span>
      </div>
      <div className="vg-balk"><span style={{ width: `${pct}%` }} /></div>
      <p className="muted" style={{ margin: ".5rem 0 0" }}>
        {bezig.length > 0 ? <>{uiv("ui.ouder.verhuisgids.bezig_met_a", { a: bezig.map((s) => s.titel).join(", ") })}</>
          : t.klaar === 0 ? ui("ui.ouder.verhuisgids.checklist_voor_jullie_emigratie_papieren")
          : ui("ui.ouder.verhuisgids.open_de_checklist_om_verder")}
      </p>
    </Link>
  );
}

// Rustige voortgang op de Verhuisgids-tegel van het ouderscherm.
export function VerhuisgidsTegelTekst() {
  const { gids } = useVerhuisgids();
  if (!gids) return null;
  const t = telling(gids.stappen ?? {}, stappenVoor(routeVan(gids)));
  return <span className="tile-sub">{uiv("ui.ouder.verhuisgids.klaar_van_totaal_klaar", { klaar: t.klaar, totaal: t.totaal })}</span>;
}

function RouteKiezen({ route, onKies, onSluit }: { route: Route; onKies: (r: Route) => void; onSluit: () => void }) {
  const [van, setVan] = useState<Vertrekland>(route.van);
  const [naar, setNaar] = useState<Land>(route.naar);
  return <div style={{ marginTop: ".75rem" }}>
    <label htmlFor="vg-van" style={{ marginTop: 0 }}>{ui("ui.ouder.verhuisgids.waar_wonen_jullie_nu")}</label>
    <select id="vg-van" value={van} onChange={(e) => setVan(e.target.value as Vertrekland)}>
      {VERTREKLANDEN.map((l) => <option key={l} value={l}>{landVlag(l)} {l === "anders" ? ui("ui.ouder.verhuisgids.ander_land") : LANDEN[l].naam}</option>)}
    </select>
    <label htmlFor="vg-naar">{ui("ui.ouder.verhuisgids.waar_gaan_jullie_heen")}</label>
    <select id="vg-naar" value={naar} onChange={(e) => setNaar(e.target.value as Land)}>
      {BESTEMMINGEN.map((l) => <option key={l} value={l} disabled={l === van}>{LANDEN[l].vlag} {LANDEN[l].naam}</option>)}
    </select>
    {van === naar && <p className="error">{ui("ui.ouder.verhuisgids.kies_twee_verschillende_landen")}</p>}
    <div className="row" style={{ marginTop: ".5rem" }}>
      <button disabled={van === naar} onClick={() => onKies({ van, naar })}>{ui("ui.ouder.verhuisgids.bewaren")}</button>
      <button className="link" onClick={onSluit}>{ui("ui.ouder.verhuisgids.annuleren")}</button>
    </div>
    <p className="muted">{ui("ui.ouder.verhuisgids.de_stappen_passen_zich_aan")}</p>
  </div>;
}

function StapKaart({ stap, status, vertrek, open, onOpen, onZet, vragen, naar }: {
  stap: Stap; status: StapStatus | undefined; vertrek: string | null; open: boolean; naar: Land;
  onOpen: () => void; onZet: (s: StapStatus | null) => void; vragen: number;
}) {
  const ow = onderwerpVan(onderwerpVanStap(stap.id))!;
  const zinnen = situatieVanStap(stap.id, naar);
  const partner = partnerSoortVanStap(stap.id);
  const d = datumVanStap(vertrek, stap);
  const n = d ? dagenTot(d) : null;
  let label: { tekst: string; soort: string } | null = null;
  if (status === "klaar") label = null;
  else if (status === "bezig") label = { tekst: ui("ui.ouder.verhuisgids.bezig"), soort: "bezig" };
  else if (d && n !== null && n < 0 && n > -400) label = { tekst: uiv("ui.ouder.verhuisgids.was_a", { a: kortTekst(d) }), soort: "laat" };
  else if (d && n !== null && n <= 21) label = { tekst: ui("ui.ouder.verhuisgids.binnenkort"), soort: "laat" };
  else if (d) label = { tekst: kortTekst(d), soort: "maand" };

  return (
    <div className={`vg-stap ${status ?? ""}`}>
      <span className="vg-punt" aria-hidden />
      <div className="card vg-stapkaart">
        <div className="vg-rij">
          <button className={`vg-vink ${status === "klaar" ? "aan" : ""}`} aria-label={status === "klaar" ? ui("ui.ouder.verhuisgids.niet_klaar") : ui("ui.ouder.verhuisgids.klaar")}
            onClick={() => onZet(status === "klaar" ? null : "klaar")}>{status === "klaar" ? "✓" : ""}</button>
          <button className="vg-tekst" onClick={onOpen} aria-expanded={open}>
            <strong>{stap.titel}</strong>
            <span className="muted">{stap.kort}</span>
          </button>
          {label && <span className={`vg-label ${label.soort}`}>{label.tekst}</span>}
        </div>
        {open && <div className="vg-meer">
          <p>{stap.uitleg}</p>
          {stap.tip && <p className="vg-tip">💡 <strong>{ui("ui.ouder.verhuisgids.tip")}</strong> {stap.tip}
            {stap.hulp && <><br /><a href={stap.hulp.url} target="_blank" rel="noopener noreferrer">{stap.hulp.naam} →</a></>}</p>}
          {stap.app && <p><Link to={stap.app.pad}>{stap.app.label} →</Link></p>}
          {partner && <p><Link to={`/bedrijven?soort=${partner.id}`}>{uiv("ui.partners.verhuisgids_link", { a: partner.label })}</Link></p>}
          {zinnen && <p><Link to={`/zinnen?s=${zinnen.id}`}>{uiv("ui.ouder.verhuisgids.zinnen_hiervoor_a", { vlag: LANDEN[naar].vlag, a: zinnen.titel.toLowerCase() })}</Link></p>}
          {stap.bron && <p className="muted">{ui("ui.ouder.verhuisgids.bron")}{" "}<a href={stap.bron.url} target="_blank" rel="noopener noreferrer">{stap.bron.naam}</a></p>}
          <div className="row">
            {status !== "bezig" && status !== "klaar" && <button className="secondary" onClick={() => onZet("bezig")}>{ui("ui.ouder.verhuisgids.hier_ben_ik_mee_bezig")}</button>}
            {status === "bezig" && <button className="secondary" onClick={() => onZet(null)}>{ui("ui.ouder.verhuisgids.toch_nog_niet_bezig")}</button>}
            {status !== "klaar" && <button onClick={() => onZet("klaar")}>{ui("ui.ouder.verhuisgids.klaar_2")}</button>}
          </div>
          <Link className="vg-vraagknop" to={`/community?onderwerp=${ow.id}${communityLand(naar) ? `&land=${communityLand(naar)}` : ""}`}>
            💬 {vragen > 0 ? `${vragen} ${vragen === 1 ? "vraag" : "vragen"} over ${ow.label.toLowerCase()} in de Community` : uiv("ui.ouder.verhuisgids.stel_een_vraag_over_a", { a: ow.label.toLowerCase() })} →
          </Link>
        </div>}
      </div>
    </div>
  );
}

// Verhuisgids: emigratie-checklist voor ouders, met tijdlijn per fase.
export default function Verhuisgids() {
  const { gids, offline, fout, zetStap, zetVertrek, zetRoute } = useVerhuisgids();
  const [routeOpen, setRouteOpen] = useState(false);
  const route = routeVan(gids);
  const stappen = useMemo(() => stappenVoor(route), [route.van, route.naar]); // eslint-disable-line react-hooks/exhaustive-deps
  const fases = fasesVoor(route);
  const aantalVragen = useCommunityAantallen(communityLand(route.naar));
  const [fase, setFase] = useState<Fase | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [datumOpen, setDatumOpen] = useState(false);
  const vertrek = gids?.vertrekdatum ?? null;
  const actief = fase ?? huidigeFase(vertrek);
  const v = gids?.stappen ?? {};
  const t = telling(v, stappen);
  const pct = Math.round((t.klaar / t.totaal) * 100);
  const lijst = useMemo(() => stappen.filter((s) => s.fase === actief).sort((a, b) => a.dag - b.dag), [actief, stappen]);
  const bezig = stappen.filter((s) => v[s.id] === "bezig");

  return (
    <>
      <TopBar />
      <div className="wrap verhuisgids">
        <p><Link to="/">{ui("ui.ouder.verhuisgids.terug")}</Link></p>
        <h1>{uiv("ui.ouder.verhuisgids.verhuisgids_a_vlag", { a: landVlag(route.van), vlag: LANDEN[route.naar].vlag })}</h1>

        <div className={`card vg-vertrek${vertrek ? "" : " leeg"}`}>
          <div className="vg-vertrek-kop">
            <span className="vg-vertrek-icoon" aria-hidden="true">📅</span>
            <div>
              <strong className="vg-vertrek-label">{vertrek ? ui("ui.ouder.verhuisgids.jullie_vertrekdatum") : ui("ui.ouder.verhuisgids.wanneer_vertrekken_jullie")}</strong>
              {vertrek && !datumOpen && <div className="vg-vertrek-datum">{new Date(vertrek + "T12:00:00").toLocaleDateString(datumTaal(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>}
            </div>
          </div>
          {(!vertrek || datumOpen) ? <>
            <label htmlFor="vertrek" className="vg-vertrek-vraag">{ui("ui.ouder.verhuisgids.vul_de_dag_in_ongeveer")}</label>
            <input id="vertrek" className="vg-vertrek-invoer" type="date" defaultValue={vertrek ?? ""}
              onChange={(e) => { if (e.target.value) { zetVertrek(e.target.value); setDatumOpen(false); } }} />
            {vertrek && <p style={{ margin: ".5rem 0 0" }}>
              <button className="link" onClick={() => setDatumOpen(false)}>{ui("ui.ouder.verhuisgids.annuleren")}</button> · <button className="link" onClick={() => { zetVertrek(null); setDatumOpen(false); }}>{ui("ui.ouder.verhuisgids.datum_weghalen")}</button>
            </p>}
          </> : <button className="secondary vg-vertrek-wijzig" onClick={() => setDatumOpen(true)}>{ui("ui.ouder.verhuisgids.datum_wijzigen")}</button>}
          <p className="vg-vertrek-uitleg">{ui("ui.ouder.verhuisgids.de_app_gebruikt_deze_datum")}</p>
        </div>

        <div className="card">
          <div className="vg-kop">
            <span className="vg-titel">{vertrekTekst(vertrek, route)}</span>
            <span className="vg-teller">{uiv("ui.ouder.verhuisgids.klaar_van_totaal_klaar", { klaar: t.klaar, totaal: t.totaal })}</span>
          </div>
          <div className="vg-balk"><span style={{ width: `${pct}%` }} /></div>
          {routeOpen ? <RouteKiezen route={route} onKies={(r) => { zetRoute(r); setRouteOpen(false); setFase(null); setOpen(null); }} onSluit={() => setRouteOpen(false)} />
            : <p className="muted" style={{ margin: ".5rem 0 0" }}>{uiv("ui.ouder.verhuisgids.van_a_b_naar_vlag", { a: landVlag(route.van), b: landNaam(route.van), vlag: LANDEN[route.naar].vlag, naam: LANDEN[route.naar].naam })}{" "}<button className="link" onClick={() => setRouteOpen(true)}>{ui("ui.ouder.verhuisgids.ander_land_kiezen")}</button>
            </p>}
        </div>

        {offline && <p className="muted">{ui("ui.ouder.verhuisgids.geen_internet_je_ziet_de")}</p>}
        {fout && <p className="error">{fout}</p>}

        {bezig.length > 0 && <div className="card vg-bezig">
          <strong>{ui("ui.ouder.verhuisgids.hier_zijn_jullie_mee_bezig")}</strong>
          <ul>{bezig.map((s) => <li key={s.id}><button className="link" onClick={() => { setFase(s.fase); setOpen(s.id); }}>{s.titel}</button></li>)}</ul>
        </div>}

        <div className="vg-tabs" role="tablist">
          {fases.map((f) => {
            const n = stappen.filter((s) => s.fase === f.id);
            const k = n.filter((s) => v[s.id] === "klaar").length;
            return <button key={f.id} role="tab" aria-selected={actief === f.id} className={actief === f.id ? "on" : ""}
              onClick={() => setFase(f.id)}>{f.label}<span>{k}/{n.length}</span></button>;
          })}
        </div>
        <p className="muted">{fases.find((f) => f.id === actief)?.uitleg}{" "}{ui("ui.ouder.verhuisgids.tik_op_een_stap_voor")}</p>

        <div className="vg-lijn">
          {lijst.map((s) => <StapKaart key={s.id} stap={s} status={v[s.id]} vertrek={vertrek} open={open === s.id}
            onOpen={() => setOpen(open === s.id ? null : s.id)} onZet={(st) => zetStap(s.id, st)} vragen={aantalVragen[onderwerpVanStap(s.id)] ?? 0} naar={route.naar} />)}
        </div>

        <p className="muted" style={{ marginTop: "1.5rem" }}>{uiv("ui.ouder.verhuisgids.lijst_nagekeken_in_gecontroleerd_regels", { GECONTROLEERD, naam: LANDEN[route.naar].naam })}{" "}<Link to="/community">{ui("ui.ouder.verhuisgids.community")}</Link>.
        </p>
      </div>
    </>
  );
}
