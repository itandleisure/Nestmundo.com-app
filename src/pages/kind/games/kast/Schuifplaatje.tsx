import { useEffect, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import Nesto from "../../../../huisstijl/Nesto";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Schuifplaatje: een plaatje in stukjes met één leeg vakje. Schuif de stukjes terug tot het plaatje klopt.
// Gehusseld door echte schuifjes vanaf het goede plaatje, dus hij is altijd op te lossen.

function cfg(band: string, l: number) {
  const g = GROEP[band as keyof typeof GROEP] ?? 1;
  const n = g <= 1 ? 3 : g === 2 ? 4 : l <= 3 ? 4 : 5;
  const stappen = [[4, 6, 9, 12, 16], [10, 16, 24, 32, 44], [30, 45, 60, 80, 100], [60, 90, 120, 120, 160]][g][l - 1];
  return { n, stappen, nummers: g >= 2, plaatje: l % 3 };
}
function husselen(n: number, stappen: number): number[] {
  const b = Array.from({ length: n * n }, (_, i) => (i + 1) % (n * n)); // 0 = leeg, rechtsonder
  let leeg = n * n - 1, vorig = -1;
  for (let s = 0; s < stappen; s++) {
    const r = Math.floor(leeg / n), k = leeg % n;
    const opties = [[r - 1, k], [r + 1, k], [r, k - 1], [r, k + 1]].filter(([a, b2]) => a >= 0 && a < n && b2 >= 0 && b2 < n).map(([a, b2]) => a * n + b2).filter((i) => i !== vorig);
    const kies = opties[Math.floor(Math.random() * opties.length)];
    [b[leeg], b[kies]] = [b[kies], b[leeg]]; vorig = leeg; leeg = kies;
  }
  return b;
}

// Drie eigen plaatjes, met code getekend (viewBox 300x300).
function Plaatje({ soort }: { soort: number }) {
  if (soort === 1) return <g>
    <rect width="300" height="300" fill="#a9d0f0" /><circle cx="230" cy="70" r="34" fill="#efc56b" />
    <path d="M0 200q75-30 150 0t150 0v100H0z" fill="#3d8fd1" /><path d="M0 230q75-25 150 0t150 0v70H0z" fill="#1f4e79" />
    <path d="M70 196l40-80 40 80z" fill="#fff" /><path d="M110 116v84" stroke="#163a5b" strokeWidth="5" /><path d="M60 200h110l-14 20H74z" fill="#c8643b" />
    <path d="M30 60q20-14 40 0M200 140q14-10 28 0" stroke="#163a5b" strokeWidth="4" fill="none" strokeLinecap="round" />
  </g>;
  if (soort === 2) return <g>
    <rect width="300" height="300" fill="#163a5b" />
    {[[40, 40], [250, 60], [150, 30], [60, 150], [270, 170], [200, 110]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="#fff" />)}
    <circle cx="90" cy="90" r="40" fill="#f3e2b0" /><circle cx="108" cy="78" r="36" fill="#163a5b" />
    <path d="M150 70l34 70h-68z" fill="#c8643b" /><rect x="132" y="140" width="36" height="70" rx="6" fill="#efc56b" />
    <path d="M140 210l-16 30M160 210l16 30" stroke="#eba07a" strokeWidth="8" strokeLinecap="round" />
    <rect y="250" width="300" height="50" fill="#2b6b55" />
  </g>;
  return <g>
    <rect width="300" height="300" fill="#cfe6f9" /><circle cx="240" cy="60" r="30" fill="#efc56b" />
    <path d="M0 210C80 160 160 170 300 200V300H0z" fill="#5cbd86" /><path d="M0 240C100 220 200 236 300 228V300H0z" fill="#3aa66a" />
    <rect x="190" y="150" width="70" height="60" fill="#f7f3ee" /><path d="M182 154l43-38 43 38z" fill="#c8643b" /><rect x="214" y="176" width="20" height="34" fill="#3d8fd1" />
    <svg x="30" y="110" width="140" height="140" viewBox="0 0 120 120"><Nesto size={120} stemming="rustig" /></svg>
  </g>;
}

export default function Schuifplaatje({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const ronde = useRonde(startLevel, (l) => cfg(band, l), onRound);
  const c = ronde.p;
  const [b, setB] = useState<number[]>(() => husselen(c.n, c.stappen));
  const [zetten, setZetten] = useState(0);
  const [af, setAf] = useState(false);
  useEffect(() => { setB(husselen(c.n, c.stappen)); setZetten(0); setAf(false); }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function schuif(i: number) {
    if (af) return;
    const leeg = b.indexOf(0);
    const [r, k, lr, lk] = [Math.floor(i / c.n), i % c.n, Math.floor(leeg / c.n), leeg % c.n];
    if (r !== lr && k !== lk) return;
    ronde.begin();
    const n = [...b]; // hele rij of kolom schuift mee
    const stap = r === lr ? (k < lk ? -1 : 1) : (r < lr ? -c.n : c.n);
    for (let j = leeg; j !== i; j += stap) n[j] = n[j + stap];
    n[i] = 0;
    setB(n); setZetten((z) => z + 1);
    if (n.every((v, j) => v === (j + 1) % (c.n * c.n))) { setAf(true); ronde.klaar(zetten + 1 <= c.stappen * 1.5 ? "up" : zetten + 1 > c.stappen * 4 ? "down" : "same"); }
  }
  const z = 300 / c.n;
  return (
    <Kader lang={lang} id="schuifplaatje" titel={tx(lang, { nl: "Schuifplaatje", en: "Slide picture", es: "Imagen deslizante" })} lvl={ronde.lvl}
      uitleg={tx(lang, { nl: "Tik op een stukje naast het lege vakje om het te schuiven. Maak het plaatje weer heel!", en: "Tap a piece next to the empty spot to slide it. Fix the picture!", es: "Toca una pieza junto al hueco para moverla. ¡Arregla la imagen!" })}
      voorlezen={leest(band)} klaar={af} result={ronde.result} onNieuw={ronde.nieuw}
      klaarTitel={tx(lang, { nl: `Het plaatje is heel! In ${zetten} schuifjes.`, en: `The picture is whole! ${zetten} moves.`, es: `¡Imagen completa! En ${zetten} movimientos.` })}>
      <div className="sch-rij">
        <div className="ks-bord sch-bord" style={{ gridTemplateColumns: `repeat(${c.n}, 1fr)` }}>
          {b.map((v, i) => v === 0 && !af ? <span key={i} className="sch-leeg" /> : (
            <button key={i} className="sch-stuk" onClick={() => schuif(i)} aria-label={`stukje ${v || c.n * c.n}`}>
              <svg viewBox={`${((v || c.n * c.n) - 1) % c.n * z} ${Math.floor(((v || c.n * c.n) - 1) / c.n) * z} ${z} ${z}`} preserveAspectRatio="none"><Plaatje soort={c.plaatje} /></svg>
              {c.nummers && !af && <small>{v}</small>}
            </button>
          ))}
        </div>
        <div className="sch-voorbeeld" aria-label="Voorbeeld"><svg viewBox="0 0 300 300"><Plaatje soort={c.plaatje} /></svg></div>
      </div>
    </Kader>
  );
}
