import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { PuzzelSluiten } from "../puzzels/Kader";
import { speak } from "../../../../lib/words";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { MAX_LEVEL } from "../../../../lib/ageBands";
import type { RoundResult } from "../../../../lib/gameLevel";
import { conflicts, makePuzzle, roundResult, sudokuConfig, type Puzzle, type SudokuCfg } from "./engine";
import "./sudoku.css";

// Sudoku in eigen Nestmundo-stijl. Kleuters spelen met plaatjes op 4x4, 10-12 jaar met cijfers op 9x9.
// De puzzels worden op het apparaat gemaakt: werkt zonder internet en zonder reclame.

const PICS = ["🍓", "🐟", "⭐", "🌼"];

const TEXT: Record<string, Record<string, string>> = {
  nl: {
    title: "Sudoku", rulePics: "Elk plaatje maar één keer in elke rij, elke kolom en elk vak.",
    ruleNums: "Elk cijfer maar één keer in elke rij, elke kolom en elk vak.", pick: "Tik op een leeg vakje en kies.",
    mistakes: "Foutjes", hint: "💡 Tip", erase: "Wissen", notes: "✏️ Potlood", check: "Controleer",
    allGood: "Alles klopt tot nu toe!", wrong: "vakjes kloppen nog niet", done: "Knap gedaan! De puzzel is af!",
    again: "Nog een keer", close: "Sluiten", up: "Volgende keer een beetje moeilijker!", down: "Volgende keer iets makkelijker.",
    level: "Niveau",
  },
  en: {
    title: "Sudoku", rulePics: "Each picture only once in every row, every column and every box.",
    ruleNums: "Each number only once in every row, every column and every box.", pick: "Tap an empty square and choose.",
    mistakes: "Mistakes", hint: "💡 Hint", erase: "Erase", notes: "✏️ Pencil", check: "Check",
    allGood: "Everything is correct so far!", wrong: "squares are not right yet", done: "Well done! The puzzle is finished!",
    again: "Play again", close: "Close", up: "Next time a bit harder!", down: "Next time a bit easier.", level: "Level",
  },
  es: {
    title: "Sudoku", rulePics: "Cada dibujo solo una vez en cada fila, cada columna y cada caja.",
    ruleNums: "Cada número solo una vez en cada fila, cada columna y cada caja.", pick: "Toca una casilla vacía y elige.",
    mistakes: "Errores", hint: "💡 Pista", erase: "Borrar", notes: "✏️ Lápiz", check: "Comprobar",
    allGood: "¡Todo correcto hasta ahora!", wrong: "casillas aún no están bien", done: "¡Muy bien! ¡El puzle está terminado!",
    again: "Otra vez", close: "Cerrar", up: "¡La próxima vez un poco más difícil!", down: "La próxima vez un poco más fácil.", level: "Nivel",
  },
};

export default function Sudoku({ lang = "nl", band = "6-7", startLevel = 1, onRound }: {
  lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void;
}) {
  const sluit = useContext(PuzzelSluiten);
  const t = TEXT[lang] ?? TEXT.nl;
  const [lvl, setLvl] = useState(startLevel);
  const cfg: SudokuCfg = useMemo(() => sudokuConfig(band, lvl), [band, lvl]);
  const [puzzle, setPuzzle] = useState<Puzzle>(() => makePuzzle(cfg));
  const [values, setValues] = useState<number[]>(() => [...puzzle.given]);
  const [notes, setNotes] = useState<Set<number>[]>(() => puzzle.given.map(() => new Set()));
  const [sel, setSel] = useState<number | null>(null);
  const [pencil, setPencil] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  const [bounce, setBounce] = useState<number | null>(null);
  const [checked, setChecked] = useState<Set<number> | null>(null);
  const [result, setResult] = useState<RoundResult | null>(null);
  const touched = useRef(false);

  const newPuzzle = (level: number) => {
    const p = makePuzzle(sudokuConfig(band, level));
    setPuzzle(p); setValues([...p.given]); setNotes(p.given.map(() => new Set()));
    setSel(null); setMistakes(0); setHints(0); setChecked(null); setResult(null); setPencil(false);
    touched.current = false;
  };

  // Het niveau komt later binnen dan het eerste scherm: nog niet begonnen, dan meteen de juiste puzzel.
  useEffect(() => {
    if (touched.current || startLevel === lvl) return;
    setLvl(startLevel);
    newPuzzle(startLevel);
  }, [startLevel]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (band === "3-5" || band === "6-7") speak(cfg.pictures ? t.rulePics : t.ruleNums, lang); },
    [puzzle]); // eslint-disable-line react-hooks/exhaustive-deps

  const n = puzzle.size;
  const clash = useMemo(() => (cfg.feedback === "check" ? new Set<number>() : conflicts(puzzle, values)), [puzzle, values, cfg.feedback]);
  const done = values.every((v, i) => v === puzzle.solution[i]);

  useEffect(() => {
    if (!done || result) return;
    const r = roundResult(mistakes, hints);
    setResult(r);
    onRound?.(r);
    speak(t.done, lang);
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  const label = (v: number) => (cfg.pictures ? PICS[v - 1] : String(v));

  function put(v: number) {
    if (sel === null || puzzle.given[sel] || done) return;
    touched.current = true;
    setChecked(null);
    if (pencil && v) {
      setNotes((ns) => ns.map((s, i) => {
        if (i !== sel) return s;
        const c = new Set(s);
        if (c.has(v)) c.delete(v); else c.add(v);
        return c;
      }));
      return;
    }
    if (v && v !== puzzle.solution[sel]) {
      if (cfg.feedback === "bounce") {
        setMistakes((m) => m + 1);
        setBounce(sel);
        setTimeout(() => setBounce(null), 500);
        return;
      }
      if (cfg.feedback === "red") setMistakes((m) => m + 1);
    }
    setValues((vs) => vs.map((x, i) => (i === sel ? v : x)));
    if (v) {
      // Potloodstreepjes met dit cijfer in dezelfde rij, kolom en vak zijn niet meer nodig.
      const r = Math.floor(sel / n), c = sel % n;
      setNotes((ns) => ns.map((s, i) => {
        const r2 = Math.floor(i / n), c2 = i % n;
        const same = i === sel || r === r2 || c === c2 ||
          (Math.floor(r / puzzle.boxH) === Math.floor(r2 / puzzle.boxH) && Math.floor(c / puzzle.boxW) === Math.floor(c2 / puzzle.boxW));
        if (!same || !s.has(v)) return i === sel ? new Set() : s;
        const cp = new Set(s); cp.delete(v); return i === sel ? new Set() : cp;
      }));
    }
  }

  function hint() {
    // Vult het gekozen vakje in (of het eerste lege/foute vakje).
    let idx = sel !== null && !puzzle.given[sel] && values[sel] !== puzzle.solution[sel] ? sel : -1;
    if (idx < 0) idx = values.findIndex((v, i) => v !== puzzle.solution[i]);
    if (idx < 0) return;
    touched.current = true;
    setHints((h) => h + 1);
    setSel(idx);
    setValues((vs) => vs.map((x, i) => (i === idx ? puzzle.solution[i] : x)));
    setNotes((ns) => ns.map((s, i) => (i === idx ? new Set() : s)));
  }

  function check() {
    const wrong = new Set<number>();
    values.forEach((v, i) => { if (v && v !== puzzle.solution[i]) wrong.add(i); });
    setChecked(wrong);
    if (wrong.size) setMistakes((m) => m + wrong.size);
  }

  // Toetsenbord (handig op een laptop): cijfers, pijltjes en wissen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[1-9]$/.test(e.key) && Number(e.key) <= n) put(Number(e.key));
      else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") put(0);
      else if (e.key.startsWith("Arrow")) {
        const cur = sel ?? 0;
        const r = Math.floor(cur / n), c = cur % n;
        const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
        if (d) { e.preventDefault(); setSel(((r + d[0] + n) % n) * n + ((c + d[1] + n) % n)); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const selV = sel !== null ? values[sel] : 0;
  const counts = useMemo(() => {
    const c = new Array(n + 1).fill(0);
    values.forEach((v, i) => { if (v && v === puzzle.solution[i]) c[v]++; });
    return c;
  }, [values, puzzle, n]);

  return (
    <div className={`sd-game sd-n${n}`}>
      <div className="row sd-top">
        <h1>🔢 {t.title}</h1>
        <span className="sd-level" aria-label={`${t.level} ${lvl} / ${MAX_LEVEL}`}>
          {"★".repeat(lvl)}<span className="sd-dim">{"★".repeat(MAX_LEVEL - lvl)}</span>
        </span>
      </div>
      <p className="muted">{cfg.pictures ? t.rulePics : t.ruleNums} {t.pick}</p>

      <div className="sd-board" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} role="grid">
        {values.map((v, i) => {
          const r = Math.floor(i / n), c = i % n;
          const given = puzzle.given[i] !== 0;
          const same = sel !== null && (Math.floor(sel / n) === r || sel % n === c ||
            (Math.floor(Math.floor(sel / n) / puzzle.boxH) === Math.floor(r / puzzle.boxH) &&
             Math.floor((sel % n) / puzzle.boxW) === Math.floor(c / puzzle.boxW)));
          const cls = ["sd-cell",
            given ? "given" : "own",
            sel === i ? "sel" : same ? "peer" : "",
            selV && v === selV && sel !== i ? "match" : "",
            (clash.has(i) && !given) || (cfg.feedback === "red" && v && v !== puzzle.solution[i]) || checked?.has(i) ? "bad" : "",
            bounce === i ? "bounce" : "",
            c % puzzle.boxW === puzzle.boxW - 1 && c < n - 1 ? "edge-r" : "",
            r % puzzle.boxH === puzzle.boxH - 1 && r < n - 1 ? "edge-b" : "",
          ].filter(Boolean).join(" ");
          return (
            <button key={i} className={cls} onClick={() => setSel(i)} aria-label={`rij ${r + 1} kolom ${c + 1}`}>
              {v ? label(v) : notes[i].size > 0 && (
                <span className="sd-notes" style={{ gridTemplateColumns: `repeat(${puzzle.boxW}, 1fr)` }}>
                  {Array.from({ length: n }, (_, k) => <i key={k}>{notes[i].has(k + 1) ? k + 1 : ""}</i>)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!done && <>
        <div className="sd-pad" style={{ gridTemplateColumns: `repeat(${n <= 6 ? n : 5}, 1fr)` }}>
          {Array.from({ length: n }, (_, k) => (
            <button key={k} onClick={() => put(k + 1)} className={counts[k + 1] >= n ? "full" : ""}>{label(k + 1)}</button>
          ))}
          {n === 9 && <button className="sd-erase" onClick={() => put(0)} aria-label={t.erase}>⌫</button>}
        </div>
        <div className="row sd-tools">
          {n !== 9 && <button className="secondary" onClick={() => put(0)}>⌫ {t.erase}</button>}
          {cfg.notes && <button className={pencil ? "terra" : "secondary"} onClick={() => setPencil((p) => !p)}>{t.notes}</button>}
          <button className="secondary" onClick={hint}>{t.hint}</button>
          {cfg.feedback === "check" && <button onClick={check}>{t.check}</button>}
          <span className="muted">{t.mistakes}: {mistakes}</span>
        </div>
        {checked && <div className={checked.size ? "error" : "ok"}>{checked.size ? `${checked.size} ${t.wrong}` : t.allGood}</div>}
      </>}

      {done && (
        <div className="ok sd-done">
          <span className="big-emoji">🏆</span>
          <div>
            <strong>{t.done}</strong>
            {result === "up" && lvl < MAX_LEVEL && <div>{t.up}</div>}
            {result === "down" && lvl > 1 && <div>{t.down}</div>}
          </div>
          <button className="opnieuw" onClick={() => {
            const next = result === "up" ? Math.min(lvl + 1, MAX_LEVEL) : result === "down" ? Math.max(lvl - 1, 1) : lvl;
            setLvl(next); newPuzzle(next);
          }}>{t.again}</button>
          {sluit && <button className="secondary" onClick={sluit}>{t.close}</button>}
        </div>
      )}
    </div>
  );
}
