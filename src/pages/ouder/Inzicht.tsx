import "./inzicht.css";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { supabase } from "../../lib/supabase";
import { useOnline } from "../../lib/online";
import { SPELLEN } from "../../lib/games";
import { LEARN_SUBJECTS } from "../../lib/sections";
import { bandInfo, MAX_LEVEL } from "../../lib/ageBands";
import { datumTaal, taalnaam, ui, uiv } from "../../lib/taalpakket";
import { FamilieGroet } from "../../huisstijl/Maatje";

// Voor ouders (mobiel eerst): wat heeft een kind gedaan op de tablet? Vandaag, de afgelopen week of 4 weken.
// Hoeveel speeltijd, welke spelletjes, welke kanalen en filmpjes, wat er geleerd is en waar het kind nu staat.
// Nesto legt het uit. De gegevens komen van de server (kind_overzicht), alleen voor ouders van het eigen gezin.

interface Kind { id: string; display_name: string; avatar: string; age_band: string | null }
interface Dag { day: string; games: number; videos: number; rondes: number; verdiend: number }
interface Spel { wat: string; seconden: number; dagen: number }
interface Kanaal { wat: string; naam: string | null; seconden: number; filmpjes: { titel: string; seconden: number }[] }
interface Leer { subject: string; rondes: number; goed: number; totaal: number; verdiend: number; laatst: string; niveau: number | null; pad: number | null }
interface Overzicht {
  van: string; tot: string; dagen: Dag[]; spellen: Spel[]; kanalen: Kanaal[];
  onbekend: { games: number; videos: number }; leren: Leer[];
  laatste: { subject: string; goed: number; totaal: number; tijd: string }[];
  stickers: number; tekeningen: number; extra: number;
}

const PERIODES = [1, 7, 28] as const;

/** "1 u 20 min" of "35 min" (minder dan een halve minuut: "0 min"). */
export function duur(sec: number): string {
  const min = Math.round(sec / 60);
  if (min < 60) return uiv("ui.ouder.inzicht.duur_min", { m: min });
  return uiv("ui.ouder.inzicht.duur_uur_min", { u: Math.floor(min / 60), m: min % 60 });
}

/** De naam van een leeronderwerp zoals ouders hem kennen: "sommen" → Rekenen, "topografie-8-9" → Topografie (8 en 9 jaar). */
function onderwerp(subject: string): string {
  const [basis, ...rest] = subject.split("-");
  const bekend = LEARN_SUBJECTS.find((s) => s.id === basis);
  if (basis === "woordjes" && rest[0]) {
    return uiv("ui.ouder.inzicht.woordjes_in", { taal: taalnaam(rest[0]) ?? rest[0] });
  }
  const naam = bekend?.label ?? subject;
  const band = rest.join("-");
  return band ? uiv("ui.ouder.inzicht.onderwerp_groep", { naam, groep: bandInfo(band).label }) : naam;
}

function spelNaam(wat: string): string {
  const s = SPELLEN.find((x) => x.id === wat);
  return s ? `${s.emoji} ${s.naam}` : ui("ui.ouder.inzicht.ander_spel");
}

const pct = (goed: number, totaal: number) => (totaal > 0 ? Math.round((goed / totaal) * 100) : 0);

export default function Inzicht() {
  const { family } = useSession();
  const online = useOnline();
  const [params, setParams] = useSearchParams();
  const [kinderen, setKinderen] = useState<Kind[]>([]);
  const [dagen, setDagen] = useState<(typeof PERIODES)[number]>(() => (params.get("periode") === "1" ? 1 : params.get("periode") === "28" ? 28 : 7));
  const [data, setData] = useState<Overzicht | null | "fout">(null);
  const [gekozenDag, setGekozenDag] = useState<string | null>(null);

  useEffect(() => {
    if (!family) return;
    supabase.from("family_members").select("id, display_name, avatar, age_band").eq("family_id", family.id).eq("role", "child")
      .order("created_at").then(({ data }) => setKinderen((data as Kind[]) ?? []));
  }, [family]);

  const kindId = params.get("kind") ?? kinderen[0]?.id;
  const kind = kinderen.find((k) => k.id === kindId);

  useEffect(() => {
    if (!kindId) return;
    setData(null); setGekozenDag(null);
    supabase.rpc("kind_overzicht", { p_member_id: kindId, p_dagen: dagen })
      .then(({ data, error }) => setData(error || !data ? "fout" : (data as Overzicht)));
  }, [kindId, dagen, online]);

  const kies = (id: string) => setParams((p) => { p.set("kind", id); return p; }, { replace: true });
  const kiesPeriode = (n: (typeof PERIODES)[number]) => {
    setDagen(n);
    setParams((p) => { p.set("periode", String(n)); return p; }, { replace: true });
  };

  const o = data && data !== "fout" ? data : null;
  const tot = useMemo(() => {
    if (!o) return null;
    const games = o.dagen.reduce((a, d) => a + d.games, 0);
    const videos = o.dagen.reduce((a, d) => a + d.videos, 0);
    const rondes = o.leren.reduce((a, l) => a + l.rondes, 0);
    const goed = o.leren.reduce((a, l) => a + l.goed, 0);
    const totaal = o.leren.reduce((a, l) => a + l.totaal, 0);
    const verdiend = o.leren.reduce((a, l) => a + l.verdiend, 0);
    return { games, videos, rondes, goed, totaal, verdiend };
  }, [o]);
  const leeg = !!o && !!tot && tot.games + tot.videos === 0 && tot.rondes === 0 && !o.tekeningen;
  const naam = kind?.display_name ?? "";

  return (
    <>
      <TopBar />
      <div className="wrap inzicht">
        <p><Link to="/">{ui("ui.ouder.inzicht.terug")}</Link></p>
        <h1>{ui("ui.ouder.inzicht.titel")}</h1>
        <FamilieGroet naam="nesto" tekst={ui("ui.ouder.inzicht.nesto_uitleg")} />

        {kinderen.length === 0 && <p className="muted">{ui("ui.ouder.inzicht.nog_geen_kinderen")}</p>}
        {kinderen.length > 1 && <div className="row inz-keuze" role="tablist" aria-label={ui("ui.ouder.inzicht.kies_kind")}>
          {kinderen.map((k) => <button key={k.id} role="tab" aria-selected={k.id === kindId}
            className={`chip ${k.id === kindId ? "on" : ""}`} onClick={() => kies(k.id)}>{k.avatar} {k.display_name}</button>)}
        </div>}
        {kindId && <div className="row inz-keuze" role="tablist" aria-label={ui("ui.ouder.inzicht.kies_periode")}>
          {PERIODES.map((n) => <button key={n} role="tab" aria-selected={dagen === n}
            className={`chip ${dagen === n ? "on" : ""}`} onClick={() => kiesPeriode(n)}>
            {ui(n === 1 ? "ui.ouder.inzicht.vandaag" : n === 7 ? "ui.ouder.inzicht.zeven_dagen" : "ui.ouder.inzicht.vier_weken")}</button>)}
        </div>}

        {kindId && data === null && <p className="muted">{ui("ui.ouder.inzicht.laden")}</p>}
        {data === "fout" && <div className="card">{ui(online ? "ui.ouder.inzicht.lukt_niet" : "ui.ouder.inzicht.geen_internet")}</div>}
        {leeg && <div className="card"><p style={{ margin: 0 }}>{uiv(dagen === 1 ? "ui.ouder.inzicht.leeg_vandaag" : "ui.ouder.inzicht.leeg_periode", { naam })}</p></div>}

        {o && tot && !leeg && <>
          {/* Kerngetallen bovenaan */}
          <div className="inz-tegels">
            <div className="inz-tegel"><span className="inz-tegel-kop">🎮 {ui("ui.ouder.inzicht.spelletjes")}</span><strong>{duur(tot.games)}</strong></div>
            <div className="inz-tegel"><span className="inz-tegel-kop">📺 {ui("ui.ouder.inzicht.filmpjes")}</span><strong>{duur(tot.videos)}</strong></div>
            <div className="inz-tegel"><span className="inz-tegel-kop">📚 {ui("ui.ouder.inzicht.leren")}</span>
              <strong>{uiv(tot.rondes === 1 ? "ui.ouder.inzicht.een_ronde" : "ui.ouder.inzicht.n_rondes", { n: tot.rondes })}</strong>
              {tot.totaal > 0 && <span className="muted">{uiv("ui.ouder.inzicht.procent_goed", { p: pct(tot.goed, tot.totaal) })}</span>}</div>
            <div className="inz-tegel"><span className="inz-tegel-kop">⭐ {ui("ui.ouder.inzicht.verdiend")}</span>
              <strong>{uiv("ui.ouder.inzicht.duur_min", { m: tot.verdiend })}</strong>
              <span className="muted">{uiv(o.stickers === 1 ? "ui.ouder.inzicht.een_sticker" : "ui.ouder.inzicht.n_stickers", { n: o.stickers })}</span></div>
          </div>
          {(o.extra > 0 || o.tekeningen > 0) && <p className="muted">
            {o.extra > 0 && uiv("ui.ouder.inzicht.extra_gegeven", { m: o.extra })}
            {o.extra > 0 && o.tekeningen > 0 && " · "}
            {o.tekeningen > 0 && uiv(o.tekeningen === 1 ? "ui.ouder.inzicht.een_tekening" : "ui.ouder.inzicht.n_tekeningen", { n: o.tekeningen })}
          </p>}

          {dagen > 1 && <DagGrafiek dagen={o.dagen} gekozen={gekozenDag} kies={setGekozenDag} />}

          <section className="card">
            <h2>🎮 {ui("ui.ouder.inzicht.welke_spelletjes")}</h2>
            {o.spellen.length === 0 && !o.onbekend.games && <p className="muted">{ui("ui.ouder.inzicht.geen_spelletjes")}</p>}
            <Staven rijen={[
              ...o.spellen.map((s) => ({ id: s.wat, naam: spelNaam(s.wat), sec: s.seconden,
                sub: dagen > 1 ? uiv(s.dagen === 1 ? "ui.ouder.inzicht.op_een_dag" : "ui.ouder.inzicht.op_n_dagen", { n: s.dagen }) : undefined })),
              ...(o.onbekend.games >= 30 ? [{ id: "?", naam: ui("ui.ouder.inzicht.onbekend_spel"), sec: o.onbekend.games, sub: ui("ui.ouder.inzicht.onbekend_uitleg") }] : []),
            ]} soort="games" />
          </section>

          <section className="card">
            <h2>📺 {ui("ui.ouder.inzicht.welke_filmpjes")}</h2>
            {o.kanalen.length === 0 && !o.onbekend.videos && <p className="muted">{ui("ui.ouder.inzicht.geen_filmpjes")}</p>}
            {o.kanalen.map((k) => {
              const max = Math.max(...o.kanalen.map((x) => x.seconden), o.onbekend.videos, 1);
              return <details key={k.wat} className="inz-kanaal">
                <summary>
                  <span className="inz-rij-naam">{k.naam ?? ui("ui.ouder.inzicht.kanaal_weg")}</span>
                  <span className="inz-rij-duur">{duur(k.seconden)}</span>
                  <span className="inz-balk videos" style={{ width: `${Math.max(4, (k.seconden / max) * 100)}%` }} />
                </summary>
                {k.filmpjes.length ? <ul className="inz-filmpjes">
                  {k.filmpjes.map((f) => <li key={f.titel}><span>{f.titel}</span><span className="muted">{duur(f.seconden)}</span></li>)}
                </ul> : <p className="muted">{ui("ui.ouder.inzicht.geen_titels")}</p>}
              </details>;
            })}
            {o.onbekend.videos >= 30 && <Staven rijen={[{ id: "?", naam: ui("ui.ouder.inzicht.onbekend_kanaal"), sec: o.onbekend.videos, sub: ui("ui.ouder.inzicht.onbekend_uitleg") }]}
              soort="videos" max={Math.max(...o.kanalen.map((x) => x.seconden), o.onbekend.videos)} />}
          </section>

          <section className="card">
            <h2>📚 {ui("ui.ouder.inzicht.wat_geleerd")}</h2>
            {o.leren.length === 0 && <p className="muted">{uiv("ui.ouder.inzicht.niet_geleerd", { naam })}</p>}
            <ul className="inz-leren">
              {o.leren.map((l) => <li key={l.subject}>
                <div className="inz-leer-kop">
                  <strong>{onderwerp(l.subject)}</strong>
                  <span className="muted">{uiv("ui.ouder.inzicht.procent_goed", { p: pct(l.goed, l.totaal) })}</span>
                </div>
                <div className="muted">
                  {uiv(l.rondes === 1 ? "ui.ouder.inzicht.een_ronde" : "ui.ouder.inzicht.n_rondes", { n: l.rondes })}
                  {" · "}{uiv("ui.ouder.inzicht.a_van_b_goed", { a: l.goed, b: l.totaal })}
                  {l.verdiend > 0 && <>{" · "}{uiv("ui.ouder.inzicht.min_verdiend", { m: l.verdiend })}</>}
                </div>
                <div className="inz-waar">
                  {l.niveau != null && <span className="inz-label">{uiv("ui.ouder.inzicht.niveau", { n: l.niveau, max: MAX_LEVEL })}</span>}
                  {l.pad != null && <span className="inz-label">{uiv("ui.ouder.inzicht.leerpad_stap", { n: l.pad, max: 50 })}</span>}
                </div>
              </li>)}
            </ul>
            {o.laatste.length > 0 && <>
              <h3>{ui("ui.ouder.inzicht.laatste_rondes")}</h3>
              <ul className="inz-laatste">
                {o.laatste.map((r, i) => <li key={i}>
                  <span className="muted">{new Date(r.tijd).toLocaleString(datumTaal(), dagen === 1 ? { hour: "2-digit", minute: "2-digit" } : { weekday: "short", hour: "2-digit", minute: "2-digit" })}</span>
                  <span>{onderwerp(r.subject)}</span>
                  <span>{uiv("ui.ouder.inzicht.a_van_b_goed", { a: r.goed, b: r.totaal })}</span>
                </li>)}
              </ul>
            </>}
          </section>
        </>}

        {kindId && <p className="muted inz-privacy">🔒 {ui("ui.ouder.inzicht.privacy")}</p>}
      </div>
    </>
  );
}

// Lijst met naam, tijd en een balkje (lengte = tijd ten opzichte van de grootste).
function Staven({ rijen, soort, max }: { rijen: { id: string; naam: string; sec: number; sub?: string }[]; soort: "games" | "videos"; max?: number }) {
  if (!rijen.length) return null;
  const hoogste = max ?? Math.max(...rijen.map((r) => r.sec), 1);
  return <ul className="inz-staven">
    {rijen.map((r) => <li key={r.id}>
      <span className="inz-rij-naam">{r.naam}{r.sub && <small className="muted"> · {r.sub}</small>}</span>
      <span className="inz-rij-duur">{duur(r.sec)}</span>
      <span className={`inz-balk ${soort}`} style={{ width: `${Math.max(4, (r.sec / hoogste) * 100)}%` }} />
    </li>)}
  </ul>;
}

// Per dag een staafje: spelletjes en filmpjes op elkaar. Tik op een dag voor de getallen van die dag.
function DagGrafiek({ dagen, gekozen, kies }: { dagen: Dag[]; gekozen: string | null; kies: (d: string | null) => void }) {
  const max = Math.max(...dagen.map((d) => d.games + d.videos), 60);
  const smal = dagen.length > 10;
  const label = (d: Dag) => new Date(d.day + "T12:00:00").toLocaleDateString(datumTaal(), smal ? { day: "numeric" } : { weekday: "short" });
  const uitleg = (d: Dag) => `${new Date(d.day + "T12:00:00").toLocaleDateString(datumTaal(), { weekday: "long", day: "numeric", month: "long" })}: `
    + `${ui("ui.ouder.inzicht.spelletjes")} ${duur(d.games)}, ${ui("ui.ouder.inzicht.filmpjes")} ${duur(d.videos)}, `
    + uiv(d.rondes === 1 ? "ui.ouder.inzicht.een_ronde" : "ui.ouder.inzicht.n_rondes", { n: d.rondes });
  const g = dagen.find((d) => d.day === gekozen);
  return <section className="card">
    <h2>⏱️ {ui("ui.ouder.inzicht.schermtijd_per_dag")}</h2>
    <div className="inz-legenda">
      <span><i className="games" /> {ui("ui.ouder.inzicht.spelletjes")}</span>
      <span><i className="videos" /> {ui("ui.ouder.inzicht.filmpjes")}</span>
    </div>
    <div className={`inz-grafiek ${smal ? "smal" : ""}`}>
      {dagen.map((d) => <button key={d.day} type="button" className={`inz-dag ${gekozen === d.day ? "on" : ""}`}
        title={uitleg(d)} aria-label={uitleg(d)} aria-pressed={gekozen === d.day} onClick={() => kies(gekozen === d.day ? null : d.day)}>
        <span className="inz-stapel">
          {d.videos > 0 && <span className="videos" style={{ height: `${(d.videos / max) * 100}%` }} />}
          {d.games > 0 && <span className="games" style={{ height: `${(d.games / max) * 100}%` }} />}
        </span>
        <span className="inz-dag-label">{label(d)}</span>
        {d.rondes > 0 && <span className="inz-dag-leren" aria-hidden="true">📚</span>}
      </button>)}
    </div>
    <p className="muted" style={{ marginBottom: 0 }}>{g ? uitleg(g) : ui("ui.ouder.inzicht.tik_op_dag")}</p>
  </section>;
}
