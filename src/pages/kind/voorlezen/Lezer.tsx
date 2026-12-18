import { useCallback, useEffect, useRef, useState } from "react";
import { speak } from "../../../lib/words";
import { opnameUrl, type Opname, type Stem } from "../../../lib/voorlezen";
import type { AgeBand } from "../../../lib/ageBands";
import { hoofdstukVan, type Boekje } from "./boekjes";
import Plaatje from "./Plaatje";
import { huidigeLeesTaal, pakket, ui, uiv } from "../../../lib/taalpakket";
import { haalVooraf, opnamesVoor } from "../../../lib/stem";

// Het voorleesboekje zelf, als een rustige "luisterspeler": bovenaan wie er voorleest, dan een groot plaatje,
// een balk die laat zien hoe ver het verhaal is, de knoppen (15 seconden terug, pauze, volgende) en de tekst
// die meeloopt: de vorige bladzijde vaag erboven, de bladzijde van nu in een kaart, de volgende vaag eronder.
// De stem is een opname van papa, mama, opa of oma (per bladzijde) of, als die er niet is, de voorleesstem
// (de menselijke stem van ElevenLabs, zie src/lib/stem.ts; zonder internet of bij een fout de stem van het toestel). Is de stem klaar, dan licht 'volgende' op en slaat de bladzijde vanzelf om.
// "Zelf lezen" (vanaf 6 jaar): niets gaat vanzelf, tik op een woord om het te horen.
// Boekstijl (8 tot 12 jaar): een rustig, kleiner plaatje bovenaan, de tekst in een boekletter, lettergrootte instelbaar,
// hoofdstukken in beeld en "Stoppen na dit hoofdstuk" (handig voor het slapengaan). De bladwijzer bewaart Voorlezen.tsx.

const PAUZE_MS = 2500;
const LETTER = "nm.voorlezen.lettergrootte";
const LETTERS = [0.85, 1, 1.15, 1.3, 1.5];

interface Stukje { d: string; start: number; i: number; zin: number }

// Tekst in woorden (met de spaties ertussen), en per woord in welke zin het staat.
function woorden(tekst: string): Stukje[] {
  const delen = tekst.split(/(\s+)/);
  let pos = 0, n = 0, zin = 0;
  return delen.map((d) => {
    const s = { d, start: pos, i: /\S/.test(d) ? n++ : -1, zin };
    pos += d.length;
    if (/[.!?…]["”'»)]*$/.test(d)) zin++;
    return s;
  });
}

function nlStem(): SpeechSynthesisVoice | undefined {
  try { return speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith("nl")); } catch { return undefined; }
}

const Icoon = {
  terug: <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 9a15 15 0 1 1-14.2 10.3" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" /><path d="M9 8v11h11" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" /><text x="24.5" y="30" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="currentColor" fontFamily="system-ui, sans-serif">15</text></svg>,
  pauze: <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="13" y="10" width="8" height="28" rx="2.5" fill="currentColor" /><rect x="27" y="10" width="8" height="28" rx="2.5" fill="currentColor" /></svg>,
  speel: <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 9.5v29a2 2 0 0 0 3 1.7l23-14.5a2 2 0 0 0 0-3.4L19 7.8a2 2 0 0 0-3 1.7z" fill="currentColor" /></svg>,
  volgende: <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 10v28l21-14z" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinejoin="round" /><path d="M37 10v28" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" /></svg>,
  sluit: <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 14l20 20M34 14L14 34" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg>,
};

export default function Lezer({ boek, stem, band, onStop, onEinde, urlVoor, start = 0, onPagina }: {
  boek: Boekje; stem: Stem | null; band: AgeBand; onStop: () => void; onEinde: () => void;
  urlVoor?: (bestand: string, o: Opname) => Promise<string | null>;
  start?: number; onPagina?: (p: number) => void;
}) {
  const [pagina, setPagina] = useState(start);
  const boekStijl = band === "8-9" || band === "10-12";
  const [letter, setLetter] = useState(() => {
    const n = Number(localStorage.getItem(LETTER));
    return LETTERS.includes(n) ? n : 1;
  });
  const [stopNa, setStopNa] = useState(false);
  const wacht = useRef(false);
  const stopNaRef = useRef(false); // de klok die vanzelf omslaat, ziet zo ook een keuze van halverwege de bladzijde
  stopNaRef.current = stopNa;  // einde van een hoofdstuk bereikt met "Stoppen na dit hoofdstuk": niet vanzelf verder
  const [speelt, setSpeelt] = useState(true);
  const [zelf, setZelf] = useState(false);
  const [woord, setWoord] = useState(-1);
  const [deel, setDeel] = useState(0);        // hoe ver de stem op deze bladzijde is (0 tot 1)
  const [ronde, setRonde] = useState(0);
  const [uit, setUit] = useState(false);
  const [melding, setMelding] = useState("");
  const audio = useRef<HTMLAudioElement>(null);
  const beurt = useRef(0);
  const bron = useRef<"audio" | "tts" | null>(null);
  const klokken = useRef<ReturnType<typeof setTimeout>[]>([]);
  const url = useRef<string | null>(null);
  const blobs = useRef<string[]>([]);
  const taal = huidigeLeesTaal();
  const kaart = useRef<HTMLDivElement>(null);

  const totaal = boek.bladzijden.length;
  // Wie op een eigen manier vertelde, kan een eigen tekst hebben (of geen tekst: dan alleen het plaatje).
  const tekstVan = (p: number) => (p < 0 || p >= totaal ? "" : stem?.paginas[p]?.tekst ?? boek.bladzijden[p].tekst);
  const blad = boek.bladzijden[pagina];
  const tekst = tekstVan(pagina);
  const stukjes = woorden(tekst);

  const stil = useCallback(() => {
    beurt.current++;
    bron.current = null;
    klokken.current.forEach(clearTimeout); klokken.current = [];
    try { speechSynthesis.cancel(); } catch { /* geen spraak */ }
    const a = audio.current;
    if (a) { a.onended = null; a.onerror = null; a.ontimeupdate = null; a.pause(); }
    if (url.current?.startsWith("blob:")) URL.revokeObjectURL(url.current);
    url.current = null;
    blobs.current.forEach((b) => URL.revokeObjectURL(b)); blobs.current = [];
    setWoord(-1);
    setUit(false);
  }, []);

  const hoofdstuk = hoofdstukVan(boek, pagina);
  const nieuwHoofdstuk = (p: number) => !!boek.hoofdstukken?.some((h) => h.vanaf === p && p > 0);

  const volgende = useCallback(() => {
    if (pagina + 1 < totaal) {
      // Klaar met een hoofdstuk en het kind wil stoppen: naar het begin van het volgende hoofdstuk, maar niet voorlezen.
      if (stopNaRef.current && nieuwHoofdstuk(pagina + 1)) {
        wacht.current = true;
        setSpeelt(false);
        setMelding(uiv("ui.kind.voorlezen.boekenkast.einde_hoofdstuk", { n: hoofdstuk + 1 }));
        setStopNa(false);
      }
      setPagina(pagina + 1);
    }
    else { stil(); onEinde(); }
  }, [pagina, totaal, onEinde, stil, hoofdstuk]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { onPagina?.(pagina); }, [pagina]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bladzijde voorlezen (opnieuw) zodra de bladzijde wisselt of er opnieuw wordt begonnen.
  useEffect(() => {
    stil();
    setDeel(0);
    if (zelf || wacht.current) return;
    setSpeelt(true);
    const mijn = beurt.current;
    const klaar = () => {
      if (mijn !== beurt.current) return;
      setWoord(-1); setDeel(1); setUit(true);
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
          bron.current = "audio";
          a.src = u;
          a.onended = klaar;
          a.ontimeupdate = () => {
            // Opnames uit de browser weten hun lengte soms niet: dan de lengte die bij het inspreken is bewaard.
            const duur = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : (opname.duur_ms ?? 0) / 1000;
            if (duur > 0) setDeel(Math.min(1, a.currentTime / duur));
          };
          a.onerror = () => {
            // Opname kan op dit toestel niet spelen (bijv. een formaat dat de browser niet kent): zeg het, en lees zelf voor.
            if (mijn !== beurt.current) return;
            a.onerror = null; a.ontimeupdate = null;
            setMelding(uiv("ui.kind.voorlezen.lezer.de_opname_van_a_kan", { a: stem?.naam ?? ui("ui.kind.voorlezen.lezer.deze_stem") }));
            leesZelf();
          };
          a.play().catch((e: Error) => {
            if (mijn !== beurt.current) return;
            if (e?.name === "NotAllowedError") setSpeelt(false); // de browser wil eerst een tik: dan op de grote knop drukken
            else a.onerror?.(new Event("error"));
          });
          return;
        }
        setMelding(uiv("ui.kind.voorlezen.lezer.de_opname_van_a_kon", { a: stem?.naam ?? ui("ui.kind.voorlezen.lezer.deze_stem") }));
      }
      leesMenselijk();
    }, 600));

    // De voorleesstem: opnames met een menselijke stem, stuk voor stuk achter elkaar. Lukt dat niet, dan het toestel.
    async function leesMenselijk() {
      const delen = tekst ? await opnamesVoor(tekst, taal).catch(() => null) : null;
      const a = audio.current;
      if (mijn !== beurt.current || !delen || !a) {
        delen?.forEach((d) => URL.revokeObjectURL(d.url));
        if (mijn === beurt.current) leesZelf();
        return;
      }
      blobs.current = delen.map((d) => d.url);
      const lengte = delen.reduce((n, d) => n + d.tekst.length, 0) || 1;
      bron.current = "audio";
      const speelDeel = (i: number, voor: number) => {
        if (mijn !== beurt.current) return;
        if (i >= delen.length) { klaar(); return; }
        a.src = delen[i].url;
        a.ontimeupdate = () => {
          if (Number.isFinite(a.duration) && a.duration > 0) setDeel(Math.min(1, (voor + (a.currentTime / a.duration) * delen[i].tekst.length) / lengte));
        };
        a.onended = () => speelDeel(i + 1, voor + delen[i].tekst.length);
        a.onerror = () => { if (mijn !== beurt.current) return; a.onerror = null; a.ontimeupdate = null; bron.current = null; leesZelf(); };
        a.play().catch((e: Error) => {
          if (mijn !== beurt.current) return;
          if (e?.name === "NotAllowedError") setSpeelt(false);
          else a.onerror?.(new Event("error"));
        });
      };
      speelDeel(0, 0);
      // De volgende bladzijde alvast ophalen, zodat die meteen klinkt.
      const straks = tekstVan(pagina + 1);
      if (straks) haalVooraf([straks], taal).catch(() => {});
    }
    // Voorleesstem van het toestel.
    function leesZelf() {
      bron.current = "tts";
      const schatting = tekst.length * 85 + 2500;
      if (!tekst || !("speechSynthesis" in window)) { klokken.current.push(setTimeout(klaar, tekst ? schatting : 4000)); return; }
      const u = new SpeechSynthesisUtterance(tekst);
      u.lang = pakket(taal)?.stem ?? taal;
      const v = taal === "nl" ? nlStem() : speechSynthesis.getVoices().find((x) => x.lang?.toLowerCase().startsWith(taal));
      if (v) u.voice = v;
      u.rate = band === "3-5" ? 0.85 : 0.92;
      u.onboundary = (e) => {
        if (mijn !== beurt.current) return;
        const w = stukjes.filter((s) => s.i >= 0 && s.start <= e.charIndex).pop();
        if (w) setWoord(w.i);
        setDeel(e.charIndex / tekst.length);
      };
      u.onend = klaar;
      speechSynthesis.speak(u);
      // Sommige toestellen melden het einde niet: dan na een ruime schatting toch door.
      klokken.current.push(setTimeout(() => {
        try { if (!speechSynthesis.speaking && !speechSynthesis.paused) klaar(); } catch { klaar(); }
      }, schatting * 1.6));
    }
    return stil;
  }, [pagina, zelf, stem, ronde]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => stil, [stil]);

  // De kaart met de tekst van nu in beeld houden (op de telefoon staat de tekst onder het plaatje).
  useEffect(() => { kaart.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); }, [pagina]);

  const naar = (p: number) => {
    if (wacht.current) { wacht.current = false; setMelding(""); }
    if (p >= totaal) { stil(); onEinde(); return; }
    if (p < 0) p = 0;
    if (p === pagina) setRonde((r) => r + 1); else setPagina(p);
  };

  function pauzeer() {
    setSpeelt(false);
    klokken.current.forEach(clearTimeout); klokken.current = [];
    if (bron.current === "audio") audio.current?.pause();
    else if (bron.current === "tts") { try { speechSynthesis.pause(); } catch { /* geen spraak */ } }
  }

  function hervat() {
    if (wacht.current) { wacht.current = false; setMelding(""); setSpeelt(true); setRonde((r) => r + 1); return; }
    setSpeelt(true);
    if (uit) { volgende(); return; }
    const a = audio.current;
    if (bron.current === "audio" && a?.src && !a.ended) {
      a.play().catch(() => setRonde((r) => r + 1));
    } else if (bron.current === "tts" && speechSynthesis.paused) {
      speechSynthesis.resume();
      // Niet elk toestel kan verder waar het was: dan de bladzijde opnieuw.
      const mijn = beurt.current;
      setTimeout(() => { if (mijn === beurt.current && !speechSynthesis.speaking) setRonde((r) => r + 1); }, 500);
    } else setRonde((r) => r + 1);
  }

  // 15 seconden terug. Aan het begin van een bladzijde: naar het begin van de vorige.
  function terug() {
    const a = audio.current;
    if (bron.current === "audio" && a && a.currentTime > 3) {
      a.currentTime = Math.max(0, a.currentTime - 15);
      if (!speelt || a.paused) { setSpeelt(true); a.play().catch(() => undefined); }
      return;
    }
    if (bron.current === "tts" && deel > 0.15) { naar(pagina); return; }
    naar(pagina - 1);
  }

  const voortgang = Math.min(1, (pagina + (zelf ? 0 : deel)) / totaal);
  const zinNu = bron.current === "audio" && !uit && deel > 0
    ? (stukjes.filter((s) => s.start <= deel * tekst.length).pop()?.zin ?? -1) : -1;
  const lezer = band !== "3-5";
  const vorigeTekst = tekstVan(pagina - 1), volgendeTekst = tekstVan(pagina + 1);
  const hfst = hoofdstuk >= 0 ? boek.hoofdstukken![hoofdstuk] : null;
  const zetLetter = (stap: number) => {
    const n = LETTERS[Math.max(0, Math.min(LETTERS.length - 1, LETTERS.indexOf(letter) + stap))];
    setLetter(n);
    try { localStorage.setItem(LETTER, String(n)); } catch { /* vol */ }
  };

  return (
    <div className={`luister ${boekStijl ? "boek" : ""} ${hfst ? "met-hoofdstukken" : ""}`} style={boekStijl ? { "--lg": letter } as React.CSSProperties : undefined}>
      <div className="luister-kop">
        <button className="luister-sluit" onClick={() => { stil(); onStop(); }} aria-label={ui("ui.kind.voorlezen.lezer.stoppen")} title={ui("ui.kind.voorlezen.lezer.stoppen")}>{Icoon.sluit}</button>
        <div className="luister-titel">
          <strong>{boek.titel}</strong>
          {hfst && <span className="luister-hfst">{uiv("ui.kind.voorlezen.boekenkast.hoofdstuk_n_titel", { n: hoofdstuk + 1, titel: hfst.titel })}</span>}
          <span>{stem ? <>{uiv("ui.kind.voorlezen.lezer.voorgelezen_door_naam_avatar", { naam: stem.naam, avatar: stem.avatar })}</> : ui("ui.kind.voorlezen.lezer.voorgelezen_door_de_voorleesstem")}</span>
        </div>
      </div>

      <div className="luister-midden">
        <div className="luister-links">
          <div className="luister-plaat blad-om" key={pagina} onClick={() => !zelf && (speelt ? pauzeer() : hervat())}>
            <Plaatje p={blad.plaatje} bijsnijden={boekStijl} />
          </div>

          <div className="luister-balk">
            <input type="range" min={0} max={1000} value={Math.round(voortgang * 1000)}
              style={{ "--vol": `${voortgang * 100}%` } as React.CSSProperties}
              aria-label={uiv("ui.kind.voorlezen.lezer.bladzijde_a_van_totaal", { a: pagina + 1, totaal })}
              onChange={(e) => naar(Math.min(totaal - 1, Math.floor((Number(e.target.value) / 1000) * totaal)))} />
            <span className="luister-blz">{pagina + 1} / {totaal}</span>
          </div>

          <div className="luister-knoppen">
            <button className="luister-klein" onClick={terug} disabled={zelf ? pagina === 0 : false}
              aria-label={zelf ? ui("ui.kind.voorlezen.lezer.vorige_bladzijde") : ui("ui.kind.voorlezen.lezer.15_seconden_terug")}>{Icoon.terug}</button>
            {!zelf && <button className="luister-groot" onClick={() => (speelt ? pauzeer() : hervat())}
              aria-label={speelt ? ui("ui.kind.voorlezen.lezer.pauze") : ui("ui.kind.voorlezen.lezer.voorlezen")}>{speelt ? Icoon.pauze : Icoon.speel}</button>}
            <button className={`luister-klein ${uit ? "luister-verder" : ""}`} onClick={() => naar(pagina + 1)}
              aria-label={ui("ui.kind.voorlezen.lezer.volgende_bladzijde")}>{Icoon.volgende}</button>
          </div>
          {melding && <p className="luister-melding" role="status">{melding}</p>}
        </div>

        <div className={`luister-tekst groep-${band}`}>
          {vorigeTekst && <p className="luister-ander" onClick={() => naar(pagina - 1)}>{vorigeTekst}</p>}
          {hfst && hfst.vanaf === pagina && <h2 className="luister-hfst-kop">
            <span>{uiv("ui.kind.voorlezen.boekenkast.hoofdstuk_n", { n: hoofdstuk + 1 })}</span>{hfst.titel}</h2>}
          {tekst
            ? <div className="luister-kaart" ref={kaart}>
              {stukjes.map((s, j) => s.i < 0 ? s.d : (
                <span key={j} className={`lw ${s.i === woord ? "nu" : ""} ${s.zin === zinNu ? "zin-nu" : ""} ${zelf ? "tik" : ""}`}
                  onClick={zelf ? () => speak(s.d.replace(/[^\p{L}\p{N}'-]/gu, ""), taal) : undefined}>{s.d}</span>
              ))}
            </div>
            : <div className="luister-kaart luister-vrij" ref={kaart}>{stem ? uiv("ui.kind.voorlezen.lezer.naam_vertelt_eigen_manier", { naam: stem.naam }) : ""}</div>}
          {volgendeTekst && <p className="luister-ander" onClick={() => naar(pagina + 1)}>{volgendeTekst}</p>}
          {lezer && <p className="luister-chips">
            <button className={`luister-chip ${zelf ? "on" : ""}`} onClick={() => setZelf((z) => !z)}>
              {zelf ? ui("ui.kind.voorlezen.lezer.zelf_lezen_aan_tik_op") : ui("ui.kind.voorlezen.lezer.zelf_lezen")}</button>
            {boek.hoofdstukken && !zelf && hoofdstuk + 1 < boek.hoofdstukken.length &&
              <button className={`luister-chip ${stopNa ? "on" : ""}`} onClick={() => setStopNa((x) => !x)} aria-pressed={stopNa}>
                {ui("ui.kind.voorlezen.boekenkast.stop_na_hoofdstuk")}</button>}
            {boekStijl && <span className="luister-letters" role="group" aria-label={ui("ui.kind.voorlezen.boekenkast.lettergrootte")}>
              <button className="luister-chip" onClick={() => zetLetter(-1)} disabled={letter === LETTERS[0]}
                aria-label={ui("ui.kind.voorlezen.boekenkast.kleinere_letters")}><small>A</small></button>
              <button className="luister-chip" onClick={() => zetLetter(1)} disabled={letter === LETTERS[LETTERS.length - 1]}
                aria-label={ui("ui.kind.voorlezen.boekenkast.grotere_letters")}>A</button>
            </span>}
          </p>}
        </div>
      </div>
      <audio ref={audio} preload="auto" />
    </div>
  );
}
