import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { SpelKlaar, SpelKop, SpelUitleg } from "../../../../huisstijl/Spel";
import { PuzzelSluiten } from "../puzzels/Kader";
import { speak } from "../../../../lib/words";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { MAX_LEVEL } from "../../../../lib/ageBands";
import type { RoundResult } from "../../../../lib/gameLevel";
import { DIRS, lijn, maakZoeker, roundResult, zoekerConfig, type Dir, type Zoeker } from "./engine";
import { THEMAS, type Taal, type Thema } from "./thema";
import "./woordzoeker.css";

// Woordzoeker in eigen Nestmundo-stijl, met eigen woordenlijsten in NL, ES en EN.
// Kleuters: een paar korte woorden van links naar rechts, met plaatjes en voorlezen.
// 10-12 jaar: groot rooster, woorden in alle richtingen en een oplossingswoord van de overgebleven letters.

const TEXT: Record<string, Record<string, string>> = {
  nl: {
    title: "Woordzoeker", theme: "Kies een onderwerp", lang: "In welke taal?", start: "▶ Start",
    howSimple: "Zoek de woorden. Veeg over de letters, of tik op de eerste en de laatste letter.",
    howDirs: "De woorden staan kriskras door elkaar: ", dirs2: "naar rechts en naar beneden.", dirs3: "naar rechts, naar beneden en schuin.",
    dirsAll: "ook schuin en achterstevoren.", solHow: "Van de letters die overblijven maak je het oplossingswoord.",
    hint: "💡 Tip", solution: "Oplossing", solTap: "Tik de overgebleven letters aan, van links naar rechts en van boven naar beneden.",
    show: "Laat zien", found: "gevonden", done: "Super! Alle woorden gevonden!", again: "Nog een keer", close: "Sluiten", other: "Ander onderwerp",
    up: "Volgende keer een beetje moeilijker!", down: "Volgende keer iets makkelijker.", level: "Niveau",
  },
  en: {
    title: "Word search", theme: "Pick a topic", lang: "Which language?", start: "▶ Start",
    howSimple: "Find the words. Swipe over the letters, or tap the first and the last letter.",
    howDirs: "The words go in all sorts of ways: ", dirs2: "to the right and down.", dirs3: "to the right, down and diagonally.",
    dirsAll: "also diagonally and backwards.", solHow: "The letters that are left make the answer word.",
    hint: "💡 Hint", solution: "Answer", solTap: "Tap the leftover letters, from left to right and top to bottom.",
    show: "Show me", found: "found", done: "Great! You found all the words!", again: "Play again", close: "Close", other: "Other topic",
    up: "Next time a bit harder!", down: "Next time a bit easier.", level: "Level",
  },
  es: {
    title: "Sopa de letras", theme: "Elige un tema", lang: "¿En qué idioma?", start: "▶ Empezar",
    howSimple: "Busca las palabras. Desliza el dedo sobre las letras, o toca la primera y la última letra.",
    howDirs: "Las palabras están en todas direcciones: ", dirs2: "hacia la derecha y hacia abajo.", dirs3: "hacia la derecha, hacia abajo y en diagonal.",
    dirsAll: "también en diagonal y al revés.", solHow: "Con las letras que sobran formas la palabra solución.",
    hint: "💡 Pista", solution: "Solución", solTap: "Toca las letras que sobran, de izquierda a derecha y de arriba abajo.",
    show: "Muéstrame", found: "encontradas", done: "¡Genial! ¡Has encontrado todas las palabras!", again: "Otra vez", close: "Cerrar", other: "Otro tema",
    up: "¡La próxima vez un poco más difícil!", down: "La próxima vez un poco más fácil.", level: "Nivel",
  },
};

const KLEUREN = ["#14899a", "#e07f12", "#7a4ea3", "#d0517a", "#0a7a55", "#1f4e79", "#c8643b", "#8a6d1d"];
const ALLE: Dir[] = Object.keys(DIRS) as Dir[];
const TALEN: { id: Taal; vlag: string; naam: string }[] = [
  { id: "nl", vlag: "🇳🇱", naam: "Nederlands" }, { id: "es", vlag: "🇪🇸", naam: "Español" }, { id: "en", vlag: "🇬🇧", naam: "English" },
];

export default function Woordzoeker({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const t = TEXT[lang] ?? TEXT.nl;
  const [taal, setTaal] = useState<Taal>((["nl", "es", "en"].includes(lang) ? lang : "nl") as Taal);
  const [thema, setThema] = useState<Thema | null>(null);
  const [lvl, setLvl] = useState(startLevel);
  useEffect(() => { if (!thema) setLvl(startLevel); }, [startLevel, thema]);

  if (!thema) {
    return (
      <div className="wz-game">
        <SpelKop id="woordzoeker" titel={t.title} />
        <h2>{t.lang}</h2>
        <div className="row">
          {TALEN.map((x) => (
            <button key={x.id} className={`chip wz-groot ${taal === x.id ? "on" : ""}`} onClick={() => setTaal(x.id)}>{x.vlag} {x.naam}</button>
          ))}
        </div>
        <h2 style={{ marginTop: "1rem" }}>{t.theme}</h2>
        <div className="tiles">
          {THEMAS.map((th) => (
            <button key={th.id} className="tile" onClick={() => { setThema(th); if (band === "3-5") speak(th.naam[taal], taal); }}>
              <span className="big-emoji">{th.emoji}</span>{th.naam[taal]}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return <Spel key={`${thema.id}-${taal}`} t={t} ui={TEXT[lang] ? lang : "nl"} taal={taal} thema={thema} band={band} lvl={lvl} setLvl={setLvl}
    onRound={onRound} onOther={() => setThema(null)} />;
}

function Spel({ t, ui, taal, thema, band, lvl, setLvl, onRound, onOther }: {
  t: Record<string, string>; ui: string; taal: Taal; thema: Thema; band: AgeLevel; lvl: number; setLvl: (n: number) => void;
  onRound?: (r: RoundResult) => void; onOther: () => void;
}) {
  const sluit = useContext(PuzzelSluiten);
  const cfg = useMemo(() => zoekerConfig(band, lvl), [band, lvl]);
  const [z, setZ] = useState<Zoeker>(() => maakZoeker(cfg, thema, taal));
  const [found, setFound] = useState<number[]>([]); // indexen in z.words
  const [anchor, setAnchor] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null);
  const [wrong, setWrong] = useState<number[] | null>(null);
  const [flash, setFlash] = useState<number | null>(null);
  const [sol, setSol] = useState<string>(""); // ingevulde letters van het oplossingswoord
  const [solTaps, setSolTaps] = useState<number[]>([]);
  const [hints, setHints] = useState(0);
  const [result, setResult] = useState<RoundResult | null>(null);
  const started = useRef(Date.now());
  const n = z.size;

  useEffect(() => { if (cfg.readAloud) speak(t.howSimple, ui); },
    [z]); // eslint-disable-line react-hooks/exhaustive-deps

  const allFound = found.length === z.words.length;
  const solDone = !z.solution || sol.length === z.solution.letters.length;
  const done = allFound && solDone;

  useEffect(() => {
    if (!done || result) return;
    const secs = (Date.now() - started.current) / 1000;
    const r = roundResult(hints, secs, z.words.length + (z.solution ? 2 : 0));
    setResult(r);
    onRound?.(r);
    speak(z.solution ? z.solution.tekst : t.done, z.solution ? taal : ui);
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  const newPuzzle = (level: number) => {
    setLvl(level);
    setZ(maakZoeker(zoekerConfig(band, level), thema, taal));
    setFound([]); setAnchor(null); setDrag(null); setSol(""); setSolTaps([]); setHints(0); setResult(null);
    started.current = Date.now();
  };

  const cellAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const i = el?.closest<HTMLElement>("[data-i]")?.dataset.i;
    return i === undefined ? null : Number(i);
  };

  function tryPick(a: number, b: number) {
    const cells = lijn(n, a, b, ALLE);
    if (!cells || cells.length < 2) return false;
    const key = cells.join(","), back = [...cells].reverse().join(",");
    const w = z.words.findIndex((p, i) => !found.includes(i) && (p.cells.join(",") === key || p.cells.join(",") === back));
    if (w >= 0) {
      setFound((f) => [...f, w]);
      if (cfg.readAloud) speak(z.words[w].tekst, taal);
      return true;
    }
    setWrong(cells);
    setTimeout(() => setWrong(null), 450);
    return false;
  }

  function solTap(i: number) {
    if (!z.solution || solDone) return;
    const next = z.solution.letters[sol.length];
    if (z.solution.cells.includes(i) && !solTaps.includes(i) && z.grid[i] === next) {
      setSol((s) => s + next);
      setSolTaps((s) => [...s, i]);
    } else {
      setWrong([i]);
      setTimeout(() => setWrong(null), 450);
    }
  }

  const onDown = (e: React.PointerEvent) => {
    const i = cellAt(e.clientX, e.clientY);
    if (i === null || done) return;
    if (allFound) { solTap(i); return; }
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ a: anchor ?? i, b: i });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const i = cellAt(e.clientX, e.clientY);
    if (i !== null && i !== drag.b) setDrag({ ...drag, b: i });
  };
  const onUp = () => {
    if (!drag) return;
    const { a, b } = drag;
    setDrag(null);
    if (anchor === null && a === b) { setAnchor(a); return; } // eerste tik: beginletter
    setAnchor(null);
    if (a !== b) tryPick(a, b);
  };

  function hint() {
    const open = z.words.map((_, i) => i).filter((i) => !found.includes(i));
    if (!open.length) {
      if (z.solution && !solDone) { // laat de volgende letter van de oplossing zien
        const i = z.solution.cells.find((c) => !solTaps.includes(c) && z.grid[c] === z.solution!.letters[sol.length]);
        if (i !== undefined) { setFlash(i); setTimeout(() => setFlash(null), 1500); setHints((h) => h + 1); }
      }
      return;
    }
    const w = open[Math.floor(Math.random() * open.length)];
    setFlash(z.words[w].cells[0]);
    setTimeout(() => setFlash(null), 1500);
    setHints((h) => h + 1);
  }

  const sel = drag ? lijn(n, drag.a, drag.b, ALLE) : anchor !== null ? [anchor] : null;
  const center = (i: number) => [i % n + 0.5, Math.floor(i / n) + 0.5];
  const leftover = new Set(allFound && z.solution ? z.solution.cells : []);
  const dirText = cfg.dirs.length === 1 ? "" : cfg.dirs.length === 2 ? t.dirs2 : cfg.dirs.length <= 4 ? t.dirs3 : t.dirsAll;

  return (
    <div className={`wz-game ${cfg.readAloud ? "wz-klein" : ""}`}>
      <button className="nest-terug" style={{ border: 0, marginBottom: ".6rem" }} onClick={onOther}>← {t.other}</button>
      <SpelKop id="woordzoeker" titel={`${thema.naam[taal]}`} niveau={lvl} rechts={<span className="big-emoji wz-thema">{thema.emoji}</span>} />
      {!done && <SpelUitleg voorlezen={cfg.readAloud ? () => speak(t.howSimple, taal) : undefined}>
        {cfg.readAloud ? t.howSimple : `${t.howDirs}${dirText}`} {z.solution && !cfg.readAloud ? t.solHow : ""}
      </SpelUitleg>}

      <div className="wz-board-wrap">
        <div className="wz-board" style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, fontSize: `calc(min(92vw, 560px) / ${n} * .55)` }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => setDrag(null)}>
          {z.grid.map((ch, i) => {
            const cls = ["wz-cell",
              sel?.includes(i) ? "sel" : "",
              wrong?.includes(i) ? "bad" : "",
              flash === i ? "flash" : "",
              leftover.has(i) ? (solTaps.includes(i) ? "used" : "left") : "",
            ].filter(Boolean).join(" ");
            return <div key={i} data-i={i} className={cls}>{ch}</div>;
          })}
          <svg className="wz-lines" viewBox={`0 0 ${n} ${n}`} aria-hidden="true">
            {found.map((w, k) => {
              const c = z.words[w].cells;
              const [x1, y1] = center(c[0]), [x2, y2] = center(c[c.length - 1]);
              return <line key={w} x1={x1} y1={y1} x2={x2} y2={y2} stroke={KLEUREN[k % KLEUREN.length]} strokeWidth=".78"
                strokeLinecap="round" opacity=".32" />;
            })}
          </svg>
        </div>
      </div>

      <div className="wz-words">
        {z.words.map((p, i) => (
          <button key={i} className={`wz-word ${found.includes(i) ? "got" : ""}`} onClick={() => speak(p.tekst, taal)}>
            <span className="wz-emoji">{p.woord.emoji}</span>{p.tekst}
          </button>
        ))}
      </div>

      {z.solution && (
        <div className="wz-sol card">
          <strong>{t.solution}:</strong>
          <div className="wz-boxes">
            {[...z.solution.letters].map((_, i) => <span key={i} className={sol[i] ? "on" : ""}>{sol[i] ?? ""}</span>)}
          </div>
          {allFound && !solDone && <p className="muted">{t.solTap}</p>}
        </div>
      )}

      {!done && (
        <div className="row wz-tools">
          <button className="secondary" onClick={hint}>{t.hint}</button>
          <span className="muted">{found.length} / {z.words.length} {t.found}</span>
        </div>
      )}

      {done && (
        <SpelKlaar titel={t.done} geluid={result === "up"} sterren={{ aantal: lvl, van: MAX_LEVEL }} knoppen={<>
          <button className="opnieuw" onClick={() => newPuzzle(result === "up" ? Math.min(lvl + 1, MAX_LEVEL) : result === "down" ? Math.max(lvl - 1, 1) : lvl)}>
            {t.again}
          </button>
          {sluit && <button className="secondary" onClick={sluit}>{t.close}</button>}
        </>}>
          {z.solution && <span>{t.solution}: <b>{z.solution.tekst}</b> {thema.woorden.find((w) => w[taal] === z.solution!.tekst)?.emoji}</span>}
          {result === "up" && lvl < MAX_LEVEL && <span>{t.up}</span>}
          {result === "down" && lvl > 1 && <span>{t.down}</span>}
        </SpelKlaar>
      )}
    </div>
  );
}
