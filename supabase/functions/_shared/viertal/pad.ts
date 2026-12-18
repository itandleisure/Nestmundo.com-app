// Eierpad: een bordspel voor 2 tot 4 spelers met een dobbelsteen, besjes en gouden eitjes.
// Iedereen gooit om de beurt en loopt over een rondje van 20 vakjes. Blauw geeft besjes, rood kost besjes, de wind blaast
// je verder en bij Lina krijg je een verrassing. Wie langs het gouden eitje komt en genoeg besjes heeft, koopt het; dan
// verschijnt het eitje ergens anders. Na elke ronde een minispel dat iedereen tegelijk speelt, elk op een eigen scherm:
// een rekenvraag die past bij de leeftijd (tellen, plussen, tafels) of het nestjesspel (kies stiekem een nestje; wie
// hetzelfde nestje kiest, deelt de besjes). Na de laatste ronde wint wie de meeste gouden eitjes heeft (daarna besjes).
// Eigen spelregels, eigen namen en eigen ontwerp.
import { type Bot, type Deelnemer, type Groep, type Regels, schud, SpelFout } from "./types.ts";

export type VakSoort = "blauw" | "rood" | "wind" | "lina";
export type VraagSoort = "tel" | "plus" | "min" | "keer" | "deel";
export interface PadVraag { soort: VraagSoort; a: number; b: number; opties: number[]; goed: number }
export type PadMini =
  | { soort: "vraag"; vraag: PadVraag; keuze: (number | null)[] }
  | { soort: "nest"; buit: number[]; keuze: (number | null)[] };
export type PadUitslag = PadMini & { plus: number[]; ronde: number };
export interface PadGooi {
  n: number; wie: number; worp: number; van: number; naar: number; vak: VakSoort; besjes: number; ei: number; wind: boolean;
}
export interface PadStaat {
  groep: Groep; vakken: VakSoort[]; ei: number; prijs: number; plek: number[]; besjes: number[]; eieren: number[];
  ronde: number; rondes: number; beurt: number; gegooid: number; fase: "gooi" | "mini" | "klaar";
  mini: PadMini | null; vorige: PadUitslag | null; log: PadGooi[]; teller: number; bots: (Bot | null)[];
}
export type PadZet = { gooi: true } | { kies: number };

export interface PadZicht {
  groep: Groep; vakken: VakSoort[]; ei: number; prijs: number; plek: number[]; besjes: number[]; eieren: number[];
  ronde: number; rondes: number; beurt: number; gegooid: number; fase: PadStaat["fase"]; log: PadGooi[]; teller: number;
  mini: { soort: "vraag"; vraag: Omit<PadVraag, "goed"> } | { soort: "nest"; nesten: number } | null;
  gekozen: boolean[]; mijnKeuze: number | null; vorige: PadUitslag | null;
}

const PATROON: VakSoort[] = [
  "blauw", "blauw", "rood", "blauw", "wind", "blauw", "lina", "blauw", "rood", "blauw",
  "blauw", "wind", "blauw", "rood", "blauw", "lina", "blauw", "blauw", "rood", "blauw",
];
const RONDES: Record<Groep, number> = { "3-5": 5, "6-7": 6, "8-9": 7, "10-12": 8 };
const PRIJS: Record<Groep, number> = { "3-5": 5, "6-7": 8, "8-9": 10, "10-12": 10 };
const VAK_BESJES = (g: Groep, v: VakSoort) => (v === "blauw" ? 3 : v === "rood" ? (g === "3-5" ? -1 : -3) : v === "lina" ? 5 : 0);
const WIND = 3;
const GOED_PLUS = (g: Groep) => (g === "3-5" ? 3 : 4);
const NEST_BUIT = (g: Groep) => (g === "3-5" ? [1, 2, 3, 5] : [1, 3, 5, 8]);
// Hoe vaak de computer een rekenvraag goed heeft. Kiko is een hond: die gokt maar wat.
const SLIM: Record<Bot, number> = { nesto: 0.85, lina: 0.9, kiko: 0.35 };

const r = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

function opties(goed: number, aantal: number, bereik: number, min = 0): { opties: number[]; goed: number } {
  const set = new Set<number>([goed]);
  for (let x = 0; set.size < aantal && x < 200; x++) {
    const d = r(1, bereik) * (Math.random() < 0.5 ? -1 : 1);
    if (goed + d >= min) set.add(goed + d);
  }
  for (let d = 1; set.size < aantal; d++) set.add(goed + d);
  const lijst = schud([...set]);
  return { opties: lijst, goed: lijst.indexOf(goed) };
}

export function maakVraag(g: Groep): PadVraag {
  if (g === "3-5") {
    const a = r(1, 6);
    return { soort: "tel", a, b: 0, ...opties(a, 3, 2, 1) };
  }
  if (g === "6-7") {
    if (Math.random() < 0.6) { const a = r(1, 10), b = r(1, Math.min(10, 20 - a)); return { soort: "plus", a, b, ...opties(a + b, 3, 2) }; }
    const a = r(5, 20), b = r(1, a); return { soort: "min", a, b, ...opties(a - b, 3, 2) };
  }
  if (g === "8-9") {
    const a = r(2, 10), b = r(1, 10);
    return { soort: "keer", a, b, ...opties(a * b, 4, Math.max(2, Math.min(a, b))) };
  }
  const k = r(0, 3);
  if (k === 0) { const a = r(3, 12), b = r(3, 12); return { soort: "keer", a, b, ...opties(a * b, 4, Math.max(2, Math.min(a, b))) }; }
  if (k === 1) { const b = r(2, 10), c = r(2, 12); return { soort: "deel", a: b * c, b, ...opties(c, 4, 3) }; }
  if (k === 2) { const a = r(25, 99), b = r(11, 99 - a + 30); return { soort: "plus", a, b, ...opties(a + b, 4, 10) }; }
  const a = r(40, 150), b = r(12, a - 5); return { soort: "min", a, b, ...opties(a - b, 4, 10) };
}

function nieuweMini(s: PadStaat): PadMini {
  const keuze = s.plek.map(() => null);
  // Om en om, met een beetje toeval: eerst een vraag, dan vaak het nestjesspel.
  if (s.ronde % 2 === 1 || Math.random() < 0.15) return { soort: "nest", buit: schud(NEST_BUIT(s.groep)), keuze };
  return { soort: "vraag", vraag: maakVraag(s.groep), keuze };
}

function nieuwEi(s: PadStaat): number {
  const bezet = new Set(s.plek);
  const kan = s.vakken.map((v, i) => i).filter((i) => s.vakken[i] === "blauw" && i !== s.ei && !bezet.has(i) && i !== 0);
  return kan[Math.floor(Math.random() * kan.length)] ?? 7;
}

const kopie = (s: PadStaat): PadStaat => ({
  ...s, plek: [...s.plek], besjes: [...s.besjes], eieren: [...s.eieren], log: [...s.log],
  mini: s.mini && { ...s.mini, keuze: [...s.mini.keuze] } as PadMini,
});

// Loop stap voor stap; wie langs het eitje komt (of erop landt) en genoeg besjes heeft, koopt het.
function loop(s: PadStaat, wie: number, stappen: number): number {
  let ei = 0;
  for (let x = 0; x < stappen; x++) {
    s.plek[wie] = (s.plek[wie] + 1) % s.vakken.length;
    if (s.plek[wie] === s.ei && s.besjes[wie] >= s.prijs) {
      s.besjes[wie] -= s.prijs; s.eieren[wie]++; ei++;
      s.ei = nieuwEi(s);
    }
  }
  return ei;
}

function sluitMini(s: PadStaat) {
  const m = s.mini!;
  const plus = s.plek.map(() => 0);
  if (m.soort === "vraag") m.keuze.forEach((k, i) => { if (k === m.vraag.goed) plus[i] = GOED_PLUS(s.groep); });
  else m.keuze.forEach((k, i) => {
    if (k === null) return;
    const zelfde = m.keuze.filter((x) => x === k).length;
    plus[i] = s.groep === "3-5" ? m.buit[k] : Math.max(1, Math.floor(m.buit[k] / zelfde));
  });
  plus.forEach((p, i) => { s.besjes[i] += p; });
  s.vorige = { ...m, plus, ronde: s.ronde } as PadUitslag;
  s.mini = null;
  s.ronde++;
  if (s.ronde >= s.rondes) { s.fase = "klaar"; return; }
  s.fase = "gooi";
  s.gegooid = 0;
  s.beurt = s.ronde % s.plek.length;
}

export const PAD: Regels<PadStaat, PadZet> = {
  id: "pad",
  min: 2,
  nieuw(spelers: Deelnemer[], groep: Groep): PadStaat {
    const s: PadStaat = {
      groep, vakken: [...PATROON], ei: 0, prijs: PRIJS[groep], plek: spelers.map(() => 0), besjes: spelers.map(() => 3),
      eieren: spelers.map(() => 0), ronde: 0, rondes: RONDES[groep], beurt: 0, gegooid: 0, fase: "gooi", mini: null,
      vorige: null, log: [], teller: 0, bots: spelers.map((d) => d.bot),
    };
    s.ei = [7, 9, 10, 12][Math.floor(Math.random() * 4)];
    return s;
  },

  zet(s0, wie, z) {
    if (s0.fase === "klaar") throw new SpelFout("Het spel is al klaar.");
    if (!z || typeof z !== "object") throw new SpelFout("Die zet bestaat niet.");
    const s = kopie(s0);
    if ("gooi" in z) {
      if (s.fase !== "gooi" || wie !== s.beurt) throw new SpelFout("Je bent nog niet aan de beurt.");
      const worp = r(1, 6);
      const van = s.plek[wie];
      let ei = loop(s, wie, worp);
      const vak = s.vakken[s.plek[wie]];
      let wind = false;
      if (vak === "wind") { wind = true; ei += loop(s, wie, WIND); }
      const delta = Math.max(-s.besjes[wie], VAK_BESJES(s.groep, vak));
      s.besjes[wie] += delta;
      s.teller++;
      s.log = [...s.log, { n: s.teller, wie, worp, van, naar: s.plek[wie], vak, besjes: delta, ei, wind }].slice(-8);
      s.gegooid++;
      if (s.gegooid >= s.plek.length) { s.fase = "mini"; s.mini = nieuweMini(s); }
      else s.beurt = (s.beurt + 1) % s.plek.length;
      return s;
    }
    if (s.fase !== "mini" || !s.mini) throw new SpelFout("Er is nu geen minispel.");
    if (s.mini.keuze[wie] !== null) throw new SpelFout("Je hebt al gekozen.");
    const max = s.mini.soort === "vraag" ? s.mini.vraag.opties.length : s.mini.buit.length;
    if (!Number.isInteger(z.kies) || z.kies < 0 || z.kies >= max) throw new SpelFout("Die keuze bestaat niet.");
    s.mini.keuze[wie] = z.kies;
    if (s.mini.keuze.every((k) => k !== null)) sluitMini(s);
    return s;
  },

  wachtOp(s) {
    if (s.fase === "gooi") return [s.beurt];
    if (s.fase === "mini" && s.mini) return s.mini.keuze.map((k, i) => (k === null ? i : -1)).filter((i) => i >= 0);
    return [];
  },

  klaar(s) {
    if (s.fase !== "klaar") return null;
    const orde = s.plek.map((_, i) => i).sort((a, b) => s.eieren[b] - s.eieren[a] || s.besjes[b] - s.besjes[a]);
    const groepen: number[][] = [];
    orde.forEach((i, j) => {
      const v = orde[j - 1];
      if (j > 0 && s.eieren[i] === s.eieren[v] && s.besjes[i] === s.besjes[v]) groepen[groepen.length - 1].push(i);
      else groepen.push([i]);
    });
    return groepen;
  },

  zicht(s, wie): PadZicht {
    const m = s.mini;
    return {
      groep: s.groep, vakken: s.vakken, ei: s.ei, prijs: s.prijs, plek: s.plek, besjes: s.besjes, eieren: s.eieren,
      ronde: s.ronde, rondes: s.rondes, beurt: s.beurt, gegooid: s.gegooid, fase: s.fase, log: s.log, teller: s.teller, vorige: s.vorige,
      mini: !m ? null : m.soort === "vraag"
        ? { soort: "vraag", vraag: { soort: m.vraag.soort, a: m.vraag.a, b: m.vraag.b, opties: m.vraag.opties } }
        : { soort: "nest", nesten: m.buit.length },
      gekozen: m ? m.keuze.map((k) => k !== null) : s.plek.map(() => false),
      mijnKeuze: m && wie >= 0 ? m.keuze[wie] ?? null : null,
    };
  },

  bot(s, wie): PadZet {
    if (s.fase === "gooi") return { gooi: true };
    const m = s.mini!;
    if (m.soort === "vraag") {
      const slim = SLIM[s.bots[wie] ?? "nesto"] ?? 0.8;
      if (Math.random() < slim) return { kies: m.vraag.goed };
      const fout = m.vraag.opties.map((_, i) => i).filter((i) => i !== m.vraag.goed);
      return { kies: fout[Math.floor(Math.random() * fout.length)] };
    }
    return { kies: Math.floor(Math.random() * m.buit.length) };
  },
};
