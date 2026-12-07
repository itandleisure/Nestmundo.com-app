// Tekenlessen: stap voor stap natekenen. Elke stap voegt een paar lijnen toe. Jongere kinderen krijgen
// alleen de grote vormen; oudere kinderen krijgen extra stappen met details ("vanaf" = jongste groep die de stap krijgt).
// Alle tekeningen staan op een vlak van 200 x 200. Werkt zonder internet: alles staat hier in de code.

import type { AgeBand } from "../../../lib/ageBands";

export type Scene = "zee" | "bos" | "tuin" | "lucht" | "schilderij";

export interface Stap {
  zeg: string;                         // wat de app zegt en laat zien
  lijnen: string[];                    // SVG-paden die erbij komen
  vol?: string[];                      // paden die ingekleurd worden (bijv. oogjes)
  vanaf?: AgeBand;                     // vanaf welke leeftijdsgroep (standaard: iedereen)
}

export interface Les {
  id: string;
  naam: string;
  emoji: string;
  scene: Scene;
  vanaf?: AgeBand;                     // hele les pas vanaf deze groep
  uitknippen: boolean;                 // tekening losknippen van het papier (dier) of als schilderij laten zien
  stappen: Stap[];
  klaar: string;                       // tekst bij de levende tekening
}

const VOLGORDE: AgeBand[] = ["3-5", "6-7", "8-9", "10-12"];
const mag = (band: AgeBand, vanaf?: AgeBand) => !vanaf || VOLGORDE.indexOf(band) >= VOLGORDE.indexOf(vanaf);

const cirkel = (x: number, y: number, r: number) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;
const ovaal = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0`;

export const LESSEN: Les[] = [
  {
    id: "vis", naam: "Vis", emoji: "🐟", scene: "zee", uitknippen: true,
    klaar: "Kijk, jouw vis zwemt in de zee!",
    stappen: [
      { zeg: "Teken eerst een groot ovaal. Dat is het lijf van de vis.", lijnen: ["M50 100 C70 60 140 55 160 100 C140 145 70 140 50 100 Z"] },
      { zeg: "Nu de staart. Een driehoek aan de achterkant.", lijnen: ["M52 100 L18 68 L26 100 L18 132 Z"] },
      { zeg: "Teken een rond oog, vooraan bij de kop.", lijnen: [cirkel(135, 88, 7)], vol: [cirkel(137, 88, 3)] },
      { zeg: "En een lachende mond.", lijnen: ["M157 104 Q151 110 145 105"] },
      { zeg: "De vinnen: een boogje boven en een boogje onder.", lijnen: ["M82 71 Q98 42 122 66", "M92 133 Q104 152 120 134"], vanaf: "6-7" },
      { zeg: "Een gebogen streep achter de kop. Daar zitten de kieuwen.", lijnen: ["M117 76 Q105 100 117 124"], vanaf: "8-9" },
      { zeg: "Nu de schubben: kleine boogjes op het lijf.", lijnen: ["M72 94 q6 8 12 0", "M84 94 q6 8 12 0", "M96 94 q6 8 12 0", "M78 106 q6 8 12 0", "M90 106 q6 8 12 0", "M84 118 q6 8 12 0"], vanaf: "8-9" },
      { zeg: "Strepen in de staart en een paar luchtbelletjes.", lijnen: ["M28 84 L46 98", "M28 116 L46 102", cirkel(178, 72, 4), cirkel(186, 54, 6)], vanaf: "10-12" },
      { zeg: "Kleur je vis nu in met mooie kleuren!", lijnen: [] },
    ],
  },
  {
    id: "beer", naam: "Beer", emoji: "🐻", scene: "bos", uitknippen: true,
    klaar: "Jouw beer wandelt door het bos!",
    stappen: [
      { zeg: "Teken een grote cirkel. Dat is het hoofd van de beer.", lijnen: [cirkel(100, 80, 40)] },
      { zeg: "Twee ronde oren bovenop het hoofd.", lijnen: ["M57 56 A15 15 0 1 1 83 41", "M117 41 A15 15 0 1 1 143 56"] },
      { zeg: "Een ovaal voor de snuit, met een neus erin.", lijnen: [ovaal(100, 96, 17, 12)], vol: ["M93 90 q7 -5 14 0 q-7 9 -14 0 Z"] },
      { zeg: "Twee oogjes en een mondje.", lijnen: ["M100 99 L100 103", "M93 103 Q100 109 107 103"], vol: [cirkel(85, 72, 4), cirkel(115, 72, 4)] },
      { zeg: "Nu het lijf: een grote boog onder het hoofd.", lijnen: ["M70 110 C48 140 55 182 100 182 C145 182 152 140 130 110"], vanaf: "6-7" },
      { zeg: "Twee voeten onderaan.", lijnen: [ovaal(78, 182, 16, 9), ovaal(122, 182, 16, 9)], vanaf: "6-7" },
      { zeg: "Armen aan de zijkant en een ronde buik.", lijnen: ["M73 128 Q54 150 68 166", "M127 128 Q146 150 132 166", ovaal(100, 152, 22, 20)], vanaf: "8-9" },
      { zeg: "Kleine binnen-oortjes en kussentjes onder de voeten.", lijnen: [cirkel(70, 46, 6), cirkel(130, 46, 6), ovaal(78, 182, 7, 4), ovaal(122, 182, 7, 4)], vanaf: "10-12" },
      { zeg: "Kleur je beer nu bruin, of in je lievelingskleur!", lijnen: [] },
    ],
  },
  {
    id: "huis", naam: "Huis", emoji: "🏠", scene: "tuin", uitknippen: true,
    klaar: "Jouw huis staat in een vrolijke tuin!",
    stappen: [
      { zeg: "Teken een groot vierkant. Dat zijn de muren.", lijnen: ["M50 100 H150 V180 H50 Z"] },
      { zeg: "Nu het dak: een driehoek bovenop.", lijnen: ["M40 100 L100 45 L160 100 Z"] },
      { zeg: "Een deur in het midden.", lijnen: ["M88 180 V140 H112 V180"] },
      { zeg: "Twee ramen, links en rechts van de deur.", lijnen: ["M60 112 h22 v22 h-22 Z", "M118 112 h22 v22 h-22 Z"] },
      { zeg: "Een kruis in elk raam, en een schoorsteen op het dak.", lijnen: ["M71 112 v22", "M60 123 h22", "M129 112 v22", "M118 123 h22", "M125 68 V50 H140 V82"], vanaf: "6-7" },
      { zeg: "Een deurknop, de grond en een paadje naar de deur.", lijnen: ["M18 180 H182", "M88 180 L80 198", "M112 180 L120 198"], vol: [cirkel(107, 162, 2.5)], vanaf: "8-9" },
      { zeg: "Dakpannen: twee strepen over het dak. En een bloem naast het huis.", lijnen: ["M61 82 H124", "M80 64 H120", "M166 180 V160", cirkel(166, 154, 6)], vanaf: "10-12" },
      { zeg: "Kleur je huis nu in!", lijnen: [] },
    ],
  },
  {
    id: "vogel", naam: "Vogel", emoji: "🐦", scene: "lucht", uitknippen: true,
    klaar: "Jouw vogel vliegt door de lucht!",
    stappen: [
      { zeg: "Teken een groot ovaal. Dat is het lijf van de vogel.", lijnen: [ovaal(95, 112, 45, 30)] },
      { zeg: "Een cirkel voor het hoofd, rechts boven het lijf.", lijnen: [cirkel(140, 82, 20)] },
      { zeg: "Een puntige snavel en een oogje.", lijnen: ["M158 76 L180 85 L158 92"], vol: [cirkel(146, 78, 3)] },
      { zeg: "Een vleugel op het lijf.", lijnen: ["M72 108 Q94 72 122 100 Q100 122 72 108 Z"] },
      { zeg: "Een staart met veren aan de achterkant.", lijnen: ["M52 104 L18 88 L28 112 L18 134 L55 120"], vanaf: "6-7" },
      { zeg: "Twee pootjes onder het lijf.", lijnen: ["M85 141 V160", "M105 141 V160", "M78 160 H92", "M98 160 H112"], vanaf: "8-9" },
      { zeg: "Veertjes op de vleugel.", lijnen: ["M86 100 q6 -6 12 -2", "M94 108 q6 -6 12 -2", "M84 112 q6 -4 10 0"], vanaf: "10-12" },
      { zeg: "Kleur je vogel nu in!", lijnen: [] },
    ],
  },
  {
    id: "landschap", naam: "Landschap", emoji: "🏞️", scene: "schilderij", vanaf: "8-9", uitknippen: false,
    klaar: "Jouw landschap komt tot leven!",
    stappen: [
      { zeg: "Teken een golvende lijn over het hele papier. Dat zijn de heuvels.", lijnen: ["M0 150 Q50 128 100 145 T200 135"] },
      { zeg: "Twee bergen erachter: grote puntige driehoeken.", lijnen: ["M20 140 L65 55 L106 132", "M90 128 L135 45 L186 136"] },
      { zeg: "Sneeuw op de toppen van de bergen.", lijnen: ["M53 78 L65 55 L77 78 L71 72 L65 80 L59 72 Z", "M122 70 L135 45 L148 70 L142 64 L135 72 L128 64 Z"] },
      { zeg: "Een rivier die van de bergen naar voren stroomt. Onderaan is hij breed.", lijnen: ["M100 143 C82 160 104 178 84 200", "M110 141 C100 165 130 178 124 200"] },
      { zeg: "Een boom: een stam en een ronde kruin.", lijnen: ["M32 186 V160", cirkel(32, 148, 14)] },
      { zeg: "Een zon in de lucht en een paar vogels.", lijnen: [cirkel(170, 30, 12), "M98 28 q5 -5 10 0 q5 -5 10 0", "M70 40 q4 -4 8 0 q4 -4 8 0"] },
      { zeg: "Een wolk en zonnestralen.", lijnen: ["M20 42 q4 -12 18 -6 q8 -10 20 0 q10 2 4 12 h-38 q-8 -2 -4 -6 Z", "M170 10 V4", "M152 30 H146", "M184 16 L189 11", "M156 16 L151 11"], vanaf: "10-12" },
      { zeg: "Kleur je landschap nu in!", lijnen: [] },
    ],
  },
];

export const lessenVoor = (band: AgeBand) => LESSEN.filter((l) => mag(band, l.vanaf));
export const stappenVoor = (les: Les, band: AgeBand) => les.stappen.filter((s) => mag(band, s.vanaf));
export const lesById = (id: string) => LESSEN.find((l) => l.id === id);
