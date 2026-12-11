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
  BESTEMMINGEN, dagenTot, datumVanStap, fasesVoor, GECONTROLEERD, huidigeFase, LANDEN, landNaam, landVlag, STANDAARD_ROUTE,
  stappenVoor, telling, VERTREKLANDEN, type Fase, type Land, type Route, type Stap, type StapStatus, type Vertrekland, type Voortgang,
} from "../../lib/verhuisgids";
import { situatieVanStap } from "../../lib/zinnen";
import { bedrijfSoortVanStap } from "../../lib/bedrijven";

type Gids = { vertrekdatum: string | null; stappen: Voortgang; van_land?: string | null; naar_land?: string | null };

// Route van het gezin; zonder keuze (of met een land dat deze versie van de app niet kent) de oorspronkelijke route NL -> ES.
export function routeVan(g: Gids | null): Route {
  const naar = BESTEMMINGEN.includes(g?.naar_land as Land) ? (g!.naar_land as Land) : STANDAARD_ROUTE.naar;
  const van = VERTREKLANDEN.includes(g?.van_land as Vertrekland) ? (g!.van_land as Vertrekland) : STANDAARD_ROUTE.van;
  return van === naar ? STANDAARD_ROUTE : { van, naar };
}
const OFFLINE_NAAM = "verhuisgids";
const kortTekst = (d: Date) => d.toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
const dagTekst = (d: Date) => d.toLocaleDateString("nl-NL", { day: "numeric", month: "long" });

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
    if (error) { setGids(oud); setFout(isNetwerkFout(error) ? "Geen internet: vinkje niet bewaard. Probeer het straks opnieuw." : errText(error)); return; }
    bewaarOffline(uid, OFFLINE_NAAM, nieuw);
  }, [family, gids, uid]);

  const zetVertrek = useCallback(async (datum: string | null) => {
    if (!family || !gids) return;
    const oud = gids;
    const nieuw = { ...gids, vertrekdatum: datum };
    setGids(nieuw); setFout("");
    const { error } = await metLimiet(supabase.rpc("zet_vertrekdatum", { p_family_id: family.id, p_datum: datum }));
    if (error) { setGids(oud); setFout(isNetwerkFout(error) ? "Geen internet: datum niet bewaard." : errText(error)); return; }
    bewaarOffline(uid, OFFLINE_NAAM, nieuw);
  }, [family, gids, uid]);

  const zetRoute = useCallback(async (r: Route) => {
    if (!family || !gids) return;
    const oud = gids;
    const nieuw = { ...gids, van_land: r.van, naar_land: r.naar };
    setGids(nieuw); setFout("");
    const { error } = await metLimiet(supabase.rpc("zet_verhuisroute", { p_family_id: family.id, p_van: r.van, p_naar: r.naar }));
    if (error) { setGids(oud); setFout(isNetwerkFout(error) ? "Geen internet: landen niet bewaard." : errText(error)); return; }
    bewaarOffline(uid, OFFLINE_NAAM, nieuw);
  }, [family, gids, uid]);

  return { gids, offline, fout, zetStap, zetVertrek, zetRoute };
}

function vertrekTekst(vertrek: string | null, r: Route) {
  if (!vertrek) return `Verhuisgids ${landNaam(r.van)} → ${LANDEN[r.naar].naam}`;
  const n = dagenTot(new Date(vertrek + "T12:00:00"));
  if (n > 1) return `Vertrek over ${n} dagen`;
  if (n === 1) return "Morgen vertrekken jullie";
  if (n === 0) return "Vandaag vertrekken jullie!";
  return `${-n} dagen in ${LANDEN[r.naar].naam}`;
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
        <span className="vg-teller">{t.klaar} van {t.totaal} klaar</span>
      </div>
      <div className="vg-balk"><span style={{ width: `${pct}%` }} /></div>
      <p className="muted" style={{ margin: ".5rem 0 0" }}>
        {bezig.length > 0 ? <>Bezig met: {bezig.map((s) => s.titel).join(", ")}</>
          : t.klaar === 0 ? "Checklist voor jullie emigratie: papieren, school, zorg en meer."
          : "Open de checklist om verder te gaan."}
      </p>
    </Link>
  );
}

// Rustige voortgang op de Verhuisgids-tegel van het ouderscherm.
export function VerhuisgidsTegelTekst() {
  const { gids } = useVerhuisgids();
  if (!gids) return null;
  const t = telling(gids.stappen ?? {}, stappenVoor(routeVan(gids)));
  return <span className="tile-sub">{t.klaar} van {t.totaal} klaar</span>;
}

function RouteKiezen({ route, onKies, onSluit }: { route: Route; onKies: (r: Route) => void; onSluit: () => void }) {
  const [van, setVan] = useState<Vertrekland>(route.van);
  const [naar, setNaar] = useState<Land>(route.naar);
  return <div style={{ marginTop: ".75rem" }}>
    <label htmlFor="vg-van" style={{ marginTop: 0 }}>Waar wonen jullie nu?</label>
    <select id="vg-van" value={van} onChange={(e) => setVan(e.target.value as Vertrekland)}>
      {VERTREKLANDEN.map((l) => <option key={l} value={l}>{landVlag(l)} {l === "anders" ? "Ander land" : LANDEN[l].naam}</option>)}
    </select>
    <label htmlFor="vg-naar">Waar gaan jullie heen?</label>
    <select id="vg-naar" value={naar} onChange={(e) => setNaar(e.target.value as Land)}>
      {BESTEMMINGEN.map((l) => <option key={l} value={l} disabled={l === van}>{LANDEN[l].vlag} {LANDEN[l].naam}</option>)}
    </select>
    {van === naar && <p className="error">Kies twee verschillende landen.</p>}
    <div className="row" style={{ marginTop: ".5rem" }}>
      <button disabled={van === naar} onClick={() => onKies({ van, naar })}>Bewaren</button>
      <button className="link" onClick={onSluit}>Annuleren</button>
    </div>
    <p className="muted">De stappen passen zich aan. Vinkjes die je al zette, blijven bewaard. Staat jullie land er nog niet bij? Laat het ons weten via Hulp en vragen.</p>
  </div>;
}

function StapKaart({ stap, status, vertrek, open, onOpen, onZet, vragen, naar }: {
  stap: Stap; status: StapStatus | undefined; vertrek: string | null; open: boolean; naar: Land;
  onOpen: () => void; onZet: (s: StapStatus | null) => void; vragen: number;
}) {
  const ow = onderwerpVan(onderwerpVanStap(stap.id))!;
  const zinnen = naar === "ES" ? situatieVanStap(stap.id) : undefined;
  const bedrijven = bedrijfSoortVanStap(stap.id);
  const d = datumVanStap(vertrek, stap);
  const n = d ? dagenTot(d) : null;
  let label: { tekst: string; soort: string } | null = null;
  if (status === "klaar") label = null;
  else if (status === "bezig") label = { tekst: "Bezig", soort: "bezig" };
  else if (d && n !== null && n < 0 && n > -400) label = { tekst: `Was ${kortTekst(d)}`, soort: "laat" };
  else if (d && n !== null && n <= 21) label = { tekst: "Binnenkort", soort: "laat" };
  else if (d) label = { tekst: kortTekst(d), soort: "maand" };

  return (
    <div className={`vg-stap ${status ?? ""}`}>
      <span className="vg-punt" aria-hidden />
      <div className="card vg-stapkaart">
        <div className="vg-rij">
          <button className={`vg-vink ${status === "klaar" ? "aan" : ""}`} aria-label={status === "klaar" ? "Niet klaar" : "Klaar"}
            onClick={() => onZet(status === "klaar" ? null : "klaar")}>{status === "klaar" ? "✓" : ""}</button>
          <button className="vg-tekst" onClick={onOpen} aria-expanded={open}>
            <strong>{stap.titel}</strong>
            <span className="muted">{stap.kort}</span>
          </button>
          {label && <span className={`vg-label ${label.soort}`}>{label.tekst}</span>}
        </div>
        {open && <div className="vg-meer">
          <p>{stap.uitleg}</p>
          {stap.tip && <p className="vg-tip">💡 <strong>Tip:</strong> {stap.tip}
            {stap.hulp && <><br /><a href={stap.hulp.url} target="_blank" rel="noopener noreferrer">{stap.hulp.naam} →</a></>}</p>}
          {stap.app && <p><Link to={stap.app.pad}>{stap.app.label} →</Link></p>}
          {bedrijven && <p><Link to={`/bedrijven?soort=${bedrijven.id}`}>🤝 {bedrijven.meervoud[0].toUpperCase() + bedrijven.meervoud.slice(1)} die andere gezinnen aanraden →</Link></p>}
          {zinnen && <p><Link to={`/zinnen?s=${zinnen.id}`}>🇪🇸 Spaanse zinnen hiervoor: {zinnen.titel.toLowerCase()} →</Link></p>}
          {stap.bron && <p className="muted">ℹ️ Bron: <a href={stap.bron.url} target="_blank" rel="noopener noreferrer">{stap.bron.naam}</a></p>}
          <div className="row">
            {status !== "bezig" && status !== "klaar" && <button className="secondary" onClick={() => onZet("bezig")}>Hier ben ik mee bezig</button>}
            {status === "bezig" && <button className="secondary" onClick={() => onZet(null)}>Toch nog niet bezig</button>}
            {status !== "klaar" && <button onClick={() => onZet("klaar")}>✓ Klaar</button>}
          </div>
          <Link className="vg-vraagknop" to={`/community?onderwerp=${ow.id}${communityLand(naar) ? `&land=${communityLand(naar)}` : ""}`}>
            💬 {vragen > 0 ? `${vragen} ${vragen === 1 ? "vraag" : "vragen"} over ${ow.label.toLowerCase()} in de Community` : `Stel een vraag over ${ow.label.toLowerCase()} in de Community`} →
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
        <p><Link to="/">← Terug</Link></p>
        <h1>🧳 Verhuisgids {landVlag(route.van)} → {LANDEN[route.naar].vlag}</h1>

        <div className={`card vg-vertrek${vertrek ? "" : " leeg"}`}>
          <div className="vg-vertrek-kop">
            <span className="vg-vertrek-icoon" aria-hidden="true">📅</span>
            <div>
              <strong className="vg-vertrek-label">{vertrek ? "Jullie vertrekdatum" : "Wanneer vertrekken jullie?"}</strong>
              {vertrek && !datumOpen && <div className="vg-vertrek-datum">{new Date(vertrek + "T12:00:00").toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>}
            </div>
          </div>
          {(!vertrek || datumOpen) ? <>
            <label htmlFor="vertrek" className="vg-vertrek-vraag">Vul de dag in, ongeveer is goed genoeg</label>
            <input id="vertrek" className="vg-vertrek-invoer" type="date" defaultValue={vertrek ?? ""}
              onChange={(e) => { if (e.target.value) { zetVertrek(e.target.value); setDatumOpen(false); } }} />
            {vertrek && <p style={{ margin: ".5rem 0 0" }}>
              <button className="link" onClick={() => setDatumOpen(false)}>Annuleren</button> · <button className="link" onClick={() => { zetVertrek(null); setDatumOpen(false); }}>Datum weghalen</button>
            </p>}
          </> : <button className="secondary vg-vertrek-wijzig" onClick={() => setDatumOpen(true)}>Datum wijzigen</button>}
          <p className="vg-vertrek-uitleg">De app gebruikt deze datum overal: per stap zie je hieronder wanneer hij aan de beurt is,
            het verhuisverhaal voor de kinderen gaat naar deze datum open, en de kinderen tellen de nachtjes af. Je kunt hem altijd wijzigen.</p>
        </div>

        <div className="card">
          <div className="vg-kop">
            <span className="vg-titel">{vertrekTekst(vertrek, route)}</span>
            <span className="vg-teller">{t.klaar} van {t.totaal} klaar</span>
          </div>
          <div className="vg-balk"><span style={{ width: `${pct}%` }} /></div>
          {routeOpen ? <RouteKiezen route={route} onKies={(r) => { zetRoute(r); setRouteOpen(false); setFase(null); setOpen(null); }} onSluit={() => setRouteOpen(false)} />
            : <p className="muted" style={{ margin: ".5rem 0 0" }}>
              Van {landVlag(route.van)} {landNaam(route.van)} naar {LANDEN[route.naar].vlag} {LANDEN[route.naar].naam} · <button className="link" onClick={() => setRouteOpen(true)}>Ander land kiezen</button>
            </p>}
        </div>

        {offline && <p className="muted">📴 Geen internet: je ziet de laatst bewaarde stand.</p>}
        {fout && <p className="error">{fout}</p>}

        {bezig.length > 0 && <div className="card vg-bezig">
          <strong>Hier zijn jullie mee bezig</strong>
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
        <p className="muted">{fases.find((f) => f.id === actief)?.uitleg} Tik op een stap voor uitleg.</p>

        <div className="vg-lijn">
          {lijst.map((s) => <StapKaart key={s.id} stap={s} status={v[s.id]} vertrek={vertrek} open={open === s.id}
            onOpen={() => setOpen(open === s.id ? null : s.id)} onZet={(st) => zetStap(s.id, st)} vragen={aantalVragen[onderwerpVanStap(s.id)] ?? 0} naar={route.naar} />)}
        </div>

        <p className="muted" style={{ marginTop: "1.5rem" }}>
          Lijst nagekeken in {GECONTROLEERD}. Regels in {LANDEN[route.naar].naam} verschillen per regio en veranderen: check altijd de
          officiële bron of vraag een expert ter plaatse. Dit is uitleg, geen juridisch of belastingadvies. We bewaren alleen
          de landen, jullie vertrekdatum en welke stappen klaar zijn, geen documenten of nummers. Vragen stel je in de <Link to="/community">Community</Link>.
        </p>
      </div>
    </>
  );
}
