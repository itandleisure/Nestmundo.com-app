// Voorleesboekjes: eigen verhaaltjes van Nestmundo (zelf geschreven, eigen figuren, vrij van rechten van anderen).
// Elke bladzijde heeft een plaatje en een stukje tekst. De app leest voor (of de stem van papa, mama, opa of oma)
// en slaat de bladzijde om als de stem klaar is. Alles staat hier in de code, dus het werkt zonder internet.
//
// Nieuw boekje erbij? Voeg het onderaan toe. Houd de tekst per leeftijdsgroep:
// 3-5 één of twee korte zinnen, 6-7 korte zinnen met makkelijke woorden, 8-9 een paar zinnen, 10-12 een alinea.
// Let op: verander je de tekst van een bladzijde, dan passen opnames die gezinnen al maakten misschien niet meer.

import type { AgeBand } from "../../../lib/ageBands";

export type Soort =
  | "vogel" | "nest" | "ei" | "boom" | "struik" | "bloem" | "zon" | "maan" | "ster" | "wolk" | "regen" | "berg" | "rots"
  | "huis" | "vuurtoren" | "toren" | "boot" | "vis" | "slak" | "egel" | "hond" | "kat" | "bal" | "appel" | "mens"
  | "kaart" | "brief" | "blad" | "lichtbundel" | "golf" | "hartje" | "tekst" | "figuur" | "vallster";

export interface Ding {
  t: Soort;
  x: number;
  y: number;
  s?: number;          // grootte (1 = normaal)
  k?: string;          // kleur
  k2?: string;         // tweede kleur (haar, dak, kuif)
  v?: string;          // variant, bijv. "vlieg", "herfst", "lang bril", "aan"
  r?: number;          // draaien in graden
  spiegel?: boolean;   // andere kant op kijken
  anim?: "zweef" | "wiebel" | "spring" | "drijf" | "val";
}

export interface Tafereel {
  lucht: "dag" | "avond" | "nacht" | "storm";
  grond: "gras" | "bos" | "herfst" | "zand" | "strand" | "zee" | "binnen" | "dorp" | "lucht";
  dingen: Ding[];
}

export interface Bladzijde { tekst: string; plaatje: Tafereel }

export interface Boekje {
  id: string;
  titel: string;
  groep: AgeBand;
  bladzijden: Bladzijde[];
}

const PIP = "#f4a261", MAMA = "#e76f51", PAPA = "#2a9d8f", BRAM = "#c68b59";

export const BOEKJES: Boekje[] = [
  {
    id: "pip-vliegt-uit", titel: "Pip vliegt uit", groep: "3-5",
    bladzijden: [
      { tekst: "Dit is Pip. Pip woont in een nest, hoog in de boom.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "wolk", x: 320, y: 45, anim: "drijf" },
        { t: "boom", x: 210, y: 240, s: 1.35 }, { t: "nest", x: 250, y: 118 }, { t: "vogel", x: 250, y: 108, k: PIP, anim: "wiebel" },
        { t: "bloem", x: 70, y: 235 }, { t: "bloem", x: 340, y: 228, k: "#f6bd60" }] } },
      { tekst: "Mama vliegt. Papa vliegt. Pip kijkt.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "wolk", x: 90, y: 60, anim: "drijf" }, { t: "boom", x: 300, y: 250, s: 1.35 },
        { t: "nest", x: 340, y: 128 }, { t: "vogel", x: 338, y: 118, k: PIP, spiegel: true },
        { t: "vogel", x: 110, y: 120, s: 1.4, k: MAMA, v: "vlieg", anim: "zweef" }, { t: "vogel", x: 190, y: 80, s: 1.4, k: PAPA, v: "vlieg", anim: "zweef" }] } },
      { tekst: "Pip klappert met de vleugels. Flap, flap, flap!", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 340, y: 50 }, { t: "boom", x: 180, y: 250, s: 1.35 }, { t: "nest", x: 220, y: 128 },
        { t: "vogel", x: 220, y: 112, s: 1.2, k: PIP, v: "vlieg", anim: "spring" }] } },
      { tekst: "Oei! Pip valt... zacht in de bloemen.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "boom", x: 320, y: 250, s: 1.35 }, { t: "struik", x: 110, y: 236, s: 1.3 },
        { t: "bloem", x: 150, y: 238 }, { t: "bloem", x: 175, y: 240, k: "#f6bd60" }, { t: "bloem", x: 200, y: 236, k: "#9d4edd" },
        { t: "bloem", x: 225, y: 240 }, { t: "vogel", x: 188, y: 212, k: PIP, r: -20, anim: "wiebel" }] } },
      { tekst: "Nog een keer. Flap, flap... Pip vliegt!", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 70, y: 55 }, { t: "wolk", x: 300, y: 60, anim: "drijf" },
        { t: "vogel", x: 200, y: 140, s: 1.6, k: PIP, v: "vlieg", anim: "zweef" },
        { t: "bloem", x: 60, y: 238 }, { t: "bloem", x: 340, y: 238, k: "#9d4edd" }] } },
      { tekst: "Hoog in de lucht zingt Pip: tjiep, tjiep, hoera!", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "wolk", x: 80, y: 70, anim: "drijf" }, { t: "wolk", x: 330, y: 50, s: .8, anim: "drijf" },
        { t: "vogel", x: 120, y: 150, s: 1.3, k: MAMA, v: "vlieg", anim: "zweef" }, { t: "vogel", x: 200, y: 110, s: 1.3, k: PIP, v: "vlieg", anim: "zweef" },
        { t: "vogel", x: 280, y: 150, s: 1.3, k: PAPA, v: "vlieg", anim: "zweef" }, { t: "hartje", x: 230, y: 70 }] } },
      { tekst: "Moe en blij gaat Pip slapen. Welterusten, Pip.", plaatje: { lucht: "nacht", grond: "gras", dingen: [
        { t: "maan", x: 80, y: 60 }, { t: "ster", x: 150, y: 40 }, { t: "ster", x: 330, y: 30 }, { t: "ster", x: 370, y: 80 }, { t: "ster", x: 40, y: 120 },
        { t: "boom", x: 230, y: 250, s: 1.35 }, { t: "nest", x: 270, y: 128 },
        { t: "vogel", x: 255, y: 118, s: .9, k: MAMA }, { t: "vogel", x: 270, y: 116, k: PIP }, { t: "vogel", x: 288, y: 118, s: .9, k: PAPA, spiegel: true }] } },
    ],
  },
  {
    id: "waar-is-de-rode-bal", titel: "Waar is de rode bal?", groep: "3-5",
    bladzijden: [
      { tekst: "Dit is Bram de hond. Bram heeft een rode bal.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 340, y: 50 }, { t: "huis", x: 80, y: 205 }, { t: "hond", x: 210, y: 235, s: 1.6, k: BRAM }, { t: "bal", x: 300, y: 235, s: 1.2 }] } },
      { tekst: "Bram gooit de bal. Hup! Weg is de bal.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "wolk", x: 100, y: 50, anim: "drijf" }, { t: "hond", x: 120, y: 235, s: 1.6, k: BRAM, anim: "spring" }, { t: "bal", x: 320, y: 90, v: "stuiter" }] } },
      { tekst: "Is de bal bij de slak? Nee, dat is een rode bloem.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "hond", x: 90, y: 235, s: 1.3, k: BRAM }, { t: "slak", x: 220, y: 236, s: 1.5, anim: "wiebel" }, { t: "bloem", x: 320, y: 240, s: 1.6, k: "#e63946" }] } },
      { tekst: "Is de bal bij de vis? Nee, dat is een rode boot.", plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "boot", x: 300, y: 196, s: 1.3, k: "#e63946" }, { t: "vis", x: 180, y: 200, s: 1.2, anim: "zweef" },
        { t: "golf", x: 200, y: 180 }, { t: "hond", x: 90, y: 245, s: 1.3, k: BRAM }] } },
      { tekst: "Is de bal bij de egel? Nee, dat is een rode appel.", plaatje: { lucht: "dag", grond: "bos", dingen: [
        { t: "boom", x: 330, y: 220, s: 1.1 }, { t: "egel", x: 220, y: 235, s: 1.6 }, { t: "appel", x: 290, y: 236, s: 1.2 }, { t: "hond", x: 90, y: 238, s: 1.3, k: BRAM }] } },
      { tekst: "Kijk, daar in de struik! Daar is de rode bal!", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "struik", x: 260, y: 236, s: 1.8 }, { t: "bal", x: 262, y: 206, anim: "wiebel" }, { t: "hond", x: 110, y: 236, s: 1.5, k: BRAM, anim: "spring" }] } },
      { tekst: "Bram is blij. Woef, woef!", plaatje: { lucht: "avond", grond: "gras", dingen: [
        { t: "zon", x: 330, y: 150, s: 1.2 }, { t: "huis", x: 70, y: 205, v: "licht" }, { t: "hond", x: 210, y: 236, s: 1.7, k: BRAM, anim: "spring" },
        { t: "bal", x: 285, y: 236 }, { t: "hartje", x: 255, y: 120 }] } },
    ],
  },
  {
    id: "het-nest-aan-zee", titel: "Het nest aan zee", groep: "6-7",
    bladzijden: [
      { tekst: "Het wordt koud in het bos. De blaadjes vallen van de boom.", plaatje: { lucht: "storm", grond: "herfst", dingen: [
        { t: "wolk", x: 100, y: 50, k: "#dfe3ea", anim: "drijf" }, { t: "boom", x: 220, y: 240, s: 1.35, v: "herfst" }, { t: "nest", x: 262, y: 130 },
        { t: "vogel", x: 262, y: 120, k: PIP }, { t: "blad", x: 120, y: 120 }, { t: "blad", x: 330, y: 90, k: "#d4542b" }, { t: "blad", x: 80, y: 180, k: "#f0a330" }] } },
      { tekst: "Papa vogel zegt: \"We gaan verhuizen. Naar een land waar de zon schijnt.\"", plaatje: { lucht: "storm", grond: "herfst", dingen: [
        { t: "boom", x: 200, y: 240, s: 1.35, v: "kaal" }, { t: "nest", x: 230, y: 140 },
        { t: "vogel", x: 212, y: 130, k: PAPA, s: 1.2 }, { t: "vogel", x: 240, y: 128, k: PIP, spiegel: true }, { t: "zon", x: 350, y: 60, s: .6 }] } },
      { tekst: "Tjip is een beetje bang. Tjip kent daar niemand.", plaatje: { lucht: "avond", grond: "herfst", dingen: [
        { t: "boom", x: 200, y: 240, s: 1.35, v: "kaal" }, { t: "nest", x: 230, y: 140 }, { t: "vogel", x: 230, y: 128, s: 1.2, k: PIP, r: -8 }] } },
      { tekst: "Ze vliegen over de bergen. Ze vliegen over de zee. Het is een lange reis.", plaatje: { lucht: "dag", grond: "zee", dingen: [
        { t: "berg", x: 110, y: 160 }, { t: "berg", x: 230, y: 160, s: .7, k: "#a3acbd" }, { t: "golf", x: 120, y: 200 }, { t: "golf", x: 300, y: 230 },
        { t: "vogel", x: 230, y: 90, k: PAPA, s: 1.1, v: "vlieg", anim: "zweef" }, { t: "vogel", x: 280, y: 110, k: PIP, v: "vlieg", anim: "zweef" },
        { t: "vogel", x: 320, y: 85, k: MAMA, s: 1.1, v: "vlieg", anim: "zweef" }] } },
      { tekst: "Daar is het nieuwe land. Het zand is warm en de zee is blauw.", plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "zon", x: 330, y: 55 }, { t: "boom", x: 70, y: 240, s: 1.1, v: "olijf" }, { t: "golf", x: 220, y: 185 },
        { t: "vogel", x: 220, y: 236, k: PIP, anim: "spring" }, { t: "vogel", x: 270, y: 236, s: 1.2, k: MAMA, spiegel: true }] } },
      { tekst: "Een vogel met een rode kuif kijkt naar Tjip. \"¡Hola!\" zegt de vogel. Tjip snapt het niet.", plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "vogel", x: 150, y: 236, s: 1.4, k: PIP }, { t: "vogel", x: 260, y: 236, s: 1.4, k: "#6c757d", k2: "#e63946", spiegel: true, anim: "wiebel" },
        { t: "tekst", x: 260, y: 160, v: "¡Hola!" }] } },
      { tekst: "Dan zegt Tjip ook: \"¡Hola!\" Ze moeten allebei lachen.", plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "vogel", x: 160, y: 236, s: 1.4, k: PIP, anim: "spring" }, { t: "vogel", x: 240, y: 236, s: 1.4, k: "#6c757d", k2: "#e63946", spiegel: true, anim: "spring" },
        { t: "tekst", x: 160, y: 160, v: "¡Hola!" }, { t: "hartje", x: 200, y: 140 }] } },
      { tekst: "Samen bouwen ze een nest aan zee. Nu heeft Tjip een vriend.", plaatje: { lucht: "avond", grond: "strand", dingen: [
        { t: "zon", x: 320, y: 140, s: 1.2 }, { t: "boom", x: 150, y: 240, s: 1.2, v: "olijf" }, { t: "nest", x: 150, y: 150 },
        { t: "vogel", x: 135, y: 140, k: PIP }, { t: "vogel", x: 165, y: 140, k: "#6c757d", k2: "#e63946", spiegel: true }] } },
    ],
  },
  {
    id: "sam-neemt-de-tijd", titel: "Sam neemt de tijd", groep: "6-7",
    bladzijden: [
      { tekst: "Sam de slak is langzaam. Heel, heel langzaam.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "slak", x: 200, y: 236, s: 2 }, { t: "bloem", x: 330, y: 238 }, { t: "struik", x: 70, y: 236 }] } },
      { tekst: "Bram de hond rent voorbij. \"Kom op, Sam!\" Maar Sam kan niet rennen.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "slak", x: 110, y: 236, s: 1.5 }, { t: "hond", x: 270, y: 236, s: 1.5, k: BRAM, anim: "spring" }] } },
      { tekst: "Pip vliegt voorbij. \"Kom op, Sam!\" Maar Sam kan niet vliegen.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "wolk", x: 300, y: 50, anim: "drijf" }, { t: "slak", x: 130, y: 236, s: 1.5 }, { t: "vogel", x: 270, y: 110, s: 1.3, k: PIP, v: "vlieg", anim: "zweef" }] } },
      { tekst: "Sam kruipt verder. Dan ziet Sam iets in het gras. Een klein blauw ei.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "slak", x: 140, y: 236, s: 1.5 }, { t: "ei", x: 250, y: 232, s: 1.8, k: "#bde0fe", anim: "wiebel" }, { t: "bloem", x: 300, y: 236, k: "#f6bd60" }] } },
      { tekst: "\"Dat ei is uit het nest gevallen!\" roept Sam. Bram en Pip komen kijken.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "boom", x: 340, y: 250, s: 1.2 }, { t: "slak", x: 110, y: 236, s: 1.3 }, { t: "ei", x: 180, y: 234, s: 1.5 },
        { t: "hond", x: 250, y: 236, s: 1.2, k: BRAM, spiegel: true }, { t: "vogel", x: 200, y: 150, k: PIP, v: "vlieg", anim: "zweef" }] } },
      { tekst: "Bram tilt het ei heel zacht op. Pip brengt het terug naar het nest.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "boom", x: 260, y: 250, s: 1.35 }, { t: "nest", x: 298, y: 128 }, { t: "ei", x: 290, y: 118 }, { t: "ei", x: 304, y: 120 },
        { t: "vogel", x: 250, y: 100, k: PIP, v: "vlieg", anim: "zweef" }, { t: "hond", x: 120, y: 236, s: 1.3, k: BRAM }, { t: "slak", x: 60, y: 238 }] } },
      { tekst: "\"Dank je wel, Sam,\" zegt Pip. \"Jij ziet alles, omdat je de tijd neemt.\"", plaatje: { lucht: "avond", grond: "gras", dingen: [
        { t: "zon", x: 340, y: 150 }, { t: "slak", x: 140, y: 236, s: 1.6 }, { t: "vogel", x: 230, y: 236, s: 1.2, k: PIP, spiegel: true },
        { t: "hond", x: 300, y: 238, s: 1.1, k: BRAM, spiegel: true }, { t: "hartje", x: 185, y: 150 }] } },
    ],
  },
  {
    id: "wie-zit-er-in-het-ei", titel: "Wie zit er in het ei?", groep: "3-5",
    bladzijden: [
      { tekst: "Pip ziet iets in het nest. Een ei!", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "boom", x: 210, y: 245, s: 1.35 }, { t: "nest", x: 250, y: 122 },
        { t: "ei", x: 256, y: 112, k: "#bde0fe" }, { t: "vogel", x: 232, y: 112, k: PIP, anim: "wiebel" }] } },
      { tekst: "Het ei wiebelt. Wiebel, wiebel.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "nest", x: 200, y: 200, s: 2.4 }, { t: "ei", x: 200, y: 178, s: 3, k: "#bde0fe", anim: "wiebel" }, { t: "vogel", x: 310, y: 230, s: 1.4, k: PIP, spiegel: true }] } },
      { tekst: "Krak! Krak! Er zit een barst in het ei.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "nest", x: 200, y: 200, s: 2.4 }, { t: "ei", x: 200, y: 178, s: 3, k: "#bde0fe", anim: "spring" }, { t: "tekst", x: 200, y: 70, v: "Krak!" },
        { t: "vogel", x: 310, y: 230, s: 1.4, k: PIP, spiegel: true }] } },
      { tekst: "Wie zit er in het ei? Een klein vogeltje!", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "nest", x: 200, y: 200, s: 2.4 }, { t: "vogel", x: 200, y: 172, s: 1.1, k: "#f6d365", anim: "spring" },
        { t: "vogel", x: 310, y: 230, s: 1.4, k: PIP, spiegel: true }, { t: "hartje", x: 260, y: 110 }] } },
      { tekst: "\"Dag broertje!\" zegt Pip. \"Tjiep!\" zegt het kleine vogeltje.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "wolk", x: 320, y: 50, anim: "drijf" }, { t: "vogel", x: 160, y: 230, s: 1.6, k: PIP }, { t: "vogel", x: 240, y: 230, s: 1, k: "#f6d365", spiegel: true, anim: "spring" },
        { t: "tekst", x: 240, y: 160, v: "Tjiep!" }] } },
      { tekst: "Pip en het kleine vogeltje slapen samen in het nest. Welterusten!", plaatje: { lucht: "nacht", grond: "gras", dingen: [
        { t: "maan", x: 80, y: 60 }, { t: "ster", x: 160, y: 40 }, { t: "ster", x: 340, y: 35 }, { t: "ster", x: 370, y: 90 },
        { t: "boom", x: 230, y: 250, s: 1.35 }, { t: "nest", x: 270, y: 128 },
        { t: "vogel", x: 260, y: 118, k: PIP }, { t: "vogel", x: 282, y: 118, s: .7, k: "#f6d365", spiegel: true }] } },
    ],
  },
  {
    id: "de-fles-in-de-zee", titel: "De fles in de zee", groep: "6-7",
    bladzijden: [
      { tekst: "Lies gaat met Bram de hond naar het strand. De zon schijnt.", plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "zon", x: 340, y: 50 }, { t: "golf", x: 200, y: 180 }, { t: "mens", x: 150, y: 244, k: "#2a9d8f", k2: "#e9c46a", v: "lang" }, { t: "hond", x: 240, y: 244, k: BRAM }] } },
      { tekst: "Bram rent naar de zee. Plons! Het water is koud.", plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "golf", x: 120, y: 185 }, { t: "golf", x: 290, y: 200 }, { t: "hond", x: 220, y: 214, s: 1.2, k: BRAM, anim: "spring" }, { t: "mens", x: 80, y: 246, k: "#2a9d8f", k2: "#e9c46a", v: "lang" }] } },
      { tekst: "Daar drijft iets op het water. Een fles! Er zit een brief in.", plaatje: { lucht: "dag", grond: "zee", dingen: [
        { t: "golf", x: 120, y: 200 }, { t: "brief", x: 220, y: 196, s: 1.2, r: -10, anim: "zweef" }, { t: "golf", x: 300, y: 230 }] } },
      { tekst: "Lies maakt de fles open. Op de brief staat een kaart met een kruis.", plaatje: { lucht: "dag", grond: "zand", dingen: [
        { t: "kaart", x: 200, y: 200, s: 1.8 }, { t: "mens", x: 320, y: 246, k: "#2a9d8f", k2: "#e9c46a", v: "lang", spiegel: true }, { t: "hond", x: 80, y: 246, k: BRAM }] } },
      { tekst: "\"Een schat!\" roept Lies. Ze graven en graven in het zand.", plaatje: { lucht: "dag", grond: "zand", dingen: [
        { t: "rots", x: 300, y: 230, s: .8 }, { t: "mens", x: 160, y: 246, k: "#2a9d8f", k2: "#e9c46a", v: "lang", anim: "spring" }, { t: "hond", x: 240, y: 246, k: BRAM, anim: "spring" }] } },
      { tekst: "Ze vinden geen goud. Ze vinden een briefje: \"Wie dit leest, is mijn vriend.\"", plaatje: { lucht: "dag", grond: "zand", dingen: [
        { t: "brief", x: 200, y: 220, s: 1.6 }, { t: "hartje", x: 200, y: 140 }, { t: "mens", x: 300, y: 246, k: "#2a9d8f", k2: "#e9c46a", v: "lang", spiegel: true }] } },
      { tekst: "Lies schrijft terug. Ze stopt haar brief in de fles en gooit hem in de zee. Wie vindt hem nu?", plaatje: { lucht: "avond", grond: "strand", dingen: [
        { t: "zon", x: 330, y: 150, s: 1.2 }, { t: "brief", x: 240, y: 190, r: 10, anim: "zweef" },
        { t: "mens", x: 120, y: 246, k: "#2a9d8f", k2: "#e9c46a", v: "lang" }, { t: "hond", x: 60, y: 248, s: .9, k: BRAM }] } },
    ],
  },
  {
    id: "het-lichtje-van-noor", titel: "Het lichtje van Noor", groep: "8-9",
    bladzijden: [
      { tekst: "Aan het eind van het strand staat een oude vuurtoren. Elke avond draait zijn licht rond, zodat de boten veilig thuiskomen.", plaatje: { lucht: "avond", grond: "strand", dingen: [
        { t: "rots", x: 290, y: 216, s: 1.4 }, { t: "vuurtoren", x: 300, y: 196, v: "aan" }, { t: "boot", x: 110, y: 196, s: .8, k: "#2a9d8f" }, { t: "golf", x: 150, y: 182 }] } },
      { tekst: "Noor woont in het huisje ernaast. Ze helpt haar opa met het poetsen van de grote lamp. \"Zonder licht,\" zegt opa, \"raken de schippers de weg kwijt.\"", plaatje: { lucht: "dag", grond: "zand", dingen: [
        { t: "vuurtoren", x: 320, y: 220 }, { t: "huis", x: 90, y: 214, k: "#fff", k2: "#2b6cb0" },
        { t: "mens", x: 180, y: 240, k: "#e76f51", k2: "#5b3a1e", v: "lang" }, { t: "mens", x: 235, y: 240, k: "#6c757d", k2: "#d9d9d9", v: "groot bril", spiegel: true }] } },
      { tekst: "Op een avond waait het hard. De golven slaan tegen de rotsen. En dan gaat het licht uit. Alles is donker.", plaatje: { lucht: "storm", grond: "zee", dingen: [
        { t: "wolk", x: 90, y: 40, k: "#6c757d", anim: "drijf" }, { t: "wolk", x: 260, y: 30, k: "#5c677d", anim: "drijf" }, { t: "regen", x: 200, y: 70 },
        { t: "rots", x: 300, y: 210, s: 1.6 }, { t: "vuurtoren", x: 300, y: 190 }, { t: "golf", x: 100, y: 200 }, { t: "golf", x: 180, y: 235 }] } },
      { tekst: "Ver weg ziet Noor een klein bootje. Het vaart recht op de rotsen af!", plaatje: { lucht: "nacht", grond: "zee", dingen: [
        { t: "regen", x: 120, y: 60 }, { t: "boot", x: 110, y: 196, s: .9, k: "#2a9d8f" }, { t: "rots", x: 300, y: 214, s: 1.6 }, { t: "vuurtoren", x: 300, y: 194 },
        { t: "golf", x: 200, y: 230 }] } },
      { tekst: "Noor pakt haar zaklamp en rent de wenteltrap op. Honderd treden. Haar benen worden moe, maar ze gaat door.", plaatje: { lucht: "nacht", grond: "binnen", dingen: [
        { t: "mens", x: 200, y: 240, s: 1.5, k: "#e76f51", k2: "#5b3a1e", v: "lang", anim: "spring" }, { t: "lichtbundel", x: 228, y: 170, s: .8 }] } },
      { tekst: "Boven zwaait ze met de zaklamp. Kort, lang, kort. De schipper ziet het lichtje en stuurt zijn boot op tijd opzij.", plaatje: { lucht: "nacht", grond: "zee", dingen: [
        { t: "ster", x: 40, y: 30 }, { t: "rots", x: 310, y: 214, s: 1.6 }, { t: "vuurtoren", x: 310, y: 194 },
        { t: "lichtbundel", x: 300, y: 18, spiegel: true }, { t: "boot", x: 120, y: 200, s: .9, k: "#2a9d8f", r: -6 }] } },
      { tekst: "De volgende ochtend staat de schipper bij de deur, met een mand vol verse vis. \"Dank je wel,\" zegt hij. \"Jouw kleine lichtje was groot genoeg.\"", plaatje: { lucht: "dag", grond: "zand", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "huis", x: 300, y: 214, k: "#fff", k2: "#2b6cb0" },
        { t: "mens", x: 140, y: 240, s: 1.1, k: "#1f4e79", k2: "#8c5a33", v: "groot pet baard" }, { t: "vis", x: 170, y: 212, s: .7 },
        { t: "mens", x: 215, y: 240, k: "#e76f51", k2: "#5b3a1e", v: "lang", spiegel: true }, { t: "hartje", x: 180, y: 120 }] } },
    ],
  },
  {
    id: "de-kaart-van-opa", titel: "De kaart van opa", groep: "10-12",
    bladzijden: [
      { tekst: "Mila woont nu drie weken in Spanje. Haar nieuwe huis is wit, de zon schijnt bijna elke dag, en toch voelt ze zich soms een beetje alleen. Ze mist haar vriendinnen. En ze mist opa.", plaatje: { lucht: "dag", grond: "dorp", dingen: [
        { t: "zon", x: 340, y: 50 }, { t: "huis", x: 110, y: 214, k: "#fff", k2: "#c8643b" }, { t: "huis", x: 230, y: 214, s: .8, k: "#fff", k2: "#c8643b" },
        { t: "mens", x: 320, y: 244, k: "#9d4edd", k2: "#3d2a1e", v: "lang" }] } },
      { tekst: "Op een dag ligt er een dikke envelop in de brievenbus. Er zit een kaart in, met de hand getekend door opa. Bovenaan staat: \"Ontdekkingsreis voor Mila. Zoek de vijf geheimen van je nieuwe dorp.\"", plaatje: { lucht: "dag", grond: "binnen", dingen: [
        { t: "kaart", x: 220, y: 190, s: 2 }, { t: "brief", x: 90, y: 236, s: 1.2 }, { t: "mens", x: 330, y: 250, s: 1.2, k: "#9d4edd", k2: "#3d2a1e", v: "lang", spiegel: true }] } },
      { tekst: "Het eerste geheim: \"Zoek de oudste boom.\" Mila vraagt het aan de bakker. Die snapt haar Spaans eerst niet, maar dan wijst hij lachend naar het plein. Daar staat een olijfboom met een stam zo dik als een ton.", plaatje: { lucht: "dag", grond: "dorp", dingen: [
        { t: "boom", x: 230, y: 236, s: 1.5, v: "olijf" }, { t: "mens", x: 90, y: 244, k: "#9d4edd", k2: "#3d2a1e", v: "lang" }, { t: "kaart", x: 120, y: 214, s: .5 }] } },
      { tekst: "Het tweede geheim: \"Zoek een plek waar je de zee kunt zien en horen.\" Mila klimt het steile pad op naar het oude torentje. Boven waait haar haar alle kanten op, en beneden ruist de zee.", plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "wolk", x: 90, y: 50, anim: "drijf" }, { t: "toren", x: 260, y: 214 }, { t: "mens", x: 190, y: 224, k: "#9d4edd", k2: "#3d2a1e", v: "lang" }, { t: "golf", x: 100, y: 185 }] } },
      { tekst: "Bij het torentje zit een jongen te tekenen. \"¿Qué haces?\" vraagt hij. Wat doe je? Mila laat de kaart zien. De jongen heet Pablo, en hij kent nog drie geheimen die niet op de kaart staan.", plaatje: { lucht: "dag", grond: "zand", dingen: [
        { t: "toren", x: 330, y: 214, s: .9 }, { t: "mens", x: 150, y: 240, s: 1.2, k: "#9d4edd", k2: "#3d2a1e", v: "lang" },
        { t: "kaart", x: 195, y: 212, s: .6 }, { t: "mens", x: 245, y: 240, s: 1.2, k: "#f4a261", k2: "#1d2430", spiegel: true }] } },
      { tekst: "Samen zoeken ze verder: de bron waar het water altijd koud is, het straatje met de blauwe deuren, en de kat die elke middag op de stoep bij het postkantoor ligt te slapen.", plaatje: { lucht: "dag", grond: "dorp", dingen: [
        { t: "huis", x: 70, y: 214, k: "#fff", k2: "#c8643b", v: "blauw" }, { t: "huis", x: 170, y: 214, k: "#fff", k2: "#c8643b", v: "blauw" }, { t: "kat", x: 260, y: 236, s: 1.2 },
        { t: "mens", x: 320, y: 246, k: "#9d4edd", k2: "#3d2a1e", v: "lang" }, { t: "mens", x: 360, y: 246, k: "#f4a261", k2: "#1d2430" }] } },
      { tekst: "Die avond tekent Mila haar eigen kaart, met alle plekken erop. Bij het torentje tekent ze twee poppetjes. Ze stopt de kaart in een envelop en schrijft erop: \"Voor opa. Nu jij.\"", plaatje: { lucht: "nacht", grond: "binnen", dingen: [
        { t: "maan", x: 100, y: 80, s: .6 }, { t: "kaart", x: 200, y: 236, s: 1.6 }, { t: "brief", x: 320, y: 236, s: 1.3 }, { t: "hartje", x: 330, y: 180 }] } },
      { tekst: "Een week later belt opa. \"Ik heb een kaart gekregen,\" zegt hij, \"van een meisje dat haar dorp nu beter kent dan ik mijn eigen straat.\" Mila lacht. Ze voelt zich niet meer alleen.", plaatje: { lucht: "avond", grond: "dorp", dingen: [
        { t: "zon", x: 340, y: 150 }, { t: "huis", x: 90, y: 214, k: "#fff", k2: "#c8643b", v: "licht" },
        { t: "mens", x: 220, y: 244, s: 1.2, k: "#9d4edd", k2: "#3d2a1e", v: "lang", anim: "spring" }, { t: "hartje", x: 260, y: 120 }] } },
    ],
  },
  // Avonturen met de vaste Nestmundo-figuren (Mila, Teo, Kiko, Lina, Nesto, opa Max en oma Rosa).
  {
    id: "waar-is-kiko", titel: "Waar is Kiko?", groep: "3-5",
    bladzijden: [
      { tekst: "Teo wil spelen met Kiko. Maar waar is Kiko?", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "wolk", x: 300, y: 50, anim: "drijf" }, { t: "huis", x: 300, y: 200, k: "#fff", k2: "#c8643b" },
        { t: "figuur", x: 150, y: 236, s: 1.1, v: "teo" }, { t: "bal", x: 215, y: 236, k: "#3d8fd1" }] } },
      { tekst: "Zit Kiko achter de boom? Nee hoor. Daar zit een egel.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "boom", x: 230, y: 236, s: 1.2 }, { t: "egel", x: 280, y: 238, s: 1.3, anim: "wiebel" }, { t: "figuur", x: 110, y: 240, v: "teo" }] } },
      { tekst: "Zit Kiko bij de bloemen? Nee hoor. Daar zit een slak.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "bloem", x: 200, y: 238 }, { t: "bloem", x: 230, y: 240, k: "#efc56b" }, { t: "bloem", x: 260, y: 236, k: "#9d4edd" },
        { t: "slak", x: 300, y: 240, s: 1.3 }, { t: "figuur", x: 110, y: 240, v: "teo", spiegel: true }] } },
      { tekst: "Wat beweegt daar in de struik? Woef, woef!", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "figuur", x: 250, y: 186, s: .9, v: "kiko", anim: "wiebel" }, { t: "struik", x: 250, y: 244, s: 2.1 },
        { t: "figuur", x: 100, y: 240, v: "teo" }] } },
      { tekst: "Daar is Kiko! Hij heeft de bal gevonden.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "struik", x: 340, y: 236, s: 1.4 }, { t: "figuur", x: 230, y: 240, v: "kiko", anim: "spring" }, { t: "bal", x: 280, y: 236, k: "#3d8fd1" },
        { t: "figuur", x: 120, y: 240, v: "teo", anim: "spring" }, { t: "hartje", x: 180, y: 90 }] } },
      { tekst: "Teo gooit de bal. Kiko rent. Wat een fijne dag!", plaatje: { lucht: "avond", grond: "gras", dingen: [
        { t: "zon", x: 330, y: 150, s: 1.2 }, { t: "bal", x: 220, y: 120, k: "#3d8fd1", v: "stuiter" },
        { t: "figuur", x: 110, y: 240, v: "teo" }, { t: "figuur", x: 290, y: 240, v: "kiko", anim: "spring" }] } },
    ],
  },
  {
    id: "de-hut-in-het-bos", titel: "De hut in het bos", groep: "6-7",
    bladzijden: [
      { tekst: "Mila en Teo gaan naar het bos. Kiko gaat mee. Ze willen een hut bouwen.", plaatje: { lucht: "dag", grond: "bos", dingen: [
        { t: "boom", x: 60, y: 210, v: "den" }, { t: "boom", x: 340, y: 205, v: "den", s: 1.1 }, { t: "zon", x: 200, y: 45 },
        { t: "figuur", x: 150, y: 240, v: "mila" }, { t: "figuur", x: 220, y: 242, s: .85, v: "teo" }, { t: "figuur", x: 275, y: 244, s: .8, v: "kiko" }] } },
      { tekst: "Mila zoekt lange takken. Teo zoekt blaadjes. Kiko zoekt... een stok om mee te spelen.", plaatje: { lucht: "dag", grond: "herfst", dingen: [
        { t: "boom", x: 320, y: 210, v: "herfst" }, { t: "blad", x: 300, y: 90 }, { t: "blad", x: 340, y: 110 },
        { t: "figuur", x: 120, y: 240, v: "mila" }, { t: "figuur", x: 210, y: 242, s: .85, v: "teo" }, { t: "figuur", x: 280, y: 244, s: .8, v: "kiko", anim: "spring" }] } },
      { tekst: "Ze zetten de takken tegen een dikke boom. Teo legt de blaadjes erop. Klaar is de hut!", plaatje: { lucht: "dag", grond: "bos", dingen: [
        { t: "boom", x: 200, y: 210, s: 1.3 }, { t: "struik", x: 170, y: 232, s: 1.5, k: "#c9a253" }, { t: "struik", x: 235, y: 232, s: 1.4, k: "#b88d3f" },
        { t: "figuur", x: 80, y: 240, v: "mila", anim: "spring" }, { t: "figuur", x: 320, y: 242, s: .85, v: "teo", anim: "spring" }] } },
      { tekst: "Dan wordt de lucht grijs. Drup, drup, drup. Het gaat regenen!", plaatje: { lucht: "storm", grond: "bos", dingen: [
        { t: "wolk", x: 110, y: 50, k: "#6c757d", anim: "drijf" }, { t: "wolk", x: 290, y: 40, k: "#5c677d", anim: "drijf" }, { t: "regen", x: 120, y: 90 }, { t: "regen", x: 280, y: 90 },
        { t: "boom", x: 200, y: 210, s: 1.3 }, { t: "struik", x: 170, y: 232, s: 1.5, k: "#c9a253" }, { t: "struik", x: 235, y: 232, s: 1.4, k: "#b88d3f" },
        { t: "figuur", x: 330, y: 244, s: .8, v: "kiko" }] } },
      { tekst: "Snel de hut in! Ze zitten dicht tegen elkaar. Binnen blijft het droog.", plaatje: { lucht: "storm", grond: "bos", dingen: [
        { t: "regen", x: 90, y: 80 }, { t: "regen", x: 310, y: 80 },
        { t: "boom", x: 210, y: 210, s: 1.3 },
        { t: "figuur", x: 170, y: 240, s: .8, v: "mila" }, { t: "figuur", x: 218, y: 242, s: .7, v: "teo" }, { t: "figuur", x: 258, y: 244, s: .65, v: "kiko" },
        { t: "struik", x: 105, y: 240, s: 1.5, k: "#c9a253" }, { t: "struik", x: 320, y: 240, s: 1.5, k: "#b88d3f" }, { t: "hartje", x: 215, y: 120 }] } },
      { tekst: "Wie zit daar op een tak? Het is Nesto! Hij schuilt ook. \"Wat een mooie hut,\" zegt hij.", plaatje: { lucht: "storm", grond: "bos", dingen: [
        { t: "regen", x: 80, y: 80 }, { t: "boom", x: 260, y: 220, s: 1.3 }, { t: "figuur", x: 260, y: 120, s: .7, v: "nesto", anim: "wiebel" },
        { t: "figuur", x: 110, y: 242, s: .85, v: "teo" }] } },
      { tekst: "Daar is de zon weer. Ze lopen naar huis, nat en blij. Morgen bouwen ze een nog grotere hut!", plaatje: { lucht: "avond", grond: "bos", dingen: [
        { t: "zon", x: 330, y: 140, s: 1.2 }, { t: "boom", x: 60, y: 210, v: "den" },
        { t: "figuur", x: 160, y: 240, v: "mila" }, { t: "figuur", x: 225, y: 242, s: .85, v: "teo" }, { t: "figuur", x: 280, y: 244, s: .8, v: "kiko", anim: "spring" }] } },
    ],
  },
  {
    id: "mist-op-het-meer", titel: "Mist op het meer", groep: "8-9",
    bladzijden: [
      { tekst: "Midden in het meer ligt een klein eiland met drie bomen. Mila en Lina willen er al de hele zomer heen. Vandaag mag het: opa Max roeit.", plaatje: { lucht: "dag", grond: "zee", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "rots", x: 300, y: 165, s: 1.6 }, { t: "boom", x: 290, y: 160, s: .5 }, { t: "boom", x: 315, y: 158, s: .45 },
        { t: "boot", x: 130, y: 200, s: 1.2, k: "#c8643b" }, { t: "golf", x: 220, y: 215 }] } },
      { tekst: "Kiko moet op de kant blijven. Hij kijkt ze na met zijn kop scheef. \"We zijn zo terug,\" roept Lina. Kiko blaft één keer, alsof hij zegt: dat hoop ik maar.", plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "figuur", x: 130, y: 244, v: "kiko" }, { t: "boot", x: 300, y: 185, s: .8, k: "#c8643b" }, { t: "golf", x: 240, y: 190 }] } },
      { tekst: "Op het eiland is alles spannend. Ze vinden een oud vogelnest, een steen die eruitziet als een hart, en sporen van een egel. Opa Max leest ondertussen de krant op een rots.", plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "boom", x: 320, y: 210, s: 1.1 }, { t: "nest", x: 330, y: 100 }, { t: "egel", x: 200, y: 238 },
        { t: "figuur", x: 100, y: 240, v: "mila" }, { t: "figuur", x: 160, y: 240, v: "lina" }, { t: "hartje", x: 250, y: 200 }] } },
      { tekst: "Dan merken ze dat het stil is geworden. Uit het water komt mist omhoog, eerst dun, dan zo dik als watten. Ze zien de kant niet meer. Ze zien zelfs de punt van de boot niet meer.", plaatje: { lucht: "storm", grond: "zee", dingen: [
        { t: "boot", x: 200, y: 205, s: 1.2, k: "#c8643b" }, { t: "wolk", x: 90, y: 150, s: 2, k: "#e9edf2" }, { t: "wolk", x: 310, y: 140, s: 2.2, k: "#e9edf2" },
        { t: "wolk", x: 200, y: 110, s: 2.4, k: "#dfe5ec", anim: "drijf" }] } },
      { tekst: "\"Welke kant moeten we op?\" vraagt Mila. Opa Max houdt de riemen stil. \"Luister,\" fluistert hij. Ver weg klinkt iets. Woef. Woef. Woef.", plaatje: { lucht: "storm", grond: "zee", dingen: [
        { t: "wolk", x: 100, y: 120, s: 2.2, k: "#e9edf2" }, { t: "wolk", x: 300, y: 110, s: 2.2, k: "#e9edf2", anim: "drijf" },
        { t: "boot", x: 200, y: 210, s: 1.3, k: "#c8643b" }, { t: "tekst", x: 330, y: 190, v: "woef!", k: "#fff" }] } },
      { tekst: "Het is Kiko! Lina roept: \"Kiko, blijf blaffen!\" En dat doet hij. Opa roeit precies naar het geluid toe. Langzaam wordt de kant zichtbaar, en een kwispelende staart.", plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "wolk", x: 80, y: 60, s: 1.6, k: "#eef2f6", anim: "drijf" }, { t: "boot", x: 250, y: 185, s: .9, k: "#c8643b" },
        { t: "figuur", x: 110, y: 244, v: "kiko", anim: "spring" }, { t: "tekst", x: 110, y: 120, v: "woef!" }] } },
      { tekst: "Op de kant krijgt Kiko het grootste stuk van de picknick. \"Hij was ons kompas,\" zegt Mila. Opa Max lacht: \"Het beste kompas dat ik ken. Het kwispelt.\"", plaatje: { lucht: "avond", grond: "strand", dingen: [
        { t: "zon", x: 330, y: 150, s: 1.2 }, { t: "figuur", x: 100, y: 240, v: "mila" }, { t: "figuur", x: 165, y: 244, v: "kiko", anim: "wiebel" },
        { t: "figuur", x: 230, y: 240, v: "lina" }, { t: "figuur", x: 300, y: 240, s: 1.1, v: "opa" }, { t: "hartje", x: 165, y: 110 }] } },
    ],
  },
  {
    id: "de-nacht-van-de-vallende-sterren", titel: "De nacht van de vallende sterren", groep: "10-12",
    bladzijden: [
      { tekst: "Eén nacht per jaar vallen er meer sterren dan anders. Opa Max weet precies welke nacht dat is. \"Wie mee wil, neemt een warme trui mee en mag niet klagen over slaap,\" zegt hij. Mila en Lina steken allebei meteen hun hand op.", plaatje: { lucht: "avond", grond: "gras", dingen: [
        { t: "zon", x: 345, y: 70, s: 1.1 }, { t: "huis", x: 90, y: 200, k: "#fff", k2: "#c8643b", v: "licht" },
        { t: "figuur", x: 190, y: 240, v: "mila" }, { t: "figuur", x: 250, y: 240, v: "lina" }, { t: "figuur", x: 320, y: 240, s: 1.1, v: "opa" }] } },
      { tekst: "Ze lopen met zaklampen de heuvel achter het dorp op. Het pad is smal en de stenen glijden onder hun schoenen. Kiko loopt voorop en snuffelt aan elke struik, alsof hij de weg voor ze controleert.", plaatje: { lucht: "nacht", grond: "bos", dingen: [
        { t: "maan", x: 330, y: 50, s: .7 }, { t: "berg", x: 300, y: 200, s: 1.2, k: "#3d4a63" },
        { t: "figuur", x: 90, y: 240, s: .8, v: "kiko" }, { t: "figuur", x: 160, y: 240, v: "mila" },
        { t: "figuur", x: 225, y: 240, v: "lina" }] } },
      { tekst: "Boven leggen ze dekens op het gras en gaan op hun rug liggen. Zonder de lichten van het dorp lijkt de hemel twee keer zo vol. \"Zie je die wazige streep?\" vraagt opa. \"Dat is de Melkweg. Miljarden sterren, zo ver weg dat hun licht er duizenden jaren over doet.\"", plaatje: { lucht: "nacht", grond: "gras", dingen: [
        { t: "ster", x: 40, y: 40 }, { t: "ster", x: 90, y: 70 }, { t: "ster", x: 140, y: 35 }, { t: "ster", x: 190, y: 60 }, { t: "ster", x: 240, y: 30 },
        { t: "ster", x: 290, y: 65 }, { t: "ster", x: 340, y: 40 }, { t: "ster", x: 370, y: 90 }, { t: "ster", x: 60, y: 120 }, { t: "ster", x: 210, y: 110 },
        { t: "figuur", x: 150, y: 240, s: .8, v: "mila" }, { t: "figuur", x: 210, y: 240, s: .8, v: "lina" }, { t: "figuur", x: 270, y: 242, s: .7, v: "opa" }] } },
      { tekst: "Het duurt lang. Lina begint te tellen hoeveel sterren ze ziet, en komt tot zevenenveertig voordat ze de draad kwijtraakt. Mila's ogen worden zwaar. En dan, net als ze bijna slaapt: een streep van licht, dwars over de hemel.", plaatje: { lucht: "nacht", grond: "gras", dingen: [
        { t: "ster", x: 50, y: 50 }, { t: "ster", x: 130, y: 30 }, { t: "ster", x: 300, y: 40 }, { t: "ster", x: 360, y: 90 },
        { t: "vallster", x: 260, y: 100, s: 1.6 }, { t: "figuur", x: 200, y: 240, s: .9, v: "kiko" }] } },
      { tekst: "\"Daar!\" roepen ze tegelijk. Daarna komt er nog één, en nog één. Opa vertelt dat het geen echte sterren zijn, maar stofjes uit de ruimte die opbranden zodra ze onze lucht raken. \"Kleiner dan een zandkorrel,\" zegt hij, \"en toch zie je ze vanaf hier.\"", plaatje: { lucht: "nacht", grond: "gras", dingen: [
        { t: "vallster", x: 110, y: 70, s: 1.2 }, { t: "vallster", x: 260, y: 50 }, { t: "vallster", x: 330, y: 120, s: .8 },
        { t: "ster", x: 350, y: 40 }, { t: "figuur", x: 130, y: 240, v: "mila", anim: "spring" }, { t: "figuur", x: 200, y: 240, v: "lina", anim: "spring" }, { t: "figuur", x: 290, y: 240, s: 1.1, v: "opa" }] } },
      { tekst: "Mila doet bij elke ster een wens, maar ze zegt ze niet hardop, want dan komen ze niet uit. Lina wenst hardop, want zij gelooft daar niet in. Kiko wenst vast iets met worstjes.", plaatje: { lucht: "nacht", grond: "gras", dingen: [
        { t: "maan", x: 70, y: 60, s: .6 }, { t: "ster", x: 200, y: 40 }, { t: "ster", x: 320, y: 60 }, { t: "hartje", x: 160, y: 130 },
        { t: "figuur", x: 130, y: 240, v: "mila" }, { t: "figuur", x: 210, y: 244, v: "kiko", anim: "wiebel" }, { t: "figuur", x: 290, y: 240, v: "lina" }] } },
      { tekst: "Als ze naar beneden lopen, wordt de lucht in het oosten al lichtroze. Op een tak zit Nesto, die nooit ergens over klaagt maar nu wel heel hard gaapt. Thuis vallen ze in slaap met hun kleren nog aan. Volgend jaar weer, besluiten ze. Met een dikkere trui.", plaatje: { lucht: "avond", grond: "gras", dingen: [
        { t: "boom", x: 90, y: 210, s: 1.1 }, { t: "figuur", x: 95, y: 108, s: .6, v: "nesto", anim: "wiebel" },
        { t: "figuur", x: 200, y: 240, s: .9, v: "mila" }, { t: "figuur", x: 255, y: 240, s: .9, v: "lina" }, { t: "figuur", x: 315, y: 242, s: .7, v: "kiko" }] } },
    ],
  },
];

const VOLGORDE: AgeBand[] = ["3-5", "6-7", "8-9", "10-12"];

// Eerst de boekjes voor de eigen leeftijd, dan de rest (jongere en oudere groepen).
export function boekjesVoor(band: AgeBand): { eigen: Boekje[]; meer: Boekje[] } {
  return {
    eigen: BOEKJES.filter((b) => b.groep === band),
    meer: BOEKJES.filter((b) => b.groep !== band).sort((a, b) => VOLGORDE.indexOf(a.groep) - VOLGORDE.indexOf(b.groep)),
  };
}

export const boekById = (id: string) => BOEKJES.find((b) => b.id === id);
