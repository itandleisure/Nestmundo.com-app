// Tegenpolen: zoek het tegenovergestelde. De woordparen staan in de taalpakketten, dus in elke taal.
// 3-5 en 6-7: kies uit drie (plaatjes of woorden). 8-9 en 10-12: typ de woorden in een ladder;
// de letters in de gekleurde kolom vormen samen nog een woord.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { clampLevel, schud } from "./Kader";
import { norm } from "../woordzoeker/engine";
import type { Taal } from "./lexicon";
import { heeftTekst, tekst } from "../../../../lib/taalpakket";

// De woorden staan in de taalpakketten: "spel.tegenpolen.paar.<id>" = "groot/klein".
export interface Paar { id: string; ea?: string; eb?: string; niveau: 1 | 2 | 3 }

function paren(tekst: string): Paar[] {
  return tekst.trim().split("\n").map((r) => {
    const [niv, ea, eb, id] = r.split("|").map((x) => x.trim());
    return { id, niveau: Number(niv) as 1 | 2 | 3, ea: ea || undefined, eb: eb || undefined };
  });
}

/** Beide woorden van een paar in een taal; leeg als het pakket het paar niet heeft. */
function kanten(p: Paar, taal: Taal): [string, string] | null {
  const sleutel = `spel.tegenpolen.paar.${p.id}`;
  if (!heeftTekst(taal, sleutel)) return null;
  const [a, b] = tekst(taal, sleutel).split("/");
  return a && b ? [a.trim(), b.trim()] : null;
}

// niveau 1 = met plaatjes (ook voor kleuters), 2 = gewone woorden, 3 = moeilijker
export const PAREN: Paar[] = paren(`
1|🐘|🐭|groot-klein
1|🔥|❄️|warm-koud
1|☀️|🌙|dag-nacht
1|😀|😢|blij-verdrietig
1|🐇|🐢|snel-langzaam
1|💧|🌵|nat-droog
1|👴|👶|oud-jong
1|🏋️|🪶|zwaar-licht
1|💡|🌑|licht-donker
1|⬅️|➡️|links-rechts
1|⬆️|⬇️|boven-onder
1|👍|👎|ja-nee
1|😂|😭|lachen-huilen
1|🌞|⛄|zomer-winter
1|👦|👧|jongen-meisje
1|👨|👩|man-vrouw
1|🤴|👸|koning-koningin
1|🍬|🍋|zoet-zuur
1|🔓|🔒|open-dicht
1|🧼|🐷|schoon-vies
1|🪨|🧸|hard-zacht
1|🤫|📢|stil-luid
1|🦒|🐕|lang-kort
2|||vol-leeg
2|||nieuw-oud
2|||hoog-laag
2|||aan-uit
2|||binnen-buiten
2|||voor-achter
2|||vroeg-laat
2|||veel-weinig
2|||dik-dun
2|||geven-nemen
2|||komen-gaan
2|||winnen-verliezen
2|||duwen-trekken
2|||kopen-verkopen
2|||rijk-arm
2|||ziek-gezond
2|||eerste-laatste
2|||vraag-antwoord
2|||moeilijk-makkelijk
2|||mooi-lelijk
2|||noord-zuid
2|||oost-west
2|||begin-einde
2|||boven-beneden
3|||altijd-nooit
3|||alles-niets
3|||vriend-vijand
3|||breed-smal
3|||optellen-aftrekken
3|||vertrekken-aankomen
3|||lenen-uitlenen
3|||verdedigen-aanvallen
3|||onthouden-vergeten
3|||beginnen-stoppen
3|||waar-onwaar
3|||bekend-onbekend
3|||eerlijk-oneerlijk
3|||vrolijk-somber
3|||openen-sluiten
3|||inademen-uitademen
3|||importeren-exporteren
3|||tijdelijk-blijvend
3|||voordeel-nadeel
3|||gevaarlijk-veilig
3|||oneven-even
3|||verticaal-horizontaal
3|||positief-negatief
3|||vloed-eb
`);

export interface TegenCfg { modus: "plaatjes" | "woorden" | "ladder"; aantal: number; niveaus: number[]; codes: boolean }

export function tegenConfig(band: AgeLevel, level: number): TegenCfg {
  const l = clampLevel(level);
  switch (band) {
    case "3-5": return { modus: "plaatjes", aantal: 4 + Math.floor(l / 2), niveaus: [1], codes: false };
    case "6-7": return { modus: "woorden", aantal: 5 + Math.floor(l / 2), niveaus: l < 2 ? [1] : [1, 2], codes: false };
    case "8-9": return { modus: "ladder", aantal: 0, niveaus: l < 2 ? [1, 2] : [2], codes: false };
    default: return { modus: "ladder", aantal: 0, niveaus: l < 2 ? [2, 3] : [3, 2], codes: l >= 1 };
  }
}

export interface Vraag { vraag: string; antwoord: string; letters: string; ev?: string; ea?: string; keuzes: { tekst: string; emoji?: string }[] }

// Beide kanten van een paar zijn een vraag: "groot" -> "klein" en "klein" -> "groot".
function vragen(cfg: TegenCfg, taal: Taal): Vraag[] {
  const lijst = PAREN.filter((p) => cfg.niveaus.includes(p.niveau));
  return lijst.flatMap((p) => {
    const k = kanten(p, taal);
    if (!k) return [];
    return [
      { vraag: k[0], antwoord: k[1], ev: p.ea, ea: p.eb },
      { vraag: k[1], antwoord: k[0], ev: p.eb, ea: p.ea },
    ];
  }).filter((v) => !/\s/.test(v.antwoord)).map((v) => ({ ...v, letters: norm(v.antwoord), keuzes: [] }));
}

export function maakKeuzes(cfg: TegenCfg, taal: Taal): Vraag[] {
  const alle = schud(vragen(cfg, taal));
  const out: Vraag[] = [];
  const gezien = new Set<string>();
  for (const v of alle) {
    if (out.length >= cfg.aantal) break;
    if (gezien.has(v.vraag) || gezien.has(v.antwoord)) continue;
    gezien.add(v.vraag); gezien.add(v.antwoord);
    const afleiders = schud(alle.filter((x) => x.antwoord !== v.antwoord && x.antwoord !== v.vraag && x.vraag !== v.vraag)).slice(0, 2);
    out.push({ ...v, keuzes: schud([{ tekst: v.antwoord, emoji: v.ea }, ...afleiders.map((x) => ({ tekst: x.antwoord, emoji: x.ea }))]) });
  }
  return out;
}

export interface Ladder { rijen: { v: Vraag; inspring: number }[]; kolom: number; woord: string; codes: Map<string, number> | null }

// Ladder: kies een verborgen woord en zoek bij elke letter een antwoord met die letter.
export function maakLadder(cfg: TegenCfg, taal: Taal, kandidaten: string[]): Ladder {
  const pool = vragen(cfg, taal);
  for (const woord of schud(kandidaten)) {
    const gebruikt = new Set<string>();
    const rijen: { v: Vraag; pos: number }[] = [];
    for (const letter of woord) {
      const opties = schud(pool.filter((v) => v.letters.includes(letter) && !gebruikt.has(v.vraag) && !gebruikt.has(v.antwoord)));
      if (!opties.length) break;
      const v = opties[0];
      gebruikt.add(v.vraag); gebruikt.add(v.antwoord);
      const posities = [...v.letters].map((l, i) => (l === letter ? i : -1)).filter((i) => i >= 0);
      rijen.push({ v, pos: posities[Math.floor(Math.random() * posities.length)] });
    }
    if (rijen.length !== woord.length) continue;
    const kolom = Math.max(...rijen.map((r) => r.pos));
    let codes: Map<string, number> | null = null;
    if (cfg.codes) {
      // Zelfde letter = zelfde getal (zoals in een codepuzzel).
      codes = new Map();
      for (const l of schud([...new Set(rijen.flatMap((r) => [...r.v.letters]))])) codes.set(l, codes.size + 1);
    }
    return { rijen: rijen.map((r) => ({ v: r.v, inspring: kolom - r.pos })), kolom, woord, codes };
  }
  // Zou niet moeten gebeuren: dan het woord "zon" in deze taal (één keer proberen, niet eindeloos).
  const reserve = norm(tekst(taal, "woord.zon"));
  if (kandidaten.length === 1 && kandidaten[0] === reserve) return { rijen: [], kolom: 0, woord: "", codes: null };
  return maakLadder(cfg, taal, [reserve]);
}
