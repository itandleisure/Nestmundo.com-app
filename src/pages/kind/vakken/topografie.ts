// Topografie: vragen op de landkaart (tikken of kiezen), per leeftijdsgroep en niveau.
// Kleuters: land en water, vlaggen en de vorm van een land. Daarna werelddelen, de gebieden van de landen
// van het gezin (het land waar jullie wonen en waar jullie heen gaan) en Europa.
// Alle kaarten zitten in de app (werkt zonder internet). Alle teksten komen uit de taalpakketten.
import type { AgeBand } from "../../../lib/ageBands";
import { type BankVraag, ES, kiesUitBank, maakOpties, NL, schud, vanBank, voorLanden } from "./bank";
import type { Gebied, Kaart } from "./kaart";
import { KAART_ES, KAART_EUROPA, KAART_NL, KAART_WERELD } from "./kaartdata";
import { KAART_DE, KAART_GB } from "./kaartdata_de_gb";
import type { VakVraag } from "./vakken";
import { huidigeLeesTaal, ui, uiv } from "../../../lib/taalpakket";
import { standaardRoute } from "../../../lib/verhuisgids";

const pak = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const gebied = (k: Kaart, id: string) => k.gebieden.find((g) => g.id === id)!;
const punt = (k: Kaart, naam: string) => k.punten.find((p) => p.naam === naam)!;
const vraagbaar = (k: Kaart) => k.gebieden.filter((g) => g.vraag !== false);

// Foute antwoorden: andere namen uit dezelfde groep.
function opties(goed: string, groep: string[], n: number) {
  return maakOpties([goed, ...schud(groep.filter((x) => x !== goed)).slice(0, n - 1)]);
}

// Soort gebied of plek in een vraag. Per soort een eigen zin, zodat lidwoorden in elke taal kloppen.
type Soort = "gebied" | "werelddeel" | "land" | "provincie" | "regio" | "deelstaat" | "stad" | "hoofdstad" | "oceaan";
const T = (s: string) => `ui.kind.vakken.topografie.${s}`;

function tik(k: Kaart, g: Gebied, extra = ""): VakVraag {
  return { vraag: uiv(T("tik_op_naam"), { naam: g.naam }), kaart: k, tik: [g.id], opties: [], goed: -1,
    uitleg: extra || uiv(T("hier_ligt_naam"), { naam: g.naam }) };
}
function wijs(k: Kaart, g: Gebied, groep: Gebied[], n: number, soort: Soort = "gebied"): VakVraag {
  return { vraag: ui(T(`geel.${soort}`)), kaart: k, kleuren: { [g.id]: "doel" },
    ...opties(g.naam, groep.map((x) => x.naam), n), uitleg: uiv(T(`geel_is.${soort}`), { naam: g.naam }) };
}
function welkeStad(k: Kaart, stad: string, groep: string[], n: number, soort: Soort = "stad"): VakVraag {
  return { vraag: ui(T(`welke_is_dit.${soort}`)), kaart: k, punt: punt(k, stad), ...opties(stad, groep, n), uitleg: uiv(T("dit_is_stad"), { stad }) };
}
function stadIn(k: Kaart, stad: string, gebiedId: string, soort: Soort): VakVraag {
  const g = gebied(k, gebiedId);
  return { vraag: uiv(T(`stad_ligt_in.${soort}`), { stad }), kaart: k, punt: punt(k, stad), tik: [g.id],
    opties: [], goed: -1, uitleg: uiv(T("stad_ligt_in_naam"), { stad, naam: g.naam }) };
}
function tekst(vraag: string, goed: string, groep: string[], n: number, uitleg: string): VakVraag {
  return { vraag, ...opties(goed, groep, n), uitleg };
}

// --- Gegevens ---
const K = (s: string) => ui(`ui.kind.vakken.kaartdata.${s}`);
const WERELDDELEN = ["europa", "azie", "afrika", "noord_amerika", "zuid_amerika", "oceanie", "antarctica"].map((s) => ui(T(s)));
const WERELDDEEL_ID = ["Europe", "Asia", "Africa", "North America", "South America", "Oceania", "Antarctica"];
const OCEANEN = ["atlantische_oceaan", "stille_oceaan", "indische_oceaan", "noordelijke_ijszee", "zuidelijke_oceaan"].map(K);

export type TopoLand = "NL" | "ES" | "DE" | "GB";
type LandInfo = {
  kaart: Kaart; soort: Soort; vlag: string; naam: string; euId: string;
  jong: string[];                      // gebieden (id) voor jonge kinderen: groot en bekend
  hoofdstad: Record<string, string>;   // gebied (id) -> naam van de hoofdstad
  stadIn: Record<string, string>;      // stad (naam van een punt op de kaart) -> gebied (id)
  groot: string[];                     // grote steden (punten op de kaart)
  zee?: { vraag: string; uitleg: string };
  kort: string;                        // korte uitleg bij het land (kleuters)
};
const LANDEN: Record<TopoLand, LandInfo> = {
  NL: {
    kaart: KAART_NL, soort: "provincie", vlag: "🇳🇱", naam: ui(T("nederland")), euId: "Netherlands",
    jong: ["Fryslân", "Zeeland", "Limburg", "Noord-Holland", "Groningen", "Noord-Brabant", "Gelderland", "Zuid-Holland"],
    hoofdstad: { Groningen: K("groningen"), "Fryslân": K("leeuwarden"), Drenthe: K("assen"), Overijssel: K("zwolle"), Flevoland: K("lelystad"),
      Gelderland: K("arnhem"), Utrecht: K("utrecht"), "Noord-Holland": K("haarlem"), "Zuid-Holland": K("den_haag"), Zeeland: K("middelburg"),
      "Noord-Brabant": "'s-Hertogenbosch", Limburg: K("maastricht") },
    stadIn: { [K("amsterdam")]: "Noord-Holland", [K("rotterdam")]: "Zuid-Holland", [K("den_haag")]: "Zuid-Holland", [K("utrecht")]: "Utrecht",
      [K("eindhoven")]: "Noord-Brabant", [K("groningen")]: "Groningen", [K("maastricht")]: "Limburg", [K("zwolle")]: "Overijssel",
      [K("arnhem")]: "Gelderland", [K("leeuwarden")]: "Fryslân", [K("middelburg")]: "Zeeland", "'s-Hertogenbosch": "Noord-Brabant",
      [K("haarlem")]: "Noord-Holland", [K("lelystad")]: "Flevoland", [K("assen")]: "Drenthe", [K("nijmegen")]: "Gelderland",
      [K("enschede")]: "Overijssel", [K("tilburg")]: "Noord-Brabant", [K("breda")]: "Noord-Brabant", [K("almere")]: "Flevoland" },
    groot: ["amsterdam", "rotterdam", "den_haag", "utrecht", "eindhoven", "groningen", "maastricht"].map(K),
    zee: { vraag: ui(T("tik_op_de_noordzee")), uitleg: ui(T("nederland_ligt_aan_de_noordzee")) },
    kort: ui(T("dit_is_nederland_het_is")),
  },
  ES: {
    kaart: KAART_ES, soort: "regio", vlag: "🇪🇸", naam: ui(T("spanje")), euId: "Spain",
    jong: KAART_ES.gebieden.filter((g) => g.g >= 160).map((g) => g.id),
    hoofdstad: { "Andalucía": K("sevilla"), "Aragón": K("zaragoza"), Asturias: ui(T("oviedo")), "Islas Baleares": K("palma"), Cantabria: ui(T("santander")),
      "Castilla-La Mancha": K("toledo"), "Cataluña": K("barcelona"), Extremadura: ui(T("merida")), Galicia: K("santiago_de_compostela"),
      "La Rioja": ui(T("logrono")), Madrid: K("madrid"), Murcia: K("murcia"), "Foral de Navarra": ui(T("pamplona")), "País Vasco": ui(T("vitoria_gasteiz")),
      Valenciana: K("valencia") },
    stadIn: { [K("madrid")]: "Madrid", [K("barcelona")]: "Cataluña", [K("valencia")]: "Valenciana", [K("sevilla")]: "Andalucía", [K("malaga")]: "Andalucía",
      [K("bilbao")]: "País Vasco", [K("zaragoza")]: "Aragón", [K("granada")]: "Andalucía", [K("palma")]: "Islas Baleares", [K("alicante")]: "Valenciana",
      [K("santiago_de_compostela")]: "Galicia", [K("cordoba")]: "Andalucía", [K("murcia")]: "Murcia", [K("salamanca")]: "Castilla y León", [K("toledo")]: "Castilla-La Mancha" },
    groot: ["madrid", "barcelona", "valencia", "sevilla", "malaga", "bilbao", "zaragoza"].map(K),
    zee: { vraag: ui(T("tik_op_de_zee")), uitleg: ui(T("spanje_ligt_aan_zee")) },
    kort: ui(T("dit_is_spanje_er_is")),
  },
  DE: {
    kaart: KAART_DE, soort: "deelstaat", vlag: "🇩🇪", naam: ui(T("duitsland")), euId: "Germany",
    jong: ["Bayern", "Baden-Württemberg", "Niedersachsen", "Nordrhein-Westfalen", "Hessen", "Sachsen", "Brandenburg", "Mecklenburg-Vorpommern", "Schleswig-Holstein"],
    hoofdstad: { "Baden-Württemberg": K("stuttgart"), Bayern: K("muenchen"), Berlin: K("berlijn"), Brandenburg: K("potsdam"), Bremen: K("bremen"),
      Hamburg: K("hamburg"), Hessen: K("wiesbaden"), "Mecklenburg-Vorpommern": K("schwerin"), Niedersachsen: K("hannover"),
      "Nordrhein-Westfalen": K("duesseldorf"), "Rheinland-Pfalz": K("mainz"), Saarland: K("saarbruecken"), Sachsen: K("dresden"),
      "Sachsen-Anhalt": K("maagdenburg"), "Schleswig-Holstein": K("kiel"), "Thüringen": K("erfurt") },
    stadIn: { [K("muenchen")]: "Bayern", [K("neurenberg")]: "Bayern", [K("keulen")]: "Nordrhein-Westfalen", [K("dortmund")]: "Nordrhein-Westfalen",
      [K("duesseldorf")]: "Nordrhein-Westfalen", [K("aken")]: "Nordrhein-Westfalen", [K("frankfurt")]: "Hessen", [K("stuttgart")]: "Baden-Württemberg",
      [K("leipzig")]: "Sachsen", [K("dresden")]: "Sachsen", [K("hannover")]: "Niedersachsen", [K("kiel")]: "Schleswig-Holstein",
      [K("potsdam")]: "Brandenburg", [K("erfurt")]: "Thüringen", [K("maagdenburg")]: "Sachsen-Anhalt", [K("schwerin")]: "Mecklenburg-Vorpommern" },
    groot: ["berlijn", "hamburg", "muenchen", "keulen", "frankfurt", "stuttgart", "duesseldorf", "leipzig"].map(K),
    zee: { vraag: ui(T("tik_op_de_noordzee_of_oostzee")), uitleg: ui(T("duitsland_ligt_aan_twee_zeeen")) },
    kort: ui(T("dit_is_duitsland")),
  },
  GB: {
    kaart: KAART_GB, soort: "regio", vlag: "🇬🇧", naam: ui(T("verenigd_koninkrijk")), euId: "United Kingdom",
    jong: ["Scotland", "Wales", "Northern Ireland", "South West", "North West", "East", "Greater London"],
    hoofdstad: { Scotland: K("edinburgh"), Wales: K("cardiff"), "Northern Ireland": K("belfast") },
    stadIn: { [K("londen")]: "Greater London", [K("edinburgh")]: "Scotland", [K("glasgow")]: "Scotland", [K("aberdeen")]: "Scotland",
      [K("cardiff")]: "Wales", [K("belfast")]: "Northern Ireland", [K("birmingham")]: "West Midlands", [K("manchester")]: "North West",
      [K("liverpool")]: "North West", [K("leeds")]: "Yorkshire and the Humber", [K("sheffield")]: "Yorkshire and the Humber",
      [K("newcastle")]: "North East", [K("bristol")]: "South West", [K("plymouth")]: "South West", [K("nottingham")]: "East Midlands",
      [K("cambridge")]: "East", [K("oxford")]: "South East", [K("brighton")]: "South East" },
    groot: ["londen", "edinburgh", "cardiff", "belfast", "birmingham", "manchester", "glasgow", "liverpool"].map(K),
    zee: { vraag: ui(T("tik_op_de_zee")), uitleg: ui(T("het_vk_is_een_eiland")) },
    kort: ui(T("dit_is_het_verenigd_koninkrijk")),
  },
};

const HOOFDSTAD_EU: Record<string, string> = {
  [K("amsterdam")]: ui(T("nederland")), [K("madrid")]: ui(T("spanje")), [K("parijs")]: ui(T("frankrijk")), [K("berlijn")]: ui(T("duitsland")),
  [K("londen")]: ui(T("verenigd_koninkrijk")), [K("rome")]: ui(T("italie")), [K("brussel")]: ui(T("belgie")), [K("lissabon")]: ui(T("portugal")),
  [K("wenen")]: ui(T("oostenrijk")), [K("kopenhagen")]: ui(T("denemarken")), [K("oslo")]: ui(T("noorwegen")), [K("stockholm")]: ui(T("zweden")),
  [K("helsinki")]: ui(T("finland")), [K("warschau")]: ui(T("polen")), [K("athene")]: ui(T("griekenland")), [K("dublin")]: ui(T("ierland")),
  [K("praag")]: ui(T("tsjechie")), [K("boedapest")]: ui(T("hongarije")), [K("bern")]: ui(T("zwitserland")), [K("reykjavik")]: ui(T("ijsland")),
};

// --- Kleuters: plaatjes en voorlezen ---
const KLEUTER: BankVraag[] = [
  NL([1, ui("ui.kind.vakken.topografie.welke_vlag_is_van_nederland"), ["🇳🇱", "🇪🇸", "🇩🇪"], ui("ui.kind.vakken.topografie.de_vlag_van_nederland_is")]),
  [1, ui("ui.kind.vakken.topografie.welke_kleur_heeft_water_op"), ["🔵 " + ui("kleur.blauw"), "🔴 " + ui("kleur.rood"), "🟤 " + ui("kleur.bruin")], ui("ui.kind.vakken.topografie.op_een_kaart_is_water")],
  ES([2, ui("ui.kind.vakken.topografie.welke_vlag_is_van_spanje"), ["🇪🇸", "🇳🇱", "🇧🇪"], ui("ui.kind.vakken.topografie.de_vlag_van_spanje_is")]),
  [2, ui("ui.kind.vakken.topografie.hoe_ziet_de_aarde_eruit"), [ui("ui.kind.vakken.topografie.rond_als_een_bal"), ui("ui.kind.vakken.topografie.plat_als_een_vierkant"), ui("ui.kind.vakken.topografie.als_een_driehoek")], ui("ui.kind.vakken.topografie.de_aarde_is_rond_daarom")],
  [3, ui("ui.kind.vakken.topografie.wat_zie_je_als_je"), [ui("ui.kind.vakken.topografie.daken_van_huizen"), ui("ui.kind.vakken.topografie.deuren"), ui("ui.kind.vakken.topografie.ramen_van_opzij")], ui("ui.kind.vakken.topografie.van_bovenaf_zie_je_de")],
  [1, ui("ui.kind.vakken.topografie.wat_gebruik_je_als_je"), [ui("ui.kind.vakken.topografie.een_kaart"), ui("ui.kind.vakken.topografie.een_knuffel"), ui("ui.kind.vakken.topografie.een_banaan")], ui("ui.kind.vakken.topografie.op_een_kaart_zie_je")],
  [1, ui("ui.kind.vakken.topografie.welke_kleur_heeft_land_op"), ["🟢 " + ui("kleur.groen"), "🔵 " + ui("kleur.blauw"), "⚫ " + ui("kleur.zwart")], ui("ui.kind.vakken.topografie.land_is_op_een_kaart")],
  [2, ui("ui.kind.vakken.topografie.wat_is_groter"), [ui("ui.kind.vakken.topografie.de_wereld"), ui("ui.kind.vakken.topografie.je_huis"), ui("ui.kind.vakken.topografie.je_school")], ui("ui.kind.vakken.topografie.de_wereld_is_het_grootst")],
  [2, ui("ui.kind.vakken.topografie.waarmee_ga_je_over_de"), [ui("ui.kind.vakken.topografie.boot"), ui("ui.kind.vakken.topografie.fiets"), ui("ui.kind.vakken.topografie.step")], ui("ui.kind.vakken.topografie.met_een_boot_of_een")],
  [3, ui("ui.kind.vakken.topografie.welke_vlag_is_van_belgie"), ["🇧🇪", "🇳🇱", "🇪🇸"], ui("ui.kind.vakken.topografie.de_vlag_van_belgie_is")],
  [3, ui("ui.kind.vakken.topografie.wat_zie_je_op_de"), [ui("ui.kind.vakken.topografie.straten_en_huizen"), ui("ui.kind.vakken.topografie.giraffen"), ui("ui.kind.vakken.topografie.raketten")], ui("ui.kind.vakken.topografie.op_een_kaart_van_de")],
  [4, ui("ui.kind.vakken.topografie.waar_woon_je_op_de"), [ui("ui.kind.vakken.topografie.op_het_land"), ui("ui.kind.vakken.topografie.in_de_zee"), ui("ui.kind.vakken.topografie.in_de_wolken")], ui("ui.kind.vakken.topografie.mensen_wonen_op_het_land")],
  [4, ui("ui.kind.vakken.topografie.hoe_kom_je_snel_naar"), ["✈️ " + ui("ui.kind.vakken.topografie.antw.vliegtuig"), "🐢 " + ui("ui.kind.vakken.topografie.antw.schildpad"), "🛷 " + ui("ui.kind.vakken.topografie.antw.slee")], ui("ui.kind.vakken.topografie.met_het_vliegtuig_vlieg_je")],
  [5, ui("ui.kind.vakken.topografie.welke_vlag_is_van_duitsland"), ["🇩🇪", "🇧🇪", "🇳🇱"], ui("ui.kind.vakken.topografie.de_vlag_van_duitsland_is")],
  [5, ui("ui.kind.vakken.topografie.waar_is_het_het_koudst"), [ui("ui.kind.vakken.topografie.bij_de_noordpool"), ui("ui.kind.vakken.topografie.op_het_strand_in_spanje"), ui("ui.kind.vakken.topografie.bij_de_palmbomen")], ui("ui.kind.vakken.topografie.bij_de_noordpool_en_de")],
];

function kleuter(niveau: number, landen: TopoLand[]): VakVraag[] {
  const q: VakVraag[] = [];
  const eigen = landen.map((l) => LANDEN[l].kaart);
  const kaart = pak([KAART_WERELD, ...eigen]);
  q.push({ vraag: ui(T("tik_op_het_blauwe_water")), kaart, tik: ["zee"], opties: [], goed: -1,
    uitleg: kaart === KAART_WERELD ? ui(T("het_blauwe_is_water_de")) : ui(T("het_blauwe_is_de_zee")) });
  const land = pak([KAART_WERELD, ...eigen].filter((k) => k !== kaart));
  q.push({ vraag: ui(T("tik_op_het_groene_land")), kaart: land, tik: land.gebieden.map((g) => g.id),
    opties: [], goed: -1, uitleg: ui(T("het_groene_is_land_daar")) });
  const keuze = (l: TopoLand, ander: TopoLand[]) => maakOpties([l, ...ander].map((x) => `${LANDEN[x].vlag} ${LANDEN[x].naam}`));
  const anderen = (l: TopoLand, n: number) => schud((["NL", "ES", "DE", "GB"] as TopoLand[]).filter((x) => x !== l)).slice(0, n);
  if (niveau >= 3) {
    const l = pak(landen);
    q.push({ vraag: ui(T("welk_land_is_dit")), kaart: LANDEN[l].kaart, silhouet: true, ...keuze(l, anderen(l, 2)), uitleg: LANDEN[l].kort });
  }
  if (niveau >= 4) q.push({ vraag: ui(T("tik_op_het_ijs_onderaan")), kaart: KAART_WERELD,
    tik: [gebied(KAART_WERELD, "Antarctica").id], opties: [], goed: -1, uitleg: ui(T("onderaan_ligt_antarctica_met_heel")) });
  if (niveau >= 5) {
    const l = pak(landen);
    const g = gebied(KAART_EUROPA, LANDEN[l].euId);
    q.push({ vraag: ui(T("welk_land_is_geel")), kaart: KAART_EUROPA, kleuren: { [g.id]: "doel" }, ...keuze(l, anderen(l, 1)),
      uitleg: uiv(T("dit_is_land_in_europa"), { naam: LANDEN[l].naam }) });
  }
  return q;
}

// --- Generators per leeftijdsgroep: [niveau, maak een vraag] ---
type Gen = [number, () => VakVraag];

function gens(band: Exclude<AgeBand, "3-5">, landen: TopoLand[]): Gen[] {
  const L = () => LANDEN[pak(landen)];
  const werelddeel = () => gebied(KAART_WERELD, pak(WERELDDEEL_ID.slice(0, 6)));
  const jong = (l: LandInfo) => l.jong.map((id) => gebied(l.kaart, id));
  const hoofdsteden = (l: LandInfo) => Object.entries(l.hoofdstad);
  const zee: Gen = [3, () => { const l = L(); return l.zee ? { vraag: l.zee.vraag, kaart: l.kaart, tik: ["zee"], opties: [], goed: -1, uitleg: l.zee.uitleg } : tik(l.kaart, pak(jong(l))); }];
  const hoofdstadVraag: Gen = [3, () => { const l = L(); const [id, h] = pak(hoofdsteden(l)); const g = gebied(l.kaart, id);
    return tekst(uiv(T(`hoofdstad_van.${l.soort}`), { naam: g.naam }), h, Object.values(l.hoofdstad).concat(l.groot), 4, uiv(T("de_hoofdstad_van_naam_is"), { naam: g.naam, stad: h })); }];
  const stadInVraag: Gen = [4, () => { const l = L(); const s = pak(Object.keys(l.stadIn)); return stadIn(l.kaart, s, l.stadIn[s], l.soort); }];
  const welkeGroteStad = (lv: number): Gen => [lv, () => { const l = L(); const g = l.groot.filter((s) => l.kaart.punten.some((p) => p.naam === s)); return welkeStad(l.kaart, pak(g), g, 4); }];
  if (band === "6-7") return [
    [1, () => tik(KAART_WERELD, werelddeel())],
    [1, () => ({ vraag: ui(T("tik_op_de_zee")), kaart: KAART_WERELD, tik: ["zee"], opties: [], goed: -1, uitleg: ui(T("ruim_twee_derde_van_de")) })],
    [2, () => wijs(KAART_WERELD, werelddeel(), KAART_WERELD.gebieden, 3, "werelddeel")],
    [2, () => { const l = L(); return tekst(uiv(T("in_welk_werelddeel_ligt_naam"), { naam: l.naam }), WERELDDELEN[0], WERELDDELEN, 3, uiv(T("naam_ligt_in_europa"), { naam: l.naam })); }],
    zee,
    [3, () => { const l = L(); const j = jong(l); return wijs(l.kaart, pak(j), j, 3, l.soort); }],
    [4, () => { const l = L(); return tik(l.kaart, pak(jong(l))); }],
    [4, () => { const l = L(); return tik(KAART_EUROPA, gebied(KAART_EUROPA, l.euId), uiv(T("dit_is_land_in_europa"), { naam: l.naam })); }],
    [5, () => { const l = L(); return wijs(l.kaart, pak(l.kaart.gebieden), l.kaart.gebieden, 4, l.soort); }],
    welkeGroteStad(5),
  ];
  if (band === "8-9") return [
    [1, () => { const l = L(); return wijs(l.kaart, pak(l.kaart.gebieden), l.kaart.gebieden, 4, l.soort); }],
    [1, () => tik(KAART_WERELD, gebied(KAART_WERELD, pak(WERELDDEEL_ID)))],
    [2, () => { const l = L(); return tik(l.kaart, pak(l.kaart.gebieden)); }],
    zee,
    hoofdstadVraag,
    [3, () => { const l = L(); const h = Object.values(l.hoofdstad).filter((s) => l.kaart.punten.some((p) => p.naam === s));
      return h.length >= 3 ? welkeStad(l.kaart, pak(h), h, 4) : welkeStad(l.kaart, pak(l.groot), l.groot, 4); }],
    stadInVraag,
    [4, () => welkeStad(KAART_WERELD, pak(OCEANEN.slice(0, 3)), OCEANEN, 3, "oceaan")],
    welkeGroteStad(5),
    [5, () => tik(KAART_EUROPA, pak(vraagbaar(KAART_EUROPA).filter((g) => g.g >= 120)))],
  ];
  return [
    [1, () => tik(KAART_EUROPA, pak(vraagbaar(KAART_EUROPA).filter((g) => g.g >= 90)))],
    [1, () => wijs(KAART_WERELD, pak(KAART_WERELD.gebieden), KAART_WERELD.gebieden, 4, "werelddeel")],
    [2, () => wijs(KAART_EUROPA, pak(vraagbaar(KAART_EUROPA)), vraagbaar(KAART_EUROPA), 4, "land")],
    [2, () => tik(KAART_EUROPA, pak(vraagbaar(KAART_EUROPA).filter((g) => g.g >= 60)))],
    [3, () => { const h = pak(Object.keys(HOOFDSTAD_EU)); return welkeStad(KAART_EUROPA, h, Object.keys(HOOFDSTAD_EU), 4, "hoofdstad"); }],
    [3, () => { const h = pak(Object.keys(HOOFDSTAD_EU)); const l = HOOFDSTAD_EU[h];
      return tekst(uiv(T("hoofdstad_van.land"), { naam: l }), h, Object.keys(HOOFDSTAD_EU), 4, uiv(T("de_hoofdstad_van_naam_is"), { naam: l, stad: h })); }],
    [4, () => { const l = L(); return tik(l.kaart, pak(l.kaart.gebieden.filter((g) => g.g >= 100).concat(jong(l)))); }],
    [4, () => { const l = L(); return wijs(l.kaart, pak(l.kaart.gebieden), l.kaart.gebieden, 4, l.soort); }],
    [5, stadInVraag[1]],
    [5, hoofdstadVraag[1]],
    [5, () => welkeStad(KAART_WERELD, pak(OCEANEN), OCEANEN, 4, "oceaan")],
  ];
}

const sleutel = (v: VakVraag) => `${v.vraag}|${v.tik?.join() ?? ""}|${Object.keys(v.kleuren ?? {}).join()}|${v.punt?.naam ?? ""}|${v.opties[v.goed]?.tekst ?? ""}`;

// De taal waarin het kind leest hoort bij een land: wie in het Nederlands leest, kent Nederland.
const TAAL_LAND: Record<string, TopoLand> = { nl: "NL", es: "ES", de: "DE", en: "GB" };

/**
 * De landen waar de lesstof over gaat (Topografie, en de vragen over één land bij de andere vakken).
 * Altijd het land waar het gezin woont of heen gaat. Het land waar het gezin vandaan komt alleen als het kind
 * ook in de taal van dat land leest: een kind dat in het Spaans of Engels leert, krijgt geen vragen over Drenthe.
 * Zonder route op dit toestel: de standaardroute (die volgt het land van het gezin en de leestaal).
 */
export function inhoudLanden(route?: { van?: string | null; naar?: string | null } | null): TopoLand[] {
  const r = route?.naar ? route : standaardRoute();
  const isLand = (x?: string | null): x is TopoLand => !!x && x in LANDEN;
  const taalLand = TAAL_LAND[huidigeLeesTaal()];
  const l: TopoLand[] = [];
  if (isLand(r.naar)) l.push(r.naar);
  if (isLand(r.van) && r.van === taalLand) l.push(r.van);
  if (!l.length && taalLand) l.push(taalLand);
  return l.length ? [...new Set(l)] : ["ES"];
}

export function topografieRonde(band: AgeBand, niveau: number, n: number, landen: TopoLand[] = inhoudLanden()): VakVraag[] {
  if (band === "3-5") {
    const kaart = schud(kleuter(niveau, landen));
    const bank = kiesUitBank(voorLanden(KLEUTER, landen), niveau, n, "nm-vak-topografie-3-5").map(vanBank);
    return schud([...kaart.slice(0, Math.ceil(n / 2)), ...bank.slice(0, n - Math.min(kaart.length, Math.ceil(n / 2)))]);
  }
  const alle = gens(band, landen);
  let g = alle.filter(([lv]) => lv <= niveau);
  const out: VakVraag[] = [];
  const gezien = new Set<string>();
  let guard = 0;
  while (out.length < n && guard++ < 300) {
    // Te weinig verschillende vragen? Dan ook vragen van het niveau erboven.
    if (guard % 60 === 0) g = alle.filter(([lv]) => lv <= niveau + guard / 60);
    const zwaar = g.filter(([lv]) => lv >= niveau - 1);
    const [, maak] = pak(Math.random() < 0.75 && zwaar.length ? zwaar : g);
    const v = maak();
    if (!v.vraag) continue;
    const s = sleutel(v);
    if (gezien.has(s)) continue;
    gezien.add(s); out.push(v);
  }
  return out;
}
