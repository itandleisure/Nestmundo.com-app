// Tegenpolen: zoek het tegenovergestelde. Eigen woordparen in NL, ES en EN.
// 3-5 en 6-7: kies uit drie (plaatjes of woorden). 8-9 en 10-12: typ de woorden in een ladder;
// de letters in de gekleurde kolom vormen samen nog een woord.
import type { AgeLevel } from "../../../../lib/ageLevel";
import { clampLevel, schud } from "./Kader";
import { norm } from "../woordzoeker/engine";
import type { Taal } from "./lexicon";

export interface Paar { a: Record<Taal, string>; b: Record<Taal, string>; ea?: string; eb?: string; niveau: 1 | 2 | 3 }

function paren(tekst: string): Paar[] {
  return tekst.trim().split("\n").map((r) => {
    const [niv, ea, eb, nl, en, es] = r.split("|").map((x) => x.trim());
    const [nla, nlb] = nl.split("/"), [ena, enb] = en.split("/"), [esa, esb] = es.split("/");
    return { niveau: Number(niv) as 1 | 2 | 3, ea: ea || undefined, eb: eb || undefined,
      a: { nl: nla, en: ena, es: esa }, b: { nl: nlb, en: enb, es: esb } };
  });
}

// niveau 1 = met plaatjes (ook voor kleuters), 2 = gewone woorden, 3 = moeilijker
export const PAREN: Paar[] = paren(`
1|🐘|🐭|groot/klein|big/small|grande/pequeño
1|🔥|❄️|warm/koud|hot/cold|caliente/frío
1|☀️|🌙|dag/nacht|day/night|día/noche
1|😀|😢|blij/verdrietig|happy/sad|feliz/triste
1|🐇|🐢|snel/langzaam|fast/slow|rápido/lento
1|💧|🌵|nat/droog|wet/dry|mojado/seco
1|👴|👶|oud/jong|old/young|viejo/joven
1|🏋️|🪶|zwaar/licht|heavy/light|pesado/ligero
1|💡|🌑|licht/donker|light/dark|claro/oscuro
1|⬅️|➡️|links/rechts|left/right|izquierda/derecha
1|⬆️|⬇️|boven/onder|up/down|arriba/abajo
1|👍|👎|ja/nee|yes/no|sí/no
1|😂|😭|lachen/huilen|laugh/cry|reír/llorar
1|🌞|⛄|zomer/winter|summer/winter|verano/invierno
1|👦|👧|jongen/meisje|boy/girl|niño/niña
1|👨|👩|man/vrouw|man/woman|hombre/mujer
1|🤴|👸|koning/koningin|king/queen|rey/reina
1|🍬|🍋|zoet/zuur|sweet/sour|dulce/ácido
1|🔓|🔒|open/dicht|open/closed|abierto/cerrado
1|🧼|🐷|schoon/vies|clean/dirty|limpio/sucio
1|🪨|🧸|hard/zacht|hard/soft|duro/blando
1|🤫|📢|stil/luid|quiet/loud|callado/ruidoso
1|🦒|🐕|lang/kort|tall/short|alto/bajo
2|||vol/leeg|full/empty|lleno/vacío
2|||nieuw/oud|new/old|nuevo/viejo
2|||hoog/laag|high/low|alto/bajo
2|||aan/uit|on/off|encendido/apagado
2|||binnen/buiten|inside/outside|dentro/fuera
2|||voor/achter|front/back|delante/detrás
2|||vroeg/laat|early/late|temprano/tarde
2|||veel/weinig|many/few|mucho/poco
2|||dik/dun|thick/thin|grueso/fino
2|||geven/nemen|give/take|dar/tomar
2|||komen/gaan|come/go|venir/ir
2|||winnen/verliezen|win/lose|ganar/perder
2|||duwen/trekken|push/pull|empujar/tirar
2|||kopen/verkopen|buy/sell|comprar/vender
2|||rijk/arm|rich/poor|rico/pobre
2|||ziek/gezond|ill/healthy|enfermo/sano
2|||eerste/laatste|first/last|primero/último
2|||vraag/antwoord|question/answer|pregunta/respuesta
2|||moeilijk/makkelijk|difficult/easy|difícil/fácil
2|||mooi/lelijk|beautiful/ugly|bonito/feo
2|||noord/zuid|north/south|norte/sur
2|||oost/west|east/west|este/oeste
2|||begin/einde|start/end|principio/final
2|||boven/beneden|upstairs/downstairs|arriba/abajo
3|||altijd/nooit|always/never|siempre/nunca
3|||alles/niets|everything/nothing|todo/nada
3|||vriend/vijand|friend/enemy|amigo/enemigo
3|||breed/smal|wide/narrow|ancho/estrecho
3|||optellen/aftrekken|add/subtract|sumar/restar
3|||vertrekken/aankomen|leave/arrive|salir/llegar
3|||lenen/uitlenen|borrow/lend|pedir/prestar
3|||verdedigen/aanvallen|defend/attack|defender/atacar
3|||onthouden/vergeten|remember/forget|recordar/olvidar
3|||beginnen/stoppen|begin/stop|empezar/terminar
3|||waar/onwaar|true/false|verdadero/falso
3|||bekend/onbekend|known/unknown|conocido/desconocido
3|||eerlijk/oneerlijk|fair/unfair|justo/injusto
3|||vrolijk/somber|cheerful/gloomy|alegre/sombrío
3|||openen/sluiten|open/close|abrir/cerrar
3|||inademen/uitademen|breathe in/breathe out|inspirar/espirar
3|||importeren/exporteren|import/export|importar/exportar
3|||tijdelijk/blijvend|temporary/permanent|temporal/permanente
3|||voordeel/nadeel|advantage/disadvantage|ventaja/desventaja
3|||gevaarlijk/veilig|dangerous/safe|peligroso/seguro
3|||oneven/even|odd/even|impar/par
3|||verticaal/horizontaal|vertical/horizontal|vertical/horizontal
3|||positief/negatief|positive/negative|positivo/negativo
3|||vloed/eb|high tide/low tide|pleamar/bajamar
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
  return lijst.flatMap((p) => [
    { vraag: p.a[taal], antwoord: p.b[taal], ev: p.ea, ea: p.eb },
    { vraag: p.b[taal], antwoord: p.a[taal], ev: p.eb, ea: p.ea },
  ]).filter((v) => !/\s/.test(v.antwoord)).map((v) => ({ ...v, letters: norm(v.antwoord), keuzes: [] }));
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
  // Zou niet moeten gebeuren: dan een kort woord.
  return maakLadder(cfg, taal, ["ZON", "SOL", "SUN"]);
}
