import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { speak } from "../../../../lib/words";
import { GROEP, kleuter, leest, type SpelProps } from "./gemeen";
import { FiguurTekening } from "../../../../huisstijl/Figuurtje";
import { karakterNaam } from "../../../../huisstijl/karakters";
import { BORD } from "./bord";

// Takken en touwtjes: gooi de dobbelsteen en loop naar de top van de boom. Kom je onderaan een touwtje,
// dan klim je omhoog. Kom je bovenaan een tak, dan glij je naar beneden. Vanaf 6 jaar tik je zelf het vakje aan
// waar je uitkomt (tellen!); kleuters zien Mila vanzelf huppen en horen de getallen.
// Het kind speelt met Mila, Nesto speelt tegen. Na twee keer mis tikken licht het goede vakje op.

type Pad = { van: number; naar: number }; // vakjes, 0 = start
const MATEN = [[5, 4], [6, 5], [7, 6], [8, 7]] as const;

function maakBord(n: number, kol: number, touwtjes: number, takken: number): Pad[] {
  const bezet = new Set<number>([0, n - 1]); const uit: Pad[] = [];
  const vrij = (a: number, b: number) => a > 0 && b > 0 && a < n - 1 && b < n - 1 && !bezet.has(a) && !bezet.has(b) && Math.abs(a - b) >= 4;
  let pogingen = 0;
  while (uit.length < touwtjes + takken && pogingen++ < 500) {
    const omhoog = uit.length < touwtjes;
    const a = 1 + Math.floor(Math.random() * (n - 2)), b = 1 + Math.floor(Math.random() * (n - 2));
    const [van, naar] = omhoog ? [Math.min(a, b), Math.max(a, b)] : [Math.max(a, b), Math.min(a, b)];
    if (!vrij(van, naar) || Math.abs(van - naar) > kol * 2 + 2 || Math.abs(plek(van, kol).c - plek(naar, kol).c) > 2) continue;
    bezet.add(van); bezet.add(naar); uit.push({ van, naar });
  }
  return uit;
}
const plek = (i: number, k: number) => { const r = Math.floor(i / k), c = i % k; return { r, c: r % 2 ? k - 1 - c : c }; };

function Steen({ ogen }: { ogen: number }) {
  const p: Record<number, number[][]> = { 1: [[50, 50]], 2: [[30, 30], [70, 70]], 3: [[28, 28], [50, 50], [72, 72]],
    4: [[30, 30], [70, 30], [30, 70], [70, 70]], 5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]], 6: [[30, 26], [70, 26], [30, 50], [70, 50], [30, 74], [70, 74]] };
  return <svg viewBox="0 0 100 100" className="tt-steen" aria-label={String(ogen)}>
    <rect x="6" y="6" width="88" height="88" rx="20" fill="#fff" stroke="#163a5b" strokeWidth="5" />
    {(p[ogen] ?? []).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8" fill="#c8643b" />)}
  </svg>;
}

const gooiTekst = (w: number) => vertaaldMet(w === 1 ? "spel.takkentouwtjes.je-gooide-een" : "spel.takkentouwtjes.je-gooide", { n: w });

// Een karakter als pion: alleen het figuurtje, zonder lege rand eromheen.
function Pion({ wie }: { wie: "mila" | "nesto" }) {
  return <svg viewBox="30 22 145 170" className="tt-figuur" aria-hidden="true"><FiguurTekening naam={wie} /></svg>;
}

export default function TakkenEnTouwtjes({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const [kol, rij] = MATEN[g];
  const n = kol * rij;
  const ronde = useRonde(startLevel, (l) => ({ paden: maakBord(n, kol, [2, 3, 4, 5][g], Math.min([1, 2, 3, 4][g] + Math.floor(l / 2), [2, 3, 5, 6][g])) }), onRound);
  const [pos, setPos] = useState<[number, number]>([0, 0]);
  const [worp, setWorp] = useState<number | null>(null);
  const [wacht, setWacht] = useState<number | null>(null); // vakje waar het kind zelf op moet tikken
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<number | null>(null);
  const [mis, setMis] = useState(0); // hoe vaak het kind deze worp naast het vakje tikte
  const [nestoAan, setNestoAan] = useState(false);
  const [uitslag, setUitslag] = useState<"win" | "verlies" | null>(null);
  const timers = useRef<number[]>([]);
  const later = (f: () => void, ms: number) => { timers.current.push(window.setTimeout(f, ms)); };
  useEffect(() => { setPos([0, 0]); setWorp(null); setWacht(null); setBezig(false); setUitslag(null); setNestoAan(false); setMis(0); }, [ronde.id]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const paden = ronde.p.paden;
  // Loop stap voor stap, volg daarna een touwtje of tak, en geef de beurt door.
  function loop(wie: 0 | 1, van: number, stappen: number, klaarMet: (eind: number) => void) {
    let p = van;
    const stap = (k: number) => {
      if (k === stappen || p === n - 1) {
        const pad = paden.find((x) => x.van === p);
        if (pad) { later(() => { p = pad.naar; setPos((o) => (wie === 0 ? [p, o[1]] : [o[0], p])); later(() => klaarMet(p), 450); }, 350); }
        else klaarMet(p);
        return;
      }
      p += 1; setPos((o) => (wie === 0 ? [p, o[1]] : [o[0], p]));
      if (wie === 0 && kleuter(band)) speak(String(k + 1), lang);
      later(() => stap(k + 1), kleuter(band) ? 520 : 260);
    };
    stap(0);
  }
  function vogel() {
    setNestoAan(true);
    later(() => {
      const w = 1 + Math.floor(Math.random() * 6); setWorp(w);
      later(() => loop(1, pos[1], w, (eind) => {
        if (eind === n - 1) { setUitslag("verlies"); ronde.klaar("same"); }
        setBezig(false); setWorp(null); setNestoAan(false);
      }), 500);
    }, 400);
  }
  function gooi() {
    if (bezig || uitslag || wacht !== null) return;
    ronde.begin();
    const w = 1 + Math.floor(Math.random() * 6); setWorp(w);
    if (kleuter(band)) { setBezig(true); later(() => loop(0, pos[0], w, naZet), 500); }
    else {
      setWacht(Math.min(pos[0] + w, n - 1)); setMis(0);
      if (leest(band)) speak(tx(lang, gooiTekst(w)), lang);
    }
  }
  function naZet(eind: number) {
    if (eind === n - 1) { setUitslag("win"); ronde.klaar("up"); setBezig(false); return; }
    setBezig(true); vogel();
  }
  function tik(i: number) {
    if (wacht === null) return;
    if (i !== wacht) { setFout(i); setMis((m) => m + 1); later(() => setFout(null), 600); return; }
    const w = wacht - pos[0]; setWacht(null); setBezig(true);
    loop(0, pos[0], w, naZet);
  }

  const vakken = Array.from({ length: n }, (_, i) => i);
  const midden = (i: number) => { const { r, c } = plek(i, kol); return { x: c + 0.5, y: rij - r - 0.5 }; };
  return (
    <Kader lang={lang} id="takkentouwtjes" titel={tx(lang, vertaald("spel.takkentouwtjes.takken-en-touwtjes"))} lvl={ronde.lvl}
      uitleg={tx(lang, vertaald(kleuter(band) ? "spel.takkentouwtjes.uitleg-kleuter" : "spel.takkentouwtjes.uitleg"))}
      voorlezen={leest(band)} klaar={uitslag !== null} result={ronde.result} onNieuw={ronde.nieuw}
      klaarTitel={tx(lang, uitslag === "win" ? BORD.gewonnen : BORD.verloren)} rustig={uitslag === "verlies"}>
      <div className="tt-balk">
        {nestoAan ? (
          <div className="tt-melding nesto" aria-live="polite">
            <span className="tt-wie"><Pion wie="nesto" /></span>
            {worp ? <Steen ogen={worp} /> : null}
            <span>{tx(lang, vertaald("spel.takkentouwtjes.nesto-is-aan-de-beurt"))}</span>
          </div>
        ) : wacht !== null ? (
          <div className="tt-melding" aria-live="polite">
            <Steen ogen={worp ?? 1} />
            <span>{tx(lang, gooiTekst(worp ?? 1))}</span>
          </div>
        ) : bezig || uitslag ? (
          <div className="tt-melding">
            <span className="tt-wie"><Pion wie="mila" /></span>
            {worp ? <Steen ogen={worp} /> : null}
          </div>
        ) : (
          <button className="tt-gooi" onClick={gooi}>
            <Steen ogen={6} />
            <span>{tx(lang, vertaald("spel.takkentouwtjes.gooi"))}</span>
          </button>
        )}
      </div>
      <div className="tt-spelers" aria-hidden="true">
        <span className={!nestoAan ? "aan" : ""}><Pion wie="mila" /> {tx(lang, BORD.jij)}</span>
        <span className={nestoAan ? "aan" : ""}><Pion wie="nesto" /> {karakterNaam("nesto", lang)}</span>
      </div>
      <div className="ks-bord tt-bord" style={{ gridTemplateColumns: `repeat(${kol}, 1fr)` }}>
        {vakken.map((k) => {
          const r = rij - 1 - Math.floor(k / kol), c = k % kol;
          const i = (r % 2 ? r * kol + (kol - 1 - c) : r * kol + c);
          return <button key={i} className={`tt-vak ${i === n - 1 ? "top" : ""} ${fout === i ? "fout" : ""} ${(r + c) % 2 ? "b" : ""} ${wacht !== null && pos[0] === i ? "start" : ""} ${wacht === i && mis >= 2 ? "tip" : ""}`} onClick={() => tik(i)}>
            <small>{i + 1}</small>
            {pos[0] === i && <span className={`tt-pion jij ${pos[1] === i ? "samen" : ""}`}><Pion wie="mila" /></span>}
            {pos[1] === i && <span className={`tt-pion vogel ${pos[0] === i ? "samen" : ""}`}><Pion wie="nesto" /></span>}
          </button>;
        })}
        <svg className="tt-paden" viewBox={`0 0 ${kol} ${rij}`} preserveAspectRatio="none" aria-hidden="true">
          {paden.map((p, k) => {
            const a = midden(p.van), b = midden(p.naar), omhoog = p.naar > p.van;
            return omhoog
              ? <path key={k} d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2 + 0.3} ${(a.y + b.y) / 2} ${b.x} ${b.y}`} stroke="#d9a441" strokeWidth=".09" strokeDasharray=".12 .08" fill="none" strokeLinecap="round" />
              : <g key={k}><path d={`M${a.x} ${a.y}L${b.x} ${b.y}`} stroke="#8a5a3c" strokeWidth=".14" strokeLinecap="round" />
                <circle cx={a.x} cy={a.y} r=".16" fill="#3aa66a" /></g>;
          })}
        </svg>
      </div>
    </Kader>
  );
}
