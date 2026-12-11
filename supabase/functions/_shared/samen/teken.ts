// Teken en Raad: om de beurt tekent de één een plaatje en raadt de ander wat het is, door op het goede plaatje te
// tikken (dus ook voor kinderen die nog niet lezen). Samen spelen: jullie verdienen de sterren samen.
// Eigen naam en ontwerp van Nestmundo. 6 rondjes; het kind (speler 0) begint met tekenen.
// 3-5 jaar: makkelijke dingen en 3 keuzes. Vanaf 6 jaar: 4 keuzes, vanaf 8 jaar ook moeilijkere dingen.
import { kies, schud, SpelFout, type Groep, type Niveau, type Speler, type SpelRegels } from "./types.ts";

export interface Ding { teken: string; naam: string }
export interface TekenStaat {
  ronde: number;            // 0..rondes-1
  rondes: number;
  tekenaar: Speler;
  woord: Ding | null;       // in zicht() null voor wie raadt, zolang het nog niet geraden is
  opties: Ding[];
  fout: number[];           // opties die al fout geraden zijn
  lijnen: number[][];       // getekende lijnen: [x, y, x, y, ...] van 0 tot 1000
  onthuld: boolean;         // rondje klaar (goed geraden of twee keer fout)
  goed: boolean;
  sterren: number;          // samen goed geraden
  beurt: Speler;            // wie raadt
  klaar: boolean;
  winnaar: Speler | null;   // altijd null: jullie spelen samen
  gebruikt: string[];
}
export type TekenZet = { lijn: number[] } | { wis: true } | { raad: number } | { volgende: true };

const MAKKELIJK: Ding[] = [
  ["🏠", "huis"], ["☀️", "zon"], ["🐟", "vis"], ["🍎", "appel"], ["⭐", "ster"], ["🌙", "maan"], ["🌳", "boom"], ["🎈", "ballon"],
  ["🌸", "bloem"], ["🐌", "slak"], ["⚽", "bal"], ["🍦", "ijsje"], ["🚗", "auto"], ["🐱", "kat"], ["🐶", "hond"], ["❤️", "hartje"],
].map(([teken, naam]) => ({ teken, naam }));
const MOEILIJK: Ding[] = [
  ["🚀", "raket"], ["🦋", "vlinder"], ["⛵", "boot"], ["🐢", "schildpad"], ["🎂", "taart"], ["✈️", "vliegtuig"], ["🐘", "olifant"],
  ["🦒", "giraf"], ["🚲", "fiets"], ["☂️", "paraplu"], ["🎁", "cadeau"], ["👓", "bril"], ["🐍", "slang"], ["🐝", "bij"], ["🍌", "banaan"],
  ["🏰", "kasteel"], ["⛄", "sneeuwpop"], ["🌈", "regenboog"], ["🦀", "krab"], ["🐙", "octopus"], ["🎸", "gitaar"], ["⏰", "wekker"],
].map(([teken, naam]) => ({ teken, naam }));

const OPTIES: Record<Groep, number> = { "3-5": 3, "6-7": 4, "8-9": 4, "10-12": 4 };
const RONDES = 6;
const MAX_LIJNEN = 150, MAX_PUNTEN = 600;

function lijst(groep: Groep) { return groep === "3-5" || groep === "6-7" ? MAKKELIJK : [...MAKKELIJK, ...MOEILIJK]; }

function nieuweRonde(s: Omit<TekenStaat, "woord" | "opties"> & { groep: Groep }, ronde: number): Pick<TekenStaat, "woord" | "opties" | "gebruikt"> {
  const alles = lijst(s.groep);
  const vrij = alles.filter((d) => !s.gebruikt.includes(d.naam));
  const woord = kies(vrij.length ? vrij : alles);
  const anders = schud(alles.filter((d) => d.naam !== woord.naam)).slice(0, OPTIES[s.groep] - 1);
  void ronde;
  return { woord, opties: schud([woord, ...anders]), gebruikt: [...s.gebruikt, woord.naam] };
}

type Intern = TekenStaat & { groep: Groep };

export const TEKEN: SpelRegels<Intern, TekenZet> = {
  id: "teken",
  nieuw(groep) {
    const basis = { ronde: 0, rondes: RONDES, tekenaar: 0 as Speler, fout: [], lijnen: [], onthuld: false, goed: false, sterren: 0,
      beurt: 1 as Speler, klaar: false, winnaar: null, gebruikt: [] as string[], groep };
    return { ...basis, ...nieuweRonde(basis, 0) };
  },
  zet(s, wie, z) {
    if (s.klaar) throw new SpelFout("Het spel is al klaar.");
    if (!z || typeof z !== "object") throw new SpelFout("Dat mag niet.");
    if ("lijn" in z) {
      if (wie !== s.tekenaar || s.onthuld) throw new SpelFout("Nu niet tekenen.");
      const p = z.lijn;
      if (!Array.isArray(p) || p.length < 2 || p.length > MAX_PUNTEN || p.length % 2 || !p.every((x) => Number.isInteger(x) && x >= 0 && x <= 1000)) {
        throw new SpelFout("Die lijn klopt niet.");
      }
      if (s.lijnen.length >= MAX_LIJNEN) throw new SpelFout("Het blad is vol. Wis het eerst.");
      return { ...s, lijnen: [...s.lijnen, p] };
    }
    if ("wis" in z) {
      if (wie !== s.tekenaar || s.onthuld) throw new SpelFout("Nu niet wissen.");
      return { ...s, lijnen: [] };
    }
    if ("raad" in z) {
      if (wie === s.tekenaar) throw new SpelFout("Jij tekent, de ander raadt.");
      if (s.onthuld) throw new SpelFout("Dit rondje is al klaar.");
      const i = Number(z.raad);
      if (!Number.isInteger(i) || i < 0 || i >= s.opties.length || s.fout.includes(i)) throw new SpelFout("Kies een ander plaatje.");
      if (s.opties[i].naam === s.woord?.naam) return { ...s, onthuld: true, goed: true, sterren: s.sterren + 1 };
      const fout = [...s.fout, i];
      return { ...s, fout, onthuld: fout.length >= 2 || fout.length >= s.opties.length - 1 };
    }
    if ("volgende" in z) {
      if (!s.onthuld) throw new SpelFout("Eerst raden!");
      if (s.ronde + 1 >= s.rondes) return { ...s, klaar: true, winnaar: null };
      const tekenaar = (s.tekenaar === 0 ? 1 : 0) as Speler;
      const n = { ...s, ronde: s.ronde + 1, tekenaar, beurt: (tekenaar === 0 ? 1 : 0) as Speler, fout: [], lijnen: [], onthuld: false, goed: false };
      return { ...n, ...nieuweRonde(n, n.ronde) };
    }
    throw new SpelFout("Dat mag niet.");
  },
  beurt: (s) => s.beurt,
  uitslag: (s) => ({ klaar: s.klaar, winnaar: null }),
  // Wie raadt, ziet het woord pas als het rondje klaar is.
  zicht: (s, wie) => (wie === s.tekenaar || s.onthuld || s.klaar ? s : { ...s, woord: null }),
  computer(s, wie, _niveau: Niveau) {
    if (wie === s.tekenaar || s.onthuld) return { volgende: true };
    const vrij = s.opties.map((_, i) => i).filter((i) => !s.fout.includes(i));
    return { raad: kies(vrij) };
  },
};
