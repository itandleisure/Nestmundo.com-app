import { heeftTekst, vertaald, ui, uiv } from "../../../../lib/taalpakket";
// Pixelnest: kleuren op nummer, met eigen plaatjes.
// - 3-5 jaar: kleur op kleur met eenvoudige plaatjes. In elk vakje een vormpje (●▲■) en een zachte tint.
// - 6-12 jaar: eigen illustraties (draak, astronaut, haai...) omgezet naar grote rasters met veel tinten en schaduw.
//   6-7: 32-40 vakjes breed, cijfers of rekenkleuren tot 20. 8-9: 40-56 vakjes, tafels. 10-12: 48-64 vakjes,
//   delen, kwadraten en procenten. Vanaf 8 jaar in de donkere Nacht-stijl.
// Het plaatje is een verrassing (behalve voor kleuters): pas als het af is zie je wat het is.
// Werkt helemaal offline. De voortgang staat op dit apparaat; alleen het niveau (1-5) gaat naar de server.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { useGameLevel } from "../../../../lib/gameLevel";
import { SpelKlaar, SpelKop, SpelUitleg } from "../../../../huisstijl/Spel";
import { speak } from "../../../../lib/words";
import { LEEG, PLAATJES, RAND, RANDKLEUR, maakKleurplaat, type Kleurplaat, type Plaatje } from "./plaatjes";
import { gewonePotjes, maakPotjes, type Potje } from "./sommen";
import { fotoNaarKleurplaat } from "./foto";
import { KUNST } from "./kunst";
import { illustratieNaarKleurplaat, laadAfbeelding } from "./illustratie";
import "./pixels.css";

type Modus = "kleur" | "cijfer" | "reken";
type Taal = string; // elke taal met een taalpakket

// Rastergrootte en aantal tinten per groep en niveau (1-5).
const GROOTTE: Record<AgeLevel, number[]> = {
  "3-5": [8, 10, 10, 12, 12],
  "6-7": [36, 40, 40, 44, 48],
  "8-9": [44, 48, 52, 56, 60],
  "10-12": [52, 56, 60, 64, 64],
};
const TINTEN: Record<AgeLevel, number[]> = {
  "3-5": [0, 0, 0, 0, 0],
  "6-7": [9, 10, 10, 11, 12],
  "8-9": [11, 12, 13, 14, 15],
  "10-12": [14, 15, 16, 17, 18],
};
const FOTO_KLEUREN: Record<AgeLevel, number> = { "3-5": 5, "6-7": 8, "8-9": 10, "10-12": 12 };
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

// Grijze versie van een kleur: licht genoeg om nog te moeten kleuren, maar je ziet de vorm.
function grijsTint(hex: string, vanaf: number): string {
  const c = parseInt(hex.slice(1), 16);
  const l = (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255;
  const g = Math.round(vanaf + l * (255 - vanaf));
  return `rgb(${g},${g},${g})`;
}

function plaatjeAfbeelding(kp: Kleurplaat, soort: "kleur" | "geheim", px = 160): string {
  const cv = document.createElement("canvas");
  cv.width = cv.height = px;
  const ctx = cv.getContext("2d")!;
  const c = px / kp.n;
  kp.vakjes.forEach((v, i) => {
    ctx.fillStyle = v === RAND ? RANDKLEUR : v === LEEG ? "#fff" : soort === "kleur" ? kp.kleuren[v].hex : grijsTint(kp.kleuren[v].hex, 150);
    ctx.fillRect((i % kp.n) * c, Math.floor(i / kp.n) * c, c + 0.6, c + 0.6);
  });
  return cv.toDataURL();
}

// Omgezette illustraties bewaren zolang de app open is (omzetten duurt op een tablet even).
const kpCache = new Map<string, Kleurplaat>();
async function kunstKleurplaat(src: string, n: number, k: number): Promise<Kleurplaat> {
  const key = `${src.length}.${src.slice(-80)}.${n}.${k}`;
  const oud = kpCache.get(key);
  if (oud) return oud;
  const img = await laadAfbeelding(src);
  await new Promise((r) => setTimeout(r, 0)); // eerst het scherm laten bijwerken
  const kp = illustratieNaarKleurplaat(img, n, k);
  kpCache.set(key, kp);
  return kp;
}

export default function Pixels({ memberId, band, lang }: { memberId?: string; band: AgeLevel; lang: string }) {
  const taal: Taal = heeftTekst(lang, "spel.pixels.het-is") ? lang : "nl";
  const [niveau, bewaarNiveau] = useGameLevel(memberId, "spel-pixels");
  const nv = Math.min(5, Math.max(1, niveau)) - 1;
  const n = GROOTTE[band][nv];
  const tinten = TINTEN[band][nv];
  const kleuter = band === "3-5";
  const nacht = band === "8-9" || band === "10-12";
  const [rekenen, setRekenen] = useState<boolean>(() =>
    lees(sleutel(memberId, "rekenen"), band === "8-9" || band === "10-12" || (band === "6-7" && niveau >= 3)));
  const modus: Modus = kleuter ? "kleur" : rekenen ? "reken" : "cijfer";
  const [klaar, setKlaar] = useState<string[]>(() => lees(sleutel(memberId, "klaar"), []));
  const [eigen, setEigen] = useState<EigenFoto[]>(() => lees(sleutel(memberId, "eigen"), []));
  const [bezig, setBezig] = useState<{ id: string; naam?: Plaatje["naam"]; kp: Kleurplaat } | null>(null);
  const [laden, setLaden] = useState<string | null>(null);
  const [fotoFout, setFotoFout] = useState<string | null>(null);
  const [fotoBezig, setFotoBezig] = useState(false);
  const [duimen, setDuimen] = useState<Record<string, Kleurplaat>>({});

  // Kleuters: eenvoudige plaatjes uit vormen.
  const simpel = useMemo(() => (kleuter ? PLAATJES.map((pl) => ({ pl, kp: maakKleurplaat(pl, n, { rand: false, schaduw: false }) })) : []),
    [kleuter, n]);
  // 6-12: kleine voorbeeldjes van de illustraties, één voor één (zodat het scherm niet hapert).
  useEffect(() => {
    if (kleuter) return;
    let stop = false;
    (async () => {
      for (const kw of KUNST) {
        if (stop) return;
        const kp = await kunstKleurplaat(kw.src, 40, 10);
        if (!stop) setDuimen((d) => ({ ...d, [kw.id]: kp }));
      }
    })();
    return () => { stop = true; };
  }, [kleuter]);

  function zetRekenen(v: boolean) { setRekenen(v); bewaar(sleutel(memberId, "rekenen"), v); }

  async function kiesKunst(id: string) {
    const kw = KUNST.find((k) => k.id === id)!;
    setLaden(id);
    try {
      const kp = await kunstKleurplaat(kw.src, n, tinten);
      setBezig({ id, naam: kw.naam, kp });
    } finally { setLaden(null); }
  }

  async function kiesFoto(f: File | undefined) {
    if (!f) return;
    setFotoFout(null); setFotoBezig(true);
    try {
      const kp = await fotoNaarKleurplaat(f, Math.min(48, Math.max(32, n)), FOTO_KLEUREN[band]);
      const nieuw = [{ id: `eigen-${Date.now()}`, kp }, ...eigen].slice(0, 6);
      setEigen(nieuw); bewaar(sleutel(memberId, "eigen"), nieuw);
      setBezig({ id: nieuw[0].id, kp });
    } catch {
      setFotoFout(ui("ui.kind.games.pixels.pixels.deze_foto_lukt_niet_probeer"));
    } finally { setFotoBezig(false); }
  }
  function wisFoto(id: string) {
    const nieuw = eigen.filter((e) => e.id !== id);
    setEigen(nieuw); bewaar(sleutel(memberId, "eigen"), nieuw);
  }

  if (bezig) {
    return (
      <div className={nacht ? "px-nacht" : ""}>
        <Speelveld
          key={`${bezig.id}.${bezig.kp.n}.${modus}`}
          opslag={sleutel(memberId, `${bezig.id}.${bezig.kp.n}.${bezig.kp.kleuren.length}.${modus}`)}
          kp={bezig.kp} naam={bezig.naam} modus={modus} band={band} niveau={niveau} taal={taal}
          onKlaar={(fouten) => {
            if (!klaar.includes(bezig.id)) { const k = [...klaar, bezig.id]; setKlaar(k); bewaar(sleutel(memberId, "klaar"), k); }
            const kleurbaar = bezig.kp.vakjes.filter((v) => v >= 0).length;
            const deel = fouten / Math.max(1, kleurbaar);
            bewaarNiveau(deel <= 0.03 ? "up" : deel > 0.2 ? "down" : "same");
          }}
          onTerug={() => setBezig(null)}
        />
      </div>
    );
  }

  return (
    <div className={`px-kies ${nacht ? "px-nacht" : ""}`}>
      <SpelKop id="pixels" titel={ui("ui.kind.games.pixels.pixels.pixelnest")} />
      <SpelUitleg>{kleuter ? ui("ui.kind.games.pixels.pixels.kies_een_plaatje_en_maak") : ui("ui.kind.games.pixels.pixels.kies_een_plaatje_wat_wordt")}</SpelUitleg>
      {!kleuter && (
        <div className="row px-modus" role="group" aria-label={ui("ui.kind.games.pixels.pixels.soort_kleurplaat")}>
          <button className={`chip ${!rekenen ? "on" : ""}`} aria-pressed={!rekenen} onClick={() => zetRekenen(false)}>{ui("ui.kind.games.pixels.pixels.cijfers")}</button>
          <button className={`chip ${rekenen ? "on" : ""}`} aria-pressed={rekenen} onClick={() => zetRekenen(true)}>{ui("ui.kind.games.pixels.pixels.rekenkleuren")}</button>
        </div>
      )}
      {rekenen && !kleuter && <p className="px-uitleg">{ui("ui.kind.games.pixels.pixels.op_de_verfpotjes_staan_sommen")}</p>}
      <div className="px-tegels">
        {kleuter && simpel.map(({ pl, kp }) => (
          <button key={pl.id} className="px-tegel" onClick={() => setBezig({ id: pl.id, naam: pl.naam, kp })} aria-label={pl.naam[taal]}>
            <Plaatjebeeld kp={kp} soort="kleur" />
            <span>{klaar.includes(pl.id) ? "⭐" : ""}</span>
          </button>
        ))}
        {!kleuter && KUNST.map((kw) => {
          const af = klaar.includes(kw.id);
          const duim = duimen[kw.id];
          return (
            <button key={kw.id} className="px-tegel" onClick={() => kiesKunst(kw.id)} disabled={laden !== null}
              aria-label={af ? kw.naam[taal] : ui("ui.kind.games.pixels.pixels.geheim_plaatje")}>
              {duim ? <Plaatjebeeld kp={duim} soort={af ? "kleur" : "geheim"} /> : <div className="px-duim px-duim-leeg" />}
              <span>{laden === kw.id ? ui("ui.kind.games.pixels.pixels.even_tekenen") : af ? `⭐ ${kw.naam[taal]}` : "???"}</span>
            </button>
          );
        })}
        {eigen.map((e) => (
          <div key={e.id} className="px-tegel px-eigen">
            <button className="px-tegel-knop" onClick={() => setBezig({ id: e.id, kp: e.kp })} aria-label={ui("ui.kind.games.pixels.pixels.eigen_foto")}>
              <Plaatjebeeld kp={e.kp} soort={klaar.includes(e.id) ? "kleur" : "geheim"} />
              <span>{uiv("ui.kind.games.pixels.pixels.amijn_foto", { a: klaar.includes(e.id) ? "⭐ " : "" })}</span>
            </button>
            <button className="px-wis" onClick={() => wisFoto(e.id)} aria-label={ui("ui.kind.games.pixels.pixels.foto_weghalen")}>✕</button>
          </div>
        ))}
        {!kleuter && (
          <label className="px-tegel px-foto">
            <span className="big-emoji">{fotoBezig ? "⏳" : "📷"}</span>
            <span>{ui("ui.kind.games.pixels.pixels.eigen_foto_of_tekening")}</span>
            <input type="file" accept="image/*" onChange={(ev) => { kiesFoto(ev.target.files?.[0]); ev.target.value = ""; }} hidden />
          </label>
        )}
      </div>
      {fotoFout && <p className="error">{fotoFout}</p>}
      {!kleuter && <p className="px-uitleg">{ui("ui.kind.games.pixels.pixels.je_foto_blijft_op_deze")}</p>}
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
  const spel = useRef<HTMLDivElement>(null);
  const potjesBalk = useRef<HTMLDivElement>(null);
  const [hoogte, setHoogte] = useState<number | null>(null);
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

  const basis = Math.max(3, Math.floor(Math.min(breedte, window.innerHeight * 0.62) / n));
  const maxZoom = Math.max(1, 46 / basis);
  const cel = Math.max(basis, Math.round(basis * zoom));
  const KLEIN = 15; // kleinere vakjes zijn niet goed aan te tikken: eerst inzoomen

  // Na het zoomen het plekje onder de vingers op dezelfde plek houden.
  const scrollNa = useRef<{ fx: number; fy: number; cx: number; cy: number } | null>(null);
  useLayoutEffect(() => {
    const h = houder.current, sn = scrollNa.current;
    if (!h || !sn) return;
    scrollNa.current = null;
    h.scrollLeft = sn.fx * cel * n - sn.cx;
    h.scrollTop = sn.fy * cel * n - sn.cy;
  });
  function zoomNaar(z: number, clientX?: number, clientY?: number) {
    const h = houder.current, cv = canvas.current;
    const nz = Math.min(maxZoom, Math.max(1, z));
    if (h && cv) {
      const hr = h.getBoundingClientRect(), cr = cv.getBoundingClientRect();
      const cx = (clientX ?? hr.left + hr.width / 2) - hr.left, cy = (clientY ?? hr.top + hr.height / 2) - hr.top;
      scrollNa.current = { fx: (hr.left + cx - cr.left) / cr.width, fy: (hr.top + cy - cr.top) / cr.height, cx, cy };
    }
    setZoom(nz);
  }

  // Ingezoomd: het plaatje mag niet onder de verfpotjes (die onderaan blijven plakken) of onder de rand van
  // het scherm doorlopen, anders kun je de onderste rijen niet meer bereiken. Daarom meten we hoeveel ruimte
  // er tussen de bovenkant van het plaatje en de verfpotjes is, en maken we het schuifvak precies zo hoog.
  function meetHoogte() {
    const h = houder.current;
    if (!h) return;
    const potjes = potjesBalk.current?.offsetHeight ?? 0;
    const boven = Math.max(0, h.getBoundingClientRect().top);
    setHoogte(Math.max(180, Math.floor(window.innerHeight - boven - potjes - 12)));
  }
  useEffect(() => {
    if (zoom <= 1) return;
    meetHoogte();
    const opties = { passive: true, capture: true } as const;
    window.addEventListener("scroll", meetHoogte, opties);
    window.addEventListener("resize", meetHoogte);
    return () => { window.removeEventListener("scroll", meetHoogte, opties); window.removeEventListener("resize", meetHoogte); };
  }, [zoom > 1]); // eslint-disable-line react-hooks/exhaustive-deps
  // Net ingezoomd: schuif de pagina zo dat de knoppen bovenaan staan en het plaatje de rest van het scherm krijgt.
  const wasIngezoomd = useRef(false);
  useEffect(() => {
    const nu = zoom > 1;
    if (nu && !wasIngezoomd.current && spel.current) {
      const top = spel.current.getBoundingClientRect().top;
      if (top > 8) window.scrollBy({ top: top - 8, behavior: "smooth" });
    }
    wasIngezoomd.current = nu;
  }, [zoom]);

  // Hoeveel vakjes per kleur nog te doen.
  const over = kleuren.map(() => 0);
  vakjes.forEach((v, i) => { if (v >= 0 && stand.current.verf[i] !== v) over[v]++; });
  useEffect(() => {
    if (over[gekozen] === 0) { const volgende = over.findIndex((o) => o > 0); if (volgende >= 0) setGekozen(volgende); }
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // Nog niet gekleurde vakjes: een heel lichte grijze versie van het plaatje, zodat je de vorm al ziet.
  const grijs = useMemo(() => kleuren.map((k) => grijsTint(k.hex, 212)), [kleuren]);

  function teken() {
    const cv = canvas.current;
    if (!cv) return;
    const maat = cel * n;
    const dpr = Math.min(window.devicePixelRatio || 1, 4096 / maat);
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
        ctx.fillStyle = v === gekozen ? (zoek ? "#ffe27a" : "#bdb9b4") : grijs[v];
      }
      ctx.fillRect(x, y, cel, cel);
      if (!af) {
        ctx.strokeStyle = "rgba(0,0,0,.09)"; ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cel - 1, cel - 1);
      }
      if (tekst && !af) {
        ctx.fillStyle = p >= 0 ? "#b3261e" : modus === "kleur" ? mix(kleuren[v].hex, "#000000", 0.35) : "#55524e";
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

  function vakjeOnder(ev: { clientX: number; clientY: number }) {
    const r = canvas.current!.getBoundingClientRect();
    const x = Math.floor((ev.clientX - r.left) / cel), y = Math.floor((ev.clientY - r.top) / cel);
    return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1;
  }
  function klaarCheck() {
    teken(); ververs();
    if (isAf()) {
      setAf(true); setZoom(1);
      props.onKlaar(stand.current.fouten);
      if (props.naam) setTimeout(() => speak(`${vertaald("spel.pixels.het-is")[taal]} ${props.naam![taal]}!`, taal), 400);
    }
  }

  // Eén vinger kleurt. Twee vingers: knijpen om te zoomen en schuiven.
  // Bij aanraken wachten we heel even met kleuren: komt er een tweede vinger, dan wordt het zoomen.
  const vingers = useRef(new Map<number, { x: number; y: number }>());
  const knijp = useRef<{ afstand: number; zoom: number; fx: number; fy: number } | null>(null);
  const wacht = useRef<{ timer: number; i: number } | null>(null);
  const afstandVingers = () => {
    const [a, b] = [...vingers.current.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  };
  function begin(i: number) {
    tekenen.current = { aan: true, laatste: i };
    verf(i, true);
    teken(); ververs();
  }
  function startWacht() {
    if (!wacht.current) return;
    clearTimeout(wacht.current.timer);
    const i = wacht.current.i;
    wacht.current = null;
    begin(i);
  }
  function neer(ev: React.PointerEvent<HTMLCanvasElement>) {
    if (af) return;
    vingers.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (vingers.current.size === 2) {
      if (wacht.current) { clearTimeout(wacht.current.timer); wacht.current = null; }
      if (tekenen.current.aan) { tekenen.current.aan = false; bewaarStand(); }
      const { d, mx, my } = afstandVingers();
      const cr = canvas.current!.getBoundingClientRect();
      knijp.current = { afstand: d, zoom, fx: (mx - cr.left) / cr.width, fy: (my - cr.top) / cr.height };
      return;
    }
    if (vingers.current.size > 2 || schuiven) return;
    const i = vakjeOnder(ev);
    if (i < 0) return;
    if (cel < KLEIN) { zoomNaar(30 / basis, ev.clientX, ev.clientY); return; } // eerst inzoomen
    if (emmerAan) {
      if (vulEmmer(i)) { stand.current.emmers--; setEmmerAan(false); bewaarStand(); klaarCheck(); }
      return;
    }
    ev.currentTarget.setPointerCapture(ev.pointerId);
    if (ev.pointerType === "touch") wacht.current = { i, timer: window.setTimeout(startWacht, 90) };
    else begin(i);
  }
  function beweeg(ev: React.PointerEvent<HTMLCanvasElement>) {
    if (vingers.current.has(ev.pointerId)) vingers.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (knijp.current && vingers.current.size === 2) {
      const { d, mx, my } = afstandVingers();
      const k = knijp.current;
      const h = houder.current!.getBoundingClientRect();
      scrollNa.current = { fx: k.fx, fy: k.fy, cx: mx - h.left, cy: my - h.top };
      setZoom(Math.min(maxZoom, Math.max(1, (k.zoom * d) / k.afstand)));
      return;
    }
    if (wacht.current) startWacht();
    if (!tekenen.current.aan) return;
    const i = vakjeOnder(ev);
    if (i < 0 || i === tekenen.current.laatste) return;
    tekenen.current.laatste = i;
    verf(i, false);
    teken();
  }
  function los(ev: React.PointerEvent<HTMLCanvasElement>) {
    vingers.current.delete(ev.pointerId);
    if (vingers.current.size < 2) knijp.current = null;
    if (wacht.current) startWacht();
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
    if (i >= 0 && h) h.scrollTo({ left: (i % n) * cel - h.clientWidth / 2, top: Math.floor(i / n) * cel - h.clientHeight / 2, behavior: "smooth" });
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
    <div ref={spel} className="px-spel">
      <div className="row px-boven">
        <button className="link" onClick={props.onTerug}>{ui("ui.kind.games.pixels.pixels.andere_plaatjes")}</button>
        <div className="px-voortgang" aria-label={`${gedaan} van ${kleurbaar} vakjes`}>
          <span style={{ width: `${(100 * gedaan) / kleurbaar}%` }} />
        </div>
      </div>

      {!af && (
        <div className="row px-gereedschap">
          <button className="chip" onClick={() => zoomNaar(zoom / 1.5)} disabled={zoom <= 1} aria-label={ui("ui.kind.games.pixels.pixels.kleiner")}>➖</button>
          <button className="chip" onClick={() => zoomNaar(zoom * 1.5)} disabled={zoom >= maxZoom} aria-label={ui("ui.kind.games.pixels.pixels.groter")}>➕</button>
          {zoom > 1 && <button className={`chip ${schuiven ? "on" : ""}`} aria-pressed={schuiven} onClick={() => setSchuiven(!schuiven)}>{ui("ui.kind.games.pixels.pixels.schuiven")}</button>}
          <button className="chip" onClick={zoekKleur} aria-label={ui("ui.kind.games.pixels.pixels.waar_moet_deze_kleur_nog")}>🔍</button>
          <button className={`chip ${emmerAan ? "on" : ""}`} disabled={s.emmers <= 0} aria-pressed={emmerAan}
            onClick={() => setEmmerAan(!emmerAan)} title={ui("ui.kind.games.pixels.pixels.verfemmer_tik_een_vlak_en")}>
            🪣 {s.emmers}
          </button>
        </div>
      )}
      {!af && cel < KLEIN && !emmerAan && <p className="px-hint">{ui("ui.kind.games.pixels.pixels.tik_op_het_plaatje_om")}</p>}
      {emmerAan && <p className="px-hint">{uiv("ui.kind.games.pixels.pixels.tik_op_een_vlak_met", { a: modus === "kleur" ? ui("ui.kind.games.pixels.pixels.deze_kleur") : `nummer ${potjes[gekozen].getal}` })}</p>}

      <div ref={houder} className={`px-houder ${zoom > 1 ? "px-zoom" : ""} ${schuiven ? "px-schuif" : ""}`}
        style={zoom > 1 && hoogte ? { maxHeight: hoogte } : undefined}>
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
        <SpelKlaar titel={props.naam ? uiv("ui.kind.games.pixels.pixels.het_is_nl", { nl: props.naam[taal] }) : ui("ui.kind.games.pixels.pixels.je_kunstwerk_is_af")} geluid={s.fouten === 0} knoppen={<>
          <button className="opnieuw" onClick={props.onTerug}>{ui("ui.kind.games.pixels.pixels.nog_een_plaatje")}</button>
          <button className="secondary" onClick={opnieuw}>{ui("ui.kind.games.pixels.pixels.opnieuw_kleuren")}</button>
        </>}>
          <span>{s.fouten === 0 ? ui("ui.kind.games.pixels.pixels.helemaal_zonder_foutjes_knap") : (s.fouten === 1 ? ui("ui.kind.games.pixels.pixels.een_foutje_verbeterd") : uiv("ui.kind.games.pixels.pixels.n_foutjes_verbeterd", { n: s.fouten }))}</span>
        </SpelKlaar>
      ) : (
        <div ref={potjesBalk} className="px-potjes" role="group" aria-label={ui("ui.kind.games.pixels.pixels.verfpotjes")}>
          {kleuren.map((k, i) => (
            <button key={i}
              className={`px-potje ${i === gekozen ? "px-aan" : ""} ${over[i] === 0 ? "px-op" : ""} ${modus === "reken" ? "px-som" : ""}`}
              style={{ background: k.hex, color: tekstKleur(k.hex) }}
              onClick={() => kiesPotje(i)}
              aria-pressed={i === gekozen}
              aria-label={modus === "kleur" ? k.naam[taal] : modus === "reken" ? potjes[i].som : uiv("ui.kind.games.pixels.pixels.nummer_n", { n: potjes[i].getal })}
            >
              {over[i] === 0 ? "✓" : modus === "kleur" ? SYMBOLEN[i % SYMBOLEN.length] : modus === "reken" ? potjes[i].som : potjes[i].getal}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
