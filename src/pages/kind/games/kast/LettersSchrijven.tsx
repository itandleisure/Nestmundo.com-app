import { tekst, vertaald } from "../../../../lib/taalpakket";
import { useEffect, useMemo, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { speak } from "../../../../lib/words";
import { THEMAS, type Taal } from "../woordzoeker/thema";
import { GROEP, kies, leest, type SpelProps } from "./gemeen";
import { schudden, Stippen, toon, useReeks } from "./reeks";

// Letters schrijven: trek de letter (of het woord) na met je vinger. De app kijkt of je over de hele letter bent
// gegaan en niet te ver ernaast. Kleuters: grote hoofdletters met een duidelijke voorbeeldletter.
// 6-7 jaar: kleine letters en korte woordjes. 8-9 jaar: langere woorden, vagere hulp.
// 10-12 jaar: lange woorden met een heel vage hulp, en je moet netjes binnen de lijnen blijven.

const MAKKELIJK = "LTIOEHFCUVAXZNMPDBJKRSWYGQ";
const B = 600, H = 300;

function opdracht(g: number, l: number, lang: string): { t: string; emoji?: string } {
  const abc = tekst(lang, "spel.lexicon.abcdefghijklmnopqrstuvwxyz").toUpperCase();
  if (g === 0) {
    const pool = [...MAKKELIJK.slice(0, 6 + l * 4)].filter((x) => abc.includes(x));
    return { t: kies(pool) };
  }
  const taal = (["nl", "es", "en", "de"].includes(lang) ? lang : "nl") as Taal;
  const woorden = THEMAS.flatMap((t) => t.woorden).filter((w) => /^[\p{L}]+$/u.test(w[taal]));
  if (g === 1 && l <= 2) return { t: kies([...abc]).toLowerCase() };
  const [min, max] = g === 1 ? [3, 4] : g === 2 ? [4, 5 + Math.floor(l / 2)] : [6, 8 + l];
  const pas = woorden.filter((w) => w[taal].length >= min && w[taal].length <= max);
  const w = kies(pas.length ? pas : woorden);
  return { t: w[taal].toLowerCase(), emoji: w.emoji };
}
function lettertype(t: string) {
  const c = document.createElement("canvas").getContext("2d")!;
  let px = t.length === 1 ? 250 : 170;
  for (; px > 40; px -= 6) { c.font = `800 ${px}px "Baloo 2", "Nunito", system-ui, sans-serif`; if (c.measureText(t).width < B * 0.9) break; }
  return `800 ${px}px "Baloo 2", "Nunito", system-ui, sans-serif`;
}
function maskers(t: string, marge: number) {
  const maak = (rand: number) => {
    const cv = document.createElement("canvas"); cv.width = B; cv.height = H;
    const c = cv.getContext("2d")!; c.font = lettertype(t); c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = "#000"; c.fillText(t, B / 2, H / 2 + 10);
    if (rand) { c.lineWidth = rand; c.lineJoin = "round"; c.strokeStyle = "#000"; c.strokeText(t, B / 2, H / 2 + 10); }
    return c.getImageData(0, 0, B, H).data;
  };
  return { letter: maak(0), ruim: maak(marge) };
}

export default function LettersSchrijven({ lang = "nl", band = "3-5", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => ({ l, hulp: [0.32, 0.24, 0.16, 0.1][g] - (l - 1) * 0.015, kwast: [34, 28, 22, 18][g], strikt: [0.55, 0.62, 0.68, 0.74][g] + l * 0.01 }), onRound);
  const c = ronde.p;
  const reeks = useReeks(ronde, g === 0 ? 5 : 4);
  const o = useMemo(() => opdracht(g, c.l, lang), [ronde.id, reeks.nr, g]); // eslint-disable-line react-hooks/exhaustive-deps
  const doek = useRef<HTMLCanvasElement>(null);
  const lijnen = useRef<[number, number][][]>([]);
  const [melding, setMelding] = useState<"bijna" | "goed" | null>(null);
  const m = useMemo(() => maskers(o.t, c.kwast * 1.6), [o, c.kwast]);

  function teken() {
    const cv = doek.current; if (!cv) return;
    const x = cv.getContext("2d")!; x.clearRect(0, 0, B, H);
    x.font = lettertype(o.t); x.textAlign = "center"; x.textBaseline = "middle";
    x.fillStyle = `rgba(31,78,121,${c.hulp})`; x.fillText(o.t, B / 2, H / 2 + 10);
    if (g === 0) { x.setLineDash([6, 10]); x.lineWidth = 3; x.strokeStyle = "rgba(200,100,59,.7)"; x.strokeText(o.t, B / 2, H / 2 + 10); x.setLineDash([]); }
    x.lineCap = "round"; x.lineJoin = "round"; x.lineWidth = c.kwast; x.strokeStyle = "#3aa66a";
    for (const l of lijnen.current) { x.beginPath(); l.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); if (l.length === 1) x.lineTo(l[0][0] + 0.1, l[0][1]); x.stroke(); }
  }
  useEffect(() => { lijnen.current = []; setMelding(null); teken(); if (g <= 1) speak(o.t, lang); }, [o]); // eslint-disable-line react-hooks/exhaustive-deps

  const punt = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * B, ((e.clientY - r.top) / r.height) * H];
  };
  function controleer() {
    if (!lijnen.current.length) return;
    const cv = document.createElement("canvas"); cv.width = B; cv.height = H;
    const x = cv.getContext("2d")!; x.lineCap = "round"; x.lineJoin = "round"; x.lineWidth = c.kwast * 1.5;
    for (const l of lijnen.current) { x.beginPath(); l.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); }
    const kind = x.getImageData(0, 0, B, H).data;
    let letter = 0, gedekt = 0, getekend = 0, binnen = 0;
    for (let i = 3; i < kind.length; i += 16) {
      if (m.letter[i] > 128) { letter++; if (kind[i] > 128) gedekt++; }
      if (kind[i] > 128) { getekend++; if (m.ruim[i] > 128) binnen++; }
    }
    const dekking = gedekt / Math.max(1, letter), netjes = binnen / Math.max(1, getekend);
    ronde.begin();
    if (dekking >= c.strikt + 0.1 && netjes >= c.strikt) { setMelding("goed"); toon(true); setTimeout(() => reeks.goed(), 900); }
    else { setMelding("bijna"); reeks.fout(); lijnen.current = []; setTimeout(teken, 700); }
  }
  return (
    <Kader lang={lang} id="letters" titel={tx(lang, vertaald("spel.letters.titel"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(g === 0 ? "spel.letters.uitleg-letter" : "spel.letters.uitleg"))} voorlezen={leest(band)}
      klaar={reeks.klaar} result={ronde.result} onNieuw={ronde.nieuw} klaarTitel={tx(lang, vertaald("spel.letters.klaar"))}>
      <Stippen n={reeks.aantal} nu={reeks.nr} />
      <button className="rm-doel" onClick={() => speak(o.t, lang)}>{o.emoji && <span>{o.emoji}</span>}<b>{o.t}</b> 🔊</button>
      <canvas ref={doek} width={B} height={H} className="ls-doek"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); lijnen.current.push([punt(e)]); setMelding(null); teken(); }}
        onPointerMove={(e) => { if (e.buttons || e.pointerType === "touch") { const l = lijnen.current[lijnen.current.length - 1]; if (l && e.currentTarget.hasPointerCapture(e.pointerId)) { l.push(punt(e)); teken(); } } }} />
      <p className="k2-opdracht">{melding === "bijna" ? tx(lang, vertaald("spel.letters.bijna")) : melding === "goed" ? tx(lang, vertaald("spel.letters.goed")) : " "}</p>
      <div className="k2-keuzes">
        <button className="secondary" onClick={() => { lijnen.current = []; teken(); }}>{tx(lang, vertaald("spel.letters.wissen"))}</button>
        <button className="opnieuw" onClick={controleer}>{tx(lang, vertaald("spel.letters.klaar-knop"))}</button>
      </div>
    </Kader>
  );
}
