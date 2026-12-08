import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { useCommunityAantallen } from "../../components/CommunityVragen";
import { onderwerpVan, onderwerpVanStap } from "../../lib/community";
import { bewaarOffline, isNetwerkFout, leesOffline, metLimiet } from "../../lib/offline";
import {
  dagenTot, datumVanStap, FASES, GECONTROLEERD, huidigeFase, STAPPEN, telling,
  type Fase, type Stap, type StapStatus, type Voortgang,
} from "../../lib/verhuisgids";

type Gids = { vertrekdatum: string | null; stappen: Voortgang };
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
      const rij = (data as { vertrekdatum: string | null; stappen: Voortgang }[] | null)?.[0];
      const g: Gids = { vertrekdatum: rij?.vertrekdatum ?? null, stappen: rij?.stappen ?? {} };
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

  return { gids, offline, fout, zetStap, zetVertrek };
}

function vertrekTekst(vertrek: string | null) {
  if (!vertrek) return "Verhuisgids Nederland → Spanje";
  const n = dagenTot(new Date(vertrek + "T12:00:00"));
  if (n > 1) return `Vertrek over ${n} dagen`;
  if (n === 1) return "Morgen vertrekken jullie";
  if (n === 0) return "Vandaag vertrekken jullie!";
  return `${-n} dagen in Spanje`;
}

// Kaart op het ouderscherm: voortgang in één oogopslag, tik om de gids te openen.
export function VerhuisgidsKaart() {
  const { gids } = useVerhuisgids();
  const t = telling(gids?.stappen ?? {});
  const pct = Math.round((t.klaar / t.totaal) * 100);
  const bezig = STAPPEN.filter((s) => gids?.stappen[s.id] === "bezig").slice(0, 2);
  return (
    <Link to="/verhuisgids" className="card vg-kaart">
      <div className="vg-kop">
        <span className="vg-titel">🧳 {vertrekTekst(gids?.vertrekdatum ?? null)}</span>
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
  const t = telling(gids.stappen ?? {});
  return <span className="tile-sub">{t.klaar} van {t.totaal} klaar</span>;
}

function StapKaart({ stap, status, vertrek, open, onOpen, onZet, vragen }: {
  stap: Stap; status: StapStatus | undefined; vertrek: string | null; open: boolean;
  onOpen: () => void; onZet: (s: StapStatus | null) => void; vragen: number;
}) {
  const ow = onderwerpVan(onderwerpVanStap(stap.id))!;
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
          {stap.bron && <p className="muted">ℹ️ Bron: <a href={stap.bron.url} target="_blank" rel="noopener noreferrer">{stap.bron.naam}</a></p>}
          <div className="row">
            {status !== "bezig" && status !== "klaar" && <button className="secondary" onClick={() => onZet("bezig")}>Hier ben ik mee bezig</button>}
            {status === "bezig" && <button className="secondary" onClick={() => onZet(null)}>Toch nog niet bezig</button>}
            {status !== "klaar" && <button onClick={() => onZet("klaar")}>✓ Klaar</button>}
          </div>
          <Link className="vg-vraagknop" to={`/community?onderwerp=${ow.id}`}>
            💬 {vragen > 0 ? `${vragen} ${vragen === 1 ? "vraag" : "vragen"} over ${ow.label.toLowerCase()} in de Community` : `Stel een vraag over ${ow.label.toLowerCase()} in de Community`} →
          </Link>
        </div>}
      </div>
    </div>
  );
}

// Verhuisgids: emigratie-checklist voor ouders, met tijdlijn per fase.
export default function Verhuisgids() {
  const { gids, offline, fout, zetStap, zetVertrek } = useVerhuisgids();
  const aantalVragen = useCommunityAantallen();
  const [fase, setFase] = useState<Fase | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [datumOpen, setDatumOpen] = useState(false);
  const vertrek = gids?.vertrekdatum ?? null;
  const actief = fase ?? huidigeFase(vertrek);
  const v = gids?.stappen ?? {};
  const t = telling(v);
  const pct = Math.round((t.klaar / t.totaal) * 100);
  const lijst = useMemo(() => STAPPEN.filter((s) => s.fase === actief).sort((a, b) => a.dag - b.dag), [actief]);
  const bezig = STAPPEN.filter((s) => v[s.id] === "bezig");

  return (
    <>
      <TopBar />
      <div className="wrap verhuisgids">
        <p><Link to="/">← Terug</Link></p>
        <h1>🧳 Verhuisgids 🇳🇱 → 🇪🇸</h1>

        <div className="card">
          <div className="vg-kop">
            <span className="vg-titel">{vertrekTekst(vertrek)}</span>
            <span className="vg-teller">{t.klaar} van {t.totaal} klaar</span>
          </div>
          <div className="vg-balk"><span style={{ width: `${pct}%` }} /></div>
          {(!vertrek || datumOpen) ? <div style={{ marginTop: ".75rem" }}>
            <label htmlFor="vertrek" style={{ marginTop: 0 }}>Wanneer vertrekken jullie (ongeveer)?</label>
            <div className="row">
              <input id="vertrek" type="date" defaultValue={vertrek ?? ""} style={{ flex: 1, minWidth: 0 }}
                onChange={(e) => { if (e.target.value) { zetVertrek(e.target.value); setDatumOpen(false); } }} />
              {vertrek && <button className="link" onClick={() => { zetVertrek(null); setDatumOpen(false); }}>Weghalen</button>}
            </div>
            <p className="muted">Dan zie je per stap wanneer je hem moet doen.</p>
          </div> : <p className="muted" style={{ margin: ".5rem 0 0" }}>
            Vertrek: {dagTekst(new Date(vertrek + "T12:00:00"))} · <button className="link" onClick={() => setDatumOpen(true)}>Wijzigen</button>
          </p>}
        </div>

        {offline && <p className="muted">📴 Geen internet: je ziet de laatst bewaarde stand.</p>}
        {fout && <p className="error">{fout}</p>}

        {bezig.length > 0 && <div className="card vg-bezig">
          <strong>Hier zijn jullie mee bezig</strong>
          <ul>{bezig.map((s) => <li key={s.id}><button className="link" onClick={() => { setFase(s.fase); setOpen(s.id); }}>{s.titel}</button></li>)}</ul>
        </div>}

        <div className="vg-tabs" role="tablist">
          {FASES.map((f) => {
            const n = STAPPEN.filter((s) => s.fase === f.id);
            const k = n.filter((s) => v[s.id] === "klaar").length;
            return <button key={f.id} role="tab" aria-selected={actief === f.id} className={actief === f.id ? "on" : ""}
              onClick={() => setFase(f.id)}>{f.label}<span>{k}/{n.length}</span></button>;
          })}
        </div>
        <p className="muted">{FASES.find((f) => f.id === actief)?.uitleg} Tik op een stap voor uitleg.</p>

        <div className="vg-lijn">
          {lijst.map((s) => <StapKaart key={s.id} stap={s} status={v[s.id]} vertrek={vertrek} open={open === s.id}
            onOpen={() => setOpen(open === s.id ? null : s.id)} onZet={(st) => zetStap(s.id, st)} vragen={aantalVragen[onderwerpVanStap(s.id)] ?? 0} />)}
        </div>

        <p className="muted" style={{ marginTop: "1.5rem" }}>
          Lijst nagekeken in {GECONTROLEERD}. Regels in Spanje verschillen per regio en veranderen: check altijd de
          officiële bron of vraag een gestoría. Dit is uitleg, geen juridisch of belastingadvies. We bewaren alleen
          jullie vertrekdatum en welke stappen klaar zijn, geen documenten of nummers. Vragen stel je in de <Link to="/community">Community</Link>.
        </p>
      </div>
    </>
  );
}
