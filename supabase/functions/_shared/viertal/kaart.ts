// Kleurenstapel: een eigen kaartspel voor 2 tot 4 spelers. Leg een kaart op de stapel met dezelfde kleur of
// hetzelfde getal (of hetzelfde plaatje). Kan het niet, dan pak je een kaart. Wie het eerst geen kaarten meer heeft, wint.
// Eigen kaarten (bessen in vier kleuren) en eigen plaatjes: Kiko slaat iemand over, de wind draait de beurt om,
// Nesto brengt twee kaarten en de regenboogveer kiest een nieuwe kleur.
// Per leeftijdsgroep: 3-5 alleen kleuren en getallen 1-5 (met stippen), 6-7 ook overslaan en omdraaien,
// vanaf 8 ook +2 en de regenboogveer.
import { type Deelnemer, type Groep, type Regels, schud, SpelFout } from "./types.ts";

export type KaartSoort = "getal" | "over" | "keer" | "plus2" | "veer";
export interface Kaart { id: number; kleur: number; soort: KaartSoort; getal?: number } // kleur 0-3, -1 = veer (nog geen kleur)

export interface KaartLog { n: number; wie: number; wat: "leg" | "pak" | "pas" | "straf"; kaart?: Kaart; aantal?: number; kleur?: number }

export interface KaartStaat {
  groep: Groep;
  handen: Kaart[][];
  trek: Kaart[];
  stapel: Kaart[]; // laatste = bovenop
  kleur: number; // kleur die nu geldt (na een veer de gekozen kleur)
  beurt: number;
  richting: 1 | -1;
  getrokken: number | null; // id van de kaart die je net pakte (die mag je nog leggen, of je past)
  winnaar: number | null;
  log: KaartLog[];
  teller: number;
}

export type KaartZet = { leg: number; kleur?: number } | { pak: true } | { pas: true };

// Het zicht van één speler: eigen kaarten, van de anderen alleen hoeveel ze er hebben.
export interface KaartZicht {
  groep: Groep; hand: Kaart[]; aantallen: number[]; trek: number; boven: Kaart; kleur: number;
  beurt: number; richting: 1 | -1; getrokken: number | null; winnaar: number | null; log: KaartLog[]; teller: number;
  handen?: Kaart[][]; // pas na afloop
}

function maakSpel(groep: Groep): Kaart[] {
  const k: Kaart[] = [];
  let id = 0;
  const max = groep === "3-5" ? 5 : 9;
  for (let kleur = 0; kleur < 4; kleur++) {
    for (let g = 1; g <= max; g++) for (let x = 0; x < 2; x++) k.push({ id: id++, kleur, soort: "getal", getal: g });
    if (groep !== "3-5") for (let x = 0; x < 2; x++) { k.push({ id: id++, kleur, soort: "over" }); k.push({ id: id++, kleur, soort: "keer" }); }
    if (groep === "8-9" || groep === "10-12") for (let x = 0; x < 2; x++) k.push({ id: id++, kleur, soort: "plus2" });
  }
  if (groep === "8-9" || groep === "10-12") for (let x = 0; x < 4; x++) k.push({ id: id++, kleur: -1, soort: "veer" });
  return k;
}

export function pastOp(k: Kaart, boven: Kaart, kleur: number): boolean {
  if (k.soort === "veer") return true;
  if (k.kleur === kleur) return true;
  if (k.soort === "getal") return boven.soort === "getal" && boven.getal === k.getal;
  return boven.soort === k.soort;
}

const volgende = (s: KaartStaat, stap = 1) => {
  const n = s.handen.length;
  return (((s.beurt + s.richting * stap) % n) + n) % n;
};

function pakEen(s: KaartStaat): Kaart | null {
  if (!s.trek.length) {
    if (s.stapel.length <= 1) return null;
    const boven = s.stapel[s.stapel.length - 1];
    s.trek = schud(s.stapel.slice(0, -1).map((k) => (k.soort === "veer" ? { ...k, kleur: -1 } : k)));
    s.stapel = [boven];
  }
  return s.trek.pop() ?? null;
}

const kopie = (s: KaartStaat): KaartStaat => ({
  ...s, handen: s.handen.map((h) => [...h]), trek: [...s.trek], stapel: [...s.stapel], log: [...s.log],
});

function log(s: KaartStaat, l: Omit<KaartLog, "n">) {
  s.teller++;
  s.log = [...s.log, { n: s.teller, ...l }].slice(-12);
}

export const KAART: Regels<KaartStaat, KaartZet> = {
  id: "kaart",
  min: 2,
  nieuw(spelers: Deelnemer[], groep: Groep): KaartStaat {
    const trek = schud(maakSpel(groep));
    const per = groep === "3-5" ? 5 : 7;
    const handen = spelers.map(() => trek.splice(0, per));
    // Begin met een gewone getalkaart.
    let i = trek.findIndex((k) => k.soort === "getal");
    if (i < 0) i = 0;
    const [boven] = trek.splice(i, 1);
    return {
      groep, handen, trek, stapel: [boven], kleur: boven.kleur, beurt: Math.floor(Math.random() * spelers.length),
      richting: 1, getrokken: null, winnaar: null, log: [], teller: 0,
    };
  },

  zet(s0, wie, z) {
    if (s0.winnaar !== null) throw new SpelFout("Het spel is al klaar.");
    if (wie !== s0.beurt) throw new SpelFout("Je bent nog niet aan de beurt.");
    const s = kopie(s0);
    const hand = s.handen[wie];
    const boven = s.stapel[s.stapel.length - 1];

    if ("pak" in z) {
      if (s.getrokken !== null) throw new SpelFout("Je hebt al een kaart gepakt.");
      const k = pakEen(s);
      log(s, { wie, wat: "pak", aantal: k ? 1 : 0 });
      if (!k) { s.beurt = volgende(s); return s; }
      hand.push(k);
      if (pastOp(k, boven, s.kleur)) s.getrokken = k.id;
      else s.beurt = volgende(s);
      return s;
    }
    if ("pas" in z) {
      if (s.getrokken === null) throw new SpelFout("Pak eerst een kaart.");
      s.getrokken = null;
      log(s, { wie, wat: "pas" });
      s.beurt = volgende(s);
      return s;
    }

    const plek = hand.findIndex((k) => k.id === z.leg);
    if (plek < 0) throw new SpelFout("Die kaart heb je niet.");
    if (s.getrokken !== null && z.leg !== s.getrokken) throw new SpelFout("Leg de kaart die je net pakte, of pas.");
    const k = { ...hand[plek] };
    if (!pastOp(k, boven, s.kleur)) throw new SpelFout("Die kaart past niet.");
    if (k.soort === "veer") {
      const kleur = typeof z.kleur === "number" && z.kleur >= 0 && z.kleur <= 3 ? z.kleur : 0;
      k.kleur = kleur;
    }
    hand.splice(plek, 1);
    s.stapel.push(k);
    s.kleur = k.kleur;
    s.getrokken = null;
    log(s, { wie, wat: "leg", kaart: k, kleur: k.kleur });
    if (!hand.length) { s.winnaar = wie; return s; }

    const n = s.handen.length;
    if (k.soort === "keer") {
      s.richting = s.richting === 1 ? -1 : 1;
      s.beurt = n === 2 ? wie : volgende(s);
    } else if (k.soort === "over") {
      s.beurt = volgende(s, 2);
    } else if (k.soort === "plus2") {
      const slachtoffer = volgende(s);
      let gepakt = 0;
      for (let x = 0; x < 2; x++) { const p = pakEen(s); if (p) { s.handen[slachtoffer].push(p); gepakt++; } }
      log(s, { wie: slachtoffer, wat: "straf", aantal: gepakt });
      s.beurt = volgende(s, 2);
    } else {
      s.beurt = volgende(s);
    }
    return s;
  },

  wachtOp: (s) => (s.winnaar === null ? [s.beurt] : []),

  klaar(s) {
    if (s.winnaar === null) return null;
    // Daarna: wie de minste kaarten over heeft.
    const rest = s.handen.map((h, i) => ({ i, n: h.length })).filter((x) => x.i !== s.winnaar).sort((a, b) => a.n - b.n);
    const groepen: number[][] = [[s.winnaar]];
    rest.forEach((x, j) => {
      if (j > 0 && x.n === rest[j - 1].n) groepen[groepen.length - 1].push(x.i);
      else groepen.push([x.i]);
    });
    return groepen;
  },

  zicht(s, wie): KaartZicht {
    return {
      groep: s.groep, hand: s.handen[wie] ?? [], aantallen: s.handen.map((h) => h.length), trek: s.trek.length,
      boven: s.stapel[s.stapel.length - 1], kleur: s.kleur, beurt: s.beurt, richting: s.richting,
      getrokken: s.beurt === wie ? s.getrokken : null, winnaar: s.winnaar, log: s.log, teller: s.teller,
      handen: s.winnaar !== null ? s.handen : undefined,
    };
  },

  // De computer: eerst een kaart die past (liever een plaatje als de volgende bijna klaar is), de veer het laatst.
  bot(s, wie): KaartZet {
    const hand = s.handen[wie];
    const boven = s.stapel[s.stapel.length - 1];
    let mag = hand.filter((k) => pastOp(k, boven, s.kleur));
    if (s.getrokken !== null) mag = mag.filter((k) => k.id === s.getrokken);
    if (!mag.length) return s.getrokken !== null ? { pas: true } : { pak: true };
    const volgendeBijna = s.handen[volgende(s)].length <= 2;
    const waarde = (k: Kaart) =>
      k.soort === "veer" ? -5 : ["over", "plus2"].includes(k.soort) ? (volgendeBijna ? 10 : 1) : k.soort === "keer" ? 2 : 3 + (k.getal ?? 0) / 10;
    const k = [...mag].sort((a, b) => waarde(b) - waarde(a))[0];
    if (k.soort !== "veer") return { leg: k.id };
    const tel = [0, 0, 0, 0];
    hand.forEach((x) => { if (x.kleur >= 0) tel[x.kleur]++; });
    return { leg: k.id, kleur: tel.indexOf(Math.max(...tel)) };
  },
};
