import "../kind/voorlezen/voorlezen.css";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { AGE_BANDS, type AgeBand } from "../../lib/ageBands";
import { bewaarOpname, laadOpnames, opnameFormaat, opnameUrl, stemmenVoor, wisOpname, type Opname } from "../../lib/voorlezen";
import { BOEKJES, type Boekje } from "../kind/voorlezen/boekjes";
import Plaatje from "../kind/voorlezen/Plaatje";
import Lezer from "../kind/voorlezen/Lezer";
import { laadLeden, type Lid } from "../kind/voorlezen/Voorlezen";

const MAX_MS = 3 * 60 * 1000;

type Opnemer = { rec: MediaRecorder; stukjes: Blob[]; start: number };

// Voorleesboekjes inspreken (ouders en opa/oma, telefoon). Bladzijde voor bladzijde: de tekst staat groot in
// beeld, je drukt op opnemen, leest voor en drukt op stop. Op de tablet slaat de bladzijde om als jouw stem klaar is.
export default function Inspreken() {
  const { member, session } = useSession();
  const uid = session?.user.id;
  const [opnames, setOpnames] = useState<Opname[]>([]);
  const [leden, setLeden] = useState<Lid[]>([]);
  const [boek, setBoek] = useState<Boekje | null>(null);
  const [pagina, setPagina] = useState(0);
  const [luisterAlles, setLuisterAlles] = useState(false);
  const [opnemer, setOpnemer] = useState<Opnemer | null>(null);
  const [nieuw, setNieuw] = useState<{ blob: Blob; url: string; ms: number } | null>(null);
  const [tijd, setTijd] = useState(0);
  const [bezig, setBezig] = useState("");
  const [fout, setFout] = useState("");
  const [zeker, setZeker] = useState(false);
  const stroom = useRef<MediaStream | null>(null);
  const speler = useRef<HTMLAudioElement>(null);

  const herlaad = () => { if (uid && member) laadOpnames(uid, member.family_id).then(setOpnames); };
  useEffect(() => {
    if (!uid || !member) return;
    herlaad();
    laadLeden(uid, member.family_id).then(setLeden);
  }, [uid, member]); // eslint-disable-line react-hooks/exhaustive-deps

  // Microfoon loslaten bij weggaan.
  useEffect(() => () => { stroom.current?.getTracks().forEach((t) => t.stop()); }, []);
  useEffect(() => {
    if (!opnemer) return;
    const t = setInterval(() => {
      const ms = Date.now() - opnemer.start;
      setTijd(ms);
      if (ms > MAX_MS) stop();
    }, 250);
    return () => clearInterval(t);
  }, [opnemer]); // eslint-disable-line react-hooks/exhaustive-deps

  const mijn = (b: string) => opnames.filter((o) => o.boek === b && o.member_id === member?.id);
  const huidige = boek ? mijn(boek.id).find((o) => o.pagina === pagina) : undefined;

  function naarPagina(p: number) {
    if (opnemer) return;
    if (nieuw) URL.revokeObjectURL(nieuw.url);
    setNieuw(null); setZeker(false); setFout(""); setPagina(p);
  }

  async function start() {
    setFout(""); setZeker(false);
    if (nieuw) { URL.revokeObjectURL(nieuw.url); setNieuw(null); }
    try {
      if (!stroom.current) stroom.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const f = opnameFormaat();
      const rec = new MediaRecorder(stroom.current, f.mime ? { mimeType: f.mime } : undefined);
      const o: Opnemer = { rec, stukjes: [], start: Date.now() };
      rec.ondataavailable = (e) => { if (e.data.size) o.stukjes.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(o.stukjes, { type: rec.mimeType || f.type });
        setNieuw({ blob, url: URL.createObjectURL(blob), ms: Date.now() - o.start });
        setOpnemer(null);
      };
      rec.start();
      setTijd(0);
      setOpnemer(o);
    } catch {
      setFout("De microfoon kon niet aan. Geef de app toestemming voor de microfoon (in de instellingen van je browser) en probeer het opnieuw.");
    }
  }

  function stop() { if (opnemer?.rec.state === "recording") opnemer.rec.stop(); }

  async function luister(o?: Opname) {
    const a = speler.current;
    if (!a) return;
    const u = o ? await opnameUrl(o.bestand) : nieuw?.url;
    if (!u) { setFout("Afspelen lukte niet."); return; }
    a.src = u;
    a.play().catch(() => setFout("Afspelen lukte niet."));
  }

  async function bewaar() {
    if (!nieuw || !boek || !member) return;
    setBezig("Bewaren…"); setFout("");
    try {
      await bewaarOpname(member.family_id, member.id, boek.id, pagina, nieuw.blob, nieuw.ms);
      URL.revokeObjectURL(nieuw.url);
      setNieuw(null);
      herlaad();
      if (pagina + 1 < boek.bladzijden.length) setPagina(pagina + 1);
    } catch (e) {
      setFout(e instanceof Error ? e.message : "Bewaren lukte niet.");
    } finally { setBezig(""); }
  }

  async function weg(o: Opname) {
    setBezig("Weghalen…"); setFout("");
    try { await wisOpname(o); herlaad(); setZeker(false); }
    catch (e) { setFout(e instanceof Error ? e.message : "Weghalen lukte niet."); }
    finally { setBezig(""); }
  }

  if (boek && luisterAlles && member) {
    const eigen = stemmenVoor(opnames, boek.id, leden).find((s) => s.member_id === member.id) ?? null;
    return (
      <div className="kid"><div className="wrap lezer-pagina">
        <Lezer boek={boek} stem={eigen} band={boek.groep} onStop={() => setLuisterAlles(false)} onEinde={() => setLuisterAlles(false)} />
      </div></div>
    );
  }

  if (boek) {
    const blad = boek.bladzijden[pagina];
    const klaar = new Set(mijn(boek.id).map((o) => o.pagina));
    const sec = Math.floor(tijd / 1000);
    return (
      <>
        <TopBar />
        <div className="wrap">
          <p><button className="link" onClick={() => { stop(); naarPagina(0); setBoek(null); }}>← Alle boekjes</button></p>
          <h1 style={{ marginBottom: ".2rem" }}>{boek.titel}</h1>
          <p className="muted" style={{ marginTop: 0 }}>Bladzijde {pagina + 1} van {boek.bladzijden.length} · {klaar.size} ingesproken</p>
          <div className="insp-paginas">
            {boek.bladzijden.map((_, p) => (
              <button key={p} className={`${klaar.has(p) ? "klaar" : ""} ${p === pagina ? "nu" : ""}`} onClick={() => naarPagina(p)}
                aria-label={`Bladzijde ${p + 1}${klaar.has(p) ? " (ingesproken)" : ""}`}>{p + 1}</button>
            ))}
          </div>
          <Plaatje p={blad.plaatje} klein />
          <p className="insp-tekst">{blad.tekst}</p>

          <div className="insp-knoppen">
            {opnemer ? (
              <button className="insp-rec bezig" onClick={stop}>⏹ Stop ({Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")})</button>
            ) : nieuw ? <>
              <button className="secondary" onClick={() => luister()}>▶️ Luister</button>
              <button className="secondary" onClick={start}>🔁 Opnieuw</button>
              <button style={{ background: "var(--groen)" }} disabled={!!bezig} onClick={bewaar}>✅ Bewaren</button>
            </> : huidige ? <>
              <button className="secondary" onClick={() => luister(huidige)}>▶️ Luister</button>
              <button className="insp-rec" onClick={start}>🎙️ Opnieuw inspreken</button>
              {zeker
                ? <button className="secondary" style={{ color: "var(--rood)" }} disabled={!!bezig} onClick={() => weg(huidige)}>Ja, weghalen</button>
                : <button className="secondary" onClick={() => setZeker(true)}>🗑️</button>}
            </> : (
              <button className="insp-rec" onClick={start}>🎙️ Opnemen</button>
            )}
          </div>
          {huidige && !nieuw && !opnemer && <p className="ok">✓ Deze bladzijde heb je ingesproken.</p>}
          {opnemer && <p className="muted">Lees de tekst rustig voor. Druk op stop als je klaar bent.</p>}
          {bezig && <p className="muted">{bezig}</p>}
          {fout && <div className="error">{fout}</div>}
          <audio ref={speler} />

          <div className="row" style={{ justifyContent: "space-between", marginTop: "1rem" }}>
            <button className="secondary" disabled={pagina === 0 || !!opnemer} onClick={() => naarPagina(pagina - 1)}>← Vorige</button>
            <button className="secondary" disabled={pagina + 1 >= boek.bladzijden.length || !!opnemer} onClick={() => naarPagina(pagina + 1)}>Volgende →</button>
          </div>
          {klaar.size > 0 && <p style={{ marginTop: "1rem" }}>
            <button onClick={() => { stop(); setLuisterAlles(true); }}>📖 Bekijk het boekje met jouw stem</button>
          </p>}
        </div>
      </>
    );
  }

  const groepen: AgeBand[] = ["3-5", "6-7", "8-9", "10-12"];
  return (
    <>
      <TopBar />
      <div className="wrap">
        <p><Link to="/">← Terug</Link></p>
        <h1>🎙️ Voorlezen inspreken</h1>
        <div className="card">
          <p style={{ marginTop: 0 }}>Lees een boekje voor met je eigen stem. Op de tablet kiest het kind daarna wie er voorleest,
            en de bladzijden slaan vanzelf om als jouw stem klaar is.</p>
          <p className="muted" style={{ marginBottom: 0 }}>Tip: zoek een stille plek, houd de telefoon op een hand afstand en wacht na het
            drukken een tel voor je begint. Alleen jullie gezin hoort de opnames.</p>
        </div>
        {groepen.map((g) => {
          const lijst = BOEKJES.filter((b) => b.groep === g);
          if (!lijst.length) return null;
          return (
            <div key={g}>
              <h2>{AGE_BANDS.find((a) => a.key === g)?.emoji} {AGE_BANDS.find((a) => a.key === g)?.label}</h2>
              {lijst.map((b) => {
                const ik = mijn(b.id).length;
                const anderen = stemmenVoor(opnames, b.id, leden).filter((s) => s.member_id !== member?.id);
                return (
                  <button key={b.id} className="insp-boek" onClick={() => { setBoek(b); setPagina(Math.min(ik, b.bladzijden.length - 1)); }}>
                    <Plaatje p={b.bladzijden[0].plaatje} klein />
                    <span>
                      <strong>{b.titel}</strong>
                      <span className="muted">{ik === 0 ? `${b.bladzijden.length} bladzijden` : ik >= b.bladzijden.length ? "✅ Helemaal ingesproken" : `${ik} van ${b.bladzijden.length} ingesproken`}</span>
                      {anderen.length > 0 && <span className="muted" style={{ display: "block" }}>Ook: {anderen.map((s) => `${s.avatar} ${s.naam}`).join(", ")}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </>
  );
}
