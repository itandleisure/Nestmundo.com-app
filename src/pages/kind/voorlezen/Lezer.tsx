import { useCallback, useEffect, useRef, useState } from "react";
import { GameHeader } from "../../../components/GameUi";
import { speak } from "../../../lib/words";
import { opnameUrl, type Opname, type Stem } from "../../../lib/voorlezen";
import type { AgeBand } from "../../../lib/ageBands";
import type { Boekje } from "./boekjes";
import Plaatje from "./Plaatje";

// Het voorleesboekje zelf: plaatje + tekst. Een stem leest de bladzijde voor; is de stem klaar, dan slaat de
// bladzijde vanzelf om. De stem is een opname van papa, mama, opa of oma (per bladzijde) of, als die er niet
// is, de voorleesstem van het toestel. Bij die stem licht het woord op dat wordt voorgelezen.
// "Zelf lezen" (vanaf 6 jaar): niets gaat vanzelf, tik op een woord om het te horen.

// Na de stem licht de knop 'volgende' groen op; na deze pauze slaat de bladzijde vanzelf om.
const PAUZE_MS = 2500;

function woorden(tekst: string) {
  const delen = tekst.split(/(\s+)/);
  let pos = 0, n = 0;
  return delen.map((d) => {
    const start = pos; pos += d.length;
    const isWoord = /\S/.test(d);
    return { d, start, i: isWoord ? n++ : -1 };
  });
}

function nlStem(): SpeechSynthesisVoice | undefined {
  try { return speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith("nl")); } catch { return undefined; }
}

export default function Lezer({ boek, stem, band, onStop, onEinde, urlVoor }: {
  boek: Boekje; stem: Stem | null; band: AgeBand; onStop: () => void; onEinde: () => void;
  urlVoor?: (bestand: string, o: Opname) => Promise<string | null>;
}) {
  const [pagina, setPagina] = useState(0);
  const [speelt, setSpeelt] = useState(true);
  const [zelf, setZelf] = useState(false);
  const [woord, setWoord] = useState(-1);
  const [ronde, setRonde] = useState(0);
  const [uit, setUit] = useState(false);
  const [melding, setMelding] = useState("");
  const audio = useRef<HTMLAudioElement>(null);
  const beurt = useRef(0);
  const klokken = useRef<ReturnType<typeof setTimeout>[]>([]);
  const url = useRef<string | null>(null);

  const blad = boek.bladzijden[pagina];
  // Wie op een eigen manier vertelde, kan een eigen tekst hebben (of geen tekst: dan alleen het plaatje).
  const eigen = stem?.paginas[pagina]?.tekst;
  const tekst = eigen ?? blad.tekst;
  const stukjes = woorden(tekst);

  const stil = useCallback(() => {
    beurt.current++;
    klokken.current.forEach(clearTimeout); klokken.current = [];
    try { speechSynthesis.cancel(); } catch { /* geen spraak */ }
    const a = audio.current;
    if (a) { a.onended = null; a.onerror = null; a.pause(); }
    if (url.current?.startsWith("blob:")) URL.revokeObjectURL(url.current);
    url.current = null;
    setWoord(-1);
    setUit(false);
  }, []);

  const volgende = useCallback(() => {
    if (pagina + 1 < boek.bladzijden.length) setPagina(pagina + 1);
    else { stil(); onEinde(); }
  }, [pagina, boek, onEinde, stil]);

  // Bladzijde voorlezen (opnieuw) zodra de bladzijde wisselt of er op afspelen wordt gedrukt.
  useEffect(() => {
    stil();
    if (!speelt || zelf) return;
    const mijn = beurt.current;
    const klaar = () => {
      if (mijn !== beurt.current) return;
      setWoord(-1);
      setUit(true);
      klokken.current.push(setTimeout(() => { if (mijn === beurt.current) volgende(); }, PAUZE_MS));
    };
    // Kleine pauze zodat het kind eerst het nieuwe plaatje ziet.
    klokken.current.push(setTimeout(async () => {
      const opname = stem?.paginas[pagina];
      if (opname) {
        const u = await (urlVoor ? urlVoor(opname.bestand, opname) : opnameUrl(opname.bestand)).catch(() => null);
        if (mijn !== beurt.current) { if (u?.startsWith("blob:")) URL.revokeObjectURL(u); return; }
        const a = audio.current;
        if (u && a) {
          url.current = u;
          a.src = u;
          a.onended = klaar;
          a.onerror = () => {
            // Opname kan op dit toestel niet spelen (bijv. een formaat dat de browser niet kent): zeg het, en lees zelf voor.
            if (mijn !== beurt.current) return;
            a.onerror = null;
            setMelding(`De opname van ${stem?.naam ?? "deze stem"} kan op dit toestel niet worden afgespeeld. De voorleesstem leest nu voor.`);
            leesZelf();
          };
          a.play().catch((e: Error) => {
            if (mijn !== beurt.current) return;
            if (e?.name === "NotAllowedError") setSpeelt(false); // de browser wil eerst een tik: dan op ▶️ drukken
            else a.onerror?.(new Event("error"));
          });
          return;
        }
        setMelding(`De opname van ${stem?.naam ?? "deze stem"} kon niet worden opgehaald. Is er internet? De voorleesstem leest nu voor.`);
      }
      leesZelf();
    }, 600));
    // Voorleesstem van het toestel.
    function leesZelf() {
      const schatting = tekst.length * 85 + 2500;
      if (!("speechSynthesis" in window)) { klokken.current.push(setTimeout(klaar, schatting)); return; }
      const u = new SpeechSynthesisUtterance(tekst);
      u.lang = "nl-NL";
      const v = nlStem(); if (v) u.voice = v;
      u.rate = band === "3-5" ? 0.85 : 0.92;
      u.onboundary = (e) => {
        if (mijn !== beurt.current) return;
        const w = stukjes.filter((s) => s.i >= 0 && s.start <= e.charIndex).pop();
        if (w) setWoord(w.i);
      };
      u.onend = klaar;
      speechSynthesis.speak(u);
      // Sommige toestellen melden het einde niet: dan na een ruime schatting toch door.
      klokken.current.push(setTimeout(() => { try { if (!speechSynthesis.speaking) klaar(); } catch { klaar(); } }, schatting * 1.6));
    }
    return stil;
  }, [pagina, speelt, zelf, stem, ronde]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => stil, [stil]);

  const naar = (p: number) => { if (p >= 0 && p < boek.bladzijden.length) setPagina(p); };
  const opnieuw = () => { setZelf(false); setSpeelt(true); setRonde((r) => r + 1); };

  const lezer = band !== "3-5";
  return (
    <div className="lezer-wrap">
      <GameHeader onStop={() => { stil(); onStop(); }} step={pagina} total={boek.bladzijden.length}
        right={<span className="lezer-stem" title="Wie leest voor">{stem ? `${stem.avatar} ${stem.naam}` : "📱"}</span>} />
      <div className="lezer" key={pagina}>
        <div className="lezer-plaatje blad-om" onClick={() => !zelf && setSpeelt((s) => !s)}>
          <Plaatje p={blad.plaatje} />
        </div>
        {tekst && <p className={`lezer-tekst groep-${band}`}>
          {stukjes.map((s, j) => s.i < 0 ? s.d : (
            <span key={j} className={`lw ${s.i === woord ? "nu" : ""} ${zelf ? "tik" : ""}`}
              onClick={zelf ? () => speak(s.d.replace(/[^\p{L}\p{N}'-]/gu, ""), "nl") : undefined}>{s.d}</span>
          ))}
        </p>}
      </div>
      <audio ref={audio} preload="auto" />
      {melding && <p className="muted" role="status" style={{ textAlign: "center", margin: ".3rem 0 0" }}>{melding}</p>}
      <div className="lezer-knoppen">
        <button className="secondary" disabled={pagina === 0} onClick={() => naar(pagina - 1)} aria-label="Vorige bladzijde">◀</button>
        {!zelf && <button className="lezer-speel" onClick={() => setSpeelt((s) => !s)} aria-label={speelt ? "Pauze" : "Voorlezen"}>{speelt ? "⏸" : "▶️"}</button>}
        {!zelf && <button className="secondary" onClick={opnieuw} aria-label="Nog eens voorlezen">🔁</button>}
        <button className={uit ? "lezer-verder" : "secondary"} onClick={() => (pagina + 1 < boek.bladzijden.length ? naar(pagina + 1) : (stil(), onEinde()))} aria-label="Volgende bladzijde">▶</button>
      </div>
      {lezer && <p style={{ textAlign: "center" }}>
        <button className={`chip ${zelf ? "on" : ""}`} onClick={() => setZelf((z) => !z)}>
          {zelf ? "📖 Zelf lezen: aan (tik op een woord)" : "📖 Zelf lezen"}</button>
      </p>}
    </div>
  );
}
