// Tekenlessen: stap voor stap natekenen. Elke stap voegt een paar lijnen toe. Jongere kinderen krijgen
// alleen de grote vormen; oudere kinderen krijgen extra stappen met details ("vanaf" = jongste groep die de stap krijgt).
// Alle tekeningen staan op een vlak van 200 x 200. Werkt zonder internet: alles staat hier in de code.

import type { AgeBand } from "../../../lib/ageBands";

export type Scene = "zee" | "bos" | "tuin" | "lucht" | "schilderij" | "ruimte" | "weg" | "winter";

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
const r1 = (n: number) => Math.round(n * 10) / 10;
// Bloemblaadje: een druppel vanuit (cx, cy) in richting `hoek` (graden), lengte l, breedte b.
const blad = (cx: number, cy: number, hoek: number, l: number, b: number) => {
  const a = (hoek * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
  const p = (u: number, v: number) => `${r1(cx + dx * u + nx * v)} ${r1(cy + dy * u + ny * v)}`;
  return `M${p(0, 0)} C${p(l * 0.4, b)} ${p(l, b)} ${p(l, 0)} C${p(l, -b)} ${p(l * 0.4, -b)} ${p(0, 0)} Z`;
};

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
    id: "kat", naam: "Kat", emoji: "🐱", scene: "bos", uitknippen: true,
    klaar: "Jouw kat gaat op wandeling!",
    stappen: [
      { zeg: "Teken een cirkel. Dat is het hoofd van de kat.", lijnen: [cirkel(100, 70, 32)] },
      { zeg: "Twee puntige oren bovenop.", lijnen: ["M76 50 L72 20 L95 40", "M105 40 L128 20 L124 50"] },
      { zeg: "Twee oogjes en een driehoekig neusje.", lijnen: [], vol: [cirkel(88, 64, 4.5), cirkel(112, 64, 4.5), "M95 76 L105 76 L100 82 Z"] },
      { zeg: "Een mondje onder de neus, net een omgekeerde drie.", lijnen: ["M100 82 Q95 90 88 86", "M100 82 Q105 90 112 86"] },
      { zeg: "Snorharen: drie aan elke kant.", lijnen: ["M84 80 L58 74", "M84 84 L58 86", "M116 80 L142 74", "M116 84 L142 86"], vanaf: "6-7" },
      { zeg: "Het lijf: een grote boog onder het hoofd.", lijnen: ["M78 96 C60 130 62 180 100 180 C138 180 140 130 122 96"], vanaf: "6-7" },
      { zeg: "Twee pootjes en een lange krullende staart.", lijnen: [ovaal(86, 180, 12, 7), ovaal(114, 180, 12, 7), "M136 168 C172 164 178 122 156 112"], vanaf: "8-9" },
      { zeg: "Strepen op het hoofd en op het lijf.", lijnen: ["M92 41 L94 50", "M100 38 V48", "M108 41 L106 50", "M66 138 H80", "M120 138 H134", "M68 152 H80", "M120 152 H132"], vanaf: "10-12" },
      { zeg: "Kleur je kat nu in!", lijnen: [] },
    ],
  },
  {
    id: "hond", naam: "Hond", emoji: "🐶", scene: "bos", uitknippen: true,
    klaar: "Jouw hond rent door het bos!",
    stappen: [
      { zeg: "Teken een groot ovaal. Dat is het hoofd van de hond.", lijnen: [ovaal(100, 82, 34, 38)] },
      { zeg: "Twee lange flaporen aan de zijkant.", lijnen: ["M70 60 C46 58 40 108 58 118 C66 104 66 84 72 72", "M130 60 C154 58 160 108 142 118 C134 104 134 84 128 72"] },
      { zeg: "Twee oogjes en een grote ronde neus.", lijnen: [], vol: [cirkel(87, 74, 5), cirkel(113, 74, 5), ovaal(100, 94, 9, 6)] },
      { zeg: "Een lachende mond.", lijnen: ["M100 100 V108", "M88 108 Q100 118 112 108"] },
      { zeg: "Een tong die uit de mond hangt.", lijnen: ["M95 113 Q100 128 105 113"], vanaf: "6-7" },
      { zeg: "Het lijf, onder het hoofd.", lijnen: ["M76 114 C62 142 64 182 100 182 C136 182 138 142 124 114"], vanaf: "6-7" },
      { zeg: "Een halsband met een rond penning, en een vlek op het lijf.", lijnen: ["M76 120 Q100 134 124 120", cirkel(100, 134, 4), ovaal(120, 158, 9, 7)], vanaf: "8-9" },
      { zeg: "Pootjes en een kwispelende staart.", lijnen: [ovaal(86, 182, 12, 7), ovaal(114, 182, 12, 7), "M134 166 Q158 160 160 134"], vanaf: "10-12" },
      { zeg: "Kleur je hond nu in!", lijnen: [] },
    ],
  },
  {
    id: "schildpad", naam: "Schildpad", emoji: "🐢", scene: "zee", uitknippen: true,
    klaar: "Jouw schildpad zwemt in de zee!",
    stappen: [
      { zeg: "Teken een grote halve cirkel. Dat is het schild.", lijnen: ["M45 120 C50 58 140 58 150 120 Z"] },
      { zeg: "Een rond hoofd aan de voorkant.", lijnen: ["M148 106 C158 92 184 94 184 110 C182 124 160 124 149 118"] },
      { zeg: "Twee pootjes onder het schild.", lijnen: ["M62 120 L58 140 H78 L80 120", "M116 120 L114 140 H134 L132 120"] },
      { zeg: "Een oogje en een lachje.", lijnen: ["M178 116 q-6 4 -12 0"], vol: [cirkel(170, 104, 3)] },
      { zeg: "Een patroon op het schild.", lijnen: ["M66 120 L78 90 H118 L130 120", "M78 90 L98 68 L118 90"], vanaf: "6-7" },
      { zeg: "Een klein puntig staartje.", lijnen: ["M47 114 L30 120 L46 122"], vanaf: "8-9" },
      { zeg: "Een rand onder het schild, en nog wat vakjes.", lijnen: ["M42 126 H153", "M98 90 V120", "M62 102 L78 90", "M118 90 L136 102"], vanaf: "10-12" },
      { zeg: "Kleur je schildpad nu in!", lijnen: [] },
    ],
  },
  {
    id: "slak", naam: "Slak", emoji: "🐌", scene: "bos", uitknippen: true,
    klaar: "Jouw slak kruipt door het gras!",
    stappen: [
      { zeg: "Teken een grote cirkel. Dat is het slakkenhuis.", lijnen: [cirkel(85, 98, 36)] },
      { zeg: "Een slinger in het huisje, van binnen naar buiten.", lijnen: ["M85 98 a4 4 0 0 1 8 0 a6 6 0 0 1 -12 0 a10 10 0 0 1 20 0 a14 14 0 0 1 -28 0 a18 18 0 0 1 36 0"] },
      { zeg: "Het lijf van de slak, onder het huisje.", lijnen: ["M38 140 Q38 132 60 134 H150 Q164 134 162 110 Q160 92 148 92 Q136 96 138 134"] },
      { zeg: "Twee voelsprieten met bolletjes.", lijnen: ["M152 94 L160 66", "M144 94 L138 68"], vol: [cirkel(160, 64, 4), cirkel(138, 66, 4)] },
      { zeg: "Een oogje en een lachje.", lijnen: ["M158 116 q-4 4 -9 1"], vol: [cirkel(152, 104, 3)], vanaf: "6-7" },
      { zeg: "Stipjes op het huisje.", lijnen: [], vol: [cirkel(60, 80, 3), cirkel(110, 78, 3), cirkel(112, 116, 3), cirkel(58, 118, 3)], vanaf: "8-9" },
      { zeg: "Grassprietjes onder de slak.", lijnen: ["M20 142 H180", "M30 142 l4 -12 l4 12", "M170 142 l4 -12 l4 12"], vanaf: "10-12" },
      { zeg: "Kleur je slak nu in!", lijnen: [] },
    ],
  },
  {
    id: "vlinder", naam: "Vlinder", emoji: "🦋", scene: "lucht", uitknippen: true,
    klaar: "Jouw vlinder fladdert door de lucht!",
    stappen: [
      { zeg: "Teken een smal lang ovaal in het midden. Dat is het lijfje.", lijnen: [ovaal(100, 100, 8, 40)] },
      { zeg: "Twee grote vleugels bovenaan, links en rechts.", lijnen: ["M95 88 C70 38 22 50 40 96 C52 110 80 106 95 100", "M105 88 C130 38 178 50 160 96 C148 110 120 106 105 100"] },
      { zeg: "Twee kleinere vleugels onderaan.", lijnen: ["M95 106 C68 110 48 152 74 156 C90 156 96 132 97 118", "M105 106 C132 110 152 152 126 156 C110 156 104 132 103 118"] },
      { zeg: "Twee voelsprieten bovenop.", lijnen: ["M97 62 Q90 46 82 40", "M103 62 Q110 46 118 40"], vol: [cirkel(82, 40, 3), cirkel(118, 40, 3)] },
      { zeg: "Grote rondjes op de bovenste vleugels.", lijnen: [cirkel(62, 78, 9), cirkel(138, 78, 9)], vanaf: "6-7" },
      { zeg: "Kleine rondjes op de onderste vleugels.", lijnen: [cirkel(80, 138, 5), cirkel(120, 138, 5)], vanaf: "8-9" },
      { zeg: "Lijntjes in de vleugels voor een mooi patroon.", lijnen: ["M95 96 Q70 90 48 72", "M105 96 Q130 90 152 72", "M96 112 Q80 124 72 146", "M104 112 Q120 124 128 146"], vanaf: "10-12" },
      { zeg: "Kleur je vlinder nu in met heel veel kleuren!", lijnen: [] },
    ],
  },
  {
    id: "raket", naam: "Raket", emoji: "🚀", scene: "ruimte", uitknippen: true,
    klaar: "Jouw raket vliegt door de ruimte!",
    stappen: [
      { zeg: "Teken een lange vorm met een punt bovenaan. Dat is de raket.", lijnen: ["M80 150 V70 Q100 24 120 70 V150 Z"] },
      { zeg: "Een rond raampje.", lijnen: [cirkel(100, 86, 12)] },
      { zeg: "Twee vleugels onderaan, links en rechts.", lijnen: ["M80 118 L58 156 L80 150", "M120 118 L142 156 L120 150"] },
      { zeg: "Vuur onder de raket!", lijnen: ["M86 150 Q100 192 114 150"] },
      { zeg: "Een streep over de raket.", lijnen: ["M80 112 H120"], vanaf: "6-7" },
      { zeg: "Een kleiner vlammetje in het vuur, en een glimp in het raampje.", lijnen: ["M94 150 Q100 172 106 150", "M93 81 q4 -5 9 -4"], vanaf: "8-9" },
      { zeg: "Sterretjes om de raket heen.", lijnen: ["M30 40 h12 M36 34 v12", "M160 56 h12 M166 50 v12", "M40 150 h8 M44 146 v8"], vanaf: "10-12" },
      { zeg: "Kleur je raket nu in!", lijnen: [] },
    ],
  },
  {
    id: "auto", naam: "Auto", emoji: "🚗", scene: "weg", uitknippen: true,
    klaar: "Jouw auto rijdt over de weg!",
    stappen: [
      { zeg: "Teken de auto: onderaan lang, bovenop een dakje.", lijnen: ["M30 130 V105 H60 L80 80 H130 L150 105 H175 V130 Z"] },
      { zeg: "Twee grote ronde wielen.", lijnen: [cirkel(65, 132, 16), cirkel(145, 132, 16)] },
      { zeg: "Twee ramen in het dakje.", lijnen: ["M68 105 L84 86 H102 V105 Z", "M110 86 H126 L141 105 H110 Z"] },
      { zeg: "Een deur met een handvat.", lijnen: ["M106 105 V128", "M112 112 H120"] },
      { zeg: "Een koplamp voorop en een klein rondje in elk wiel.", lijnen: ["M166 110 h9 v8 h-9 Z", cirkel(65, 132, 6), cirkel(145, 132, 6)], vanaf: "6-7" },
      { zeg: "Een bumper en rookwolkjes achter de auto.", lijnen: ["M175 124 H182", cirkel(20, 124, 4), cirkel(10, 114, 6)], vanaf: "8-9" },
      { zeg: "Kleur je auto nu in!", lijnen: [] },
    ],
  },
  {
    id: "sneeuwpop", naam: "Sneeuwpop", emoji: "⛄", scene: "winter", uitknippen: true,
    klaar: "Jouw sneeuwpop staat in de sneeuw!",
    stappen: [
      { zeg: "Teken een grote bal onderaan.", lijnen: [cirkel(100, 150, 38)] },
      { zeg: "Een kleinere bal erop.", lijnen: [cirkel(100, 90, 26)] },
      { zeg: "En de kleinste bal bovenop: het hoofd.", lijnen: [cirkel(100, 46, 19)] },
      { zeg: "Oogjes en een wortel als neus.", lijnen: ["M100 50 L120 54 L100 57 Z"], vol: [cirkel(93, 44, 3), cirkel(107, 44, 3)] },
      { zeg: "Een hoge hoed op zijn hoofd.", lijnen: ["M80 32 H120", "M87 32 V8 H113 V32"], vanaf: "6-7" },
      { zeg: "Takken als armen, en knopen op zijn buik.", lijnen: ["M73 90 L45 70 M52 75 L44 82", "M127 90 L155 70 M148 75 L156 82"], vol: [cirkel(100, 84, 3), cirkel(100, 98, 3), cirkel(100, 140, 3)], vanaf: "8-9" },
      { zeg: "Een sjaal en een lachende mond.", lijnen: ["M84 66 Q100 76 116 66", "M108 71 L112 92 L120 90 L116 70", "M93 57 q7 5 14 0"], vanaf: "10-12" },
      { zeg: "Kleur de hoed, de wortel en de sjaal!", lijnen: [] },
    ],
  },
  {
    id: "bloem", naam: "Bloem", emoji: "🌻", scene: "tuin", uitknippen: true,
    klaar: "Jouw bloem staat in de tuin!",
    stappen: [
      { zeg: "Teken een rondje. Dat is het hart van de bloem.", lijnen: [cirkel(100, 70, 14)] },
      { zeg: "Blaadjes rondom het hart.", lijnen: [0, 60, 120, 180, 240, 300].map((h) => blad(100 + 14 * Math.cos((h - 90) * Math.PI / 180), 70 + 14 * Math.sin((h - 90) * Math.PI / 180), h - 90, 30, 11)) },
      { zeg: "Een lange steel naar beneden.", lijnen: ["M100 114 V172"] },
      { zeg: "Twee groene blaadjes aan de steel.", lijnen: ["M100 150 Q72 130 62 146 Q80 160 100 150", "M100 132 Q128 112 138 128 Q120 142 100 132"] },
      { zeg: "Een bloempot onderaan.", lijnen: ["M68 172 H132 L124 198 H76 Z"], vanaf: "6-7" },
      { zeg: "Stipjes in het hart van de bloem.", lijnen: [], vol: [cirkel(95, 66, 2.5), cirkel(105, 66, 2.5), cirkel(100, 75, 2.5)], vanaf: "8-9" },
      { zeg: "Een bijtje dat naar de bloem vliegt.", lijnen: [ovaal(162, 40, 9, 6), "M159 35 V45", "M165 35 V45", cirkel(158, 30, 4), cirkel(166, 30, 4)], vanaf: "10-12" },
      { zeg: "Kleur je bloem nu in!", lijnen: [] },
    ],
  },
  {
    id: "dino", naam: "Dinosaurus", emoji: "🦕", scene: "bos", vanaf: "8-9", uitknippen: true,
    klaar: "Jouw dinosaurus stampt door het bos!",
    stappen: [
      { zeg: "Teken een groot ovaal. Dat is het lijf.", lijnen: [ovaal(95, 125, 45, 28)] },
      { zeg: "Een lange nek met een klein hoofd.", lijnen: ["M124 110 C136 80 140 52 150 43 C160 34 178 38 176 50 C174 58 160 58 156 56 C150 70 146 96 139 116"] },
      { zeg: "Een lange staart naar achteren.", lijnen: ["M52 118 C30 116 15 130 8 146 C25 140 40 138 56 134"] },
      { zeg: "Vier dikke poten.", lijnen: ["M66 148 V176 H80 V152", "M88 152 V176 H100 V153", "M108 152 V176 H120 V151", "M126 147 V176 H138 V140"] },
      { zeg: "Een oogje en een lachje.", lijnen: ["M174 52 q-4 3 -8 2"], vol: [cirkel(165, 45, 2.5)] },
      { zeg: "Puntjes op de rug.", lijnen: ["M68 102 l6 -10 l6 10", "M86 98 l6 -10 l6 10", "M104 98 l6 -10 l6 10"], vanaf: "10-12" },
      { zeg: "Vlekken op het lijf.", lijnen: [cirkel(80, 122, 6), cirkel(102, 130, 5), cirkel(118, 118, 4)], vanaf: "10-12" },
      { zeg: "Kleur je dinosaurus nu in!", lijnen: [] },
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
