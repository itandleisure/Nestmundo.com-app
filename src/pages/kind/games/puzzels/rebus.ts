// Rebus: een plaatje plus letterwijzigingen geeft een nieuw woord (PEER met P=B wordt BEER).
// De rebussen worden gemaakt uit de gedeelde woordenschat, dus in elke taal en elke keer anders.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { clampLevel, schud } from "./Kader";
import { lexicon, type LexWoord, type Taal } from "./lexicon";

export type Bewerking =
  | { soort: "vervang"; pos: number; oud: string; nieuw: string }
  | { soort: "weg"; pos: number; oud: string }
  | { soort: "erbij"; voor: boolean; nieuw: string };

export interface Rebus { bron: LexWoord; doel: LexWoord; stappen: Bewerking[]; keuzes: LexWoord[] }
export interface RebusCfg { aantal: number; soorten: ("vervang" | "weg" | "erbij" | "dubbel")[]; kiezen: boolean }

export function rebusConfig(band: AgeLevel, level: number): RebusCfg {
  const l = clampLevel(level);
  switch (band) {
    case "3-5": return { aantal: 3 + Math.floor(l / 2), soorten: ["vervang"], kiezen: true };
    case "6-7": return { aantal: 4 + Math.floor(l / 2), soorten: l < 2 ? ["vervang"] : ["vervang", "weg", "erbij"], kiezen: true };
    case "8-9": return { aantal: 5 + Math.floor(l / 2), soorten: ["vervang", "weg", "erbij"], kiezen: false };
    default: return { aantal: 6 + Math.floor(l / 2), soorten: l < 2 ? ["vervang", "weg", "erbij", "dubbel"] : ["weg", "erbij", "dubbel"], kiezen: false };
  }
}

function paren(taal: Taal, soort: RebusCfg["soorten"][number]): { bron: LexWoord; doel: LexWoord; stappen: Bewerking[] }[] {
  const ws = lexicon(taal).filter((w) => w.letters.length >= 3);
  const out: { bron: LexWoord; doel: LexWoord; stappen: Bewerking[] }[] = [];
  for (const a of ws) for (const b of ws) {
    if (a === b) continue;
    const A = a.letters, B = b.letters;
    if (A.length === B.length) {
      const diff = [...A].map((ch, i) => (ch !== B[i] ? i : -1)).filter((i) => i >= 0);
      if ((soort === "vervang" && diff.length === 1) || (soort === "dubbel" && diff.length === 2 && A.length >= 4)) {
        out.push({ bron: a, doel: b, stappen: diff.map((i) => ({ soort: "vervang", pos: i, oud: A[i], nieuw: B[i] })) });
      }
    } else if (soort === "weg" && A.length === B.length + 1) {
      for (let i = 0; i < A.length; i++) if (A.slice(0, i) + A.slice(i + 1) === B) { out.push({ bron: a, doel: b, stappen: [{ soort: "weg", pos: i, oud: A[i] }] }); break; }
    } else if (soort === "erbij" && B.length === A.length + 1) {
      if (B.slice(1) === A) out.push({ bron: a, doel: b, stappen: [{ soort: "erbij", voor: true, nieuw: B[0] }] });
      else if (B.slice(0, -1) === A) out.push({ bron: a, doel: b, stappen: [{ soort: "erbij", voor: false, nieuw: B[B.length - 1] }] });
    }
  }
  return out;
}

export function maakRebussen(cfg: RebusCfg, taal: Taal): Rebus[] {
  const alle = schud(cfg.soorten.flatMap((s) => paren(taal, s)));
  const gebruikt = new Set<string>();
  const out: Rebus[] = [];
  for (const p of alle) {
    if (out.length >= cfg.aantal) break;
    if (gebruikt.has(p.doel.letters) || gebruikt.has(p.bron.letters)) continue;
    gebruikt.add(p.doel.letters); gebruikt.add(p.bron.letters);
    const rest = schud(lexicon(taal).filter((w) => w !== p.doel && w !== p.bron));
    // Afleiders: liefst woorden die lijken (zelfde lengte), zodat goed luisteren nodig is.
    const keuzes = schud([p.doel, ...[...rest.filter((w) => w.letters.length === p.doel.letters.length), ...rest].slice(0, 2)]);
    out.push({ ...p, keuzes });
  }
  return out;
}

// Rebus-notatie: "P=B", "-T", "+R" (achteraan) of "R+" (vooraan). Bij een letter die vaker voorkomt: het nummer.
export function notatie(r: Rebus): string[] {
  const telt = (ch: string) => [...r.bron.letters].filter((x) => x === ch).length;
  return r.stappen.map((s) => {
    if (s.soort === "vervang") return `${telt(s.oud) > 1 ? s.pos + 1 : s.oud}=${s.nieuw}`;
    if (s.soort === "weg") return `−${telt(s.oud) > 1 ? s.pos + 1 : s.oud}`;
    return s.voor ? `${s.nieuw}+` : `+${s.nieuw}`;
  });
}

// Uitleg om voor te lezen (kleuters en beginnende lezers).
export function uitspraak(r: Rebus, taal: Taal): string {
  const zin = {
    nl: { dit: `Dit is: ${r.bron.tekst}.`, wat: "Wat wordt het?" },
    en: { dit: `This is: ${r.bron.tekst}.`, wat: "What does it become?" },
    es: { dit: `Esto es: ${r.bron.tekst}.`, wat: "¿Qué palabra sale?" },
  }[taal];
  const delen = r.stappen.map((s) => {
    const l = (x: string) => x.toLowerCase();
    if (s.soort === "vervang") return { nl: `Maak van de ${l(s.oud)} een ${l(s.nieuw)}.`, en: `Change the ${l(s.oud)} into ${l(s.nieuw)}.`, es: `Cambia la ${l(s.oud)} por ${l(s.nieuw)}.` }[taal];
    if (s.soort === "weg") return { nl: `Haal de ${l(s.oud)} weg.`, en: `Take away the ${l(s.oud)}.`, es: `Quita la ${l(s.oud)}.` }[taal];
    return s.voor
      ? { nl: `Zet er een ${l(s.nieuw)} voor.`, en: `Put ${l(s.nieuw)} in front.`, es: `Pon una ${l(s.nieuw)} delante.` }[taal]
      : { nl: `Zet er een ${l(s.nieuw)} achter.`, en: `Put ${l(s.nieuw)} at the end.`, es: `Pon una ${l(s.nieuw)} al final.` }[taal];
  });
  return [zin.dit, ...delen, zin.wat].join(" ");
}
