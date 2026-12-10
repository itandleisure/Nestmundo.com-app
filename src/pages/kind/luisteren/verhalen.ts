// Luisterverhalen van Nestmundo: elke dag één nieuw verhaal met de vaste figuren (Nesto, Mila, Teo, Kiko, Oma Rosa,
// Opa Max en Lina; zie docs/huisstijl.md). Zelf geschreven, eigen figuren, plaatjes met code getekend: werkt zonder
// internet. De menselijke stem (ElevenLabs) maakt elke zin één keer voor alle gezinnen en het toestel bewaart hem.
//
// Nieuw verhaal erbij? Zet het achteraan de lijst van zijn leeftijdsgroep (nooit ertussen: dan schuift de volgorde
// van de dagen op). Houd de tekst per groep: 3-5 één of twee korte zinnen, 6-7 korte zinnen met makkelijke woorden,
// 8-9 een paar zinnen, 10-12 een alinea. Samen ongeveer 1 tot 2 minuten luisteren.
// Gebruik alleen de vaste figuren, verzin geen nieuwe kinderen of dieren erbij (wel dingen als een kat of vis op de achtergrond).
//
// Spaans komt daarna: vul dan per verhaal `es` in (titel en per bladzijde de tekst, in dezelfde volgorde).

import type { AgeBand } from "../../../lib/ageBands";
import type { Karakter } from "../../../huisstijl/karakters";
import type { Bladzijde, Boekje, Ding, Soort, Tafereel } from "../voorlezen/boekjes";

export interface Verhaal extends Boekje {
  es?: { titel: string; teksten: string[] };
}

const fig = (v: Karakter, x: number, y = 238, o: Partial<Ding> = {}): Ding => ({ t: "figuur", v, x, y, ...o });
const d = (t: Soort, x: number, y: number, o: Partial<Ding> = {}): Ding => ({ t, x, y, ...o });
const sc = (lucht: Tafereel["lucht"], grond: Tafereel["grond"], ...dingen: Ding[]): Tafereel => ({ lucht, grond, dingen });
const b = (tekst: string, plaatje: Tafereel): Bladzijde => ({ tekst, plaatje });
const v = (id: string, titel: string, groep: AgeBand, bladzijden: Bladzijde[]): Verhaal => ({ id, titel, groep, bladzijden });

const zon = d("zon", 50, 45), wolk = d("wolk", 320, 50, { anim: "drijf" });
const nacht = [d("maan", 60, 55), d("ster", 140, 35), d("ster", 250, 50), d("ster", 340, 30), d("ster", 380, 90)];

// ---------- 3-5 jaar: kleuters, alles wordt voorgelezen, korte zinnen ----------
const KLEUTERS: Verhaal[] = [
  v("kiko-zoekt-de-bal", "Kiko zoekt de bal", "3-5", [
    b("Dit is Kiko. Kiko heeft een rode bal.", sc("dag", "gras", zon, fig("kiko", 170), d("bal", 250, 236, { v: "stuiter" }))),
    b("Teo gooit de bal. Hoog, hoog, hoog!", sc("dag", "gras", wolk, fig("teo", 110), fig("kiko", 260, 238, { spiegel: true }), d("bal", 200, 90, { anim: "zweef" }))),
    b("Waar is de bal? Kiko zoekt. Snuf, snuf.", sc("dag", "gras", zon, d("boom", 300, 230, { s: 1.2 }), fig("kiko", 150, 238, { anim: "wiebel" }))),
    b("Niet in de bloemen. Niet bij de boom.", sc("dag", "gras", d("bloem", 70, 232), d("bloem", 100, 236, { k: "#f6bd60" }), d("boom", 300, 230, { s: 1.2 }), fig("kiko", 190))),
    b("Daar! Onder de struik. Waf, waf!", sc("dag", "gras", wolk, d("struik", 260, 232, { s: 1.4 }), d("bal", 262, 234), fig("kiko", 150, 238, { anim: "spring" }))),
    b("Teo en Kiko spelen samen. Wat een fijne dag.", sc("avond", "gras", fig("teo", 150), fig("kiko", 240, 238, { spiegel: true }), d("bal", 200, 236), d("hartje", 200, 120))),
  ]),
  v("teo-en-de-plas", "Teo en de grote plas", "3-5", [
    b("Het regent. Tik, tik, tik op het raam.", sc("storm", "binnen", d("regen", 95, 60), fig("teo", 260, 245))),
    b("Teo trekt zijn laarzen aan. Eén laars. Twee laarzen.", sc("dag", "binnen", fig("teo", 200, 245, { anim: "wiebel" }))),
    b("Buiten is een grote plas. Zo groot!", sc("storm", "gras", d("regen", 200, 60), d("wolk", 120, 40, { k: "#dfe6ee" }), fig("teo", 120))),
    b("Teo springt. Plons!", sc("storm", "gras", d("wolk", 300, 40, { k: "#dfe6ee" }), d("golf", 200, 240), fig("teo", 200, 236, { anim: "spring" }))),
    b("Kiko springt ook. Plons, plons! Waf!", sc("dag", "gras", d("golf", 220, 240), fig("teo", 140), fig("kiko", 270, 238, { anim: "spring", spiegel: true }))),
    b("Nat en blij gaan ze naar binnen. Lekker warm.", sc("avond", "binnen", fig("teo", 170, 245), fig("kiko", 260, 248, { spiegel: true }), d("hartje", 215, 130))),
  ]),
  v("nesto-telt-sterren", "Nesto telt de sterren", "3-5", [
    b("Het is avond. Nesto zit in het nest.", sc("avond", "gras", d("boom", 200, 230, { s: 1.3 }), fig("nesto", 200, 135, { s: .6 }))),
    b("Kijk, de maan! Dag maan.", sc("nacht", "gras", d("maan", 300, 60), d("boom", 150, 230, { s: 1.3 }), fig("nesto", 150, 135, { s: .6 }))),
    b("Daar is een ster. Eén.", sc("nacht", "gras", d("maan", 60, 55), d("ster", 280, 60, { s: 1.6 }), fig("nesto", 200, 238))),
    b("Nog een ster. En nog een. Twee, drie!", sc("nacht", "gras", d("ster", 120, 60, { s: 1.4 }), d("ster", 220, 40, { s: 1.4 }), d("ster", 320, 70, { s: 1.4 }), fig("nesto", 200, 238))),
    b("Zoveel sterren. Te veel om te tellen!", sc("nacht", "gras", ...nacht, d("ster", 190, 80), d("ster", 100, 100), fig("nesto", 200, 238, { anim: "wiebel" }))),
    b("Nesto gaapt. Welterusten, sterren. Welterusten, jij.", sc("nacht", "gras", ...nacht, d("boom", 200, 230, { s: 1.3 }), fig("nesto", 200, 135, { s: .6 }))),
  ]),
  v("oma-rosa-belt", "Oma Rosa belt", "3-5", [
    b("Tring, tring! Wie belt daar?", sc("dag", "binnen", fig("mila", 150, 245), fig("teo", 250, 245, { anim: "spring" }))),
    b("Het is Oma Rosa! En Opa Max!", sc("dag", "binnen", fig("oma", 150, 245), fig("opa", 250, 245), d("hartje", 200, 110))),
    b("Mila zwaait. Teo zwaait. Kiko blaft: waf!", sc("dag", "binnen", fig("mila", 110, 245), fig("teo", 200, 245), fig("kiko", 300, 248, { spiegel: true, anim: "spring" }))),
    b("Oma zingt een liedje. Teo zingt mee.", sc("dag", "binnen", fig("oma", 140, 245), fig("teo", 260, 245, { anim: "wiebel" }), d("hartje", 200, 100))),
    b("Opa geeft een kusje door het scherm. Smak!", sc("avond", "binnen", fig("opa", 200, 245, { anim: "wiebel" }), d("hartje", 140, 120), d("hartje", 260, 100))),
    b("Dag oma, dag opa. Tot morgen!", sc("avond", "binnen", fig("mila", 150, 245), fig("teo", 250, 245), d("hartje", 200, 110))),
  ]),
  v("zandkasteel", "Het zandkasteel", "3-5", [
    b("Mila en Teo zijn op het strand.", sc("dag", "strand", zon, fig("mila", 140, 248), fig("teo", 240, 248))),
    b("Ze bouwen een kasteel van zand. Hoog en mooi.", sc("dag", "strand", zon, d("toren", 200, 245, { s: .7, k: "#e9c46a" }), fig("teo", 120, 248), fig("mila", 290, 248, { spiegel: true }))),
    b("Daar komt een golf. Woesj!", sc("dag", "strand", d("golf", 200, 200), d("golf", 120, 215), d("toren", 200, 245, { s: .7, k: "#e9c46a" }), fig("teo", 320, 248, { anim: "spring" }))),
    b("Het kasteel is weg. Teo is verdrietig.", sc("dag", "strand", wolk, fig("teo", 200, 248))),
    b("Mila zegt: we bouwen een nieuw kasteel. Samen!", sc("dag", "strand", zon, fig("mila", 140, 248), fig("teo", 240, 248, { anim: "wiebel" }))),
    b("Nu nog groter. En Kiko past op. Waf!", sc("avond", "strand", d("toren", 200, 245, { s: .9, k: "#e9c46a" }), fig("kiko", 320, 248, { spiegel: true }), fig("teo", 90, 248))),
  ]),
  v("verstoppertje", "Verstoppertje", "3-5", [
    b("Lina telt tot tien. Eén, twee, drie...", sc("dag", "gras", zon, d("boom", 200, 230, { s: 1.3 }), fig("lina", 200, 238))),
    b("Mila verstopt zich achter de boom.", sc("dag", "gras", d("boom", 150, 230, { s: 1.3 }), fig("mila", 185, 238, { s: .9 }))),
    b("Teo verstopt zich in de struik. Sst!", sc("dag", "gras", d("struik", 250, 236, { s: 1.5 }), fig("teo", 250, 230, { s: .6 }))),
    b("Tien! Ik kom! Lina zoekt en zoekt.", sc("dag", "gras", wolk, fig("lina", 200, 238, { anim: "wiebel" }))),
    b("Kiko weet het wel. Waf! Waf! Daar is Teo!", sc("dag", "gras", d("struik", 260, 236, { s: 1.5 }), fig("teo", 260, 230, { s: .6, anim: "spring" }), fig("kiko", 130))),
    b("Iedereen lacht. Nog een keer?", sc("avond", "gras", fig("mila", 100), fig("lina", 200), fig("teo", 290), d("hartje", 200, 90))),
  ]),
  v("opa-max-appelboom", "Opa Max en de appelboom", "3-5", [
    b("Opa Max heeft een appelboom.", sc("dag", "gras", zon, d("boom", 220, 230, { s: 1.4 }), d("appel", 200, 120), d("appel", 240, 140), fig("opa", 110))),
    b("Teo mag helpen plukken. Opa tilt hem op.", sc("dag", "gras", d("boom", 220, 230, { s: 1.4 }), d("appel", 200, 120), fig("opa", 170), fig("teo", 200, 170, { s: .7, anim: "wiebel" }))),
    b("Eén appel. Twee appels. Drie appels!", sc("dag", "gras", d("appel", 140, 200), d("appel", 200, 200), d("appel", 260, 200), fig("teo", 200, 250, { s: .7 }))),
    b("Oeps! Een appel valt. Bonk! Op de grond.", sc("dag", "gras", d("boom", 200, 230, { s: 1.4 }), d("appel", 260, 200, { anim: "val" }), fig("teo", 120, 238, { anim: "spring" }))),
    b("Kiko rent erachteraan. Waf!", sc("dag", "gras", d("appel", 300, 236), fig("kiko", 210, 238, { anim: "spring" }))),
    b("Oma Rosa bakt een taart. Mmm, lekker!", sc("avond", "binnen", fig("oma", 130, 245), fig("opa", 220, 245), fig("teo", 300, 245, { s: .8 }), d("hartje", 220, 120))),
  ]),
];

// ---------- 6-7 jaar: beginnende lezers, korte zinnen, tellen tot 20 ----------
const BEGINNERS: Verhaal[] = [
  v("lina-leert-mila-een-woord", "Lina leert Mila een woord", "6-7", [
    b("Mila woont nog niet lang in het nieuwe land. Alles is anders. Ook de woorden.", sc("dag", "dorp", zon, d("huis", 110, 220, { k: "#f4e3c1" }), d("huis", 290, 220, { k: "#ffd6a5", k2: "#e76f51" }), fig("mila", 200, 248))),
    b("Naast Mila woont Lina. Lina zwaait. Hola, zegt ze.", sc("dag", "dorp", d("huis", 300, 220, { k: "#ffd6a5" }), fig("lina", 250, 248), fig("mila", 130, 248, { spiegel: true }))),
    b("Hola? Wat is dat? Dat is hallo, lacht Lina.", sc("dag", "dorp", wolk, fig("lina", 260, 248, { anim: "wiebel" }), fig("mila", 140, 248))),
    b("Mila probeert het ook. Ho... la. Hola! Het lukt!", sc("dag", "dorp", fig("mila", 200, 248, { anim: "spring" }), d("hartje", 200, 120))),
    b("Thuis zegt Mila het tegen Teo. Teo zegt het tegen Kiko. Kiko zegt: waf!", sc("dag", "binnen", fig("mila", 110, 245), fig("teo", 210, 245), fig("kiko", 300, 248, { spiegel: true }))),
    b("Morgen leert Mila weer een woord. Eén woord per dag. Zo wordt het nieuwe land een beetje haar land.", sc("avond", "dorp", d("huis", 120, 220, { v: "licht" }), fig("mila", 200, 248), fig("lina", 290, 248, { spiegel: true }))),
  ]),
  v("twintig-schelpen", "Twintig schelpen", "6-7", [
    b("Mila en Teo gaan naar het strand. Ze hebben een emmer mee.", sc("dag", "strand", zon, fig("mila", 140, 248), fig("teo", 240, 248))),
    b("We zoeken twintig schelpen, zegt Mila. Teo telt mee.", sc("dag", "strand", wolk, fig("mila", 150, 248), fig("teo", 250, 248, { anim: "wiebel" }))),
    b("Een, twee, drie, vier, vijf. Vijf schelpen in de emmer.", sc("dag", "strand", d("ster", 100, 245, { k: "#f2c7a5" }), d("ster", 140, 250, { k: "#f2c7a5" }), fig("teo", 260, 248))),
    b("Zes, zeven, acht, negen, tien. Kiko graaft een gat. Elf! Daar ligt nog een schelp.", sc("dag", "strand", fig("kiko", 200, 248, { anim: "spring" }), d("ster", 280, 252, { k: "#f2c7a5" }))),
    b("Twaalf, dertien, veertien, vijftien. Zestien, zeventien, achttien, negentien...", sc("avond", "strand", fig("mila", 130, 248), fig("teo", 270, 248, { anim: "wiebel" }))),
    b("Nog één! Teo vindt de mooiste. Twintig! Ze leggen de schelpen in een groot hart.", sc("avond", "strand", d("hartje", 200, 240, { s: 2 }), fig("teo", 100, 248, { anim: "spring" }), fig("mila", 310, 248, { spiegel: true }))),
  ]),
  v("kiko-is-weg", "Kiko is weg!", "6-7", [
    b("Het hek staat open. Waar is Kiko? Kiko is weg!", sc("dag", "gras", d("huis", 300, 220), fig("mila", 120), fig("teo", 200))),
    b("Mila roept: Kiko! Teo roept nog harder: KIKO!", sc("dag", "dorp", wolk, fig("mila", 140, 248), fig("teo", 250, 248, { anim: "spring" }))),
    b("Ze kijken bij de bakker. Geen Kiko. Ze kijken bij het plein. Geen Kiko.", sc("dag", "dorp", d("huis", 120, 220, { k: "#ffd6a5" }), d("huis", 300, 220, { k: "#bde0fe" }), fig("mila", 210, 248))),
    b("Daar zit een kat op de muur. En onder de muur... staat Kiko te kwispelen!", sc("dag", "dorp", d("kat", 270, 170), d("rots", 270, 230, { s: 1.4 }), fig("kiko", 150, 248, { anim: "wiebel" }))),
    b("Lina komt aanrennen. Hij wilde met de kat spelen, lacht ze.", sc("dag", "dorp", fig("lina", 250, 248), fig("kiko", 130, 248))),
    b("Thuis doet Teo het hek goed dicht. Klik. Kiko krijgt een knuffel. Waf!", sc("avond", "gras", d("huis", 300, 220, { v: "licht" }), fig("teo", 130), fig("kiko", 210), d("hartje", 170, 110))),
  ]),
  v("brief-voor-oma", "Een brief voor oma", "6-7", [
    b("Oma Rosa woont ver weg, in het oude land. Mila mist haar.", sc("dag", "binnen", fig("mila", 200, 245))),
    b("Ik schrijf oma een brief, zegt Mila. Met een tekening erbij.", sc("dag", "binnen", d("brief", 270, 230), fig("mila", 160, 245, { anim: "wiebel" }))),
    b("Lieve oma. Ik heb een nieuwe vriendin. Ze heet Lina. Kiko is weer groot geworden.", sc("dag", "binnen", d("brief", 200, 200, { s: 1.6 }))),
    b("Teo tekent de zon. En de zee. En Kiko. Kiko lijkt op een wolk met poten.", sc("dag", "binnen", fig("teo", 200, 245), d("wolk", 300, 120, { s: .6 }))),
    b("Ze doen de brief op de bus. Hij reist met een vliegtuig naar oma.", sc("dag", "dorp", zon, d("brief", 280, 110, { anim: "zweef" }), fig("mila", 140, 248), fig("teo", 210, 248))),
    b("Een week later belt oma. Ik heb jullie brief! Hij hangt op de koelkast.", sc("avond", "binnen", fig("oma", 200, 245, { anim: "wiebel" }), d("hartje", 120, 110), d("hartje", 280, 110))),
  ]),
  v("de-verdwenen-sok", "De verdwenen sok", "6-7", [
    b("De was hangt buiten aan de lijn. Er hangen tien sokken.", sc("dag", "gras", zon, d("huis", 320, 220), fig("mila", 120))),
    b("Mila telt. Negen sokken. Er is er één weg!", sc("dag", "gras", wolk, fig("mila", 150, 238, { anim: "wiebel" }), fig("teo", 240))),
    b("Heeft Kiko hem? Kiko kijkt heel lief. Waf? Nee, Kiko heeft hem niet.", sc("dag", "gras", fig("kiko", 200, 238))),
    b("Dan horen ze iets in de boom. Tjiep! Het is Nesto.", sc("dag", "gras", d("boom", 220, 230, { s: 1.4 }), fig("nesto", 220, 135, { s: .6, anim: "wiebel" }), fig("teo", 90))),
    b("Nesto heeft de sok in zijn nest gelegd. Lekker zacht, zegt Nesto.", sc("dag", "gras", d("boom", 200, 230, { s: 1.4 }), d("nest", 200, 120), fig("nesto", 200, 125, { s: .6 }))),
    b("Mila lacht. Hou hem maar, Nesto. Nu heeft het nest een warme deken.", sc("avond", "gras", d("boom", 260, 230, { s: 1.4 }), fig("nesto", 260, 135, { s: .6 }), fig("mila", 120), d("hartje", 190, 100))),
  ]),
  v("teo-en-het-donker", "Teo en het donker", "6-7", [
    b("Het licht is uit. Teo ligt in bed. Hij is een beetje bang.", sc("nacht", "binnen", fig("teo", 200, 245))),
    b("Op de muur is een grote schaduw. Met lange armen!", sc("nacht", "binnen", d("struik", 300, 200, { s: 1.4, k: "#33415c" }), fig("teo", 150, 245, { anim: "wiebel" }))),
    b("Mila komt met een zaklamp. Zullen we kijken wat het is?", sc("nacht", "binnen", d("lichtbundel", 160, 150), fig("mila", 120, 245), fig("teo", 260, 245))),
    b("Het is de plant bij het raam. Gewoon een plant!", sc("nacht", "binnen", d("struik", 280, 240, { s: 1.1 }), fig("teo", 150, 245, { anim: "spring" }))),
    b("Mila maakt met haar handen een schaduw. Een konijn! Een vogel! Teo lacht.", sc("nacht", "binnen", d("vogel", 260, 110, { v: "vlieg", k: "#33415c", anim: "zweef" }), fig("mila", 120, 245), fig("teo", 200, 245))),
    b("Kiko komt bij Teo liggen. Nu is het donker niet meer eng. Welterusten.", sc("nacht", "binnen", d("maan", 90, 80), fig("teo", 180, 245), fig("kiko", 270, 248, { spiegel: true }))),
  ]),
  v("opa-max-komt-logeren", "Opa Max komt logeren", "6-7", [
    b("Vandaag komt Opa Max! Teo en Mila wachten al vroeg bij de deur.", sc("dag", "dorp", zon, d("huis", 300, 220), fig("mila", 140, 248), fig("teo", 210, 248, { anim: "spring" }))),
    b("Daar is hij! Met een grote koffer en een pet op zijn hoofd.", sc("dag", "dorp", fig("opa", 200, 248, { anim: "wiebel" }))),
    b("In de koffer zit een cadeautje. Een vlieger, voor allebei!", sc("dag", "binnen", fig("opa", 130, 245), d("tekst", 260, 140, { v: "🪁" }), fig("teo", 280, 245))),
    b("Ze gaan naar het strand. De wind blaast hard. De vlieger gaat omhoog!", sc("dag", "strand", d("tekst", 260, 70, { v: "🪁", s: 2 }), fig("opa", 120, 248), fig("mila", 200, 248))),
    b("Opa vertelt over vroeger. Toen vloog hij ook een vlieger, met zijn eigen opa.", sc("avond", "strand", fig("opa", 140, 248), fig("teo", 230, 248), fig("mila", 300, 248))),
    b("Opa slaapt een week bij hen. Zeven nachten. Teo telt ze op zijn vingers.", sc("nacht", "binnen", ...nacht.slice(0, 3), fig("opa", 150, 245), fig("teo", 250, 245))),
  ]),
];

// ---------- 8-9 jaar: lezen gaat vlot, tafels en geld met centen ----------
const LEZERS: Verhaal[] = [
  v("geheim-van-de-vuurtoren", "Het geheim van de vuurtoren", "8-9", [
    b("Aan het eind van het strand staat een oude vuurtoren. Mila en Lina lopen er vaak langs. Waarom draait dat licht eigenlijk rond?", sc("avond", "strand", d("vuurtoren", 310, 240, { v: "aan" }), fig("mila", 120, 248), fig("lina", 190, 248))),
    b("Vandaag staat de deur open. Binnen zit een oude man met een kopje koffie. Hij is de wachter van de vuurtoren.", sc("dag", "binnen", fig("mila", 140, 245), fig("lina", 250, 245))),
    b("Willen jullie naar boven? vraagt hij. Ze tellen de treden: honderdtwaalf! Mila's benen worden er moe van.", sc("dag", "zee", d("toren", 200, 260, { s: 1.4 }), fig("lina", 120, 230, { s: .7 }), fig("mila", 280, 200, { s: .7 }))),
    b("Boven staat een enorme lamp met glas eromheen. Het glas buigt het licht, zodat het heel ver over zee schijnt.", sc("nacht", "zee", d("lichtbundel", 140, 120), d("vuurtoren", 140, 240, { v: "aan" }))),
    b("Elke vuurtoren knippert op zijn eigen manier, zegt de wachter. Zo weten schippers precies waar ze zijn. Het is een soort naam, van licht.", sc("nacht", "zee", d("boot", 300, 200), d("lichtbundel", 120, 120), d("vuurtoren", 120, 240, { v: "aan" }))),
    b("Lina telt de flitsen: drie keer kort, dan donker. Mila schrijft het op in haar schrift. Thuis zoekt ze uit welke vuurtorens er in het oude land staan.", sc("nacht", "strand", d("vuurtoren", 320, 240, { v: "aan" }), fig("mila", 130, 248), fig("lina", 200, 248))),
    b("Die avond kijkt Mila uit haar raam. Drie keer kort, dan donker. Welterusten, vuurtoren.", sc("nacht", "dorp", ...nacht, d("huis", 140, 220, { v: "licht" }), fig("mila", 260, 248))),
  ]),
  v("zakgeld-voor-een-vlieger", "Sparen voor een vlieger", "8-9", [
    b("In de winkel op de hoek hangt een vlieger in de vorm van een draak. Hij kost vier euro vijftig.", sc("dag", "dorp", d("huis", 200, 220, { k: "#ffd6a5" }), d("tekst", 200, 120, { v: "€ 4,50" }), fig("mila", 90, 248))),
    b("Mila kijkt in haar spaarpot. Twee munten van een euro, een munt van vijftig cent, en drie van tien cent. Drie euro tachtig.", sc("dag", "binnen", d("tekst", 260, 120, { v: "€ 3,80" }), fig("mila", 140, 245))),
    b("Hoeveel kom ik tekort? Vier euro vijftig min drie euro tachtig... zeventig cent!", sc("dag", "binnen", d("tekst", 200, 110, { v: "€ 0,70" , s: 1.4 }), fig("mila", 200, 245, { anim: "wiebel" }))),
    b("Mama heeft een klusje: de hond uitlaten, elke dag een week lang. Dat levert tien cent per keer op.", sc("dag", "gras", wolk, fig("mila", 140), fig("kiko", 230, 238, { anim: "spring" }))),
    b("Elke dag loopt Mila met Kiko een rondje. Maandag tien cent, dinsdag twintig. Zondag heeft ze er zeventig.", sc("avond", "dorp", fig("mila", 150, 248), fig("kiko", 240, 248), d("tekst", 200, 90, { v: "7 × 10 ct" }))),
    b("Precies genoeg! Mila telt het geld op de toonbank. Vier euro vijftig, alstublieft.", sc("dag", "dorp", d("huis", 260, 220, { k: "#ffd6a5" }), fig("mila", 140, 248, { anim: "spring" }))),
    b("Die middag vliegt de draak boven het strand. Teo mag ook even vasthouden. Zelf gespaard voelt extra fijn.", sc("dag", "strand", d("tekst", 240, 70, { v: "🐉", s: 2 }), fig("mila", 140, 248), fig("teo", 220, 248))),
  ]),
  v("de-markt", "De markt van zaterdag", "8-9", [
    b("Op zaterdag is er markt op het plein. Mila mag de boodschappen doen, samen met Lina. In haar hand heeft ze een briefje van tien euro.", sc("dag", "dorp", zon, fig("mila", 150, 248), fig("lina", 240, 248))),
    b("Op het lijstje staan: een kilo tomaten, zes eieren en een brood. Lina helpt met de woorden in de taal van het nieuwe land.", sc("dag", "dorp", d("kaart", 200, 160, { s: 1.2 }), fig("lina", 300, 248))),
    b("De tomaten kosten twee euro twintig. Het brood één euro vijftig. De eieren twee euro tien.", sc("dag", "dorp", d("appel", 120, 230), d("ei", 200, 236), d("ei", 212, 236), fig("mila", 300, 248))),
    b("Mila rekent in haar hoofd. Twee twintig plus één vijftig is drie zeventig. Plus twee tien is vijf euro tachtig.", sc("dag", "dorp", d("tekst", 200, 110, { v: "€ 5,80" }), fig("mila", 200, 248, { anim: "wiebel" }))),
    b("Hoeveel krijg je terug van tien euro? Lina weet het eerst: vier euro twintig!", sc("dag", "dorp", d("tekst", 200, 110, { v: "€ 4,20" }), fig("lina", 150, 248, { anim: "spring" }), fig("mila", 250, 248))),
    b("De marktkoopman telt het wisselgeld. Hij geeft een munt te weinig. Mila zegt het, beleefd. Oeps, sorry, zegt hij, en lacht.", sc("dag", "dorp", fig("mila", 150, 248), fig("lina", 230, 248))),
    b("Thuis maakt papa er een soep van. Die smaakt extra lekker, want Mila heeft alles zelf gekocht.", sc("avond", "binnen", fig("mila", 150, 245), fig("teo", 240, 245), d("hartje", 200, 120))),
  ]),
  v("oma-rosa-recept", "Het recept van Oma Rosa", "8-9", [
    b("Mila wil appeltaart bakken, net zoals bij oma. Maar het recept staat in oma's hoofd. Dus bellen ze haar op.", sc("dag", "binnen", fig("mila", 140, 245), fig("oma", 260, 245, { s: .8 }))),
    b("Oma Rosa zet haar telefoon tegen de suikerpot. We doen het samen, zegt ze. Pak maar een kom.", sc("dag", "binnen", fig("oma", 200, 245, { anim: "wiebel" }))),
    b("Tweehonderd gram boter, tweehonderd gram suiker, en vierhonderd gram bloem. Mila weegt alles af op de weegschaal.", sc("dag", "binnen", d("tekst", 200, 110, { v: "200 g" }), fig("mila", 200, 245))),
    b("Hoeveel appels? vraagt Mila. Zes, zegt oma. Maar hier zijn de appels groter. Dan neem je er vijf, zegt Opa Max vanaf de bank.", sc("dag", "binnen", d("appel", 120, 236), d("appel", 150, 236), d("appel", 180, 236), d("appel", 210, 236), d("appel", 240, 236), fig("opa", 320, 245))),
    b("Teo strooit kaneel. Een beetje veel kaneel. Dat is het geheime ingrediënt, lacht oma.", sc("dag", "binnen", fig("teo", 200, 245, { anim: "spring" }))),
    b("Een uur in de oven. Het hele huis ruikt naar oma's keuken. Kiko zit met zijn neus bij de ovendeur.", sc("avond", "binnen", fig("kiko", 200, 248, { anim: "wiebel" }), fig("mila", 300, 245))),
    b("Ze eten de taart en houden een stukje voor de camera omhoog. Oma doet alsof ze een hap neemt. Mmm, net zo lekker als de mijne!", sc("avond", "binnen", fig("oma", 150, 245), fig("mila", 250, 245), d("hartje", 200, 100))),
  ]),
  v("nesto-en-de-storm", "Nesto en de storm", "8-9", [
    b("Vannacht heeft het hard gestormd. De wind floot door de straten en de ramen rammelden.", sc("storm", "gras", d("regen", 200, 40), d("boom", 200, 230, { s: 1.3, r: 8 }))),
    b("'s Ochtends ligt de tuin vol takken. En onder de boom ligt... het nest van Nesto!", sc("dag", "gras", d("boom", 260, 230, { s: 1.3 }), d("nest", 140, 238), fig("mila", 70))),
    b("Nesto zit op een tak en kijkt verdrietig. Al mijn werk, zegt hij zacht.", sc("dag", "gras", d("boom", 200, 230, { s: 1.3 }), fig("nesto", 230, 140, { s: .6 }))),
    b("We helpen je, zegt Mila. Lina verzamelt takjes. Teo zoekt mos. Kiko brengt een stok die eigenlijk veel te groot is.", sc("dag", "gras", fig("lina", 100), fig("teo", 200), fig("kiko", 300, 238, { anim: "spring" }))),
    b("Nesto laat zien hoe het moet. Eerst de stevige takken in een kring. Dan de kleine ertussen geweven. En als laatste iets zachts.", sc("dag", "gras", d("nest", 200, 230, { s: 1.6 }), fig("nesto", 200, 120, { s: .5, anim: "zweef" }))),
    b("Met een ladder zet opa het nest terug, in een stevige vork van de boom, waar de wind er minder bij kan.", sc("dag", "gras", d("boom", 200, 230, { s: 1.3 }), d("nest", 230, 128), fig("opa", 110))),
    b("Die avond zit Nesto weer in zijn nest. Het is beter dan eerst, zegt hij. Omdat we het samen hebben gemaakt.", sc("avond", "gras", d("boom", 200, 230, { s: 1.3 }), fig("nesto", 230, 135, { s: .6 }), d("hartje", 300, 90))),
  ]),
  v("lina-en-de-tafel-van-zeven", "Lina en de tafel van zeven", "8-9", [
    b("Lina zucht. Morgen heeft ze een toets. De tafel van zeven. Die is het moeilijkst van allemaal, vindt ze.", sc("dag", "binnen", d("tekst", 260, 110, { v: "7 × ?" }), fig("lina", 160, 245))),
    b("Mila heeft een idee. Weet je wat ik doe? Ik maak er een liedje van.", sc("dag", "binnen", fig("mila", 140, 245, { anim: "wiebel" }), fig("lina", 250, 245))),
    b("Zeven, veertien, eenentwintig, achtentwintig! Ze klappen op elk getal. Teo klapt mee, ook al weet hij niet waarom.", sc("dag", "binnen", fig("mila", 110, 245), fig("lina", 200, 245), fig("teo", 290, 245, { anim: "spring" }))),
    b("Vijfendertig, tweeënveertig. Hier stopt Lina. Tweeënveertig is zes keer zeven, zegt Mila. Zes zevens, als zes dagen van de week.", sc("dag", "binnen", d("tekst", 200, 110, { v: "6 × 7 = 42" }), fig("lina", 200, 245))),
    b("En zeven keer zeven? Negenenveertig! Bijna vijftig, onthoudt Lina. Dan acht keer zeven: vijf, zes, zeven, acht. Zesenvijftig.", sc("dag", "binnen", d("tekst", 200, 110, { v: "8 × 7 = 56" }), fig("lina", 200, 245, { anim: "wiebel" }))),
    b("Ze oefenen nog één keer, heel snel. Kiko blaft bij elk goed antwoord. Waf! Waf!", sc("avond", "binnen", fig("kiko", 120, 248, { anim: "spring" }), fig("lina", 220, 245), fig("mila", 300, 245))),
    b("De volgende dag komt Lina blij thuis. Alles goed! En het liedje zat de hele dag in haar hoofd.", sc("dag", "dorp", zon, fig("lina", 200, 248, { anim: "spring" }), d("ster", 200, 100, { s: 2 }))),
  ]),
  v("een-vriend-voor-teo", "Een vriend voor Teo", "8-9", [
    b("Teo gaat in het nieuwe land naar school. Hij verstaat de juf nog niet zo goed. In de pauze staat hij alleen bij het hek.", sc("dag", "dorp", d("huis", 300, 220, { k: "#bde0fe" }), fig("teo", 140, 248))),
    b("Thuis vertelt hij het aan Mila. Mila weet hoe dat voelt. Dat had zij ook, in het begin.", sc("avond", "binnen", fig("teo", 150, 245), fig("mila", 250, 245))),
    b("Weet je wat hielp? zegt Mila. Ik nam iets mee om te laten zien. Dan hoef je niet veel te praten.", sc("avond", "binnen", fig("mila", 200, 245, { anim: "wiebel" }))),
    b("De volgende dag neemt Teo een tekening mee van Kiko. Kiko met een bal in zijn bek.", sc("dag", "binnen", fig("teo", 140, 245), fig("kiko", 260, 248))),
    b("Een jongen uit zijn klas kijkt mee. Perro! zegt hij en wijst. Hond, zegt Teo. Ze moeten allebei lachen.", sc("dag", "dorp", fig("teo", 170, 248, { anim: "spring" }), d("hartje", 230, 110))),
    b("Die pauze spelen ze samen met een bal. Voor voetbal heb je niet veel woorden nodig.", sc("dag", "gras", d("bal", 200, 236, { v: "stuiter" }), fig("teo", 120))),
    b("Thuis zegt Teo trots: ik heb een vriend. En ik ken nu tien woorden. Mila geeft hem een high five.", sc("avond", "binnen", fig("teo", 150, 245, { anim: "spring" }), fig("mila", 250, 245), d("ster", 200, 100, { s: 2 }))),
  ]),
];

// ---------- 10-12 jaar: meer uitdaging, wereldkennis, geld en plannen ----------
const OUDEREN: Verhaal[] = [
  v("de-kaart-van-opa-max", "De kaart van Opa Max", "10-12", [
    b("In een pakketje uit het oude land zit een opgevouwen kaart, met potlood getekend. Er staat een briefje bij van Opa Max: Toen ik zo oud was als jij, woonde ik een jaar in jullie stad. Ik heb iets verstopt. Volg de kaart.", sc("dag", "binnen", d("kaart", 200, 200, { s: 1.6 }), fig("mila", 330, 245))),
    b("Mila en Lina vouwen de kaart open op de keukentafel. Er staat een kompasroos op, een kerk, de fontein op het plein en een rij stippen naar het noorden. Lina herkent het meteen. Die fontein staat er nog!", sc("dag", "binnen", d("kaart", 200, 160, { s: 1.4 }), fig("lina", 90, 245), fig("mila", 310, 245, { spiegel: true }))),
    b("Bij de fontein pakt Mila het kompas dat opa erbij deed. De naald wijst altijd naar het noorden, omdat de aarde zelf een soort grote magneet is. Honderd stappen noord, staat op de kaart.", sc("dag", "dorp", zon, d("toren", 300, 220, { s: .8 }), fig("mila", 150, 248), fig("lina", 220, 248))),
    b("Na honderd stappen staan ze voor een muur met een oude, losse steen. Maar die steen zit muurvast. Opa's stappen waren groter dan die van ons, zegt Lina slim. Ze lopen nog een stukje verder.", sc("dag", "dorp", d("rots", 220, 236, { s: 1.6 }), fig("mila", 110, 248, { anim: "wiebel" }), fig("lina", 320, 248))),
    b("Daar! Achter een losse steen zit een blikje, roestig aan de buitenkant. Binnenin ligt een knikker, een foto van een jongen met een pet, en een briefje in krullerige letters.", sc("dag", "dorp", d("tekst", 200, 140, { v: "🫙", s: 2 }), fig("mila", 120, 248), fig("lina", 290, 248))),
    b("Op het briefje staat: Wie dit vindt, is een echte ontdekkingsreiziger. Leg er iets van jezelf bij, voor de volgende. Mila legt er een schelp bij van het strand, Lina een haarelastiek.", sc("avond", "dorp", fig("mila", 150, 248), fig("lina", 240, 248), d("hartje", 200, 100))),
    b("Die avond bellen ze met opa. Hij lacht zo hard dat zijn pet scheef zakt. Zestig jaar heeft dat blikje gewacht, zegt hij. Nu is het weer een geheim, maar dan van jullie.", sc("avond", "binnen", fig("opa", 200, 245, { anim: "wiebel" }), d("hartje", 120, 110), d("hartje", 280, 110))),
  ]),
  v("budget-voor-omas-bezoek", "Een feest met vijfentwintig euro", "10-12", [
    b("Over twee weken komen Oma Rosa en Opa Max op bezoek. Mila wil een welkomstfeest geven. Mama zegt: prima, maar je krijgt een budget. Vijfentwintig euro, en jij beslist.", sc("dag", "binnen", d("tekst", 200, 100, { v: "€ 25,00", s: 1.4 }), fig("mila", 200, 245))),
    b("Mila maakt een lijst met alles wat ze wil: een taart van de bakker voor twaalf euro, slingers voor zes euro, ballonnen voor vier, bloemen voor zeven en een cadeautje voor vijf. Ze telt op. Vierendertig euro. Dat is negen euro te veel.", sc("dag", "binnen", d("brief", 200, 180, { s: 1.6 }), fig("mila", 320, 245, { anim: "wiebel" }))),
    b("Lina helpt schrappen. Wat is het belangrijkst? Oma houdt van bloemen, dus die blijven. Slingers kunnen ze zelf maken van gekleurd papier. Dat scheelt zes euro, het papier kost maar één.", sc("dag", "binnen", fig("lina", 140, 245), fig("mila", 260, 245))),
    b("De taart is het moeilijkst. Twaalf euro is veel. Dan bakken we hem zelf, met oma's recept, zegt Mila. De ingrediënten kosten samen vier euro vijftig. Weer zeven vijftig bespaard.", sc("dag", "binnen", d("appel", 160, 236), d("appel", 190, 236), d("ei", 230, 238), fig("mila", 300, 245))),
    b("Nieuwe rekensom: bloemen zeven, papier één, ballonnen vier, taart vier vijftig, cadeautje vijf. Samen éénentwintig euro vijftig. Er blijft drie euro vijftig over.", sc("dag", "binnen", d("tekst", 200, 110, { v: "€ 21,50", s: 1.3 }), fig("lina", 120, 245), fig("mila", 290, 245, { anim: "spring" }))),
    b("Wat doe je met de rest? vraagt mama. Mila denkt na. Sparen, besluit ze, voor als wij een keer naar opa en oma gaan. Mama knikt. Dat is precies wat een goed budget doet: ruimte laten voor later.", sc("avond", "binnen", fig("mila", 200, 245), d("hartje", 200, 110))),
    b("Op de dag van het bezoek hangen er zelfgemaakte slingers, staat er een scheve maar heerlijke taart, en krijgt oma bloemen. Oma Rosa pinkt een traantje weg. Het mooiste feest dat ik ooit heb gehad.", sc("dag", "binnen", fig("oma", 120, 245), fig("opa", 200, 245), fig("mila", 290, 245, { anim: "spring" }), d("hartje", 200, 90))),
  ]),
  v("opa-max-en-het-water", "Opa Max en het water", "10-12", [
    b("Het heeft al vier maanden niet geregend. Het gras is geel en in het dorp hangt een bord: water sparen, alstublieft. Mila vertelt het aan Opa Max, tijdens het videobellen.", sc("dag", "zand", zon, d("boom", 300, 230, { v: "olijf" }), fig("mila", 150, 240))),
    b("Opa grinnikt. Grappig, zegt hij. Bij ons in het oude land is het probleem juist andersom. Een groot deel van het land ligt lager dan de zee. Zonder dijken zouden we natte voeten hebben.", sc("storm", "binnen", d("regen", 95, 60), fig("opa", 230, 245))),
    b("Opa vertelt over de grote overstroming van vroeger, toen hij nog klein was. Het water kwam 's nachts. Daarna besloot het land: dit mag nooit meer gebeuren. Er kwamen enorme dammen en dijken, die de zee tegenhouden.", sc("storm", "zee", d("golf", 120, 200), d("golf", 260, 220), d("vuurtoren", 330, 240))),
    b("Hier ziet het water er heel anders uit, zegt Lina later. Haar opa vertelde haar over oude waterputten en kanalen die de Moren hier meer dan duizend jaar geleden hebben gegraven, om de velden te bevloeien.", sc("dag", "zand", zon, fig("lina", 150, 240), d("boom", 300, 230, { v: "olijf" }))),
    b("Mila denkt na. In het ene land vecht je tegen te veel water, in het andere tegen te weinig. Maar overal zijn mensen slim geweest om ermee te leven.", sc("avond", "strand", fig("mila", 200, 248))),
    b("Thuis bedenkt ze een plan. Een emmer in de douche, om het koude water op te vangen dat anders weg zou lopen. Daarmee geeft Teo de planten water. Kiko krijgt er ook een slokje van.", sc("dag", "binnen", fig("teo", 140, 245), fig("kiko", 250, 248, { anim: "wiebel" }))),
    b("Opa Max is trots als hij het hoort. Weet je, zegt hij, water is overal belangrijk. Alleen het verhaal is anders. En nu ken jij ze allebei.", sc("avond", "binnen", fig("opa", 200, 245), d("hartje", 200, 110))),
  ]),
  v("sterren-boven-twee-landen", "De sterren boven twee landen", "10-12", [
    b("Op een heldere avond ligt Mila op het dak van de schuur, samen met Lina. Hier is de lucht zo donker dat je honderden sterren ziet. Veel meer dan in de stad van het oude land.", sc("nacht", "dorp", ...nacht, d("ster", 200, 80), d("ster", 100, 110), fig("mila", 150, 248), fig("lina", 240, 248))),
    b("Lina wijst. Zie je die zeven sterren die samen een steelpan vormen? Dat is de Grote Beer. En als je de twee sterren aan het eind vijf keer verlengt, kom je bij de Poolster.", sc("nacht", "dorp", d("ster", 90, 100), d("ster", 130, 90), d("ster", 170, 95), d("ster", 205, 80), d("ster", 220, 110), d("ster", 260, 115), d("ster", 255, 80), d("ster", 330, 40, { s: 1.6 }))),
    b("De Poolster staat bijna precies boven de noordpool van de aarde. Daarom lijkt hij stil te staan, terwijl alle andere sterren er langzaam omheen draaien. Zeelieden vonden er vroeger de weg mee.", sc("nacht", "zee", d("ster", 200, 40, { s: 2 }), d("boot", 200, 200))),
    b("Mila belt Oma Rosa. Oma, ga naar buiten. Kijk naar het noorden. Even later hoort ze oma's stem: ik zie hem! Die heldere, daar boven het dak van de buren.", sc("nacht", "dorp", d("ster", 300, 40, { s: 2 }), fig("oma", 200, 248))),
    b("Het is wonderlijk: oma staat meer dan tweeduizend kilometer verderop, maar ze kijken naar dezelfde ster. Alleen staat hij bij oma iets hoger aan de hemel, omdat zij verder naar het noorden woont.", sc("nacht", "lucht", d("ster", 200, 40, { s: 2 }), fig("mila", 100, 250), fig("oma", 300, 250))),
    b("Het licht van de Poolster is honderden jaren onderweg geweest voor het hun ogen bereikt. Het vertrok toen nog niemand van hun familie geboren was.", sc("nacht", "dorp", d("ster", 200, 50, { s: 2 }), d("lichtbundel", 200, 60, { r: 90 }))),
    b("Voortaan spreken ze af: als je elkaar mist, kijk je naar de Poolster. Die avond zegt Mila zachtjes: welterusten, oma. En ergens ver weg zegt iemand precies hetzelfde terug.", sc("nacht", "dorp", ...nacht, d("hartje", 200, 120), fig("mila", 200, 248))),
  ]),
  v("de-oude-olijfboom", "De oude olijfboom", "10-12", [
    b("Achter het dorp, op een heuvel vol stenen, staat een olijfboom met een stam zo dik dat Mila, Lina en Teo hem samen niet kunnen omarmen. De stam is gedraaid als een touw.", sc("dag", "zand", zon, d("boom", 200, 230, { v: "olijf", s: 1.8 }), fig("teo", 90, 240, { s: .8 }))),
    b("Lina's buurman komt elk jaar de olijven plukken. Deze boom is ouder dan het dorp, vertelt hij. Misschien wel vijfhonderd jaar. Hij was er al voordat de kerk werd gebouwd.", sc("dag", "zand", d("boom", 260, 230, { v: "olijf", s: 1.6 }), fig("lina", 110, 240))),
    b("Hoe kan een boom zo oud worden? vraagt Mila. Olijfbomen zijn taai, zegt hij. Ze hebben weinig water nodig, en zelfs als de stam van binnen hol wordt, groeien er nieuwe takken uit.", sc("dag", "zand", d("boom", 200, 230, { v: "olijf", s: 1.6 }), fig("mila", 330, 240))),
    b("Ze mogen helpen. Met lange stokken tikken ze tegen de takken. De olijven vallen op een groot net op de grond. Het klinkt als hagel.", sc("dag", "zand", d("boom", 200, 230, { v: "olijf", s: 1.6 }), d("appel", 160, 230, { s: .6 }), d("appel", 230, 232, { s: .6 }), fig("mila", 80, 240), fig("lina", 320, 240))),
    b("Teo stopt een olijf in zijn mond en trekt een gek gezicht. Bah! Rauwe olijven zijn bitter. Ze moeten eerst weken in zout water liggen, of naar de pers om er olie van te maken.", sc("dag", "zand", fig("teo", 200, 240, { anim: "spring" }))),
    b("Bij de pers zien ze hoe de olijven worden fijngemalen. Er komt een groen-gouden straaltje uit. Voor één liter olie zijn ongeveer vijf kilo olijven nodig. Al dat werk, voor één fles.", sc("dag", "binnen", d("tekst", 200, 120, { v: "5 kg → 1 L", s: 1.3 }), fig("mila", 300, 245))),
    b("Mila stuurt een flesje naar Opa Max en Oma Rosa. Op het etiket schrijft ze: van een boom die al vijfhonderd jaar wacht op mensen die geduld hebben. Net als jullie.", sc("avond", "zand", d("boom", 200, 230, { v: "olijf", s: 1.6 }), fig("mila", 330, 240), d("hartje", 330, 110))),
  ]),
  v("nesto-en-de-ooievaars", "Nesto en de ooievaars", "10-12", [
    b("Op de toren van de kerk staat een enorm nest van takken. Er wonen ooievaars in, met lange rode poten en een snavel als een schaar. Nesto is er stiekem een beetje jaloers op.", sc("dag", "dorp", d("toren", 200, 230), d("nest", 200, 90, { s: 1.4 }), d("vogel", 200, 80, { k: "#ffffff", s: 1.4 }), fig("nesto", 330, 248, { s: .6 }))),
    b("Lina vertelt dat deze ooievaars elk jaar een enorme reis maken. In de zomer vliegen sommige helemaal naar het noorden, tot in het oude land van Mila. In de winter komen ze terug, of vliegen ze door naar Afrika.", sc("dag", "lucht", d("vogel", 120, 120, { v: "vlieg", k: "#fff", s: 1.3, anim: "zweef" }), d("vogel", 220, 90, { v: "vlieg", k: "#fff", s: 1.3, anim: "zweef" }), d("vogel", 300, 130, { v: "vlieg", k: "#fff", s: 1.3, anim: "zweef" }))),
    b("Hoe weten ze de weg? vraagt Mila. Ze kijken naar de zon en de sterren, ze voelen het magnetisch veld van de aarde, en ze herkennen rivieren en bergen. En jonge ooievaars vliegen gewoon mee met de ouderen.", sc("dag", "lucht", d("zon", 320, 50), d("berg", 200, 260), d("vogel", 150, 100, { v: "vlieg", k: "#fff", anim: "zweef" }))),
    b("Ze zweven op warme lucht die opstijgt van de grond, zoals een zweefvliegtuig. Zo hoeven ze bijna niet met hun vleugels te klapperen, en kunnen ze honderden kilometers per dag afleggen.", sc("dag", "lucht", d("vogel", 200, 120, { v: "vlieg", k: "#fff", s: 1.8, anim: "zweef" }), d("wolk", 80, 60, { anim: "drijf" }))),
    b("Nesto zucht. Ik vlieg nooit verder dan het plein. Mila lacht. Wij zijn ook een soort trekvogels, Nesto. Wij zijn ook verhuisd, van het noorden naar het zuiden.", sc("avond", "dorp", fig("nesto", 140, 248, { s: .7 }), fig("mila", 250, 248))),
    b("Maar wij hebben twee nesten, zegt Mila. Een hier, en een bij oma en opa. Dat is niet minder thuis. Dat is dubbel thuis.", sc("avond", "dorp", d("huis", 110, 220, { v: "licht" }), d("huis", 290, 220, { v: "licht", k: "#ffd6a5" }), d("hartje", 200, 110))),
    b("De volgende ochtend vliegen de ooievaars weg, hoog boven het dorp. Nesto vliegt een stukje mee, tot aan de rand van de heuvel. Goede reis! roept hij. Tot volgend jaar!", sc("dag", "lucht", zon, d("vogel", 260, 90, { v: "vlieg", k: "#fff", s: 1.3, anim: "zweef" }), d("vogel", 320, 70, { v: "vlieg", k: "#fff", s: 1.3, anim: "zweef" }), fig("nesto", 140, 200, { s: .7, anim: "zweef" }))),
  ]),
  v("twee-talen-in-een-hoofd", "Twee talen in één hoofd", "10-12", [
    b("Mila wordt wakker van een droom. Ze droomde over school en over Lina, en ineens beseft ze iets vreemds: de hele droom was in de taal van het nieuwe land.", sc("nacht", "binnen", d("maan", 90, 80), fig("mila", 220, 245))),
    b("Aan het ontbijt vertelt ze het. Papa lacht. Dat betekent dat je hoofd het niet meer hoeft te vertalen. De nieuwe taal woont er nu gewoon.", sc("dag", "binnen", fig("mila", 140, 245), fig("teo", 240, 245))),
    b("Maar die middag, bij het videobellen met Oma Rosa, zoekt Mila ineens naar een woord. Hoe heet dat ook alweer, dat ding om eieren mee te klutsen? Het Nederlandse woord is gewoon weg.", sc("dag", "binnen", fig("mila", 140, 245, { anim: "wiebel" }), fig("oma", 270, 245, { s: .8 }))),
    b("Mila schrikt. Verlies ik mijn oude taal nu? Oma Rosa schudt haar hoofd. Nee hoor, zegt ze. Een taal is als een fiets. Als je hem een tijdje niet gebruikt, gaat hij wat stroef. Maar je verleert het nooit.", sc("dag", "binnen", fig("oma", 200, 245))),
    b("Wetenschappers hebben ontdekt dat kinderen die twee talen spreken vaak flexibeler leren denken. Ze wisselen steeds tussen twee manieren om naar de wereld te kijken. Dat is net een sport voor je hersenen.", sc("dag", "binnen", d("tekst", 140, 110, { v: "hallo" }), d("tekst", 260, 110, { v: "hola" }), fig("mila", 200, 245))),
    b("Mila bedenkt een plan. Op zondag is het thuis Nederlandse dag: dan lezen ze voor in het Nederlands, en leert Teo Oma Rosa een nieuw woord in de taal van het nieuwe land. Een ruil.", sc("avond", "binnen", fig("teo", 130, 245), fig("oma", 270, 245, { s: .8 }), d("hartje", 200, 110))),
    b("O ja, zegt oma nog, voordat ze ophangt. Dat ding om eieren te klutsen heet een garde. Mila lacht en schrijft het op. Twee talen in één hoofd. Er past nog genoeg bij.", sc("avond", "binnen", fig("mila", 200, 245, { anim: "spring" }), d("ster", 200, 100, { s: 2 }))),
  ]),
];

export const VERHALEN: Record<AgeBand, Verhaal[]> = { "3-5": KLEUTERS, "6-7": BEGINNERS, "8-9": LEZERS, "10-12": OUDEREN };

// Dagnummer van een datum (lokale tijd), zodat het verhaal om middernacht wisselt.
export function dagNummer(datum = new Date()) {
  return Math.floor(Date.UTC(datum.getFullYear(), datum.getMonth(), datum.getDate()) / 86400000);
}
export const vandaagSleutel = (datum = new Date()) => String(dagNummer(datum));

// Het verhaal van de dag: voor iedereen in dezelfde leeftijdsgroep hetzelfde (dan hoeft de stem het maar één keer te maken).
export function verhaalVanDeDag(band: AgeBand, datum = new Date()): Verhaal {
  const lijst = VERHALEN[band] ?? KLEUTERS;
  return lijst[dagNummer(datum) % lijst.length];
}

// Het verhaal in de gevraagde taal (nu alleen Nederlands; Spaans zodra `es` is ingevuld).
export function inTaal(vh: Verhaal, taal: string): { verhaal: Boekje; taal: string } {
  if (taal === "es" && vh.es && vh.es.teksten.length === vh.bladzijden.length) {
    return { taal: "es", verhaal: { ...vh, titel: vh.es.titel, bladzijden: vh.bladzijden.map((p, i) => ({ ...p, tekst: vh.es!.teksten[i] })) } };
  }
  return { taal: "nl", verhaal: vh };
}

export const alleVerhalen = () => Object.values(VERHALEN).flat();
