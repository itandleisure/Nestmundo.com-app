// Topografie: vragen op de landkaart (tikken of kiezen), per leeftijdsgroep en niveau.
// Kleuters: land en water, vlaggen en de vorm van een land. Daarna werelddelen, provincies,
// Spanje en Europa. Alle kaarten zitten in de app (werkt zonder internet).
import type { AgeBand } from "../../../lib/ageBands";
import { type BankVraag, kiesUitBank, maakOpties, schud, vanBank } from "./bank";
import type { Gebied, Kaart } from "./kaart";
import { KAART_ES, KAART_EUROPA, KAART_NL, KAART_WERELD } from "./kaartdata";
import type { VakVraag } from "./vakken";
import { ui, uiv } from "../../../lib/taalpakket";

const pak = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const gebied = (k: Kaart, naam: string) => k.gebieden.find((g) => g.naam === naam)!;
const punt = (k: Kaart, naam: string) => k.punten.find((p) => p.naam === naam)!;
const vraagbaar = (k: Kaart) => k.gebieden.filter((g) => g.vraag !== false);

// Foute antwoorden: andere namen uit dezelfde groep.
function opties(goed: string, groep: string[], n: number) {
  return maakOpties([goed, ...schud(groep.filter((x) => x !== goed)).slice(0, n - 1)]);
}

function tik(k: Kaart, g: Gebied, extra = ""): VakVraag {
  return { vraag: uiv("ui.kind.vakken.topografie.tik_op_naam", { naam: g.naam }), kaart: k, tik: [g.id], opties: [], goed: -1,
    uitleg: `${extra || uiv("ui.kind.vakken.topografie.hier_ligt_naam", { naam: g.naam })}` };
}
function wijs(k: Kaart, g: Gebied, groep: Gebied[], n: number, soort = "gebied"): VakVraag {
  return { vraag: uiv("ui.kind.vakken.topografie.welk_soort_is_geel", { soort }), kaart: k, kleuren: { [g.id]: "doel" },
    ...opties(g.naam, groep.map((x) => x.naam), n), uitleg: uiv("ui.kind.vakken.topografie.het_gele_soort_is_naam", { soort, naam: g.naam }) };
}
function welkeStad(k: Kaart, stad: string, groep: string[], n: number, soort = "stad"): VakVraag {
  return { vraag: uiv("ui.kind.vakken.topografie.welke_soort_is_dit", { soort }), kaart: k, punt: punt(k, stad), ...opties(stad, groep, n), uitleg: uiv("ui.kind.vakken.topografie.dit_is_stad", { stad }) };
}
function stadIn(k: Kaart, stad: string, gebiedNaam: string, soort: string): VakVraag {
  const g = gebied(k, gebiedNaam);
  return { vraag: `${stad} is de stip. Tik op de ${soort} waar ${stad} ligt.`, kaart: k, punt: punt(k, stad), tik: [g.id],
    opties: [], goed: -1, uitleg: `${stad} ligt in ${g.naam}.` };
}
function tekst(vraag: string, goed: string, groep: string[], n: number, uitleg: string): VakVraag {
  return { vraag, ...opties(goed, groep, n), uitleg };
}

// --- Gegevens ---
const WERELDDELEN = [ui("ui.kind.vakken.topografie.europa"), ui("ui.kind.vakken.topografie.azie"), ui("ui.kind.vakken.topografie.afrika"), ui("ui.kind.vakken.topografie.noord_amerika"), ui("ui.kind.vakken.topografie.zuid_amerika"), ui("ui.kind.vakken.topografie.oceanie"), ui("ui.kind.vakken.topografie.antarctica")];
const OCEANEN = [ui("ui.kind.vakken.topografie.atlantische_oceaan"), ui("ui.kind.vakken.topografie.stille_oceaan"), ui("ui.kind.vakken.topografie.indische_oceaan"), ui("ui.kind.vakken.topografie.noordelijke_ijszee"), ui("ui.kind.vakken.topografie.zuidelijke_oceaan")];

const PROVINCIEHOOFDSTAD: Record<string, string> = {
  Groningen: ui("ui.kind.vakken.topografie.groningen"), Friesland: ui("ui.kind.vakken.topografie.leeuwarden"), Drenthe: ui("ui.kind.vakken.topografie.assen"), Overijssel: ui("ui.kind.vakken.topografie.zwolle"), Flevoland: ui("ui.kind.vakken.topografie.lelystad"),
  Gelderland: ui("ui.kind.vakken.topografie.arnhem"), Utrecht: ui("ui.kind.vakken.topografie.utrecht"), "Noord-Holland": ui("ui.kind.vakken.topografie.haarlem"), "Zuid-Holland": ui("ui.kind.vakken.topografie.den_haag"), Zeeland: ui("ui.kind.vakken.topografie.middelburg"),
  "Noord-Brabant": "'s-Hertogenbosch", Limburg: ui("ui.kind.vakken.topografie.maastricht"),
};
const STAD_PROVINCIE: Record<string, string> = {
  Amsterdam: ui("ui.kind.vakken.topografie.noord_holland"), Rotterdam: ui("ui.kind.vakken.topografie.zuid_holland"), "Den Haag": ui("ui.kind.vakken.topografie.zuid_holland"), Utrecht: ui("ui.kind.vakken.topografie.utrecht"), Eindhoven: ui("ui.kind.vakken.topografie.noord_brabant"),
  Groningen: ui("ui.kind.vakken.topografie.groningen"), Maastricht: ui("ui.kind.vakken.topografie.limburg"), Zwolle: ui("ui.kind.vakken.topografie.overijssel"), Arnhem: ui("ui.kind.vakken.topografie.gelderland"), Leeuwarden: ui("ui.kind.vakken.topografie.friesland"),
  Middelburg: ui("ui.kind.vakken.topografie.zeeland"), "'s-Hertogenbosch": ui("ui.kind.vakken.topografie.noord_brabant"), Haarlem: ui("ui.kind.vakken.topografie.noord_holland"), Lelystad: ui("ui.kind.vakken.topografie.flevoland"), Assen: ui("ui.kind.vakken.topografie.drenthe"),
  Nijmegen: ui("ui.kind.vakken.topografie.gelderland"), Enschede: ui("ui.kind.vakken.topografie.overijssel"), Tilburg: ui("ui.kind.vakken.topografie.noord_brabant"), Breda: ui("ui.kind.vakken.topografie.noord_brabant"), Almere: ui("ui.kind.vakken.topografie.flevoland"),
};
const GROTE_STEDEN_NL = [ui("ui.kind.vakken.topografie.amsterdam"), ui("ui.kind.vakken.topografie.rotterdam"), ui("ui.kind.vakken.topografie.den_haag"), ui("ui.kind.vakken.topografie.utrecht"), ui("ui.kind.vakken.topografie.eindhoven"), ui("ui.kind.vakken.topografie.groningen"), ui("ui.kind.vakken.topografie.maastricht")];

const STAD_REGIO_ES: Record<string, string> = {
  Madrid: ui("ui.kind.vakken.topografie.madrid"), Barcelona: ui("ui.kind.vakken.topografie.catalonie"), Valencia: ui("ui.kind.vakken.topografie.valencia"), Sevilla: ui("ui.kind.vakken.topografie.andalusie"), "Málaga": ui("ui.kind.vakken.topografie.andalusie"), Bilbao: ui("ui.kind.vakken.topografie.baskenland"),
  Zaragoza: ui("ui.kind.vakken.topografie.aragon"), Granada: ui("ui.kind.vakken.topografie.andalusie"), Palma: ui("ui.kind.vakken.topografie.balearen"), Alicante: ui("ui.kind.vakken.topografie.valencia"), "Santiago de Compostela": ui("ui.kind.vakken.topografie.galicie"),
  "Córdoba": ui("ui.kind.vakken.topografie.andalusie"), Murcia: ui("ui.kind.vakken.topografie.murcia"), Salamanca: ui("ui.kind.vakken.topografie.castilie_en_leon"), Toledo: ui("ui.kind.vakken.topografie.castilie_la_mancha"),
};
const GROTE_STEDEN_ES = [ui("ui.kind.vakken.topografie.madrid"), ui("ui.kind.vakken.topografie.barcelona"), ui("ui.kind.vakken.topografie.valencia"), ui("ui.kind.vakken.topografie.sevilla"), ui("ui.kind.vakken.topografie.malaga"), ui("ui.kind.vakken.topografie.bilbao"), ui("ui.kind.vakken.topografie.zaragoza"), ui("ui.kind.vakken.topografie.palma")];
const REGIO_HOOFDSTAD_ES: Record<string, string> = {
  "Andalusië": ui("ui.kind.vakken.topografie.sevilla"), "Aragón": ui("ui.kind.vakken.topografie.zaragoza"), "Asturië": ui("ui.kind.vakken.topografie.oviedo"), Balearen: ui("ui.kind.vakken.topografie.palma"), "Cantabrië": ui("ui.kind.vakken.topografie.santander"),
  "Castilië-La Mancha": ui("ui.kind.vakken.topografie.toledo"), "Catalonië": ui("ui.kind.vakken.topografie.barcelona"), Extremadura: ui("ui.kind.vakken.topografie.merida"), "Galicië": ui("ui.kind.vakken.topografie.santiago_de_compostela"),
  "La Rioja": ui("ui.kind.vakken.topografie.logrono"), Madrid: ui("ui.kind.vakken.topografie.madrid"), Murcia: ui("ui.kind.vakken.topografie.murcia"), Navarra: ui("ui.kind.vakken.topografie.pamplona"), Baskenland: ui("ui.kind.vakken.topografie.vitoria_gasteiz"), Valencia: ui("ui.kind.vakken.topografie.valencia"),
};

const HOOFDSTAD_EU: Record<string, string> = {
  Amsterdam: ui("ui.kind.vakken.topografie.nederland"), Madrid: ui("ui.kind.vakken.topografie.spanje"), Parijs: ui("ui.kind.vakken.topografie.frankrijk"), Berlijn: ui("ui.kind.vakken.topografie.duitsland"), Londen: ui("ui.kind.vakken.topografie.verenigd_koninkrijk"),
  Rome: ui("ui.kind.vakken.topografie.italie"), Brussel: ui("ui.kind.vakken.topografie.belgie"), Lissabon: ui("ui.kind.vakken.topografie.portugal"), Wenen: ui("ui.kind.vakken.topografie.oostenrijk"), Kopenhagen: ui("ui.kind.vakken.topografie.denemarken"), Oslo: ui("ui.kind.vakken.topografie.noorwegen"),
  Stockholm: ui("ui.kind.vakken.topografie.zweden"), Helsinki: ui("ui.kind.vakken.topografie.finland"), Warschau: ui("ui.kind.vakken.topografie.polen"), Athene: ui("ui.kind.vakken.topografie.griekenland"), Dublin: ui("ui.kind.vakken.topografie.ierland"), Praag: ui("ui.kind.vakken.topografie.tsjechie"),
  Boedapest: ui("ui.kind.vakken.topografie.hongarije"), Bern: ui("ui.kind.vakken.topografie.zwitserland"), Reykjavik: ui("ui.kind.vakken.topografie.ijsland"),
};

// --- Kleuters: plaatjes en voorlezen ---
const KLEUTER: BankVraag[] = [
  [1, ui("ui.kind.vakken.topografie.welke_vlag_is_van_nederland"), ["🇳🇱", "🇪🇸", "🇩🇪"], ui("ui.kind.vakken.topografie.de_vlag_van_nederland_is")],
  [1, ui("ui.kind.vakken.topografie.welke_kleur_heeft_water_op"), ["🔵 " + ui("kleur.blauw"), "🔴 " + ui("kleur.rood"), "🟤 " + ui("kleur.bruin")], ui("ui.kind.vakken.topografie.op_een_kaart_is_water")],
  [2, ui("ui.kind.vakken.topografie.welke_vlag_is_van_spanje"), ["🇪🇸", "🇳🇱", "🇧🇪"], ui("ui.kind.vakken.topografie.de_vlag_van_spanje_is")],
  [2, ui("ui.kind.vakken.topografie.hoe_ziet_de_aarde_eruit"), [ui("ui.kind.vakken.topografie.rond_als_een_bal"), ui("ui.kind.vakken.topografie.plat_als_een_vierkant"), ui("ui.kind.vakken.topografie.als_een_driehoek")], ui("ui.kind.vakken.topografie.de_aarde_is_rond_daarom")],
  [3, ui("ui.kind.vakken.topografie.wat_zie_je_als_je"), [ui("ui.kind.vakken.topografie.daken_van_huizen"), ui("ui.kind.vakken.topografie.deuren"), ui("ui.kind.vakken.topografie.ramen_van_opzij")], ui("ui.kind.vakken.topografie.van_bovenaf_zie_je_de")],
  [1, ui("ui.kind.vakken.topografie.wat_gebruik_je_als_je"), [ui("ui.kind.vakken.topografie.een_kaart"), ui("ui.kind.vakken.topografie.een_knuffel"), ui("ui.kind.vakken.topografie.een_banaan")], ui("ui.kind.vakken.topografie.op_een_kaart_zie_je")],
  [1, ui("ui.kind.vakken.topografie.welke_kleur_heeft_land_op"), ["🟢 " + ui("kleur.groen"), "🔵 " + ui("kleur.blauw"), "⚫ " + ui("kleur.zwart")], ui("ui.kind.vakken.topografie.land_is_op_een_kaart")],
  [2, ui("ui.kind.vakken.topografie.wat_is_groter"), [ui("ui.kind.vakken.topografie.de_wereld"), ui("ui.kind.vakken.topografie.je_huis"), ui("ui.kind.vakken.topografie.je_school")], ui("ui.kind.vakken.topografie.de_wereld_is_het_grootst")],
  [2, ui("ui.kind.vakken.topografie.waarmee_ga_je_over_de"), [ui("ui.kind.vakken.topografie.boot"), ui("ui.kind.vakken.topografie.fiets"), ui("ui.kind.vakken.topografie.step")], ui("ui.kind.vakken.topografie.met_een_boot_of_een")],
  [3, ui("ui.kind.vakken.topografie.welke_vlag_is_van_belgie"), ["🇧🇪", "🇳🇱", "🇪🇸"], ui("ui.kind.vakken.topografie.de_vlag_van_belgie_is")],
  [3, ui("ui.kind.vakken.topografie.wat_zie_je_op_de"), [ui("ui.kind.vakken.topografie.straten_en_huizen"), ui("ui.kind.vakken.topografie.giraffen"), ui("ui.kind.vakken.topografie.raketten")], ui("ui.kind.vakken.topografie.op_een_kaart_van_de")],
  [4, ui("ui.kind.vakken.topografie.waar_woon_je_op_de"), [ui("ui.kind.vakken.topografie.op_het_land"), ui("ui.kind.vakken.topografie.in_de_zee"), ui("ui.kind.vakken.topografie.in_de_wolken")], ui("ui.kind.vakken.topografie.mensen_wonen_op_het_land")],
  [4, ui("ui.kind.vakken.topografie.hoe_kom_je_snel_naar"), ["✈️ vliegtuig", "🐢 schildpad", "🛷 slee"], ui("ui.kind.vakken.topografie.met_het_vliegtuig_vlieg_je")],
  [5, ui("ui.kind.vakken.topografie.welke_vlag_is_van_duitsland"), ["🇩🇪", "🇧🇪", "🇳🇱"], ui("ui.kind.vakken.topografie.de_vlag_van_duitsland_is")],
  [5, ui("ui.kind.vakken.topografie.waar_is_het_het_koudst"), [ui("ui.kind.vakken.topografie.bij_de_noordpool"), ui("ui.kind.vakken.topografie.op_het_strand_in_spanje"), ui("ui.kind.vakken.topografie.bij_de_palmbomen")], ui("ui.kind.vakken.topografie.bij_de_noordpool_en_de")],
];

function kleuter(niveau: number): VakVraag[] {
  const q: VakVraag[] = [];
  const kaart = pak([KAART_WERELD, KAART_NL, KAART_ES]);
  q.push({ vraag: ui("ui.kind.vakken.topografie.tik_op_het_blauwe_water"), kaart, tik: ["zee"], opties: [], goed: -1,
    uitleg: kaart === KAART_WERELD ? ui("ui.kind.vakken.topografie.het_blauwe_is_water_de") : ui("ui.kind.vakken.topografie.het_blauwe_is_de_zee") });
  const land = pak([KAART_WERELD, KAART_NL, KAART_ES].filter((k) => k !== kaart));
  q.push({ vraag: ui("ui.kind.vakken.topografie.tik_op_het_groene_land"), kaart: land, tik: land.gebieden.map((g) => g.id),
    opties: [], goed: -1, uitleg: ui("ui.kind.vakken.topografie.het_groene_is_land_daar") });
  if (niveau >= 3) {
    const nl = Math.random() < 0.5;
    q.push({ vraag: ui("ui.kind.vakken.topografie.welk_land_is_dit"), kaart: nl ? KAART_NL : KAART_ES, silhouet: true,
      ...maakOpties(nl ? ["🇳🇱 Nederland", "🇪🇸 Spanje", "🇩🇪 Duitsland"] : ["🇪🇸 Spanje", "🇳🇱 Nederland", "🇩🇪 Duitsland"]),
      uitleg: nl ? ui("ui.kind.vakken.topografie.dit_is_nederland_het_is") : ui("ui.kind.vakken.topografie.dit_is_spanje_er_is") });
  }
  if (niveau >= 4) q.push({ vraag: ui("ui.kind.vakken.topografie.tik_op_het_ijs_onderaan"), kaart: KAART_WERELD,
    tik: [gebied(KAART_WERELD, "Antarctica").id], opties: [], goed: -1, uitleg: ui("ui.kind.vakken.topografie.onderaan_ligt_antarctica_met_heel") });
  if (niveau >= 5) {
    const g = gebied(KAART_EUROPA, pak([ui("ui.kind.vakken.topografie.nederland"), ui("ui.kind.vakken.topografie.spanje")]));
    q.push({ vraag: ui("ui.kind.vakken.topografie.welk_land_is_geel"), kaart: KAART_EUROPA, kleuren: { [g.id]: "doel" },
      ...maakOpties(g.naam === "Nederland" ? ["🇳🇱 Nederland", "🇪🇸 Spanje"] : ["🇪🇸 Spanje", "🇳🇱 Nederland"]),
      uitleg: g.naam === "Nederland" ? ui("ui.kind.vakken.topografie.nederland_is_klein_en_ligt") : ui("ui.kind.vakken.topografie.spanje_is_groot_en_ligt") });
  }
  return q;
}

// --- Generators per leeftijdsgroep: [niveau, maak een vraag] ---
type Gen = [number, () => VakVraag];

const werelddeelTik: Gen[] = [[1, () => tik(KAART_WERELD, gebied(KAART_WERELD, pak(WERELDDELEN.slice(0, 6))))]];
const zeeNL: Gen = [3, () => ({ vraag: ui("ui.kind.vakken.topografie.tik_op_de_noordzee"), kaart: KAART_NL, tik: ["zee"], opties: [], goed: -1, uitleg: ui("ui.kind.vakken.topografie.nederland_ligt_aan_de_noordzee") })];

const GENS: Record<Exclude<AgeBand, "3-5">, Gen[]> = {
  "6-7": [
    ...werelddeelTik,
    [1, () => ({ vraag: ui("ui.kind.vakken.topografie.tik_op_de_zee"), kaart: KAART_WERELD, tik: ["zee"], opties: [], goed: -1, uitleg: ui("ui.kind.vakken.topografie.ruim_twee_derde_van_de") })],
    [2, () => wijs(KAART_WERELD, gebied(KAART_WERELD, pak(WERELDDELEN.slice(0, 6))), KAART_WERELD.gebieden, 3, "werelddeel")],
    [2, () => tekst("In welk werelddeel liggen Nederland en Spanje?", "Europa", WERELDDELEN, 3, "Nederland en Spanje liggen allebei in Europa.")],
    zeeNL,
    [3, () => { const groot = [ui("ui.kind.vakken.topografie.friesland"), ui("ui.kind.vakken.topografie.zeeland"), ui("ui.kind.vakken.topografie.limburg"), ui("ui.kind.vakken.topografie.noord_holland"), ui("ui.kind.vakken.topografie.groningen"), ui("ui.kind.vakken.topografie.noord_brabant"), ui("ui.kind.vakken.topografie.gelderland")].map((n) => gebied(KAART_NL, n));
      return wijs(KAART_NL, pak(groot), groot, 3, "gebied"); }],
    [4, () => tik(KAART_NL, gebied(KAART_NL, pak([ui("ui.kind.vakken.topografie.friesland"), ui("ui.kind.vakken.topografie.zeeland"), ui("ui.kind.vakken.topografie.limburg"), ui("ui.kind.vakken.topografie.noord_holland"), ui("ui.kind.vakken.topografie.groningen"), ui("ui.kind.vakken.topografie.noord_brabant"), ui("ui.kind.vakken.topografie.gelderland"), ui("ui.kind.vakken.topografie.zuid_holland")])))],
    [4, () => tik(KAART_EUROPA, gebied(KAART_EUROPA, "Spanje"), ui("ui.kind.vakken.topografie.spanje_is_groot_en_ligt_2"))],
    [5, () => wijs(KAART_NL, pak(KAART_NL.gebieden), KAART_NL.gebieden, 4, "gebied")],
    [5, () => welkeStad(KAART_NL, pak(GROTE_STEDEN_NL.slice(0, 4)), GROTE_STEDEN_NL.slice(0, 4), 3)],
  ],
  "8-9": [
    [1, () => wijs(KAART_NL, pak(KAART_NL.gebieden), KAART_NL.gebieden, 4, "gebied")],
    [1, () => tik(KAART_WERELD, gebied(KAART_WERELD, pak(WERELDDELEN)))],
    [2, () => tik(KAART_NL, pak(KAART_NL.gebieden))],
    zeeNL,
    [3, () => { const p = pak(Object.keys(PROVINCIEHOOFDSTAD)); const h = PROVINCIEHOOFDSTAD[p];
      return tekst(`Wat is de hoofdstad van ${p}?`, h, Object.values(PROVINCIEHOOFDSTAD), 4, `De hoofdstad van ${p} is ${h}.`); }],
    [3, () => { const h = pak(Object.values(PROVINCIEHOOFDSTAD)); return welkeStad(KAART_NL, h, Object.values(PROVINCIEHOOFDSTAD), 4); }],
    [4, () => { const s = pak(Object.keys(STAD_PROVINCIE)); return stadIn(KAART_NL, s, STAD_PROVINCIE[s], "provincie"); }],
    [4, () => welkeStad(KAART_WERELD, pak(OCEANEN.slice(0, 3)), OCEANEN, 3, "oceaan")],
    [5, () => wijs(KAART_ES, pak(KAART_ES.gebieden.filter((g) => g.g >= 160)), KAART_ES.gebieden, 4, "gebied")],
    [5, () => welkeStad(KAART_ES, pak(GROTE_STEDEN_ES), GROTE_STEDEN_ES, 4)],
  ],
  "10-12": [
    [1, () => tik(KAART_EUROPA, pak(vraagbaar(KAART_EUROPA).filter((g) => g.g >= 90)))],
    [1, () => wijs(KAART_WERELD, pak(KAART_WERELD.gebieden), KAART_WERELD.gebieden, 4, "werelddeel")],
    [2, () => wijs(KAART_EUROPA, pak(vraagbaar(KAART_EUROPA)), vraagbaar(KAART_EUROPA), 4, "land")],
    [2, () => tik(KAART_EUROPA, pak(vraagbaar(KAART_EUROPA).filter((g) => g.g >= 60)))],
    [3, () => { const h = pak(Object.keys(HOOFDSTAD_EU)); return welkeStad(KAART_EUROPA, h, Object.keys(HOOFDSTAD_EU), 4, "hoofdstad"); }],
    [3, () => { const h = pak(Object.keys(HOOFDSTAD_EU)); const l = HOOFDSTAD_EU[h];
      return tekst(`Wat is de hoofdstad van ${l}?`, h, Object.keys(HOOFDSTAD_EU), 4, `De hoofdstad van ${l} is ${h}.`); }],
    [4, () => tik(KAART_ES, pak(KAART_ES.gebieden.filter((g) => g.g >= 100)))],
    [4, () => wijs(KAART_ES, pak(KAART_ES.gebieden), KAART_ES.gebieden, 4, "gebied")],
    [5, () => { const s = pak(Object.keys(STAD_REGIO_ES)); return stadIn(KAART_ES, s, STAD_REGIO_ES[s], "regio"); }],
    [5, () => { const r = pak(Object.keys(REGIO_HOOFDSTAD_ES)); const h = REGIO_HOOFDSTAD_ES[r];
      return tekst(`Wat is de hoofdstad van de regio ${r}?`, h, Object.values(REGIO_HOOFDSTAD_ES), 4, `De hoofdstad van ${r} is ${h}.`); }],
    [5, () => welkeStad(KAART_WERELD, pak(OCEANEN), OCEANEN, 4, "oceaan")],
  ],
};

const sleutel = (v: VakVraag) => `${v.vraag}|${v.tik?.join() ?? ""}|${Object.keys(v.kleuren ?? {}).join()}|${v.punt?.naam ?? ""}|${v.opties[v.goed]?.tekst ?? ""}`;

export function topografieRonde(band: AgeBand, niveau: number, n: number): VakVraag[] {
  if (band === "3-5") {
    const kaart = schud(kleuter(niveau));
    const bank = kiesUitBank(KLEUTER, niveau, n, "nm-vak-topografie-3-5").map(vanBank);
    return schud([...kaart.slice(0, Math.ceil(n / 2)), ...bank.slice(0, n - Math.min(kaart.length, Math.ceil(n / 2)))]);
  }
  let gens = GENS[band].filter(([lv]) => lv <= niveau);
  const out: VakVraag[] = [];
  const gezien = new Set<string>();
  let guard = 0;
  while (out.length < n && guard++ < 300) {
    // Te weinig verschillende vragen? Dan ook vragen van het niveau erboven.
    if (guard % 60 === 0) gens = GENS[band].filter(([lv]) => lv <= niveau + guard / 60);
    const zwaar = gens.filter(([lv]) => lv >= niveau - 1);
    const [, maak] = pak(Math.random() < 0.75 && zwaar.length ? zwaar : gens);
    const v = maak();
    if (!v.vraag) continue;
    const s = sleutel(v);
    if (gezien.has(s)) continue;
    gezien.add(s); out.push(v);
  }
  return out;
}
