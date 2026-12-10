import { useEffect, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Schelpenstrand: graaf in het zand naar schelpjes, maar maak geen krab wakker. Een getal vertelt hoeveel
// krabben er om dat vakje heen slapen. Met de vlag-knop zet je een vlaggetje waar je een krab denkt.
// Je eerste schepje is altijd veilig.

interface Cfg { b: number; h: number; krabben: number }
function cfg(band: string, l: number): Cfg {
  const g = GROEP[band as keyof typeof GROEP] ?? 1;
  const b = [5, 6, 8, 9][g] + Math.floor((l - 1) / 2);
  return { b, h: b, krabben: Math.round(b * b * ([0.1, 0.12, 0.14, 0.16][g] + l * 0.008)) };
}
const buren = (i: number, c: Cfg) => {
  const r = Math.floor(i / c.b), k = i % c.b, uit: number[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dk = -1; dk <= 1; dk++) {
    if (!dr && !dk) continue;
    const rr = r + dr, kk = k + dk;
    if (rr >= 0 && rr < c.h && kk >= 0 && kk < c.b) uit.push(rr * c.b + kk);
  }
  return uit;
};

export function Krab() {
  return <svg className="sp-krab" viewBox="0 0 100 100" aria-hidden="true">
    <path d="M22 40c-10-4-14-16-6-22M78 40c10-4 14-16 6-22" stroke="#c8643b" strokeWidth="8" strokeLinecap="round" fill="none" />
    <path d="M12 16l10 4-4 8M88 16l-10 4 4 8" fill="#c8643b" />
    <ellipse cx="50" cy="60" rx="32" ry="22" fill="#c8643b" />
    <path d="M22 70l-12 8M24 78l-8 10M78 70l12 8M76 78l8 10" stroke="#a54f2c" strokeWidth="6" strokeLinecap="round" />
    <circle cx="40" cy="40" r="7" fill="#fff" /><circle cx="60" cy="40" r="7" fill="#fff" />
    <circle cx="41" cy="41" r="3.5" fill="#163a5b" /><circle cx="61" cy="41" r="3.5" fill="#163a5b" />
    <path d="M42 66q8 6 16 0" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
  </svg>;
}
function Vlag() {
  return <svg className="sp-vlag" viewBox="0 0 100 100" aria-hidden="true">
    <path d="M34 86V14" stroke="#163a5b" strokeWidth="7" strokeLinecap="round" />
    <path d="M38 16h40l-10 14 10 14H38z" fill="#3d8fd1" />
    <ellipse cx="34" cy="88" rx="16" ry="5" fill="#d9c7a3" />
  </svg>;
}

export default function Schelpenstrand({ lang = "nl", band = "6-7", startLevel = 1, onRound }: SpelProps) {
  const ronde = useRonde(startLevel, (l) => cfg(band, l), onRound);
  const c = ronde.p;
  const [krab, setKrab] = useState<Set<number> | null>(null); // pas na de eerste tik
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [vlag, setVlag] = useState<Set<number>>(new Set());
  const [vlagModus, setVlagModus] = useState(false);
  const [boem, setBoem] = useState<number | null>(null);
  useEffect(() => { setKrab(null); setOpen(new Set()); setVlag(new Set()); setBoem(null); setVlagModus(false); }, [ronde.id]);
  const n = c.b * c.h;
  const telling = (i: number, k: Set<number>) => buren(i, c).filter((j) => k.has(j)).length;
  const gewonnen = krab !== null && open.size === n - c.krabben && boem === null;

  function graaf(i: number) {
    if (boem !== null || gewonnen || open.has(i)) return;
    if (vlagModus) { const v = new Set(vlag); if (v.has(i)) v.delete(i); else v.add(i); setVlag(v); return; }
    if (vlag.has(i)) return;
    ronde.begin();
    let k = krab;
    if (!k) { // eerste tik: krabben ergens anders neerleggen, niet om dit vakje heen
      const vrij = new Set([i, ...buren(i, c)]);
      const plekken = Array.from({ length: n }, (_, j) => j).filter((j) => !vrij.has(j)).sort(() => Math.random() - 0.5);
      k = new Set(plekken.slice(0, c.krabben)); setKrab(k);
    }
    if (k.has(i)) { setBoem(i); ronde.klaar("down"); return; }
    const o = new Set(open), rij = [i];
    while (rij.length) { // lege vakjes openen vanzelf hun buren
      const j = rij.pop()!; if (o.has(j)) continue; o.add(j);
      if (telling(j, k) === 0) buren(j, c).forEach((x) => { if (!o.has(x) && !k!.has(x)) rij.push(x); });
    }
    setOpen(o);
    if (o.size === n - c.krabben) ronde.klaar(vlag.size === 0 || [...vlag].every((v) => k!.has(v)) ? "up" : "same");
  }
  const GETAL_KLEUR = ["", "#3d8fd1", "#3aa66a", "#c8643b", "#1f4e79", "#a54f2c", "#2b8253", "#163a5b", "#163a5b"];
  return (
    <Kader lang={lang} id="schelpenstrand" titel={tx(lang, { nl: "Schelpenstrand", en: "Shell beach", es: "Playa de conchas" })} lvl={ronde.lvl}
      uitleg={tx(lang, { nl: `Graaf in het zand, maar maak de ${c.krabben} krabben niet wakker! Een getal zegt hoeveel krabben eromheen slapen. Denk je dat er een krab zit? Zet er een vlaggetje.`, en: `Dig in the sand, but don't wake the ${c.krabben} crabs! A number tells how many crabs sleep around it. Think there's a crab? Put a flag.`, es: `Cava en la arena, ¡pero no despiertes a los ${c.krabben} cangrejos! Un número dice cuántos duermen alrededor. ¿Crees que hay uno? Pon una bandera.` })}
      voorlezen={leest(band)} klaar={gewonnen || boem !== null} result={ronde.result} onNieuw={ronde.nieuw}
      klaarTitel={boem !== null ? tx(lang, { nl: "Oei, een krab werd wakker! Nog een keer?", en: "Oops, a crab woke up! Again?", es: "¡Uy, un cangrejo se despertó! ¿Otra vez?" }) : tx(lang, { nl: "Het hele strand is uitgegraven!", en: "The whole beach is dug up!", es: "¡Has cavado toda la playa!" })}
      rustig={boem !== null}
      extra={<div className="row pz-tools">
        <button className={vlagModus ? "opnieuw" : "secondary"} onClick={() => setVlagModus(!vlagModus)} aria-pressed={vlagModus}>
          <span style={{ display: "inline-block", width: 22, verticalAlign: "middle" }}><Vlag /></span> {tx(lang, { nl: "Vlaggetje", en: "Flag", es: "Bandera" })}
        </button>
        <span className="muted">🦀 {c.krabben - vlag.size}</span>
      </div>}>
      <div className="ks-bord sp-strand" style={{ gridTemplateColumns: `repeat(${c.b}, 1fr)`, fontSize: `calc(min(92vw, 560px) / ${c.b} * .5)` }}>
        {Array.from({ length: n }, (_, i) => {
          const isOpen = open.has(i) || (boem !== null && krab?.has(i));
          const t = krab && open.has(i) ? telling(i, krab) : 0;
          return (
            <button key={i} className={`sp-vak ${isOpen ? "open" : ""} ${boem === i ? "boem" : ""}`} onClick={() => graaf(i)}
              onContextMenu={(e) => { e.preventDefault(); if (!open.has(i)) { const v = new Set(vlag); if (v.has(i)) v.delete(i); else v.add(i); setVlag(v); } }}
              aria-label={isOpen ? (krab?.has(i) ? "krab" : `${t}`) : vlag.has(i) ? "vlaggetje" : "zand"}>
              {isOpen ? (krab?.has(i) ? <Krab /> : t ? <b style={{ color: GETAL_KLEUR[t] }}>{t}</b> : null) : vlag.has(i) ? <Vlag /> : null}
            </button>
          );
        })}
      </div>
    </Kader>
  );
}
