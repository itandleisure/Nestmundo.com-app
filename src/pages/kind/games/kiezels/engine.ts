// Kiezels – een eigen stenenspel van Nestmundo.
// Leg rijtjes en groepjes met genummerde stenen en herschik wat op tafel ligt.
// Pure spelregels: de spelstand is gewone data, zodat hij later ook gedeeld kan worden.
import { KLEUREN, LEEFTIJD_NIVEAU, schud, type Kleur, type Leeftijd, type Niveau } from "../spelbasis/shared";
import { ui, uiv } from "../../../../lib/taalpakket";

export interface Steen {
  id: number;
  kleur: Kleur | null; // null = Kameleon (mag voor elke steen invallen)
  getal: number; // 0 bij de Kameleon
}
export type Rij = Steen[];

export interface Regels {
  hoogsteGetal: number;
  kameleons: boolean;
  stenenPerSpeler: number;
  minimumEerste: number; // punten die je eerste keer samen moet leggen (0 = geen minimum)
  hulp: boolean; // tip-knop zichtbaar
  niveau: Niveau;
}

export function regelsVoor(leeftijd: Leeftijd): Regels {
  const niveau = LEEFTIJD_NIVEAU[leeftijd];
  switch (leeftijd) {
    case "3-5": return { hoogsteGetal: 6, kameleons: false, stenenPerSpeler: 8, minimumEerste: 0, hulp: true, niveau };
    case "6-7": return { hoogsteGetal: 9, kameleons: true, stenenPerSpeler: 10, minimumEerste: 0, hulp: true, niveau };
    case "8-9": return { hoogsteGetal: 12, kameleons: true, stenenPerSpeler: 12, minimumEerste: 15, hulp: true, niveau };
    case "10-12": return { hoogsteGetal: 12, kameleons: true, stenenPerSpeler: 14, minimumEerste: 25, hulp: false, niveau };
  }
}

export interface Speler {
  naam: string;
  icoon?: string;
  karakter?: string; // een vaste Nestmundo-figuur (computerspeler), zie huisstijl/karakters.ts
  mens: boolean;
  rek: Steen[];
  uitgekomen: boolean; // heeft de eerste keer al gelegd
}

export interface Staat {
  spelers: Speler[];
  pot: Steen[];
  tafel: Rij[];
  beurt: number;
  regels: Regels;
  pakkenZonderPot: number; // telt beurten waarin niemand iets kon doen terwijl de pot leeg is
  winnaar: number | null;
  melding: string;
}

export function maakStenen(r: Regels): Steen[] {
  const stenen: Steen[] = [];
  let id = 0;
  for (let k = 0; k < 2; k++)
    for (const kleur of KLEUREN) for (let g = 1; g <= r.hoogsteGetal; g++) stenen.push({ id: id++, kleur, getal: g });
  if (r.kameleons) for (let k = 0; k < 2; k++) stenen.push({ id: id++, kleur: null, getal: 0 });
  return stenen;
}

export function nieuwSpel(spelers: Omit<Speler, "rek" | "uitgekomen">[], regels: Regels): Staat {
  const pot = schud(maakStenen(regels));
  return {
    spelers: spelers.map((s) => ({ ...s, rek: pot.splice(0, regels.stenenPerSpeler), uitgekomen: false })),
    pot,
    tafel: [],
    beurt: 0,
    regels,
    pakkenZonderPot: 0,
    winnaar: null,
    melding: `${spelers[0].naam} begint!`,
  };
}

// ---------- Controleren ----------

export interface Geordend {
  soort: "rijtje" | "groepje";
  stenen: Steen[]; // in de juiste volgorde, Kameleons op hun plek
  waarden: number[]; // waarde van elke steen (ook wat een Kameleon voorstelt)
}

export function orden(rij: Rij, hoogste = 12): Geordend | null {
  if (rij.length < 3) return null;
  const echt = rij.filter((s) => s.kleur !== null);
  const kameleons = rij.filter((s) => s.kleur === null);
  if (echt.length === 0) return null;

  // Groepje: zelfde getal, allemaal een andere kleur, hoogstens 4.
  if (rij.length <= 4 && echt.every((s) => s.getal === echt[0].getal) && new Set(echt.map((s) => s.kleur)).size === echt.length) {
    const stenen = [...echt].sort((a, b) => KLEUREN.indexOf(a.kleur!) - KLEUREN.indexOf(b.kleur!)).concat(kameleons);
    return { soort: "groepje", stenen, waarden: stenen.map(() => echt[0].getal) };
  }

  // Rijtje: zelfde kleur, opeenvolgende getallen; Kameleons vullen gaten of verlengen.
  if (!echt.every((s) => s.kleur === echt[0].kleur)) return null;
  const gesorteerd = [...echt].sort((a, b) => a.getal - b.getal);
  for (let i = 1; i < gesorteerd.length; i++) if (gesorteerd[i].getal === gesorteerd[i - 1].getal) return null;
  const laag = gesorteerd[0].getal;
  const hoog = gesorteerd[gesorteerd.length - 1].getal;
  const gaten = hoog - laag + 1 - gesorteerd.length;
  if (gaten > kameleons.length) return null;
  const over = kameleons.length - gaten;
  const erbovenop = Math.min(over, hoogste - hoog);
  const eronder = over - erbovenop;
  if (laag - eronder < 1) return null;
  const stenen: Steen[] = [];
  const waarden: number[] = [];
  const vrij = [...kameleons];
  for (let g = laag - eronder; g <= hoog + erbovenop; g++) {
    stenen.push(gesorteerd.find((s) => s.getal === g) ?? vrij.pop()!);
    waarden.push(g);
  }
  return { soort: "rijtje", stenen, waarden };
}

export function waarde(rij: Rij, hoogste = 12): number {
  const o = orden(rij, hoogste);
  return o ? o.waarden.reduce((a, b) => a + b, 0) : 0;
}

const sleutel = (rij: Rij) => rij.map((s) => s.id).sort((a, b) => a - b).join(",");

// Controleert een beurt. Geeft een uitleg terug als er iets niet klopt, anders null.
export function controleer(s: Staat, tafel: Rij[], rek: Steen[]): string | null {
  const r = s.regels;
  const speler = s.spelers[s.beurt];
  const rijen = tafel.filter((t) => t.length > 0);
  const opTafel = new Set(rijen.flat().map((x) => x.id));
  const oudRek = new Set(speler.rek.map((x) => x.id));
  for (const oud of s.tafel.flat()) if (!opTafel.has(oud.id)) return ui("ui.kind.games.kiezels.engine.stenen_die_op_tafel_lagen");
  for (const x of rek) if (!oudRek.has(x.id)) return ui("ui.kind.games.kiezels.engine.je_mag_geen_stenen_van");
  const gelegd = speler.rek.filter((x) => !rek.some((y) => y.id === x.id));
  if (gelegd.length === 0) return ui("ui.kind.games.kiezels.engine.leg_minstens_een_steen_of");
  for (const rij of rijen) {
    if (!orden(rij, r.hoogsteGetal)) return rij.length < 3
      ? ui("ui.kind.games.kiezels.engine.een_rijtje_of_groepje_heeft")
      : ui("ui.kind.games.kiezels.engine.er_ligt_een_rijtje_of");
  }
  if (!speler.uitgekomen) {
    const oud = new Set(s.tafel.map(sleutel));
    const nieuw = rijen.filter((rij) => !oud.has(sleutel(rij)));
    if (nieuw.length + s.tafel.length !== rijen.length || nieuw.some((rij) => rij.some((x) => !oudRek.has(x.id))))
      return ui("ui.kind.games.kiezels.engine.de_eerste_keer_leg_je");
    const punten = nieuw.reduce((som, rij) => som + waarde(rij, r.hoogsteGetal), 0);
    if (punten < r.minimumEerste) return uiv("ui.kind.games.kiezels.engine.de_eerste_keer_moet_je", { minimumEerste: r.minimumEerste, punten });
  }
  return null;
}

function volgende(s: Staat): number {
  return (s.beurt + 1) % s.spelers.length;
}

// Voert een goedgekeurde beurt uit.
export function legBeurt(s: Staat, tafel: Rij[], rek: Steen[]): Staat {
  if (controleer(s, tafel, rek)) return s;
  const speler = s.spelers[s.beurt];
  const aantal = speler.rek.length - rek.length;
  const rijen = tafel.filter((t) => t.length > 0).map((t) => orden(t, s.regels.hoogsteGetal)!.stenen);
  const spelers = s.spelers.map((p, i) => (i === s.beurt ? { ...p, rek, uitgekomen: true } : p));
  if (rek.length === 0) return { ...s, spelers, tafel: rijen, winnaar: s.beurt, melding: uiv("ui.kind.games.kiezels.engine.naam_wint", { naam: speler.naam }) };
  return {
    ...s, spelers, tafel: rijen, beurt: volgende(s), pakkenZonderPot: 0,
    melding: `${speler.naam} legt ${aantal} ${aantal === 1 ? "steen" : "stenen"}.`,
  };
}

export function pakSteen(s: Staat): Staat {
  if (s.winnaar !== null) return s;
  const speler = s.spelers[s.beurt];
  if (s.pot.length === 0) {
    const n = s.pakkenZonderPot + 1;
    if (n >= s.spelers.length) {
      // Niemand kan nog iets: wie de minste punten overhoudt, wint.
      const punten = s.spelers.map((p) => p.rek.reduce((a, x) => a + (x.kleur ? x.getal : 15), 0));
      const winnaar = punten.indexOf(Math.min(...punten));
      return { ...s, winnaar, melding: uiv("ui.kind.games.kiezels.engine.de_pot_is_leeg_naam", { naam: s.spelers[winnaar].naam }) };
    }
    return { ...s, beurt: volgende(s), pakkenZonderPot: n, melding: `${speler.naam} past (de pot is leeg).` };
  }
  const pot = [...s.pot];
  const steen = pot.pop()!;
  const spelers = s.spelers.map((p, i) => (i === s.beurt ? { ...p, rek: [...p.rek, steen] } : p));
  return { ...s, pot, spelers, beurt: volgende(s), melding: uiv("ui.kind.games.kiezels.engine.naam_pakt_steen", { naam: speler.naam }) };
}

// ---------- Computerspeler (en tips) ----------

// Zoekt rijtjes en groepjes in een rekje. Probeert twee volgordes en kiest de beste.
function zoekRijen(rek: Steen[], r: Regels, metKameleons: boolean): { rijen: Rij[]; rest: Steen[] } {
  const probeer = (rijtjesEerst: boolean) => {
    let rest = rek.filter((x) => x.kleur !== null);
    let kameleons = metKameleons ? rek.filter((x) => x.kleur === null) : [];
    const rijen: Rij[] = [];
    const rijtjes = () => {
      for (const kleur of KLEUREN) {
        const uniek: Steen[] = [];
        for (const x of rest.filter((x) => x.kleur === kleur).sort((a, b) => a.getal - b.getal))
          if (!uniek.some((u) => u.getal === x.getal)) uniek.push(x);
        let stuk: Steen[] = [];
        const sluit = () => { if (stuk.length >= 3) rijen.push(stuk); stuk = []; };
        for (const x of uniek) {
          if (stuk.length && x.getal !== stuk[stuk.length - 1].getal + 1) sluit();
          stuk.push(x);
        }
        sluit();
      }
      const gebruikt = new Set(rijen.flat().map((x) => x.id));
      rest = rest.filter((x) => !gebruikt.has(x.id));
    };
    const groepjes = () => {
      for (let g = 1; g <= r.hoogsteGetal; g++) {
        const groep: Steen[] = [];
        for (const x of rest) if (x.getal === g && !groep.some((y) => y.kleur === x.kleur)) groep.push(x);
        if (groep.length >= 3) rijen.push(groep);
      }
      const gebruikt = new Set(rijen.flat().map((x) => x.id));
      rest = rest.filter((x) => !gebruikt.has(x.id));
    };
    if (rijtjesEerst) { rijtjes(); groepjes(); } else { groepjes(); rijtjes(); }
    // Kameleons maken een tweetal compleet.
    while (kameleons.length) {
      let gevonden: Rij | null = null;
      for (let i = 0; i < rest.length && !gevonden; i++)
        for (let j = i + 1; j < rest.length && !gevonden; j++)
          if (orden([rest[i], rest[j], kameleons[0]], r.hoogsteGetal)) gevonden = [rest[i], rest[j], kameleons[0]];
      if (!gevonden) break;
      rijen.push(gevonden);
      const ids = new Set(gevonden.map((x) => x.id));
      rest = rest.filter((x) => !ids.has(x.id));
      kameleons = kameleons.slice(1);
    }
    return { rijen, rest: [...rest, ...kameleons, ...(metKameleons ? [] : rek.filter((x) => x.kleur === null))] };
  };
  const a = probeer(true);
  const b = probeer(false);
  return a.rijen.flat().length >= b.rijen.flat().length ? a : b;
}

// Bedenkt een beurt. Geeft null terug als de speler beter een steen kan pakken.
export function bedenkBeurt(s: Staat, niveau: Niveau): { tafel: Rij[]; rek: Steen[] } | null {
  const r = s.regels;
  const speler = s.spelers[s.beurt];
  const { rijen, rest } = zoekRijen(speler.rek, r, niveau !== "makkelijk");
  // De makkelijke computer gebruikt geen Kameleons en legt hoogstens twee rijtjes per beurt.
  const nieuw = niveau === "makkelijk" ? rijen.slice(0, 2) : rijen;
  let rek = niveau === "makkelijk" ? speler.rek.filter((x) => !nieuw.flat().some((y) => y.id === x.id)) : rest;
  let tafel: Rij[] = [...s.tafel.map((t) => [...t]), ...nieuw.map((t) => [...t])];

  if (!speler.uitgekomen) {
    const punten = nieuw.reduce((som, rij) => som + waarde(rij, r.hoogsteGetal), 0);
    if (nieuw.length === 0 || punten < r.minimumEerste) return null;
    return { tafel, rek };
  }

  // Losse stenen aanleggen bij wat er al ligt.
  const maxAanleggen = niveau === "makkelijk" ? 1 : 99;
  let aangelegd = 0;
  let iets = true;
  while (iets && aangelegd < maxAanleggen) {
    iets = false;
    for (const x of [...rek]) {
      if (x.kleur === null && niveau !== "slim") continue; // Kameleons bewaren
      const i = tafel.findIndex((t) => orden([...t, x], r.hoogsteGetal));
      if (i >= 0) {
        tafel[i] = [...tafel[i], x];
        rek = rek.filter((y) => y.id !== x.id);
        aangelegd++; iets = true;
        if (aangelegd >= maxAanleggen) break;
      }
    }
  }

  // Gewoon en slim: een steen van tafel lenen om met twee eigen stenen een nieuw rijtje te maken.
  if (niveau !== "makkelijk") {
    let gelukt = true;
    while (gelukt) {
      gelukt = false;
      zoek: for (let i = 0; i < rek.length; i++)
        for (let j = i + 1; j < rek.length; j++)
          for (let t = 0; t < tafel.length; t++)
            for (const leen of tafel[t]) {
              const over = tafel[t].filter((y) => y.id !== leen.id);
              if (!orden(over, r.hoogsteGetal) || !orden([rek[i], rek[j], leen], r.hoogsteGetal)) continue;
              const nieuweRij = [rek[i], rek[j], leen];
              tafel = [...tafel.slice(0, t), over, ...tafel.slice(t + 1), nieuweRij];
              rek = rek.filter((_, k) => k !== i && k !== j);
              gelukt = true;
              break zoek;
            }
    }
  }

  if (rek.length === speler.rek.length) return null;
  const klopt = controleer(s, tafel, rek) === null;
  return klopt ? { tafel, rek } : null;
}

export function computerBeurt(s: Staat): Staat {
  const niveau = s.regels.niveau;
  const plan = bedenkBeurt(s, niveau);
  return plan ? legBeurt(s, plan.tafel, plan.rek) : pakSteen(s);
}
