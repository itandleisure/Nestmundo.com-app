// Pixelnest: kleuren op nummer, met eigen plaatjes.
// - 3-5 jaar: kleur op kleur. In elk vakje staat een vormpje (●▲■) en een zachte tint; geen cijfers nodig.
// - 6-7 jaar: cijfers. Vanaf niveau 3 "rekenkleuren": op de verfpotjes staan sommen tot 20.
// - 8-9 jaar: rekenkleuren met tafels, plaatjes met schaduw.
// - 10-12 jaar: grote plaatjes, delen, kwadraten en procenten.
// Het plaatje is een verrassing (behalve voor kleuters): pas als het af is zie je wat het is.
// Werkt helemaal offline. De voortgang staat op dit apparaat; alleen het niveau (1-5) gaat naar de server.
import { useEffect, useMemo, useRef, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { useGameLevel } from "../../../../lib/gameLevel";
import { speak } from "../../../../lib/words";
import { LEEG, PLAATJES, RAND, RANDKLEUR, maakKleurplaat, type Kleurplaat, type Plaatje } from "./plaatjes";
import { gewonePotjes, maakPotjes, type Potje } from "./sommen";
import { fotoNaarKleurplaat } from "./foto";
import "./pixels.css";

type Modus = "kleur" | "cijfer" | "reken";
type Taal = "nl" | "es" | "en";

const GROOTTE: Record<AgeLevel, number[]> = {
  "3-5": [8, 10, 10, 12, 12],
  "6-7": [12, 14, 16, 16, 20],
  "8-9": [16, 20, 24, 24, 28],
  "10-12": [24, 28, 32, 32, 40],
};
const FOTO_KLEUREN: Record<AgeLevel, number> = { "3-5": 5, "6-7": 6, "8-9": 8, "10-12": 10 };
const SYMBOLEN = ["●", "▲", "■", "★", "♥", "◆", "✚", "☾", "✿", "☀", "⬟", "✦", "♣", "♠"];
const EMMER_PER = 40; // elke 40 goede vakjes: een verfemmer erbij
const MAX_EMMERS = 3;

interface Stand { verf: number[]; potjes: Potje[]; fouten: number; goed: number; emmers: number }
interface EigenFoto { id: string; kp: Kleurplaat }

const sleutel = (memberId: string | undefined, rest: string) => `nm.pixels.${memberId ?? "?"}.${rest}`;
function lees<T>(k: string, standaard: T): T {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : standaard; } catch { return standaard; }
}
function bewaar(k: string, v: unknown) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* vol: dan maar niet bewaren */ }
}

function mix(hex: string, met: string, f: number): string {
  const a = parseInt(hex.slice(1), 16), b = parseInt(met.slice(1), 16);
  const ch = [16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - f) + ((b >> s) & 255) * f));
  return `rgb(${ch.join(",")})`;
}
function tekstKleur(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 150 ? "#333" : "#fff";
}

function plaatjeAfbeelding(kp: Kleurplaat, soort: "kleur" | "geheim", px = 120): string {
  const cv = document.createElement("canvas");
  cv.width = cv.height = px;
  const ctx = cv.getContext("2d")!;
  const c = px / kp.n;
  kp.vakjes.forEach((v, i) => {
    ctx.fillStyle = v === RAND ? RANDKLEUR : v === LEEG ? "#fff" : soort === "kleur" ? kp.kleuren[v].hex : "#eceae6";
    ctx.fillRect((i % kp.n) * c, Math.floor(i / kp.n) * c, c + 0.6, c + 0.6);
  });
  return cv.toDataURL();
}

export default function Pixels({ memberId, band, lang }: { memberId?: string; band: AgeLevel; lang: string }) {
  const taal: Taal = lang === "es" || lang === "en" ? lang : "nl";
  const [niveau, bewaarNiveau] = useGameLevel(memberId, "spel-pixels");
  const n = GROOTTE[band][Math.min(5, Math.max(1, niveau)) - 1];
  const opties = { rand: n >= 16, schaduw: band === "10-12" || (band === "8-9" && niveau >= 3) };
  const kanRekenen = band !== "3-5";
  const [rekenen, setRekenen] = useState<boolean>(() =>
    lees(sleutel(memberId, "rekenen"), band === "8-9" || band === "10-12" || (band === "6-7" && niveau >= 3)));
  const modus: Modus = band === "3-5" ? "kleur" : rekenen && kanRekenen ? "reken" : "cijfer";
  const [klaar, setKlaar] = useState<string[]>(() => lees(sleutel(memberId, "klaar"), []));
  const [eigen, setEigen] = useState<EigenFoto[]>(() => lees(sleutel(memberId, "eigen"), []));
  const [bezig, setBezig] = useState<{ id: string; naam?: Plaatje["naam"]; kp: Kleurplaat } | null>(null);
  const [fotoFout, setFotoFout] = useState<string | null>(null);
  const [fotoBezig, setFotoBezig] = useState(false);

  const plaatjes = useMemo(() => PLAATJES.map((pl) => ({ pl, kp: maakKleurplaat(pl, n, opties) })),
    [n, opties.rand, opties.schaduw]); // eslint-disable-line react-hooks/exhaustive-deps

  function zetRekenen(v: boolean) { setRekenen(v); bewaar(sleutel(memberId, "rekenen"), v); }

  async function kiesFoto(f: File | undefined) {
    if (!f) return;
    setFotoFout(null); setFotoBezig(true);
    try {
      const kp = await fotoNaarKleurplaat(f, Math.max(20, n), FOTO_KLEUREN[band]);
      const nieuw = [{ id: `eigen-${Date.now()}`, kp }, ...eigen].slice(0, 6);
      setEigen(nieuw); bewaar(sleutel(memberId, "eigen"), nieuw);
      setBezig({ id: nieuw[0].id, kp });
    } catch {
      setFotoFout("Deze foto lukt niet. Probeer een andere.");
    } finally { setFotoBezig(false); }
  }
  function wisFoto(id: string) {
    const nieuw = eigen.filter((e) => e.id !== id);
    setEigen(nieuw); bewaar(sleutel(memberId, "eigen"), nieuw);
  }

  if (bezig) {
    return (
      <Speelveld
        key={`${bezig.id}.${bezig.kp.n}.${modus}`}
        opslag={sleutel(memberId, `${bezig.id}.${bezig.kp.n}.${modus}`)}
        kp={bezig.kp} naam={bezig.naam} modus={modus} band={band} niveau={niveau} taal={taal}
        onKlaar={(fouten) => {
          if (!klaar.includes(bezig.id)) { const k = [...klaar, bezig.id]; setKlaar(k); bewaar(sleutel(memberId, "klaar"), k); }
          const kleurbaar = bezig.kp.vakjes.filter((v) => v >= 0).length;
          const deel = fouten / Math.max(1, kleurbaar);
          bewaarNiveau(deel <= 0.03 ? "up" : deel > 0.2 ? "down" : "same");
        }}
        onTerug={() => setBezig(null)}
      />
    );
  }

  const geheim = band !== "3-5";
  return (
    <div className="px-kies">
      <h1>🎨 Pixelnest</h1>
      <p className="muted">{band === "3-5" ? "Kies een plaatje en maak het mooi!" : "Kies een plaatje. Wat wordt het? Dat zie je pas als het af is!"}</p>
      {kanRekenen && (
        <div className="row px-modus" role="group" aria-label="Soort kleurplaat">
          <button className={`chip ${!rekenen ? "on" : ""}`} aria-pressed={!rekenen} onClick={() => zetRekenen(false)}>🔢 Cijfers</button>
          <button className={`chip ${rekenen ? "on" : ""}`} aria-pressed={rekenen} onClick={() => zetRekenen(true)}>➕ Rekenkleuren</button>
        </div>
      )}
      {rekenen && kanRekenen && <p className="muted">Op de verfpotjes staan sommen. Reken uit welk potje bij welk getal hoort!</p>}
      <div className="px-tegels">
        {plaatjes.map(({ pl, kp }) => {
          const af = klaar.includes(pl.id);
          const toon = !geheim || af;
          return (
            <button key={pl.id} className="px-tegel" onClick={() => setBezig({ id: pl.id, naam: pl.naam, kp })}
              aria-label={toon ? pl.naam[taal] : "Geheim plaatje"}>
              <Plaatjebeeld kp={kp} soort={toon ? "kleur" : "geheim"} />
              <span>{af ? "⭐ " : ""}{toon ? (band === "3-5" ? "" : pl.naam.nl.replace(/^(een|de) /, "")) : "???"}</span>
            </button>
          );
        })}
        {eigen.map((e) => (
          <div key={e.id} className="px-tegel px-eigen">
            <button className="px-tegel-knop" onClick={() => setBezig({ id: e.id, kp: e.kp })} aria-label="Eigen foto">
              <Plaatjebeeld kp={e.kp} soort={klaar.includes(e.id) ? "kleur" : "geheim"} />
              <span>{klaar.includes(e.id) ? "⭐ " : ""}Mijn foto</span>
            </button>
            <button className="px-wis" onClick={() => wisFoto(e.id)} aria-label="Foto weghalen">✕</button>
          </div>
        ))}
        {band !== "3-5" && (
          <label className="px-tegel px-foto">
            <span className="big-emoji">{fotoBezig ? "⏳" : "📷"}</span>
            <span>Eigen foto of tekening</span>
            <input type="file" accept="image/*" onChange={(ev) => { kiesFoto(ev.target.files?.[0]); ev.target.value = ""; }} hidden />
          </label>
        )}
      </div>
      {fotoFout && <p className="error">{fotoFout}</p>}
      {band !== "3-5" && <p className="muted">📷 Je foto blijft op deze tablet. Hij wordt nergens heen gestuurd.</p>}
    </div>
  );
}

function Plaatjebeeld({ kp, soort }: { kp: Kleurplaat; soort: "kleur" | "geheim" }) {
  const src = useMemo(() => plaatjeAfbeelding(kp, soort), [kp, soort]);
  return <img src={src} alt="" draggable={false} className="px-duim" />;
}

function Speelveld(props: {
  opslag: string; kp: Kleurplaat; naam?: Plaatje["naam"]; modus: Modus; band: AgeLevel; niveau: number; taal: Taal;
  onKlaar: (fouten: number) => void; onTerug: () => void;
}) {
  const { kp, modus, taal } = props;
  const { n, vakjes, kleuren } = kp;
  const kleurbaar = useMemo(() => vakjes.filter((v) => v >= 0).length, [vakjes]);
  const stand = useRef<Stand>(null as unknown as Stand);
  if (!stand.current) {
    const oud = lees<Stand | null>(props.opslag, null);
    stand.current = oud && oud.verf.length === vakjes.length && oud.potjes.length === kleuren.length ? oud : {
      verf: vakjes.map(() => -1),
      potjes: modus === "reken" ? maakPotjes(kleuren.length, props.band, props.niveau) : gewonePotjes(kleuren.length),
      fouten: 0, goed: 0, emmers: 1,
    };
  }
  const potjes = stand.current.potjes;
  const [, setVersie] = useState(0);
  const ververs = () => setVersie((v) => v + 1);
  const [gekozen, setGekozen] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [schuiven, setSchuiven] = useState(false);
  const [emmerAan, setEmmerAan] = useState(false);
  const [zoek, setZoek] = useState(false);
  const [breedte, setBreedte] = useState(600);
  const [af, setAf] = useState(false);
  const houder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tekenen = useRef<{ aan: boolean; laatste: number }>({ aan: false, laatste: -1 });

  const isAf = () => vakjes.every((v, i) => v < 0 || stand.current.verf[i] === v);
  useEffect(() => { if (isAf()) setAf(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = houder.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBreedte(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const basis = Math.max(4, Math.floor(Math.min(breedte, window.innerHeight * 0.62) / n));
  const cel = Math.round(basis * zoom);

  // Hoeveel vakjes per kleur nog te doen.
  const over = kleuren.map(() => 0);
  vakjes.forEach((v, i) => { if (v >= 0 && stand.current.verf[i] !== v) over[v]++; });
  useEffect(() => {
    if (over[gekozen] === 0) { const volgende = over.findIndex((o) => o > 0); if (volgende >= 0) setGekozen(volgende); }
  }); // eslint-disable-line react-hooks/exhaustive-deps

  function teken() {
    const cv = canvas.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    const maat = cel * n;
    if (cv.width !== Math.round(maat * dpr)) { cv.width = Math.round(maat * dpr); cv.height = Math.round(maat * dpr); }
    cv.style.width = cv.style.height = `${maat}px`;
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, maat, maat);
    const verf = stand.current.verf;
    const tekst = cel >= 9;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let i = 0; i < vakjes.length; i++) {
      const v = vakjes[i], x = (i % n) * cel, y = Math.floor(i / n) * cel;
      if (v === RAND) { ctx.fillStyle = RANDKLEUR; ctx.fillRect(x, y, cel + 0.5, cel + 0.5); continue; }
      if (v === LEEG) { ctx.fillStyle = "#fff"; ctx.fillRect(x, y, cel, cel); continue; }
      const p = verf[i];
      if (p === v) { ctx.fillStyle = kleuren[v].hex; ctx.fillRect(x, y, cel + 0.5, cel + 0.5); continue; }
      const label = modus === "kleur" ? SYMBOLEN[v % SYMBOLEN.length] : String(potjes[v].getal);
      if (p >= 0) {
        ctx.fillStyle = mix(kleuren[p].hex, "#ffffff", 0.55); // verkeerde kleur: licht, getal blijft staan
      } else if (af) {
        ctx.fillStyle = "#fff";
      } else if (modus === "kleur") {
        ctx.fillStyle = mix(kleuren[v].hex, "#ffffff", v === gekozen ? 0.45 : 0.75);
      } else {
        ctx.fillStyle = v === gekozen ? (zoek ? "#ffe27a" : "#d6d3cf") : "#fff";
      }
      ctx.fillRect(x, y, cel, cel);
      if (!af) {
        ctx.strokeStyle = "rgba(0,0,0,.09)"; ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cel - 1, cel - 1);
      }
      if (tekst && !af) {
        ctx.fillStyle = p >= 0 ? "#b3261e" : modus === "kleur" ? mix(kleuren[v].hex, "#000000", 0.35) : "#6d6a66";
        ctx.font = `${modus === "kleur" ? 600 : 500} ${Math.round(cel * (label.length > 1 ? 0.42 : 0.55))}px system-ui, sans-serif`;
        ctx.fillText(label, x + cel / 2, y + cel / 2 + 1);
      }
    }
  }
  useEffect(teken);

  function bewaarStand() { bewaar(props.opslag, stand.current); }

  function verf(i: number, eerste: boolean) {
    const doel = vakjes[i];
    const s = stand.current;
    if (doel < 0 || s.verf[i] === doel) return;
    if (gekozen === doel) {
      s.verf[i] = doel; s.goed++;
      if (s.goed % EMMER_PER === 0 && s.emmers < MAX_EMMERS) s.emmers++;
    } else {
      if (!eerste || s.verf[i] === gekozen) return; // slepen kleurt alleen de goede vakjes
      s.verf[i] = gekozen; s.fouten++;
      if (navigator.vibrate) navigator.vibrate(30);
    }
  }

  function vulEmmer(start: number) {
    const doel = vakjes[start];
    const s = stand.current;
    if (doel < 0 || doel !== gekozen) return false;
    const stapel = [start];
    const gezien = new Set<number>();
    while (stapel.length) {
      const i = stapel.pop()!;
      if (gezien.has(i) || vakjes[i] !== doel) continue;
      gezien.add(i);
      if (s.verf[i] !== doel) { s.verf[i] = doel; s.goed++; }
      const x = i % n;
      if (x > 0) stapel.push(i - 1);
      if (x < n - 1) stapel.push(i + 1);
      if (i >= n) stapel.push(i - n);
      if (i < n * (n - 1)) stapel.push(i + n);
    }
    return true;
  }

  function vakjeOnder(ev: React.PointerEvent) {
    const r = canvas.current!.getBoundingClientRect();
    const x = Math.floor((ev.clientX - r.left) / cel), y = Math.floor((ev.clientY - r.top) / cel);
    return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1;
  }
  function klaarCheck() {
    teken(); ververs();
    if (isAf()) {
      setAf(true);
      props.onKlaar(stand.current.fouten);
      if (props.naam) setTimeout(() => speak(`${{ nl: "Het is", es: "¡Es", en: "It's" }[taal]} ${props.naam![taal]}!`, taal), 400);
    }
  }
  function neer(ev: React.PointerEvent<HTMLCanvasElement>) {
    if (schuiven || af) return;
    const i = vakjeOnder(ev);
    if (i < 0) return;
    if (emmerAan) {
      if (vulEmmer(i)) { stand.current.emmers--; setEmmerAan(false); bewaarStand(); klaarCheck(); }
      return;
    }
    ev.currentTarget.setPointerCapture(ev.pointerId);
    tekenen.current = { aan: true, laatste: i };
    verf(i, true);
    teken(); ververs();
  }
  function beweeg(ev: React.PointerEvent<HTMLCanvasElement>) {
    if (!tekenen.current.aan) return;
    const i = vakjeOnder(ev);
    if (i < 0 || i === tekenen.current.laatste) return;
    tekenen.current.laatste = i;
    verf(i, false);
    teken();
  }
  function los() {
    if (!tekenen.current.aan) return;
    tekenen.current.aan = false;
    bewaarStand();
    klaarCheck();
  }

  function kiesPotje(k: number) {
    setGekozen(k); setEmmerAan(false);
    if (modus === "kleur") speak(kleuren[k].naam[taal], taal);
  }
  function zoekKleur() {
    setZoek(true);
    setTimeout(() => setZoek(false), 1600);
    const i = vakjes.findIndex((v, j) => v === gekozen && stand.current.verf[j] !== v);
    const h = houder.current;
    if (i >= 0 && h && zoom > 1) h.scrollTo({ left: (i % n) * cel - h.clientWidth / 2, top: Math.floor(i / n) * cel - h.clientHeight / 2, behavior: "smooth" });
  }
  function opnieuw() {
    stand.current = {
      verf: vakjes.map(() => -1),
      potjes: modus === "reken" ? maakPotjes(kleuren.length, props.band, props.niveau) : gewonePotjes(kleuren.length),
      fouten: 0, goed: 0, emmers: 1,
    };
    bewaarStand(); setAf(false); setZoom(1); ververs();
  }

  const gedaan = kleurbaar - over.reduce((a, b) => a + b, 0);
  const s = stand.current;
  return (
    <div className="px-spel">
      <div className="row px-boven">
        <button className="link" onClick={props.onTerug}>← Andere plaatjes</button>
        <div className="px-voortgang" aria-label={`${gedaan} van ${kleurbaar} vakjes`}>
          <span style={{ width: `${(100 * gedaan) / kleurbaar}%` }} />
        </div>
      </div>

      {!af && (
        <div className="row px-gereedschap">
          <button className="chip" onClick={() => setZoom((z) => Math.max(1, +(z / 1.5).toFixed(2)))} disabled={zoom <= 1} aria-label="Kleiner">➖</button>
          <button className="chip" onClick={() => setZoom((z) => Math.min(4, +(z * 1.5).toFixed(2)))} disabled={zoom >= 4} aria-label="Groter">➕</button>
          {zoom > 1 && <button className={`chip ${schuiven ? "on" : ""}`} aria-pressed={schuiven} onClick={() => setSchuiven(!schuiven)}>✋ Schuiven</button>}
          <button className="chip" onClick={zoekKleur} aria-label="Waar moet deze kleur nog?">🔍</button>
          <button className={`chip ${emmerAan ? "on" : ""}`} disabled={s.emmers <= 0} aria-pressed={emmerAan}
            onClick={() => setEmmerAan(!emmerAan)} title="Verfemmer: tik een vlak en het hele vlak is in één keer gekleurd">
            🪣 {s.emmers}
          </button>
        </div>
      )}
      {emmerAan && <p className="px-hint">Tik op een vlak met {modus === "kleur" ? "deze kleur" : `nummer ${potjes[gekozen].getal}`}: het hele vlak wordt in één keer gekleurd!</p>}

      <div ref={houder} className={`px-houder ${zoom > 1 ? "px-zoom" : ""} ${schuiven ? "px-schuif" : ""}`}>
        <div className={af ? "px-leeft" : ""}>
          <canvas
            ref={canvas}
            className="px-doek"
            style={{ touchAction: schuiven ? "auto" : "none" }}
            onPointerDown={neer} onPointerMove={beweeg} onPointerUp={los} onPointerCancel={los}
            onContextMenu={(e) => e.preventDefault()}
          />
          {af && <div className="px-sterren" aria-hidden>{["✨", "⭐", "🌟", "✨", "💫", "⭐"].map((x, i) => <span key={i} style={{ ["--i" as string]: i }}>{x}</span>)}</div>}
        </div>
      </div>

      {af ? (
        <div className="ok px-klaar">
          <div style={{ fontSize: "2.6rem" }}>🎉</div>
          <p><strong>{props.naam ? `Het is ${props.naam.nl}!` : "Je kunstwerk is af!"}</strong></p>
          <p>{s.fouten === 0 ? "Helemaal zonder foutjes. Knap!" : `${s.fouten} ${s.fouten === 1 ? "foutje" : "foutjes"} verbeterd. Goed gedaan!`}</p>
          <div className="row" style={{ justifyContent: "center" }}>
            <button className="terra" onClick={props.onTerug}>Nog een plaatje</button>
            <button className="secondary" onClick={opnieuw}>Opnieuw kleuren</button>
          </div>
        </div>
      ) : (
        <div className="px-potjes" role="group" aria-label="Verfpotjes">
          {kleuren.map((k, i) => (
            <button key={i}
              className={`px-potje ${i === gekozen ? "px-aan" : ""} ${over[i] === 0 ? "px-op" : ""} ${modus === "reken" ? "px-som" : ""}`}
              style={{ background: k.hex, color: tekstKleur(k.hex) }}
              onClick={() => kiesPotje(i)}
              aria-pressed={i === gekozen}
              aria-label={modus === "kleur" ? k.naam[taal] : modus === "reken" ? potjes[i].som : `nummer ${potjes[i].getal}`}
            >
              {over[i] === 0 ? "✓" : modus === "kleur" ? SYMBOLEN[i % SYMBOLEN.length] : modus === "reken" ? potjes[i].som : potjes[i].getal}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
