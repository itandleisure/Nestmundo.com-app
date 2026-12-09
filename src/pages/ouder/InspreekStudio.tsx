import "../kind/voorlezen/voorlezen.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AGE_BANDS, type AgeBand } from "../../lib/ageBands";
import { opnameFormaat, type InspreekApi, type Opname, type Stem } from "../../lib/voorlezen";
import { BOEKJES, type Boekje } from "../kind/voorlezen/boekjes";
import Plaatje from "../kind/voorlezen/Plaatje";
import Lezer from "../kind/voorlezen/Lezer";

// Maximaal 10 minuten per opname. Een groot boek spreek je in per hoofdstuk of bladzijde.
const MAX_MS = 10 * 60 * 1000;
type Opnemer = { rec: MediaRecorder; stukjes: Blob[]; start: number };

// Boekjes inspreken, bladzijde voor bladzijde (telefoon). Werkt met een account (ouders, opa/oma) en met alleen
// een inspreeklink (opa/oma zonder account): het verschil zit in `api`.
// Per bladzijde kies je: de tekst van het boekje voorlezen, of het op je eigen manier vertellen (eigen tekst of vrij).
export default function InspreekStudio({ api, ik, anderen, boven }: {
  api: InspreekApi;
  ik: { member_id: string; naam: string; avatar: string };
  anderen?: (boek: string) => string[];        // namen van andere stemmen bij dit boek (alleen met account)
  boven?: ReactNode;                             // uitleg boven de lijst met boekjes
}) {
  const [opnames, setOpnames] = useState<Opname[]>([]);
  const [boek, setBoek] = useState<Boekje | null>(null);
  const [pagina, setPagina] = useState(0);
  const [luisterAlles, setLuisterAlles] = useState(false);
  const [opnemer, setOpnemer] = useState<Opnemer | null>(null);
  const [nieuw, setNieuw] = useState<{ blob: Blob; url: string; ms: number } | null>(null);
  const [tijd, setTijd] = useState(0);
  const [bezig, setBezig] = useState("");
  const [fout, setFout] = useState("");
  const [zeker, setZeker] = useState(false);
  const [eigenModus, setEigenModus] = useState(false);
  const [eigenTekst, setEigenTekst] = useState("");
  const stroom = useRef<MediaStream | null>(null);
  const speler = useRef<HTMLAudioElement>(null);

  const herlaad = () => api.laad().then((o) => setOpnames(o.filter((x) => x.member_id === ik.member_id))).catch(() => {});
  useEffect(() => { herlaad(); }, [api]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const mijn = (b: string) => opnames.filter((o) => o.boek === b);
  const huidige = boek ? mijn(boek.id).find((o) => o.pagina === pagina) : undefined;

  // Bij een andere bladzijde: eigen tekst van de bestaande opname tonen (of de tekst van het boekje).
  useEffect(() => {
    if (!boek) return;
    const o = opnames.find((x) => x.boek === boek.id && x.pagina === pagina);
    setEigenModus(o?.tekst != null);
    setEigenTekst(o?.tekst ?? boek.bladzijden[pagina].tekst);
  }, [boek, pagina]); // eslint-disable-line react-hooks/exhaustive-deps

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
      // 64 kbit/s is ruim genoeg voor een stem: 10 minuten is dan ongeveer 5 MB.
      const rec = new MediaRecorder(stroom.current, { ...(f.mime ? { mimeType: f.mime } : {}), audioBitsPerSecond: 64000 });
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
      setFout("De microfoon kon niet aan. Tik op het slotje of de instellingen van je browser, sta de microfoon toe en probeer het opnieuw.");
    }
  }

  function stop() { if (opnemer?.rec.state === "recording") opnemer.rec.stop(); }

  async function luister(o?: Opname) {
    const a = speler.current;
    if (!a) return;
    const u = o ? await api.url(o.bestand, o).catch(() => null) : nieuw?.url;
    if (!u) { setFout("Afspelen lukte niet."); return; }
    a.src = u;
    a.play().catch(() => setFout("Afspelen lukte niet."));
  }

  async function bewaar() {
    if (!nieuw || !boek) return;
    setBezig("Bewaren…"); setFout("");
    const origineel = boek.bladzijden[pagina].tekst;
    const tekst = eigenModus && eigenTekst.trim() !== origineel ? eigenTekst.trim() : null;
    try {
      await api.bewaar(boek.id, pagina, nieuw.blob, nieuw.ms, tekst);
      URL.revokeObjectURL(nieuw.url);
      setNieuw(null);
      await herlaad();
      if (pagina + 1 < boek.bladzijden.length) setPagina(pagina + 1);
    } catch (e) {
      setFout(e instanceof Error && e.message !== "link" ? e.message : "Bewaren lukte niet. Probeer het nog eens.");
    } finally { setBezig(""); }
  }

  async function weg(o: Opname) {
    setBezig("Weghalen…"); setFout("");
    try { await api.wis(o); await herlaad(); setZeker(false); }
    catch { setFout("Weghalen lukte niet."); }
    finally { setBezig(""); }
  }

  if (boek && luisterAlles) {
    const stem: Stem = { member_id: ik.member_id, naam: ik.naam, avatar: ik.avatar, paginas: {} };
    mijn(boek.id).forEach((o) => { stem.paginas[o.pagina] = o; });
    return (
      <div className="kid"><div className="wrap lezer-pagina">
        <Lezer boek={boek} stem={stem} band={boek.groep} urlVoor={(b, o) => api.url(b, o)}
          onStop={() => setLuisterAlles(false)} onEinde={() => setLuisterAlles(false)} />
      </div></div>
    );
  }

  if (boek) {
    const blad = boek.bladzijden[pagina];
    const klaar = new Set(mijn(boek.id).map((o) => o.pagina));
    const sec = Math.floor(tijd / 1000);
    const toonTekst = eigenModus ? eigenTekst : blad.tekst;
    return (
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

        <div className="row" style={{ gap: ".4rem", margin: ".7rem 0 0" }}>
          <button className={`chip ${!eigenModus ? "on" : ""}`} disabled={!!opnemer} onClick={() => setEigenModus(false)}>📖 Tekst van het boekje</button>
          <button className={`chip ${eigenModus ? "on" : ""}`} disabled={!!opnemer} onClick={() => setEigenModus(true)}>✏️ Op mijn eigen manier</button>
        </div>
        {eigenModus && !opnemer ? <>
          <textarea className="insp-tekst" value={eigenTekst} maxLength={800} onChange={(e) => setEigenTekst(e.target.value)}
            aria-label="Jouw eigen tekst" style={{ width: "100%", minHeight: 110 }} />
          <p className="muted" style={{ marginTop: "-.4rem" }}>Pas de tekst aan, of maak hem leeg en vertel het helemaal zelf.
            Het kind ziet jouw tekst als jij voorleest.</p>
        </> : toonTekst
          ? <p className="insp-tekst">{toonTekst}</p>
          : <p className="insp-tekst muted">Vertel bij dit plaatje wat jij wilt. Het kind ziet alleen het plaatje.</p>}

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
              : <button className="secondary" onClick={() => setZeker(true)} aria-label="Opname weghalen">🗑️</button>}
          </> : (
            <button className="insp-rec" onClick={start}>🎙️ Opnemen</button>
          )}
        </div>
        {huidige && !nieuw && !opnemer && <p className="ok">✓ Deze bladzijde heb je ingesproken.</p>}
        {opnemer && <p className="muted">Lees rustig voor. Druk op stop als je klaar bent. Na 10 minuten stopt de opname vanzelf.</p>}
        {nieuw && !bezig && <p className="muted">Goed zo? Druk op Bewaren. Dan ga je door naar de volgende bladzijde.</p>}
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
    );
  }

  const groepen: AgeBand[] = ["3-5", "6-7", "8-9", "10-12"];
  return (
    <div className="wrap">
      {boven}
      {groepen.map((g) => {
        const lijst = BOEKJES.filter((b) => b.groep === g);
        if (!lijst.length) return null;
        const info = AGE_BANDS.find((a) => a.key === g);
        return (
          <div key={g}>
            <h2>{info?.emoji} {info?.label}</h2>
            {lijst.map((b) => {
              const n = mijn(b.id).length;
              const ook = anderen?.(b.id) ?? [];
              return (
                <button key={b.id} className="insp-boek" onClick={() => { setBoek(b); setPagina(Math.min(n, b.bladzijden.length - 1)); }}>
                  <Plaatje p={b.bladzijden[0].plaatje} klein />
                  <span>
                    <strong>{b.titel}</strong>
                    <span className="muted">{n === 0 ? `${b.bladzijden.length} bladzijden` : n >= b.bladzijden.length ? "✅ Helemaal ingesproken" : `${n} van ${b.bladzijden.length} ingesproken`}</span>
                    {ook.length > 0 && <span className="muted" style={{ display: "block" }}>Ook: {ook.join(", ")}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
