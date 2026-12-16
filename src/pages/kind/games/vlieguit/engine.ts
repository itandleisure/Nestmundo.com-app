// Vlieg Uit! – een eigen afleg-kaartspel van Nestmundo.
// Pure spelregels: de spelstand is gewone data, elke zet geeft een nieuwe spelstand terug.
import { KLEUREN, KLEUR_INFO, LEEFTIJD_NIVEAU, schud, type Kleur, type Leeftijd, type Niveau } from "../spelbasis/shared";
import { ui, uiv } from "../../../../lib/taalpakket";

export type Soort = "getal" | "windvlaag" | "eitje" | "dubbel" | "regenboog";

export interface Kaart {
  id: number;
  soort: Soort;
  kleur: Kleur | null; // null = Regenboogveer (past altijd)
  waarde: number; // 1 t/m 9 bij getallen, anders 0
}

export interface Speler {
  naam: string;
  icoon?: string;
  karakter?: string; // een vaste Nestmundo-figuur (computerspeler), zie huisstijl/karakters.ts
  mens: boolean;
  hand: Kaart[];
}

export interface Staat {
  spelers: Speler[];
  stapel: Kaart[]; // trekstapel
  aflegstapel: Kaart[]; // laatste element ligt bovenop
  kleur: Kleur; // kleur die nu gevraagd wordt
  beurt: number;
  getrokken: boolean; // heeft de speler deze beurt al een kaart gepakt?
  tjilpRegel: boolean;
  winnaar: number | null;
  melding: string;
}

export const ACTIE_INFO: Record<Exclude<Soort, "getal">, { naam: string; icoon: string; uitleg: string }> = {
  windvlaag: { naam: ui("ui.kind.games.vlieguit.engine.windvlaag"), icoon: "🌬️", uitleg: ui("ui.kind.games.vlieguit.engine.de_volgende_speler_slaat_een") },
  eitje: { naam: ui("ui.kind.games.vlieguit.engine.eitje"), icoon: "🥚", uitleg: ui("ui.kind.games.vlieguit.engine.de_volgende_speler_pakt_1") },
  dubbel: { naam: ui("ui.kind.games.vlieguit.engine.dubbel_nest"), icoon: "🪺", uitleg: ui("ui.kind.games.vlieguit.engine.jij_mag_nog_een_keer") },
  regenboog: { naam: ui("ui.kind.games.vlieguit.engine.regenboogveer"), icoon: "🌈", uitleg: ui("ui.kind.games.vlieguit.engine.past_altijd_jij_kiest_de") },
};

// Spelregels per leeftijd: jonge kinderen krijgen minder cijfers, minder actiekaarten en hulp.
export interface Regels {
  hoogsteGetal: number;
  acties: Exclude<Soort, "getal">[];
  kaartenPerSpeler: number;
  tjilpRegel: boolean;
  hulp: boolean; // kaarten die passen lichten op
  niveau: Niveau; // hoe slim de computer speelt
}

export function regelsVoor(leeftijd: Leeftijd): Regels {
  const niveau = LEEFTIJD_NIVEAU[leeftijd];
  switch (leeftijd) {
    case "3-5": return { hoogsteGetal: 5, acties: ["regenboog"], kaartenPerSpeler: 5, tjilpRegel: false, hulp: true, niveau };
    case "6-7": return { hoogsteGetal: 9, acties: ["windvlaag", "regenboog"], kaartenPerSpeler: 6, tjilpRegel: false, hulp: true, niveau };
    case "8-9": return { hoogsteGetal: 9, acties: ["windvlaag", "eitje", "dubbel", "regenboog"], kaartenPerSpeler: 7, tjilpRegel: false, hulp: true, niveau };
    case "10-12": return { hoogsteGetal: 9, acties: ["windvlaag", "eitje", "dubbel", "regenboog"], kaartenPerSpeler: 7, tjilpRegel: true, hulp: false, niveau };
  }
}

export function maakKaarten(regels: Pick<Regels, "hoogsteGetal" | "acties">): Kaart[] {
  const kaarten: Kaart[] = [];
  let id = 0;
  for (const kleur of KLEUREN) {
    for (let w = 1; w <= regels.hoogsteGetal; w++) for (let k = 0; k < 2; k++) kaarten.push({ id: id++, soort: "getal", kleur, waarde: w });
    for (const soort of (["windvlaag", "eitje", "dubbel"] as const).filter((a) => regels.acties.includes(a)))
      for (let k = 0; k < 2; k++) kaarten.push({ id: id++, soort, kleur, waarde: 0 });
  }
  if (regels.acties.includes("regenboog")) for (let k = 0; k < 4; k++) kaarten.push({ id: id++, soort: "regenboog", kleur: null, waarde: 0 });
  return kaarten; // volledig spel: 4 × 24 + 4 = 100 kaarten
}

export function nieuwSpel(spelers: Omit<Speler, "hand">[], regels: Regels): Staat {
  const n = regels.kaartenPerSpeler;
  let stapel = schud(maakKaarten(regels));
  const metHand = spelers.map((s) => ({ ...s, hand: stapel.splice(0, n) }));
  // De eerste open kaart is altijd een gewone getalkaart.
  const i = stapel.findIndex((k) => k.soort === "getal");
  const eerste = stapel.splice(i, 1)[0];
  stapel = [...stapel];
  return {
    spelers: metHand,
    stapel,
    aflegstapel: [eerste],
    kleur: eerste.kleur!,
    beurt: 0,
    getrokken: false,
    tjilpRegel: regels.tjilpRegel,
    winnaar: null,
    melding: `${metHand[0].naam} begint!`,
  };
}

export function bovenste(s: Staat): Kaart {
  return s.aflegstapel[s.aflegstapel.length - 1];
}

export function pastOp(s: Staat, k: Kaart): boolean {
  if (k.soort === "regenboog") return true;
  if (k.kleur === s.kleur) return true;
  const top = bovenste(s);
  if (top.soort === "regenboog") return false;
  if (k.soort === "getal") return top.soort === "getal" && top.waarde === k.waarde;
  return top.soort === k.soort; // actiekaart op dezelfde actiekaart
}

export function speelbareKaarten(s: Staat, speler = s.beurt): Kaart[] {
  return s.spelers[speler].hand.filter((k) => pastOp(s, k));
}

function volgende(s: Staat, vanaf = s.beurt): number {
  return (vanaf + 1) % s.spelers.length;
}

// Pak één kaart van de stapel; schud de aflegstapel opnieuw als de stapel op is.
function trek(s: Staat, speler: number, aantal: number): Staat {
  let stapel = [...s.stapel];
  let afleg = [...s.aflegstapel];
  const hand = [...s.spelers[speler].hand];
  for (let i = 0; i < aantal; i++) {
    if (stapel.length === 0) {
      if (afleg.length <= 1) break; // echt geen kaarten meer
      const top = afleg.pop()!;
      stapel = schud(afleg);
      afleg = [top];
    }
    hand.push(stapel.pop()!);
  }
  const spelers = s.spelers.map((p, i) => (i === speler ? { ...p, hand } : p));
  return { ...s, stapel, aflegstapel: afleg, spelers };
}

export type Zet =
  | { type: "leg"; kaartId: number; kleur?: Kleur; tjilp?: boolean }
  | { type: "pak" }
  | { type: "pas" };

export function kanPakken(s: Staat): boolean {
  return s.winnaar === null && !s.getrokken;
}

export function doeZet(s: Staat, zet: Zet): Staat {
  if (s.winnaar !== null) return s;
  const wie = s.beurt;
  const speler = s.spelers[wie];

  if (zet.type === "pak") {
    if (s.getrokken) return s;
    const na = trek(s, wie, 1);
    const nieuweKaart = na.spelers[wie].hand[na.spelers[wie].hand.length - 1];
    const kanLeggen = nieuweKaart && na.spelers[wie].hand.length > speler.hand.length && pastOp(na, nieuweKaart);
    if (kanLeggen) return { ...na, getrokken: true, melding: uiv("ui.kind.games.vlieguit.engine.naam_pakt_kaart", { naam: speler.naam }) };
    // Gepakte kaart past niet: beurt is voorbij.
    return { ...na, getrokken: false, beurt: volgende(na), melding: uiv("ui.kind.games.vlieguit.engine.naam_pakt_kaart", { naam: speler.naam }) };
  }

  if (zet.type === "pas") {
    if (!s.getrokken) return s;
    return { ...s, getrokken: false, beurt: volgende(s), melding: `${speler.naam} past.` };
  }

  const kaart = speler.hand.find((k) => k.id === zet.kaartId);
  if (!kaart || !pastOp(s, kaart)) return s;
  const hand = speler.hand.filter((k) => k.id !== kaart.id);
  const kleur: Kleur = kaart.soort === "regenboog" ? zet.kleur ?? "zee" : kaart.kleur!;
  let n: Staat = {
    ...s,
    spelers: s.spelers.map((p, i) => (i === wie ? { ...p, hand } : p)),
    aflegstapel: [...s.aflegstapel, kaart],
    kleur,
    getrokken: false,
  };
  let melding = `${speler.naam} legt ${kaartNaam(kaart, kleur)}.`;

  if (hand.length === 0) {
    return { ...n, winnaar: wie, melding: `${speler.naam} is alle kaarten kwijt en vliegt uit! 🎉` };
  }
  if (hand.length === 1 && s.tjilpRegel && !zet.tjilp) {
    n = trek(n, wie, 1);
    melding += ` Vergeten "Tjilp!" te roepen: 1 strafkaart.`;
  } else if (hand.length === 1) {
    melding += ` Tjilp! 🐣`;
  }

  let beurt = volgende(n, wie);
  if (kaart.soort === "windvlaag") {
    melding += ` ${n.spelers[beurt].naam} waait over.`;
    beurt = volgende(n, beurt);
  } else if (kaart.soort === "eitje") {
    n = trek(n, beurt, 1);
    melding += ` ${n.spelers[beurt].naam} pakt 1 kaart.`;
  } else if (kaart.soort === "dubbel") {
    beurt = wie;
    melding += uiv("ui.kind.games.vlieguit.engine.naam_nog_een_keer", { naam: speler.naam });
  }
  return { ...n, beurt, melding };
}

export function kaartNaam(k: Kaart, gekozen?: Kleur): string {
  if (k.soort === "regenboog") return uiv("ui.kind.games.vlieguit.engine.een_regenboogveer_naam", { naam: KLEUR_INFO[gekozen ?? "zee"].naam });
  const kl = KLEUR_INFO[k.kleur!].naam.toLowerCase();
  if (k.soort === "getal") return `${kl} ${k.waarde}`;
  return `${ACTIE_INFO[k.soort].naam} (${kl})`;
}

// ---------- Computerspeler ----------

function besteKleur(hand: Kaart[]): Kleur {
  const tel: Record<Kleur, number> = { zee: 0, zon: 0, bes: 0, veer: 0 };
  for (const k of hand) if (k.kleur) tel[k.kleur]++;
  return KLEUREN.reduce((a, b) => (tel[b] > tel[a] ? b : a));
}

export function computerZet(s: Staat, niveau: Niveau): Zet {
  const wie = s.beurt;
  const hand = s.spelers[wie].hand;
  const opties = speelbareKaarten(s);
  if (opties.length === 0) return s.getrokken ? { type: "pas" } : { type: "pak" };

  let keuze: Kaart;
  if (niveau === "makkelijk") {
    keuze = opties[Math.floor(Math.random() * opties.length)];
  } else {
    const volgendeKaarten = s.spelers[volgende(s)].hand.length;
    const score = (k: Kaart) => {
      let p = 0;
      if (k.soort === "regenboog") p -= 20; // bewaren voor als het nodig is
      if (k.soort === "getal") p += k.waarde / 10;
      if (k.kleur) p += hand.filter((h) => h.kleur === k.kleur).length; // houd kleuren die je veel hebt speelbaar
      if (niveau === "slim") {
        if ((k.soort === "windvlaag" || k.soort === "eitje") && volgendeKaarten <= 3) p += 10;
        if (k.soort === "dubbel" && hand.length > 2) p += 4;
      }
      return p;
    };
    keuze = [...opties].sort((a, b) => score(b) - score(a))[0];
  }
  const kleur = keuze.soort === "regenboog"
    ? niveau === "makkelijk" ? KLEUREN[Math.floor(Math.random() * 4)] : besteKleur(hand.filter((k) => k.id !== keuze.id))
    : undefined;
  // De makkelijke computer vergeet soms "Tjilp!" te roepen.
  const tjilp = hand.length === 2 && (niveau !== "makkelijk" || Math.random() < 0.6);
  return { type: "leg", kaartId: keuze.id, kleur, tjilp };
}
